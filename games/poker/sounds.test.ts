import { describe, expect, it } from "vitest";
import { SOUNDS, SOUND_URLS, soundsFor } from "./sounds";
import type { GameEvent } from "./types";

const files = Object.keys(
  (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
    "../../apps/web/public/poker/sons/*.mp3",
  ),
).map((path) => path.replace("../../apps/web/public", ""));

describe("sounds", () => {
  it("every sound has its file and no file is left over", () => {
    expect(files.sort()).toEqual([...SOUND_URLS].sort());
  });

  it("a call that closes the street sounds before the chips and the cards", () => {
    const clips = soundsFor([
      { type: "action", playerId: "a", action: "call", amount: 10, to: 10, timeout: false },
      { type: "street", street: "flop", cards: ["As", "Kd", "2c"] },
    ]);
    expect(clips.map((c) => c.src)).toEqual([SOUNDS.chips, SOUNDS.collect, SOUNDS.flip, SOUNDS.flip, SOUNDS.flip].map((c) => c.src));
    const delays = clips.map((c) => c.delay ?? 0);
    expect(delays).toEqual([...delays].sort((x, y) => x - y));
  });

  it("several pots win with one sound; the champion's fanfare replaces it", () => {
    const won: GameEvent = { type: "won", playerIds: ["a"], amount: 10, handName: null };
    expect(soundsFor([won, won])).toHaveLength(1);
    expect(soundsFor([won, { type: "game_over", winnerIds: ["a"] }]).map((c) => c.src)).toEqual([SOUNDS.champion.src]);
  });

  it("blinds are silent", () => {
    expect(soundsFor([{ type: "action", playerId: "a", action: "small_blind", amount: 5, to: 5, timeout: false }])).toEqual([]);
  });
});
