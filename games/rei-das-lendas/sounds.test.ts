import { describe, expect, it } from "vitest";
import { CARD_DEFS } from "./cards";
import { MONSTER_NAMES } from "./constants";
import { CREATURE_SOUNDS, SOUNDS, SOUND_URLS, phoneSoundsFor, soundsFor } from "./sounds";
import type { GameEvent, Hit, Resolution } from "./types";

const hit = (targetId: string, blocked = false): Hit => ({
  targetId,
  amount: blocked ? 0 : 2,
  blocked,
  eliminated: false,
});
const resolved = (over: Partial<Resolution>): GameEvent => ({
  type: "resolved",
  resolution: {
    seq: 1,
    playerId: "a",
    faces: [],
    fame: 0,
    healed: 0,
    energy: 0,
    smash: 0,
    hits: [],
    fromSpot: false,
    ...over,
  },
});
const srcs = (event: GameEvent, wait = 0) => soundsFor(event, wait).clips.map((c) => c.src);
const rolled: GameEvent = {
  type: "rolled",
  playerId: "a",
  faces: [],
  rolledIndexes: [],
  rollsLeft: 0,
};

describe("sons", () => {
  it("cada momento tem o próprio arquivo e cada criatura o próprio grito", () => {
    expect(new Set(SOUND_URLS).size).toBe(SOUND_URLS.length);
    expect(new Set(CREATURE_SOUNDS).size).toBe(MONSTER_NAMES.length);
    expect(srcs({ type: "picked", playerId: "a", monsterIndex: 3 })).toEqual([
      SOUNDS.hippogriff.src,
    ]);
  });

  it("a rolagem: pancada primeiro, depois os ganhos, um de cada vez", () => {
    const plan = soundsFor(resolved({ hits: [hit("b")], fame: 2, healed: 1, energy: 1 }), 0.65);
    expect(plan.clips.map((c) => c.src)).toEqual(
      [SOUNDS.hit, SOUNDS.fame, SOUNDS.heal, SOUNDS.energy].map((c) => c.src),
    );
    const delays = plan.clips.map((c) => c.delay ?? 0);
    expect(delays[0]).toBe(0.65);
    expect(delays).toEqual([...delays].sort((x, y) => x - y));
    expect(plan.hold).toBeGreaterThan(delays.at(-1) ?? 0);
  });

  it("escudo só quando ninguém sentiu o golpe; rolagem que não rendeu nada fica em silêncio", () => {
    expect(srcs(resolved({ hits: [hit("b", true)] }))).toEqual([SOUNDS.shield.src]);
    expect(srcs(resolved({ hits: [hit("b", true), hit("c")] }))).toEqual([SOUNDS.hit.src]);
    expect(srcs(resolved({}))).toEqual([]);
  });

  it("na última rolagem, o resultado espera os dados e o nocaute vem depois da pancada", () => {
    const wait = soundsFor(rolled, 0).hold;
    // O servidor manda o nocaute antes do resultado.
    const out = soundsFor({ type: "eliminated", playerId: "b" }, wait);
    const blow = soundsFor(resolved({ hits: [hit("b")] }), out.hold);
    expect(blow.clips[0]?.delay).toBe(wait);
    expect(out.clips[0]?.delay).toBeGreaterThan(wait);
  });

  it("toda carta toca a compra; as de efeito imediato, também o efeito", () => {
    for (const { id } of CARD_DEFS)
      expect(srcs({ type: "bought", playerId: "a", cardId: id })[0]).toBe(SOUNDS.buy.src);
    expect(srcs({ type: "bought", playerId: "a", cardId: "ambrosia" })).toEqual([
      SOUNDS.buy.src,
      SOUNDS.heal.src,
    ]);
    expect(srcs({ type: "bought", playerId: "a", cardId: "chuva-de-flechas" })).toContain(
      SOUNDS.hit.src,
    );
  });

  it("vitória só com vencedor", () => {
    expect(srcs({ type: "game_over", winnerIds: ["a"], reason: "fame" })).toEqual([SOUNDS.win.src]);
    expect(srcs({ type: "game_over", winnerIds: [], reason: "abandoned" })).toEqual([]);
  });

  it("no celular soa só o que é do jogador, sem mudar o tempo de espera", () => {
    expect(phoneSoundsFor(rolled, "a", 0)).toEqual(soundsFor(rolled, 0));
    expect(phoneSoundsFor(rolled, "b", 0)).toEqual({ clips: [], hold: soundsFor(rolled, 0).hold });
    const event = resolved({ hits: [hit("b"), hit("c", true)], fame: 3 });
    const heard = (me: string) => phoneSoundsFor(event, me, 0).clips.map((c) => c.src);
    expect(heard("a")).toEqual([SOUNDS.hit.src, SOUNDS.fame.src]);
    expect(heard("b")).toEqual([SOUNDS.hit.src]);
    expect(heard("c")).toEqual([SOUNDS.shield.src]);
    expect(heard("d")).toEqual([]);
  });
});
