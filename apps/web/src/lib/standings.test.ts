import type { PublicPlayer } from "@party-games/protocol";
import { describe, expect, it } from "vitest";
import { buildStandings } from "./standings";

const player = (id: string, score: number, isBot = false): PublicPlayer => ({
  id,
  name: id,
  avatar: "🐶",
  color: "#fff",
  connected: true,
  score,
  isVip: false,
  isBot,
});

describe("buildStandings", () => {
  it("orders by points and shares the rank on ties", () => {
    const rows = buildStandings([player("a", 60), player("b", 100), player("c", 100)]);
    expect(rows.map((r) => [r.player.id, r.rank])).toEqual([["b", 1], ["c", 1], ["a", 3]]);
  });

  it("leaves out bots without points", () => {
    const rows = buildStandings([player("a", 0), player("x", 0, true), player("y", 10, true)]);
    expect(rows.map((r) => r.player.id)).toEqual(["y", "a"]);
  });
});
