import { describe, expect, it } from "vitest";
import { DIE_ROLL_MS } from "./anim";
import { ALL_CARDS } from "./cards";
import { DIE_LANDS_AT, SOUNDS, SOUND_URLS, phoneSoundsFor, soundsFor } from "./sounds";
import type { Card, GameEvent } from "./types";

const cardOf = (kind: Card["kind"]): string => {
  const card = ALL_CARDS.find((c) => c.kind === kind);
  if (!card) throw new Error(`sem carta ${kind}`);
  return card.id;
};
const door = (kind: Card["kind"], faceUp = true): GameEvent => ({
  type: "door_opened",
  playerId: "a",
  cardId: cardOf(kind),
  faceUp,
});
const srcs = (event: GameEvent, wait = 0, level = 1) =>
  soundsFor(event, wait, level).clips.map((clip) => clip.src);

describe("sons", () => {
  it("cada momento tem o próprio arquivo", () => {
    expect(new Set(SOUND_URLS).size).toBe(SOUND_URLS.length);
  });

  it("a porta: chute e depois o que estava atrás dela", () => {
    expect(srcs(door("monster"))).toEqual([SOUNDS.kick.src, SOUNDS.monster.src]);
    expect(srcs(door("curse"))).toEqual([SOUNDS.kick.src, SOUNDS.curse.src]);
    expect(srcs(door("class"))).toEqual([SOUNDS.kick.src, SOUNDS.card.src]);
  });

  it("carta pega em segredo soa igual, seja qual for", () => {
    expect(srcs(door("monster", false))).toEqual([SOUNDS.loot.src]);
    expect(srcs(door("curse", false))).toEqual([SOUNDS.loot.src]);
  });

  it("o resultado da fuga só soa quando o dado para", () => {
    expect(DIE_LANDS_AT * 1000).toBe(DIE_ROLL_MS);
    const plan = soundsFor({ type: "flee_roll", playerId: "a", die: 1, success: false }, 0, 1);
    expect(plan.clips[1]).toMatchObject({ src: SOUNDS.caught.src, delay: DIE_LANDS_AT });
    expect(plan.hold).toBeGreaterThan(DIE_LANDS_AT);
  });

  it("consequências esperam o que veio antes", () => {
    const level = soundsFor({ type: "level_changed", playerId: "a", level: 2 }, 1.7, 3);
    expect(level.clips).toEqual([{ ...SOUNDS.levelDown, delay: 1.7 }]);
    const death = soundsFor({ type: "death", playerId: "a" }, level.hold, 1);
    expect(death.clips[0]?.delay).toBeGreaterThan(1.7);
    expect(death.hold).toBeGreaterThan(level.hold);
  });

  it("subir e descer de nível têm sons diferentes", () => {
    const event: GameEvent = { type: "level_changed", playerId: "a", level: 4 };
    expect(srcs(event, 0, 3)).toEqual([SOUNDS.levelUp.src]);
    expect(srcs(event, 0, 5)).toEqual([SOUNDS.levelDown.src]);
  });

  it("no celular soa só o que é do jogador, sem mudar o tempo de espera", () => {
    const event = door("monster");
    expect(phoneSoundsFor(event, "a", 0, 1)).toEqual(soundsFor(event, 0, 1));
    expect(phoneSoundsFor(event, "b", 0, 1)).toEqual({ clips: [], hold: soundsFor(event, 0, 1).hold });
  });

  it("no fim, só o celular de quem venceu comemora", () => {
    const over: GameEvent = { type: "game_over", winnerId: "a" };
    expect(phoneSoundsFor(over, "a", 0, 1).clips[0]?.src).toBe(SOUNDS.win.src);
    expect(phoneSoundsFor(over, "b", 0, 1).clips[0]?.src).toBe(SOUNDS.levelDown.src);
  });
});
