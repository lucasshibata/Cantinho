/**
 * Two matches that differ only in one player's secrets (hand mix, plan, vote, invention, directed
 * offer) must look exactly the same to the TV, to the other players and in the events.
 */
import {
  createTestRoom,
  makeBot,
  seededRandom,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { botInput, decideBotCommand } from "./bot";
import { SECTORS, type Sector } from "./map";
import type { Ctx } from "./network";
import { applyInput, createInitialState, handleTimeout, settle, startMatch } from "./rules";
import game from "./server";
import { RESOURCES, type Command, type State } from "./types";
import { buildPlayerView, buildPublicView } from "./views";

/** The same situation with every secret of `id` changed (same number of resources). */
function tamper(state: State, id: string): State {
  const other = structuredClone(state);
  const hand = other.hands[id];
  // Keeps their open offers payable: an unpayable one is cancelled, and that is public by design.
  const from = RESOURCES.find(
    (r) =>
      (hand?.[r] ?? 0) > 0 &&
      state.offers.every((o) => o.fromId !== id || (hand?.[r] ?? 0) > o.give[r]),
  );
  const to = RESOURCES.find((r) => r !== from);
  if (hand && from && to) {
    hand[from] -= 1;
    hand[to] += 1;
  }
  other.plans[id] = [{ kind: "invention" }];
  const vote = state.votes[id];
  if (vote !== undefined) other.votes[id] = SECTORS[(vote + 1) % SECTORS.length] as Sector;
  const mine = other.inventions[id] ?? [];
  const swap = other.inventionDeck[0];
  if (mine[0] && swap) {
    other.inventionDeck[0] = mine[0];
    mine[0] = swap;
  }
  other.offers = other.offers.map((o) =>
    o.fromId === id && o.toId !== null ? { ...o, want: { ...o.want, amber: o.want.amber + 1 } } : o,
  );
  other.windDeck.reverse();
  other.orderDeck.reverse();
  other.notices[id] = { id: 999, tone: "bad", message: "segredo" };
  return other;
}

const env = { now: 0, paused: false };

describe("secrets", () => {
  it("never reach the TV or another phone, in whole matches", { timeout: 60_000 }, () => {
    for (let seed = 1; seed <= 12; seed++) {
      const random = seededRandom(seed);
      const ids = ["a", "b", "c", "d"];
      const state = createInitialState(ids, random);
      const ctx: Ctx = { now: 0, random, connected: () => true, paused: false };
      startMatch(state, ctx);
      for (let step = 0; state.phase !== "final" && step < 3000; step++) {
        const secretive = ids[step % ids.length] as string;
        const other = tamper(state, secretive);
        expect(buildPublicView(other, env)).toEqual(buildPublicView(state, env));
        for (const viewer of ids.filter((i) => i !== secretive)) {
          const seen = buildPlayerView(other, viewer, env);
          const real = buildPlayerView(state, viewer, env);
          // Accepting an offer directed to me may show what its author wants.
          if (!state.offers.some((o) => o.fromId === secretive && o.toId === viewer))
            expect(seen).toEqual(real);
        }
        let acted = false;
        for (const id of ids) {
          let command: Command | null = decideBotCommand(state, id, random, () => true);
          if (!command) continue;
          // Some offers are directed, so that there is something private to protect.
          if (command.type === "create_offer" && step % 2 === 0) {
            command = { ...command, toId: ids.find((i) => i !== id) ?? null };
          }
          applyInput(state, id, botInput(state, id, command), ctx);
          acted = true;
        }
        if (!acted) {
          ctx.now = state.deadlineAt ?? ctx.now;
          handleTimeout(state, ctx);
          settle(state, ctx);
        }
      }
      expect(state.phase).toBe("final");
    }
  });

  it("events carry only public facts, through the real runtime", () => {
    const bots = [0, 1, 2, 3].map((i) => makeBot(`b${i}`));
    const room = createTestRoom(game, bots, { seed: 7 });
    simulateWithBots(game, room, { maxMs: 90 * 60_000 });
    expect(room.endedWith).not.toBeNull();
    const allowed: Record<string, string[]> = {
      phase: ["type", "phase"],
      placed: ["type", "playerId"],
      trade: ["type", "aId", "bId"],
      invention_played: ["type", "playerId", "kind"],
      resolved: ["type", "kind", "ok"],
    };
    for (const event of room.events as { type: string }[]) {
      expect(Object.keys(event)).toEqual(allowed[event.type]);
    }
  });
});
