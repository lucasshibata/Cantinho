import { describe, expect, it } from "vitest";
import { SOUNDS, SOUND_URLS, landedSound, soundsFor } from "./sounds";
import type { Production } from "./types";

const files = Object.keys(
  (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
    "../../apps/web/public/ventania/sons/*.mp3",
  ),
).map((path) => path.replace("../../apps/web/public", ""));

const produced: Production = {
  isleId: "i0-0",
  cloudId: "c0",
  playerId: "a",
  resource: "cloth",
  amount: 1,
};

describe("sons do Ventania", () => {
  it("cada som tem um arquivo próprio, e nenhum arquivo sobra", () => {
    expect([...SOUND_URLS].sort()).toEqual([...files].sort());
  });

  it("a preparação toca o posto e depois a ponte, e a primeira vez espera os dois", () => {
    const placed = soundsFor({ type: "placed", playerId: "a" }, 0);
    expect(placed.clips.map((c) => c.src)).toEqual([SOUNDS.outpost.src, SOUNDS.bridge.src]);
    const [turn] = soundsFor({ type: "phase", phase: "roll" }, placed.hold).clips;
    expect(turn).toEqual({ ...SOUNDS.turn, delay: placed.hold });
  });

  it("a vitória espera o som da jogada que venceu", () => {
    const { hold } = soundsFor({ type: "built", playerId: "a", kind: "order" }, 0);
    expect(hold).toBeGreaterThan(0);
    expect(soundsFor({ type: "phase", phase: "final" }, hold).clips).toEqual([
      { ...SOUNDS.win, delay: hold },
    ]);
  });

  it("o Guardião só soa roubo quando rouba", () => {
    expect(soundsFor({ type: "guardian_moved", stole: false }, 0).clips).toHaveLength(1);
    expect(soundsFor({ type: "guardian_moved", stole: true }, 0).clips[1]?.src).toBe(
      SOUNDS.steal.src,
    );
  });

  it("a rolagem não entrega o resultado antes de os dados pousarem", () => {
    expect(soundsFor({ type: "rolled", total: 7 }, 0)).toEqual(
      soundsFor({ type: "rolled", total: 8 }, 0),
    );
    expect(landedSound({ dice: [3, 4], production: [] })).toBe(SOUNDS.guardianWakes);
    expect(landedSound({ dice: [3, 5], production: [produced] })).toBe(SOUNDS.harvest);
    expect(landedSound({ dice: [3, 5], production: [] })).toBeNull();
    expect(landedSound({ dice: null, production: [] })).toBeNull();
  });
});
