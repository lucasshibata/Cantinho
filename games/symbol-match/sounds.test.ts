import { describe, expect, it } from "vitest";
import { FOUND_SOUNDS, SOUNDS, SOUND_URLS, soundsFor } from "./sounds";
import type { SoundState } from "./sounds";

function state(
  phase: SoundState["phase"],
  seq: number,
  cards: readonly number[] = [5, 5],
  locked: readonly number[] = [],
): SoundState {
  return {
    phase,
    lastMatch: seq > 0 ? { playerId: "p-1", symbol: 0, seq } : null,
    players: cards.map((cardsLeft, i) => ({
      playerId: `p-${i + 1}`,
      cardsLeft,
      lockedOut: locked.includes(i + 1),
    })),
  };
}

describe("sons", () => {
  it("cada momento tem o próprio arquivo", () => {
    expect(new Set(SOUND_URLS).size).toBe(SOUND_URLS.length);
  });

  it("toca o sinal quando a contagem acaba", () => {
    expect(soundsFor(state("ready", 0), state("playing", 0))).toEqual([SOUNDS.go]);
  });

  it("acerto: a carta e um achou diferente do anterior", () => {
    const first = soundsFor(state("playing", 0), state("playing", 1, [4, 5]));
    const second = soundsFor(state("playing", 1, [4, 5]), state("playing", 2, [3, 5]));
    expect(first).toHaveLength(2);
    expect(first[0]).toBe(SOUNDS.card);
    expect(FOUND_SOUNDS).toContain(first[1]);
    expect(second[1]).not.toBe(first[1]);
  });

  it("suspense só quando alguém chega à última carta", () => {
    expect(soundsFor(state("playing", 1, [2, 5]), state("playing", 2, [1, 5]))).toContain(
      SOUNDS.lastCard,
    );
    expect(soundsFor(state("playing", 2, [1, 5]), state("playing", 3, [1, 4]))).not.toContain(
      SOUNDS.lastCard,
    );
  });

  it("erro toca ao travar, não enquanto dura nem ao destravar", () => {
    const free = state("playing", 1);
    const locked = state("playing", 1, [5, 5], [2]);
    expect(soundsFor(free, locked)).toEqual([SOUNDS.wrong]);
    expect(soundsFor(locked, locked)).toEqual([]);
    expect(soundsFor(locked, free)).toEqual([]);
  });

  it("a última carta toca a vitória no lugar do achou, uma vez", () => {
    const final = state("final", 9, [0, 5]);
    expect(soundsFor(state("playing", 8, [1, 5]), final)).toEqual([SOUNDS.card, SOUNDS.win]);
    expect(soundsFor(final, final)).toEqual([]);
  });
});
