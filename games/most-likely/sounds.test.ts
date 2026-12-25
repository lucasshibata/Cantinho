import { describe, expect, it } from "vitest";
import { FIRST_QUESTION, SOUNDS, SOUND_URLS, soundsFor } from "./sounds";
import type { HostView } from "./types";

const info = { totalRounds: 6, prompt: "x", remainingMs: 1, durationMs: 1 };

const voting = (voted: number, round = 1, deck: "classic" | "adult" = "classic"): HostView => ({
  phase: "voting",
  ...info,
  round,
  deck,
  voters: ["a", "b", "c"].map((playerId, i) => ({ playerId, voted: i < voted })),
});

/** Votos por jogador; os mais votados vencem. */
function reveal(...counts: number[]): HostView {
  const top = Math.max(...counts);
  const results = counts.map((votes, i) => ({
    playerId: `p-${i}`,
    votes,
    isWinner: top > 0 && votes === top,
    gained: 0,
  }));
  return {
    phase: "reveal",
    ...info,
    round: 1,
    deck: "classic",
    results,
    winnerIds: results.filter((r) => r.isWinner).map((r) => r.playerId),
    nobodyVoted: top === 0,
  };
}
const final: HostView = {
  phase: "final",
  totalRounds: 6,
  ranking: [],
  titles: [],
  remainingMs: 1,
  durationMs: 1,
};

describe("sons", () => {
  it("cada momento tem o próprio arquivo", () => {
    expect(new Set(SOUND_URLS).size).toBe(SOUND_URLS.length);
  });

  it("a versão escolhida toca antes da primeira pergunta", () => {
    expect(soundsFor({ phase: "setup" }, voting(0))).toEqual([SOUNDS.classic, FIRST_QUESTION]);
    expect(soundsFor({ phase: "setup" }, voting(0, 1, "adult"))[0]).toBe(SOUNDS.adult);
    expect(soundsFor(reveal(1, 0), voting(0, 2))).toEqual([SOUNDS.question]);
  });

  it("um som por voto novo, nada quando só o relógio anda", () => {
    expect(soundsFor(voting(0), voting(1))).toEqual([SOUNDS.vote]);
    expect(soundsFor(voting(1), voting(1))).toEqual([]);
  });

  it("a revelação muda com o resultado e toca uma vez", () => {
    expect(soundsFor(voting(2), reveal(2, 1))).toEqual([SOUNDS.reveal]);
    expect(soundsFor(voting(2), reveal(1, 1))).toEqual([SOUNDS.reveal, SOUNDS.tie]);
    expect(soundsFor(voting(2), reveal(3, 0))).toEqual([SOUNDS.reveal, SOUNDS.unanimous]);
    expect(soundsFor(voting(0), reveal(0, 0))).toEqual([SOUNDS.nobody]);
    expect(soundsFor(reveal(2, 1), reveal(2, 1))).toEqual([]);
  });

  it("a vitória toca uma vez", () => {
    expect(soundsFor(reveal(2, 1), final)).toEqual([SOUNDS.win]);
    expect(soundsFor(final, final)).toEqual([]);
  });
});
