/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import poker from "@party-games/game-poker/server";
import { ClientMessage, ErrorCode } from "@party-games/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startHarness, type Harness } from "./test-harness";

let h: Harness;

beforeEach(async () => {
  h = await startHarness([poker]);
});

afterEach(async () => {
  await h.stop();
});

interface View {
  phase: string;
  handNo: number;
  paused: string | null;
  turnId: string | null;
  turnSeq: number;
  turnRemainingMs: number | null;
  potTotal: number;
  seats: { playerId: string; stack: number; bet: number; status: string; away: boolean; cards: string[] | null }[];
  me?: { cards: string[]; stack: number; bet: number; options: { canCheck: boolean } | null } | null;
}

type Host = Awaited<ReturnType<Harness["host"]>>;
type Player = Awaited<ReturnType<Harness["player"]>>;
type Client = Host | Player;

const view = (client: Client): View => client.state.game?.view as View;

async function until(client: Client, check: (v: View) => boolean): Promise<void> {
  await client.until(() => client.states.length > 0 && !!client.state.game && check(view(client)), 6000);
}

/** Two people at a cash table, with the first hand waiting for an action. */
async function setup() {
  const host = await h.host();
  const ana = await h.player("Ana");
  const bia = await h.player("Bia");
  host.send(ClientMessage.SelectGame, { gameId: "poker" });
  await host.untilState((s) => s.selectedGameId === "poker");
  host.send(ClientMessage.StartGame, {});
  await host.untilState((s) => s.phase === "tutorial");
  host.send(ClientMessage.SkipTutorial, {});
  await until(ana, (v) => v.phase === "setup");
  ana.input({ type: "start" });
  await until(host, (v) => v.turnId !== null);
  await until(ana, (v) => v.turnId !== null);
  await until(bia, (v) => v.turnId !== null);
  return { host, ana, bia };
}

/** Everything one client ever received, as text. */
const received = (client: Client) => JSON.stringify([client.states, client.events]);

describe("poker in a real room", () => {
  it("sends each phone only its own cards, and none to the TV", async () => {
    const { host, ana, bia } = await setup();
    const [a, b] = [view(ana).me!.cards, view(bia).me!.cards];
    expect(new Set([...a, ...b]).size).toBe(4);
    for (const card of [...a, ...b]) expect(received(host)).not.toContain(`"${card}"`);
    for (const card of b) expect(received(ana)).not.toContain(`"${card}"`);
    for (const card of a) expect(received(bia)).not.toContain(`"${card}"`);

    // Folding does not show them either.
    const turn = view(ana).turnId === ana.id ? ana : bia;
    turn.input({ type: "act", seq: view(turn).turnSeq, action: { type: "fold" } });
    await until(host, (v) => v.phase === "result");
    for (const card of [...a, ...b]) expect(received(host)).not.toContain(`"${card}"`);
  }, 15_000);

  it("refuses to play out of turn and malformed inputs", async () => {
    const { ana, bia } = await setup();
    const waiting = view(ana).turnId === ana.id ? bia : ana;
    const before = view(waiting).turnSeq;
    waiting.input({ type: "act", seq: before, action: { type: "all_in" } });
    waiting.input({ type: "act", seq: before, action: { type: "raise", to: 1.5 } });
    await waiting.untilError(ErrorCode.InvalidInput);
    expect(view(waiting).turnSeq).toBe(before);
    expect(view(waiting).phase).toBe("hand");
  }, 15_000);

  it("a phone that drops comes back to the same seat, cards and chips", async () => {
    const { host, ana } = await setup();
    const { cards, stack, bet } = view(ana).me!;
    const id = ana.id;
    const token = ana.room.reconnectionToken;
    ana.room.reconnection.maxRetries = 0;
    await ana.room.leave(false);
    await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);
    ana.states = [];
    ana.bind(await h.sdk.reconnect(token));
    await until(ana, (v) => v.me !== undefined);
    expect(ana.id).toBe(id);
    expect(view(ana).me).toMatchObject({ cards, stack, bet });
  }, 15_000);

  it("pauses without the TV and goes on from the same point", async () => {
    const { host, ana } = await setup();
    const token = host.room.reconnectionToken;
    const { turnId, turnSeq, handNo } = view(ana);
    host.room.reconnection.maxRetries = 0;
    await host.room.leave(false);
    await until(ana, (v) => v.paused === "tv");
    const frozen = view(ana).turnRemainingMs!;
    await new Promise((resolve) => setTimeout(resolve, 1_500));
    host.states = [];
    host.bind(await h.sdk.reconnect(token));
    await until(host, (v) => v.paused === null);
    expect(view(host)).toMatchObject({ turnId, turnSeq, handNo });
    expect(view(host).turnRemainingMs!).toBeGreaterThan(frozen - 600);
  }, 15_000);

  it("who enters in the middle waits for the next hand", async () => {
    const { host, ana, bia } = await setup();
    const caio = await h.player("Caio");
    await until(host, (v) => v.seats.length === 3);
    expect(view(host).seats.find((s) => s.playerId === caio.id)?.status).toBe("waiting");
    const turn = view(ana).turnId === ana.id ? ana : bia;
    turn.input({ type: "act", seq: view(turn).turnSeq, action: { type: "fold" } });
    await until(caio, (v) => v.handNo === 2 && v.me?.cards.length === 2);
  }, 20_000);
});
