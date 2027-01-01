import { describe, expect, it } from "vitest";
import { ALL_ART, chipArt, potArt, poseFor } from "./art";

/** Files that exist, as the site serves them: the art of the game and the one shared by the card games. */
const found = (import.meta as unknown as { glob(patterns: string[]): Record<string, unknown> }).glob([
  "../../apps/web/public/poker/**/*.webp",
  "../../apps/web/public/baralho/*.webp",
]);
const files = Object.keys(found).map((path) => path.replace("../../apps/web/public", ""));
/** The lobby loads the icon; the rest belongs to the other card game. */
const ELSEWHERE = ["/poker/hub-icon.webp", "/baralho/verso-truco.webp", "/baralho/as-ouros.webp", "/baralho/as-paus.webp"];

describe("arte", () => {
  it("todos os arquivos existem e nenhum sobra", () => {
    expect(ALL_ART.filter((src) => !files.includes(src))).toEqual([]);
    expect(files.filter((f) => !ALL_ART.includes(f)).sort()).toEqual([...ELSEWHERE].sort());
  });
  it("a ficha e o monte crescem com a aposta", () => {
    expect([5, 20, 100, 300, 1000].map((n) => chipArt(n, 10))).toEqual(["branca", "vermelha", "azul", "verde", "preta"].map((f) => `/poker/fichas/${f}.webp`));
    expect([15, 100, 400].map((n) => potArt(n, 10))).toEqual(["pilha", "pilhas", "monte"].map((f) => `/poker/fichas/${f}.webp`));
  });
  it("a coruja segue o que aconteceu", () => {
    const view = { phase: "hand", paused: null, runout: false, result: null, log: [] } as const;
    const action = (kind: "fold" | "all_in") =>
      ({ seq: 1, event: { type: "action", playerId: "a", action: kind, amount: 0, to: 0, timeout: false } }) as const;
    expect(poseFor({ ...view, log: [] })).toBe("pensa");
    expect(poseFor({ ...view, log: [action("fold"), action("all_in"), { seq: 3, event: { type: "resumed" } }] })).toBe("all-in");
    expect(poseFor({ ...view, log: [], runout: true })).toBe("susto");
    expect(poseFor({ ...view, log: [], paused: "tv", runout: true })).toBe("dorme");
    expect(poseFor({ ...view, log: [], phase: "final" })).toBe("campea");
  });
});
