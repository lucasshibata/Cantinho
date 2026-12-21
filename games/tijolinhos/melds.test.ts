import { describe, expect, it } from "vitest";
import { MELD_REASONS, analyzeMeld, arrangeMeld, isValidMeld } from "./melds";
import { ALL_TILES, newPool, rackPoints, sortByColor, sortByNumber, tileById } from "./tiles";

describe("tiles", () => {
  it("has 106 unique tiles: 13 x 4 colors x 2 copies + 2 jokers", () => {
    expect(ALL_TILES).toHaveLength(106);
    expect(new Set(ALL_TILES.map((t) => t.id)).size).toBe(106);
    expect(ALL_TILES.filter((t) => t.kind === "joker")).toHaveLength(2);
  });

  it("shuffles every tile exactly once", () => {
    let seed = 1;
    const pool = newPool(() => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646);
    expect(new Set(pool).size).toBe(106);
  });

  it("counts rack points with joker = 30", () => {
    expect(rackPoints(["r7a", "b13b", "j1"])).toBe(50);
  });

  it("sorts racks by color and by number, jokers last", () => {
    expect(sortByColor(["j1", "b2a", "r9a", "r3b"])).toEqual(["r3b", "r9a", "b2a", "j1"]);
    expect(sortByNumber(["j1", "b2a", "r9a", "r2b"])).toEqual(["r2b", "b2a", "r9a", "j1"]);
  });

  it("decodes ids", () => {
    expect(tileById("k13a")).toEqual({ id: "k13a", kind: "number", value: 13, color: "black" });
  });
});

describe("analyzeMeld: groups", () => {
  it("accepts 3 or 4 different colors of one number", () => {
    expect(analyzeMeld(["r7a", "b7a", "k7a"])).toMatchObject({ valid: true, kind: "group", points: 21 });
    expect(isValidMeld(["r7a", "b7a", "k7a", "y7b"])).toBe(true);
  });

  it("refuses a repeated color", () => {
    expect(analyzeMeld(["r7a", "r7b", "b7a"]).reason).toBe(MELD_REASONS.repeatedColor);
  });

  it("refuses fewer than 3 tiles", () => {
    expect(analyzeMeld(["r7a", "b7a"]).reason).toBe(MELD_REASONS.tooShort);
  });

  it("refuses more than 4 tiles", () => {
    expect(analyzeMeld(["r7a", "b7a", "k7a", "y7a", "j1"]).reason).toBe(MELD_REASONS.groupTooBig);
  });

  it("lets a joker stand for any missing color", () => {
    const a = analyzeMeld(["r7a", "b7a", "j1"]);
    expect(a).toMatchObject({ valid: true, kind: "group", points: 21 });
    expect(a.jokers).toEqual([{ tileId: "j1", value: 7, colors: ["yellow", "black"] }]);
  });

  it("reads one number plus jokers as a group", () => {
    const a = analyzeMeld(["r5a", "j1", "j2"]);
    expect(a).toMatchObject({ valid: true, kind: "group", points: 15 });
  });
});

describe("analyzeMeld: runs", () => {
  it("accepts consecutive numbers of one color", () => {
    expect(analyzeMeld(["b3a", "b4a", "b5a", "b6b"])).toMatchObject({ valid: true, kind: "run", points: 18 });
  });

  it("accepts the limits 1 and 13 and a full 13-tile run", () => {
    expect(isValidMeld(["r1a", "r2a", "r3a"])).toBe(true);
    expect(isValidMeld(["r11a", "r12a", "r13a"])).toBe(true);
    const full = Array.from({ length: 13 }, (_, i) => `k${i + 1}a`);
    expect(analyzeMeld(full)).toMatchObject({ valid: true, points: 91 });
  });

  it("never wraps around 13 -> 1", () => {
    expect(isValidMeld(["r12a", "r13a", "r1a"])).toBe(false);
  });

  it("refuses mixed colors, gaps and out-of-order tiles", () => {
    expect(analyzeMeld(["r3a", "b4a", "r5a"]).reason).toBe(MELD_REASONS.mixed);
    expect(analyzeMeld(["r3a", "r4a", "r6a"]).reason).toBe(MELD_REASONS.gap);
    expect(analyzeMeld(["r5a", "r4a", "r3a"]).valid).toBe(false);
  });

  it("deduces joker values from their position", () => {
    const a = analyzeMeld(["r4a", "j1", "r6a"]);
    expect(a).toMatchObject({ valid: true, kind: "run", points: 15 });
    expect(a.jokers).toEqual([{ tileId: "j1", value: 5, colors: ["red"] }]);
    expect(analyzeMeld(["j1", "r4a", "r5a"]).points).toBe(12);
  });

  it("refuses jokers pushed past 13 or before 1", () => {
    expect(analyzeMeld(["r12a", "r13a", "j1"]).reason).toBe(MELD_REASONS.pastTop);
    expect(analyzeMeld(["j1", "r1a", "r2a"]).reason).toBe(MELD_REASONS.belowOne);
  });
});

describe("arrangeMeld", () => {
  it("keeps valid melds as they are", () => {
    expect(arrangeMeld(["j1", "r4a", "r5a"])).toEqual(["j1", "r4a", "r5a"]);
  });

  it("sorts runs and fills gaps with jokers", () => {
    expect(arrangeMeld(["r6a", "r4a", "r5a"])).toEqual(["r4a", "r5a", "r6a"]);
    expect(arrangeMeld(["r7a", "j1", "r5a"])).toEqual(["r5a", "j1", "r7a"]);
  });

  it("puts spare jokers at the end, or in front when they were in front", () => {
    expect(arrangeMeld(["r5a", "r4a", "j1"])).toEqual(["r4a", "r5a", "j1"]);
    expect(arrangeMeld(["j1", "r5a", "r4a"])).toEqual(["j1", "r4a", "r5a"]);
    expect(arrangeMeld(["r13a", "j1", "r12a"])).toEqual(["j1", "r12a", "r13a"]);
  });

  it("orders groups by color with jokers last", () => {
    expect(arrangeMeld(["k7a", "j1", "r7a"])).toEqual(["r7a", "k7a", "j1"]);
  });

  it("returns impossible melds untouched", () => {
    expect(arrangeMeld(["r3a", "r7a", "j1"])).toEqual(["r3a", "r7a", "j1"]);
    expect(arrangeMeld(["r3a", "b4a"])).toEqual(["r3a", "b4a"]);
  });
});
