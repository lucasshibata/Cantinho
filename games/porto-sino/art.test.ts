import { describe, expect, it } from "vitest";
import { ACTION_ART, ALL_ART, cardFrontArt, emblemArt, eventArt, portraitArt, poseFor } from "./art";
import { ACTION_KINDS, CHARACTERS, type HostView } from "./types";

/** Files that exist, as the site serves them. */
const found = (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob(
  "../../apps/web/public/porto-sino/**/*.webp",
);
const files = Object.keys(found).map((path) => path.replace("../../apps/web/public", ""));

describe("arte", () => {
  it("todos os arquivos existem, sem repetir, e nenhum sobra", () => {
    expect(ALL_ART.filter((src) => !files.includes(src))).toEqual([]);
    // The lobby loads the icon.
    expect(files.filter((f) => !ALL_ART.includes(f))).toEqual(["/porto-sino/hub-icon.webp"]);
    expect(new Set(ALL_ART).size).toBe(ALL_ART.length);
  });
  it("cada personagem e cada ação têm as suas imagens", () => {
    const used = [...CHARACTERS.flatMap((c) => [cardFrontArt(c), portraitArt(c), emblemArt(c)]), ...ACTION_KINDS.map((k) => ACTION_ART[k])];
    expect(used.filter((src) => !files.includes(src))).toEqual([]);
  });
  it("as moedas crescem com o ganho", () => {
    const gained = (coins: number) => eventArt({ type: "gained", playerId: "a", coins, kind: "tax" });
    expect([1, 2, 3].map(gained)).toEqual(["moeda", "moedas", "monte"].map((f) => `/porto-sino/objetos/${f}.webp`));
  });
  it("o caranguejo segue a partida e não entrega o suspense", () => {
    const base: Parameters<typeof poseFor>[0] = { phase: "turn", paused: null, reveal: null, action: null, window: null, log: [] };
    const reveal = (honest: boolean | null): HostView["reveal"] => ({
      claimantId: "a", challengerId: "b", character: "spy", ofBlock: false, honest,
    });
    expect(poseFor(base)).toBe("toca-sino");
    expect([null, true, false].map((h) => poseFor({ ...base, phase: "reveal", reveal: reveal(h) }))).toEqual(["acusa", "susto", "ri"]);
    expect(poseFor({ ...base, phase: "final" })).toBe("campeao");
    expect(poseFor({ ...base, paused: "tv" })).toBe("triste");
    const log: HostView["log"] = [
      { seq: 1, event: { type: "lost", playerId: "a", character: "spy", reason: "coup" } },
      { seq: 2, event: { type: "eliminated", playerId: "a", place: 2 } },
    ];
    expect(poseFor({ ...base, phase: "show", log })).toBe("triste");
  });
});
