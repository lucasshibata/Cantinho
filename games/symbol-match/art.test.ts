import { describe, expect, it } from "vitest";
import { hostPose, leaderId } from "./art";
import type { HostView } from "./types";

const player = (playerId: string, cardsLeft: number, lockedOut = false) => ({
  playerId,
  cardsLeft,
  lockedOut,
});
const base: Pick<HostView, "phase" | "players" | "lastMatch"> = {
  phase: "playing",
  players: [player("a", 5), player("b", 5)],
  lastMatch: null,
};

describe("hostPose", () => {
  it("segue o jogo", () => {
    expect(hostPose({ ...base, phase: "ready" }, false)).toBe("acena");
    expect(hostPose(base, false)).toBe("procura");
    expect(hostPose(base, true)).toBe("comemora");
    expect(hostPose({ ...base, players: [player("a", 1), player("b", 5)] }, false)).toBe("tensa");
    expect(hostPose({ ...base, phase: "final" }, true)).toBe("campea");
  });

  it("o erro vence o acerto", () => {
    expect(hostPose({ ...base, players: [player("a", 5, true), player("b", 5)] }, true)).toBe(
      "tonta",
    );
  });
});

describe("leaderId", () => {
  it("coroa só quem está sozinho na frente", () => {
    expect(leaderId(base.players)).toBeNull();
    expect(leaderId([player("a", 4), player("b", 5)])).toBe("a");
    expect(leaderId([])).toBeNull();
  });
});
