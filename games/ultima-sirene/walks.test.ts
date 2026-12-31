import { describe, expect, it } from "vitest";
import { HORDE_STEP_MS, WALK_MS } from "./constants";
import type { LogEntry } from "./types";
import { playerWalks, zombieWalks } from "./walks";

const moved = (seq: number, ids: number[], from: "s1-2" | "s2-2", to: "s2-2" | "s3-2"): LogEntry => ({
  seq,
  type: "zombies_moved",
  kind: "sniffer",
  count: ids.length,
  ids,
  from,
  to,
});

describe("walks", () => {
  it("joins the steps of each zombie, and the zombies that take the same way", () => {
    // 3 was already halfway: it is not mistaken for the ones that came through there.
    expect(zombieWalks([moved(1, [3, 1, 2], "s2-2", "s3-2"), moved(2, [4], "s1-2", "s2-2")])).toEqual([
      { kind: "sniffer", ids: [3, 1, 2], path: ["s2-2", "s3-2"] },
      { kind: "sniffer", ids: [4], path: ["s1-2", "s2-2"] },
    ]);
    expect(zombieWalks([moved(1, [1, 2], "s1-2", "s2-2"), moved(2, [1, 2], "s2-2", "s3-2")])).toEqual([
      { kind: "sniffer", ids: [1, 2], path: ["s1-2", "s2-2", "s3-2"] },
    ]);
  });

  it("joins the steps of a player", () => {
    const events: LogEntry[] = [
      { seq: 1, type: "moved", playerId: "a", from: "s1-2", to: "s2-2" },
      { seq: 2, type: "moved", playerId: "a", from: "s2-2", to: "s3-2" },
    ];
    expect(playerWalks(events)).toEqual([{ playerId: "a", path: ["s1-2", "s2-2", "s3-2"] }]);
  });

  it("ends before the step of the horde does", () => {
    expect(WALK_MS.zombies).toBeLessThan(HORDE_STEP_MS.move);
  });
});
