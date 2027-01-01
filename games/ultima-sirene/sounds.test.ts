import { describe, expect, it } from "vitest";
import { AMBIENCE, SOUNDS, SOUND_URLS, burstSounds, soundsFor } from "./sounds";
import type { GameEvent } from "./types";

const files = Object.keys(
  (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
    "../../apps/web/public/ultima-sirene/sons/*.mp3",
  ),
).map((path) => path.replace("../../apps/web/public", ""));

const attack = (extra: Partial<Extract<GameEvent, { type: "attacked" }>>): GameEvent => ({
  type: "attacked",
  playerId: "a",
  weapon: "bat",
  from: "police",
  place: "police",
  dice: [5, 2],
  hits: 4,
  kills: [],
  friendly: [],
  ...extra,
});
const srcs = (clips: readonly { src: string }[]) => clips.map((c) => c.src);
const burst = (...events: GameEvent[]) => srcs(burstSounds(events).flat());
const bite: GameEvent = {
  type: "bitten",
  playerId: "a",
  by: "walker",
  place: "police",
  damage: 1,
  absorbed: 0,
};

describe("sons do �ltima Sirene", () => {
  it("cada som tem um arquivo pr�prio, e nenhum arquivo sobra", () => {
    expect([...SOUND_URLS].sort()).toEqual([...files].sort());
    expect(SOUND_URLS).toContain(AMBIENCE.src);
  });

  it("a arma soa no acerto, e o zumbi eliminado cai depois", () => {
    expect(srcs(soundsFor(attack({})))).toEqual([SOUNDS.bat.src]);
    const clips = soundsFor(attack({ kills: ["walker"] }));
    expect(srcs(clips)).toEqual([SOUNDS.bat.src, SOUNDS.zombieDies.src]);
    expect(clips[1]?.delay).toBeGreaterThan(0);
  });

  it("sem acerto, s� a arma barulhenta soa", () => {
    expect(srcs(soundsFor(attack({ dice: [1, 2] })))).toEqual([SOUNDS.miss.src]);
    expect(srcs(soundsFor(attack({ dice: [1, 2], weapon: "rifle" })))).toEqual([SOUNDS.rifle.src]);
  });

  it("a carta diz quem chega", () => {
    const card = (zombies: Extract<GameEvent, { type: "zombie_card" }>["zombies"]) =>
      srcs(
        soundsFor({
          type: "zombie_card",
          reason: "arrival",
          playerId: null,
          place: "s0-1",
          card: "pair",
          danger: 1,
          zombies,
        }),
      );
    expect(card({})).toEqual([SOUNDS.nobody.src]);
    expect(card({ walker: 2 })).toEqual([SOUNDS.zombies.src]);
    expect(card({ colossus: 1 })).toEqual([SOUNDS.colossus.src]);
  });

  it("v�rias mordidas juntas soam uma vez, e o ataque espera a tela", () => {
    expect(burst(bite, bite, attack({}))).toEqual([SOUNDS.bite.src]);
  });

  it("a sirene da rodada cobre o aviso da vez", () => {
    expect(burst({ type: "round", round: 2 }, { type: "turn", playerId: "a" })).toEqual([
      SOUNDS.round.src,
    ]);
  });

  it("no fim s� se ouve a causa e o resultado, que espera o �nibus", () => {
    expect(
      burst(bite, { type: "fell", playerId: "a" }, { type: "over", result: "all_down" }),
    ).toEqual([SOUNDS.falls.src, SOUNDS.lose.src]);
    const won = burstSounds([
      { type: "departed", playerId: "a" },
      { type: "over", result: "won" },
    ]).flat();
    expect(srcs(won)).toEqual([SOUNDS.bus.src, SOUNDS.win.src]);
    expect(won[1]?.delay).toBe(2);
  });
});
