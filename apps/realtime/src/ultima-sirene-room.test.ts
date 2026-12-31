/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import ultimaSirene from "@party-games/game-ultima-sirene/server";
import { ClientMessage } from "@party-games/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startHarness, type Harness } from "./test-harness";

let h: Harness;

beforeEach(async () => {
  h = await startHarness([ultimaSirene]);
});

afterEach(async () => {
  await h.stop();
});

interface View {
  phase: string;
  setup: { menu: string | null };
  survivors: { playerId: string; place: string; energy: number; character: string }[];
  remainingMs: number | null;
  turn: string | null;
  order: { rolls: { playerId: string; dice: number[] }[]; waiting: string[] };
  actions?: { moves: { to: string; blocked: string | null }[] } | null;
}

type Client = Awaited<ReturnType<Harness["host"]>> | Awaited<ReturnType<Harness["player"]>>;

const view = (client: Client): View => client.state.game?.view as View;

async function until(client: Client, check: (v: View) => boolean): Promise<void> {
  await client.until(
    () => client.states.length > 0 && !!client.state.game && check(view(client)),
    10_000,
  );
}

describe("ultima-sirene in a real room", () => {
  it("chooses the mission on the TV, rolls the order, moves and gives a phone that reconnects mid-phase the same view", async () => {
    const host = await h.host();
    const players = [await h.player("Ana"), await h.player("Bia")];
    host.send(ClientMessage.SelectGame, { gameId: "ultima-sirene" });
    await host.untilState((s) => s.selectedGameId === "ultima-sirene");
    host.send(ClientMessage.StartGame, {});
    await host.untilState((s) => s.phase === "tutorial");
    host.send(ClientMessage.SkipTutorial, {});
    const vip = players[0]!;
    await until(vip, (v) => v.phase === "setup");
    host.send(ClientMessage.HostGameInput, { input: { type: "mission", mission: "radio" } });
    vip.input({ type: "menu", menu: "map" });
    await until(host, (v) => v.setup.menu === "map");
    vip.input({ type: "setup_step", step: "characters" });
    vip.input({ type: "character", character: "iris" });
    vip.input({ type: "start" });
    // Ties roll again, as many times as needed.
    const count = (v: View) => v.order.rolls.reduce((sum, r) => sum + r.dice.length, 0);
    await until(host, (v) => v.phase === "order");
    while (view(host).order.waiting.length > 0) {
      const { waiting } = view(host).order;
      const expected = count(view(host)) + waiting.length;
      for (const p of players) if (waiting.includes(p.id)) p.input({ type: "roll" });
      await until(host, (v) => count(v) === expected);
    }
    await until(host, (v) => v.phase === "survivors");
    const other = players.find((p) => p.id === view(host).turn)!;
    await until(other, (v) => !!v.actions);

    const to = view(other).actions!.moves.find((m) => m.blocked === null)!.to;
    other.input({ type: "move", to });
    const mine = (v: View) => v.survivors.find((s) => s.playerId === other.id);
    await until(host, (v) => mine(v)?.place === to);
    // Dara's first move of the round is free, when the draw gives Dara to who plays first.
    expect(mine(view(host))?.energy).toBe(mine(view(host))?.character === "dara" ? 3 : 2);
    expect(view(players.find((p) => p !== other)!).actions).toBeNull();

    await until(other, (v) => mine(v)?.place === to);
    const before = view(other);
    const id = other.id;
    const token = other.room.reconnectionToken;
    other.room.reconnection.maxRetries = 0;
    await other.room.leave(false);
    await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);
    other.states = [];
    other.bind(await h.sdk.reconnect(token));
    await until(other, (v) => v.phase === "survivors");
    expect(other.id).toBe(id);
    expect({ ...view(other), remainingMs: 0 }).toEqual({ ...before, remainingMs: 0 });

    for (const snapshot of host.states) {
      if (snapshot.game) {
        expect(snapshot.game.view).not.toHaveProperty("actions");
        expect(snapshot.game.view).not.toHaveProperty("pending");
      }
    }
    expect(host.errors).toEqual([]);
  }, 30_000);
});
