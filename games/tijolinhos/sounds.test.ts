import { describe, expect, it } from "vitest";
import { SOUNDS, soundFor } from "./sounds";
import type { GameEvent } from "./types";

const turn: GameEvent = { type: "turn", playerId: "p-1" };
const played = (opened: boolean): GameEvent => ({ type: "played", playerId: "p-1", tiles: 3, opened });

describe("soundFor", () => {
  it("abrir tem som próprio", () => {
    expect(soundFor(played(true), null)).toBe(SOUNDS.opened);
    expect(soundFor(played(false), null)).toBe(SOUNDS.played);
  });

  it("a vez espera o som da jogada e cala no começo da rodada", () => {
    expect(soundFor(turn, null)?.delay).toBe(0);
    expect(soundFor(turn, played(false))?.delay).toBeGreaterThan(0);
    expect(soundFor(turn, played(true))?.delay).toBeGreaterThan(soundFor(turn, played(false))?.delay ?? 0);
    expect(soundFor(turn, { type: "round_start", round: 1 })).toBeNull();
  });

  it("a vitória corta o som do fim da rodada", () => {
    expect(SOUNDS.gameOver.channel).toBe(SOUNDS.roundEnd.channel);
  });
});
