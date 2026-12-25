import { describe, expect, it } from "vitest";
import { BOARD_SPOTS, poseOf } from "./art";
import { seatHomes, standOf } from "./host-layout";
import type { Resolution } from "./types";

/** The board is 16:9: a height in % is this many % of the width. */
const RATIO = 9 / 16;
/** Name plate height, in % of the board height. */
const PLATE = 12;

describe("seatHomes", () => {
  for (const count of [2, 3, 4, 5, 6]) {
    const homes = seatHomes(count);

    it(`${count} seats: one home each, inside the board`, () => {
      expect(homes).toHaveLength(count);
      for (const h of homes) {
        expect(h.y - h.height).toBeGreaterThanOrEqual(0);
        expect(h.plateY + PLATE).toBeLessThanOrEqual(100);
        expect(h.plateX - h.plateWidth / 2).toBeGreaterThanOrEqual(0);
        expect(h.plateX + h.plateWidth / 2).toBeLessThanOrEqual(100);
      }
    });

    it(`${count} seats: nobody overlaps a neighbour nor the Olimpo`, () => {
      const olimpoHalf = (BOARD_SPOTS.olimpo.height * RATIO) / 2;
      for (const [i, a] of homes.entries()) {
        expect(Math.abs(a.plateX - BOARD_SPOTS.olimpo.x)).toBeGreaterThan(
          a.plateWidth / 2 + olimpoHalf,
        );
        for (const b of homes.slice(i + 1)) {
          if (a.left !== b.left) continue;
          const [up, down] = a.y < b.y ? [a, b] : [b, a];
          expect(down.y - down.height).toBeGreaterThanOrEqual(up.plateY + PLATE);
        }
      }
    });
  }
});

describe("standOf", () => {
  it("sends the miniature to the plinth it holds, and back home", () => {
    const [home] = seatHomes(4);
    if (!home) throw new Error("no home");
    expect(standOf(home, "olimpo")).toBe(BOARD_SPOTS.olimpo);
    expect(standOf(home, "santuario")).toBe(BOARD_SPOTS.santuario);
    expect(standOf(home, null)).toBe(home);
  });
});

describe("poseOf", () => {
  const seat = (playerId: string, alive = true) => ({ playerId, alive, removed: false });
  const resolution = (blocked: boolean): Resolution => ({
    seq: 1,
    playerId: "a",
    faces: [],
    smash: 1,
    fromSpot: false,
    fame: 0,
    healed: 0,
    energy: 0,
    hits: [{ targetId: "b", amount: 1, blocked, eliminated: false }],
  });

  it("the roller attacks, the target takes it, the others stand", () => {
    expect(poseOf(seat("a"), resolution(false))).toBe("ataca");
    expect(poseOf(seat("b"), resolution(false))).toBe("apanha");
    expect(poseOf(seat("c"), resolution(false))).toBeNull();
    expect(poseOf(seat("a"), null)).toBeNull();
  });

  it("a blocked blow does not hurt, and whoever is out stays down", () => {
    expect(poseOf(seat("b"), resolution(true))).toBeNull();
    expect(poseOf(seat("b", false), null)).toBe("derrotada");
  });
});
