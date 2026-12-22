import { describe, expect, it } from "vitest";
import { playingPose } from "./art";
import type { HostView } from "./types";

type PoseView = Parameters<typeof playingPose>[0];

const turn: NonNullable<HostView["turn"]> = {
  playerId: "p-1",
  seq: 1,
  remainingMs: null,
  totalMs: null,
  tableValid: true,
  placedTileIds: [],
  movedTileIds: [],
  openingReady: null,
};
const base: PoseView = { absent: null, turn, lastAction: null };

describe("playingPose", () => {
  it("segue a última ação", () => {
    expect(playingPose(base, false)).toBe("acena");
    expect(playingPose({ ...base, lastAction: { type: "penalty", playerId: "p-1", drawn: 3 } }, false)).toBe("pilha");
    expect(playingPose({ ...base, lastAction: { type: "passed", playerId: "p-1" } }, false)).toBe("passa");
    expect(
      playingPose({ ...base, lastAction: { type: "played", playerId: "p-1", tiles: 3, opened: true } }, false),
    ).toBe("comemora");
  });

  it("ausente vence a pressa, e a pressa vence o rascunho", () => {
    const building = { ...base, turn: { ...turn, placedTileIds: ["r7a"] } };
    expect(playingPose(building, false)).toBe("constroi");
    expect(playingPose(building, true)).toBe("pressa");
    expect(playingPose({ ...building, absent: { playerId: "p-1", name: "Ana", inMs: 5000 } }, true)).toBe("dorme");
  });
});
