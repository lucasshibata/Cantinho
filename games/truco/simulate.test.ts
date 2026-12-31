import {
  createTestRoom,
  makeBot,
  makePlayer,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { TARGET } from "./constants";
import game from "./server";
import { buildDeck } from "./deck";
import { DECKS, VARIANTS, type GameEvent } from "./types";

const table = (n: number) => Array.from({ length: n }, (_, i) => makeBot(`bot${i}`));

const MODES = VARIANTS.flatMap((variant) => DECKS.map((deck) => ({ variant, deck })));

describe.each(MODES)("partidas só com bots: $variant, $deck", ({ variant, deck }) => {
  const inDeck = new Set(buildDeck({ variant, deck }).map((c) => c.id));

  it.each([4, 6])("com %i jogadores", (n) => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5]) {
      const room = createTestRoom(game, table(n), { seed });
      Object.assign(room.state.options, { variant, deck });
      let last = "";
      simulateWithBots(game, room, {
        maxMs: 3_600_000,
        onStep() {
          const s = room.state;
          // Steps where nothing happened need no check (each `expect` is slow).
          const now = `${s.phase}:${s.turnSeq}`;
          if (now === last) return;
          last = now;
          expect(Math.max(...s.points)).toBeLessThanOrEqual(TARGET);
          expect(s.points.filter((p) => p >= TARGET).length).toBeLessThanOrEqual(1);
          const held = Object.values(s.hands)
            .flat()
            .flatMap((c) => (c ? [c.id] : []));
          const shown = s.tricks.flatMap((t) =>
            t.cards.flatMap((c) => (c.card ? [c.card.id] : [])),
          );
          const all = [...held, ...shown, ...(s.vira ? [s.vira.id] : [])];
          expect(new Set(all).size).toBe(all.length);
          expect(all.every((id) => inDeck.has(id))).toBe(true);
          if (s.phase === "playing") expect(s.tricks.length).toBeLessThanOrEqual(3);
        },
      });
      expect(room.endedWith).not.toBeNull();
      expect(room.state.winnerTeam).not.toBeNull();
      expect(room.state.points.filter((p) => p === TARGET)).toHaveLength(1);
      expect(Object.values(room.endedWith ?? {}).filter((v) => v >= 100)).toHaveLength(n / 2);
      for (const e of room.events as GameEvent[]) seen.add(e.type);
      expect((room.events as GameEvent[]).filter((e) => e.type === "rejected")).toEqual([]);
    }
    for (const type of ["raised", "accepted", "ran", "trick_end", "hand_end", "game_over"])
      expect(seen).toContain(type);
  }, 20_000);
});

it("os bots nunca começam a partida no lugar de um humano", () => {
  const room = createTestRoom(game, [makePlayer("a", { isVip: true }), makeBot("b")], { seed: 9 });
  simulateWithBots(game, room, { maxMs: 1000 });
  expect(room.state.phase).toBe("setup");
});
