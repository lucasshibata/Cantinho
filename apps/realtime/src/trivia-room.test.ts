/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import trivia from "@party-games/game-trivia/server";
import { ClientMessage, ErrorCode } from "@party-games/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startHarness, type Harness } from "./test-harness";

let h: Harness;

beforeEach(async () => {
  h = await startHarness([trivia]);
});

afterEach(async () => {
  await h.stop();
});

const QUIZ = [
  "TITULO: Teste de sala",
  "PONTOS: 1000",
  ...[1, 2].flatMap((n) => [
    `P: Pergunta ${n}`,
    "A) um",
    "B) dois",
    "C) três",
    "D) quatro",
    "RESPOSTA: A",
  ]),
].join("\n");

interface View {
  phase: string;
  step: number;
  quiz?: { title: string; questionCount: number } | null;
  me?: { points: number } | null;
  canPlay?: boolean;
}

type Client = Awaited<ReturnType<Harness["host"]>> | Awaited<ReturnType<Harness["player"]>>;

const view = (client: Client): View => client.state.game?.view as View;

async function until(client: Client, check: (v: View) => boolean): Promise<void> {
  await client.until(
    () => client.states.length > 0 && !!client.state.game && check(view(client)),
    6000,
  );
}

async function setup() {
  const host = await h.host();
  const ana = await h.player("Ana");
  host.send(ClientMessage.SelectGame, { gameId: "trivia" });
  await host.untilState((s) => s.selectedGameId === "trivia");
  host.send(ClientMessage.StartGame, {});
  await host.untilState((s) => s.phase === "tutorial");
  host.send(ClientMessage.SkipTutorial, {});
  await until(host, (v) => v.phase === "setup");
  const tv = (input: unknown) => host.send(ClientMessage.HostGameInput, { input });
  return { host, ana, tv };
}

describe("trivia in a real room", () => {
  it("accepts a quiz of about 900 KB from the TV", async () => {
    const { host, tv } = await setup();
    const padding = `# ${"ã".repeat(98)}\n`.repeat(4500); // ~900 KB em UTF-8
    const text = `${QUIZ}\n${padding}`;
    expect(new TextEncoder().encode(text).length).toBeGreaterThan(890_000);
    tv({ type: "load", text });
    await until(host, (v) => v.quiz?.questionCount === 2);
    expect(host.errors).toEqual([]);
    expect(host.room.connection.isOpen).toBe(true);
  }, 15_000);

  it("keeps the points of a phone that reconnects mid-game", async () => {
    const { host, ana, tv } = await setup();
    tv({ type: "load", text: QUIZ });
    await until(host, (v) => v.quiz?.questionCount === 2);
    tv({ type: "start" });
    await until(host, (v) => v.phase === "round_intro");
    tv({ type: "advance", step: view(host).step });
    await until(ana, (v) => v.phase === "answering"); // READING_MS de verdade
    ana.input({ type: "answer", step: view(ana).step, option: 0 });
    await until(ana, (v) => v.phase === "reveal");
    const points = view(ana).me!.points;
    expect(points).toBeGreaterThan(900);

    // Alguém entra no meio: participa com zero.
    const bia = await h.player("Bia");
    await until(bia, (v) => v.me?.points === 0);
    expect(bia.state.isParticipant).toBe(true);

    const id = ana.id;
    const token = ana.room.reconnectionToken;
    ana.room.reconnection.maxRetries = 0;
    await ana.room.leave(false);
    await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);
    await until(host, (v) => v.phase === "reveal");
    tv({ type: "advance", step: view(host).step });
    await until(host, (v) => v.phase === "leaderboard");
    ana.states = [];
    ana.bind(await h.sdk.reconnect(token));
    await until(ana, (v) => v.phase === "leaderboard");
    expect(ana.id).toBe(id);
    expect(view(ana).me?.points).toBe(points);
    expect(host.errors).not.toContain(ErrorCode.InvalidInput);
  }, 20_000);
});
