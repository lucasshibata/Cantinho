import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { faceTurn, simulateThrow, type ThrowOptions } from "./throw";

function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sides of the box in the order of the faces. */
const SIDES = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const;

const SCREENS: Record<string, Omit<ThrowOptions, "random">> = {
  "TV, 7 dados": { count: 7, halfW: 6.4, halfH: 3.6, target: { x: 0, y: -1.5 } },
  "TV, 2 dados no canto": { count: 2, halfW: 6.4, halfH: 3.6, target: { x: -5, y: 0.5 } },
  "destino colado na borda de baixo": {
    count: 1,
    halfW: 5.3,
    halfH: 3.3,
    target: { x: 0, y: -2.3 },
  },
  "celular em pé, 2 dados": { count: 2, halfW: 2.5, halfH: 4.4, target: { x: 0, y: 1 } },
  "celular deitado, 6 dados": { count: 6, halfW: 5, halfH: 2.5, target: { x: 0, y: 0 } },
};

describe.each(Object.entries(SCREENS))("lançamento: %s", (_, screen) => {
  const throws = Array.from({ length: 60 }, (_, seed) =>
    simulateThrow({ ...screen, random: seeded(seed + 1) }),
  );

  it("sempre para, com os dados deitados e dentro da tela", () => {
    for (const { frames, settled } of throws) {
      expect(settled).toBe(true);
      for (const { position } of frames.at(-1) ?? []) {
        expect(Math.abs(position.x)).toBeLessThan(screen.halfW);
        expect(Math.abs(position.y)).toBeLessThan(screen.halfH);
        expect(position.z).toBeCloseTo(0.5, 1);
      }
    }
  });

  it("termina na face pedida, com o desenho em pé", () => {
    for (const { frames } of throws) {
      for (const { rotation } of frames.at(-1) ?? []) {
        SIDES.forEach((side, face) => {
          const end = rotation.clone().multiply(faceTurn(rotation, face));
          expect(new Vector3(...side).applyQuaternion(end).z).toBeGreaterThan(0.99);
        });
      }
    }
  });

  it("começa com um dado já entrando na tela", () => {
    for (const { frames } of throws) {
      const soon = frames[Math.floor(frames.length * 0.15)] ?? [];
      expect(Math.max(...soon.map((d) => d.position.y))).toBeGreaterThan(-screen.halfH);
    }
  });

  it("dura parecido com o tempo mostrado na tela", () => {
    const lengths = throws.map((t) => t.frames.length).sort((a, b) => a - b);
    const median = lengths[lengths.length >> 1] ?? 0;
    expect(median).toBeGreaterThan(40);
    expect(median).toBeLessThan(110);
  });
});
