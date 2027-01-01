import { describe, expect, it } from "vitest";
import { ALL_ART, finalPose, poseFor } from "./art";

/** Files that exist, as the site serves them: the art of the game and the one shared by the card games. */
const found = (import.meta as unknown as { glob(patterns: string[]): Record<string, unknown> }).glob([
  "../../apps/web/public/truco/**/*.webp",
  "../../apps/web/public/baralho/*.webp",
]);
const files = Object.keys(found).map((path) => path.replace("../../apps/web/public", ""));
/** The lobby loads the icon; the rest belongs to the other card game. */
const ELSEWHERE = ["/truco/hub-icon.webp", "/baralho/verso-poker.webp", "/baralho/as-ouros-azul.webp", "/baralho/as-paus-verde.webp"];

describe("arte", () => {
  it("todos os arquivos existem e nenhum sobra", () => {
    expect(ALL_ART.filter((src) => !files.includes(src))).toEqual([]);
    expect(files.filter((f) => !ALL_ART.includes(f)).sort()).toEqual([...ELSEWHERE].sort());
  });
  it("o galo segue o que aconteceu", () => {
    const view = { phase: "playing", paused: false, absent: null, pending: null, result: null } as const;
    const played = (manilha: number | null) => ({ seq: 1, event: { type: "played", playerId: "a", card: null, manilha } }) as const;
    const result = (reason: "run" | "tricks" | "all_tied") => ({ hand: 1, reason, winnerTeam: null, points: 0 });
    expect(poseFor({ ...view, log: [] })).toBe("acena");
    expect(poseFor({ ...view, log: [played(null)] })).toBe("blefa");
    expect(poseFor({ ...view, log: [played(4), { seq: 2, event: { type: "timeout", playerId: "a" } }] })).toBe("bate");
    expect(poseFor({ ...view, log: [], phase: "hand_end", result: result("run") })).toBe("corre");
    expect(poseFor({ ...view, log: [], phase: "hand_end", result: result("tricks") })).toBe("ri");
    expect(poseFor({ ...view, log: [], paused: true })).toBe("dorme");
    expect([true, false, null].map(finalPose)).toEqual(["campeao", "triste", "campeao"]);
  });
});
