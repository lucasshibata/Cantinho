import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { setUp, step } from "./random-play";
import { isDealt } from "./state";
import { Table } from "./test-helpers";
import type { Card, Mode } from "./types";
import { buildHostView, buildPlayerView } from "./views";

/** Cards nobody (`audience` null) or only that player may know. */
function hiddenFrom(t: Table, audience: string | null): Card[] {
  const { state } = t;
  if (state.phase !== "hand" && state.phase !== "result") return [];
  const others = state.seats.filter((s) => isDealt(s) && !s.shown && s.playerId !== audience);
  return [...state.deck, ...others.flatMap((s) => s.cards)];
}

function expectNoLeak(t: Table, audience: string | null, payload: unknown): void {
  const json = JSON.stringify(payload);
  const leaked = hiddenFrom(t, audience).filter((card) => json.includes(`"${card}"`));
  expect(leaked, `to ${audience ?? "the TV"}`).toEqual([]);
  expect(json).not.toContain('"deck"');
}

function check(t: Table, newEvents: unknown): void {
  expectNoLeak(t, null, [buildHostView(t.state, t.now), newEvents]);
  for (const player of t.players) {
    const view = buildPlayerView(t.state, player.id, t.now, t.players);
    expectNoLeak(t, player.id, view);
    const seat = t.state.seats.find((s) => s.playerId === player.id);
    if (view.me) expect(view.me.cards).toEqual(seat?.cards);
  }
}

describe("secrecy", () => {
  it.each(["cash", "tournament"] as const)(
    "never tells a hidden card (%s)",
    (mode: Mode) => {
      for (let seed = 1; seed <= 12; seed++) {
        const random = seededRandom(seed * 7);
        const t = new Table(["p0", "p1", "p2", "p3", "p4"].slice(0, 2 + (seed % 4)), {}, seed);
        let next = 100;
        let seen = 0;
        setUp(t, random, mode);
        for (let i = 0; i < 160 && t.state.phase !== "final" && t.players.length > 0; i++) {
          check(t, t.events.slice(seen));
          seen = t.events.length;
          step(t, random, () => `p${next++}`);
        }
      }
    },
    30_000,
  );
});
