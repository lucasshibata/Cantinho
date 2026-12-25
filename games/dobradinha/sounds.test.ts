import { describe, expect, it } from "vitest";
import { SOUNDS, soundFor } from "./sounds";
import type { GameEvent, PlayRecord } from "./types";

const played = (over: Partial<PlayRecord> = {}): GameEvent => ({
  type: "played",
  play: {
    playerId: "p-1",
    cards: [],
    wildValue: null,
    baseValue: 5,
    resultValue: 5,
    doubled: false,
    opened: false,
    special: null,
    ...over,
  },
});
const turn: GameEvent = { type: "turn", playerId: "p-2" };
const drew: GameEvent = { type: "drew", playerId: "p-1", count: 1 };

describe("sons da Dobradinha", () => {
  it("cada tipo de jogada tem o seu som, e dobrar vence o Curinga", () => {
    expect(soundFor(played(), 0).clip).toBe(SOUNDS.card);
    expect(soundFor(played({ wildValue: 7 }), 0).clip).toBe(SOUNDS.wild);
    expect(soundFor(played({ special: "skip" }), 0).clip).toBe(SOUNDS.skip);
    expect(soundFor(played({ special: "reverse" }), 0).clip).toBe(SOUNDS.reverse);
    expect(soundFor(played({ wildValue: 7, doubled: true }), 0).clip).toBe(SOUNDS.doubled);
  });

  it("na rajada, a compra espera a jogada e a vez espera a compra", () => {
    const play = soundFor(played({ doubled: true }), 0);
    const draw = soundFor(drew, play.hold);
    const next = soundFor(turn, draw.hold);
    expect(draw.clip?.delay).toBe(play.hold);
    expect(next.clip?.delay).toBeGreaterThan(play.hold);
  });

  it("a vez toca depois de qualquer jogada, mas cala na abertura da rodada", () => {
    const plays = [played(), played({ doubled: true }), played({ wildValue: 3 }), played({ special: "reverse" })];
    for (const play of plays) {
      expect(soundFor(turn, soundFor(drew, soundFor(play, 0).hold).hold).clip).not.toBeNull();
    }
    expect(soundFor(turn, soundFor({ type: "round_start", round: 1 }, 0).hold).clip).toBeNull();
  });

  it("a vitória corta o fim da rodada", () => {
    expect(SOUNDS.gameOver.channel).toBe(SOUNDS.roundEnd.channel);
  });
});
