import { describe, expect, it } from "vitest";
import { ALL_ART, ART, burstFor, poseFor } from "./art";
import { PLANET, PORTAL } from "./board";
import type { MoveOption, Outcome } from "./types";

/** Files that exist, as the site serves them. */
const files = new Set(
  Object.keys(
    (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob("../../apps/web/public/rota-estelar/*.webp"),
  ).map((path) => path.replace("../../apps/web/public", "")),
);

const outcome = (move: Partial<MoveOption> | null, extra: Partial<Outcome> = {}): Outcome => ({
  seq: 1,
  playerId: "a",
  die: 3,
  kind: move ? "move" : "stuck",
  move: move && { ship: 0, from: 1, to: 4, captured: [], ...move },
  extra: false,
  finished: false,
  ...extra,
});

describe("arte", () => {
  it("todos os arquivos existem e nenhum sobra", () => {
    expect(ALL_ART.filter((src) => !files.has(src))).toEqual([]);
    expect([...files].filter((f) => !ALL_ART.includes(f))).toEqual(["/rota-estelar/hub-icon.webp"]);
  });
  it("a lontra reage ao resultado, só depois de a nave pousar", () => {
    const pose = (o: Outcome, landed = true) => poseFor({ phase: "show", outcome: o }, landed, false);
    const capture = outcome({ captured: [{ playerId: "b", ship: 0, from: 3 }] });
    expect(pose(capture, false)).toBe("dado");
    expect(pose(capture)).toBe("susto");
    expect(pose(outcome(null))).toBe("triste");
    expect(pose(outcome(null, { kind: "third_six" }))).toBe("tonta");
    expect(pose(outcome({ to: PORTAL }))).toBe("comemora");
    expect(poseFor({ phase: "roll", outcome: null }, true, true)).toBe("dorme");
  });
  it("efeito certo em cada pouso", () => {
    expect(burstFor(outcome({}))).toBeNull();
    expect(burstFor(outcome({ from: PLANET, to: 0 }))).toBe(ART.smoke);
    expect(burstFor(outcome({ to: PORTAL }))).toBe(ART.flash);
  });
});
