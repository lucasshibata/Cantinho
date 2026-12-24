import type { PublicPlayer } from "@party-games/protocol";
import { describe, expect, it } from "vitest";
import { tutorialStatus } from "./tutorial-status";

const player = (id: string, connected = true): PublicPlayer => ({
  id,
  name: id,
  avatar: "🐶",
  color: "#fff",
  connected,
  score: 0,
  isVip: false,
  isBot: false,
});

describe("tutorialStatus", () => {
  it("waits only for connected players with a seat", () => {
    const status = tutorialStatus(
      { gameId: "g", playerIds: ["a", "b", "c"], readyIds: ["a"], startsInMs: null },
      [player("a"), player("b"), player("c", false), player("d")],
    );
    expect(status.seated.map((p) => p.id)).toEqual(["a", "b", "c"]);
    expect(status.missing.map((p) => p.id)).toEqual(["b"]);
  });
});
