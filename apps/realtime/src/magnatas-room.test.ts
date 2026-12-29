/* eslint-disable @typescript-eslint/no-non-null-assertion -- o teste falha se faltar */
import magnatas from "@party-games/game-magnatas/server";
import { ClientMessage } from "@party-games/protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startHarness, type Harness } from "./test-harness";

let h: Harness;

beforeEach(async () => {
  h = await startHarness([magnatas]);
});

afterEach(async () => {
  await h.stop();
});

interface View {
  phase: string;
  actorId: string | null;
  turnId: string | null;
  dice: [number, number] | null;
  seats: unknown[];
  properties: unknown[];
  remainingMs: number | null;
  blocked?: unknown;
  myTrade?: unknown;
}

type Client = Awaited<ReturnType<Harness["host"]>> | Awaited<ReturnType<Harness["player"]>>;

const view = (client: Client): View => client.state.game?.view as View;

/** The animations are real time here (the order draw alone takes 6 s). */
async function until(client: Client, check: (v: View) => boolean): Promise<void> {
  await client.until(
    () => client.states.length > 0 && !!client.state.game && check(view(client)),
    20_000,
  );
}

const DECISIONS = ["jail", "roll", "buy", "free", "auction", "debt"];

describe("magnatas in a real room", () => {
  it("starts and gives a phone that reconnects mid-turn the pending decision", async () => {
    const host = await h.host();
    const players = [await h.player("Ana"), await h.player("Bia")];
    host.send(ClientMessage.SelectGame, { gameId: "magnatas" });
    await host.untilState((s) => s.selectedGameId === "magnatas");
    host.send(ClientMessage.StartGame, {});
    const vip = players[0]!;
    await until(vip, (v) => v.phase === "setup");
    vip.input({ type: "start" });
    await until(vip, (v) => v.phase === "pick");
    players.forEach((p, token) => p.input({ type: "pick", token }));
    await until(host, (v) => v.phase === "roll");

    const actor = players.find((p) => p.id === view(host).actorId)!;

    const reconnect = async () => {
      await until(actor, (v) => v.phase === view(host).phase);
      const before = view(actor);
      const id = actor.id;
      const token = actor.room.reconnectionToken;
      actor.room.reconnection.maxRetries = 0;
      await actor.room.leave(false);
      await host.untilState((s) => s.players.find((p) => p.id === id)?.connected === false);
      actor.states = [];
      actor.bind(await h.sdk.reconnect(token));
      await until(actor, (v) => v.phase === before.phase);
      const after = view(actor);
      expect(actor.id).toBe(id);
      const clocks = { remainingMs: 0, matchRemainingMs: 0 };
      expect({ ...after, ...clocks }).toEqual({ ...before, ...clocks });
      // Back to the original clock, not the short one of who is gone.
      expect(after.remainingMs).toBeGreaterThan(10_000);
    };

    await reconnect();
    actor.input({ type: "roll" });
    await until(host, (v) => v.phase === "show");
    await until(host, (v) => DECISIONS.includes(v.phase));
    if (view(host).actorId === actor.id) await reconnect();

    for (const snapshot of host.states) {
      if (snapshot.game) {
        expect(snapshot.game.view).not.toHaveProperty("myTrade");
        expect(snapshot.game.view).not.toHaveProperty("blocked");
      }
    }
    expect(host.errors).toEqual([]);
  }, 60_000);
});
