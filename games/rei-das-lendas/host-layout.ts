/**
 * Where everything stands on the TV board (`tabuleiro.webp`, 16:9). Pure numbers, in % of the
 * board: `x` is the center and `y` the ground line (the feet of the miniature).
 */
import { BOARD_SPOTS } from "./art";
import type { SpotId } from "./types";

export interface Stand {
  x: number;
  y: number;
  /** Height of the miniature, in % of the board height. */
  height: number;
}

export interface Home extends Stand {
  /** The seat is on the left half: its miniature looks right, to the Olimpo. */
  left: boolean;
  /** Center, top and width of the name plate (the miniature stands a bit closer to the Olimpo). */
  plateX: number;
  plateY: number;
  plateWidth: number;
}

type Slot = "topLeft" | "midLeft" | "bottomLeft" | "topRight" | "midRight" | "bottomRight";

/** Clockwise from the bottom left, so the turn goes around the Olimpo. */
const SLOTS_BY_COUNT: Record<number, readonly Slot[]> = {
  1: ["midLeft"],
  2: ["midLeft", "midRight"],
  3: ["midLeft", "topRight", "bottomRight"],
  4: ["bottomLeft", "topLeft", "topRight", "bottomRight"],
  5: ["bottomLeft", "midLeft", "topLeft", "topRight", "bottomRight"],
  6: ["bottomLeft", "midLeft", "topLeft", "topRight", "midRight", "bottomRight"],
};

/** From the feet to the plate: the front of the round stand shows in between. */
const PLATE_DROP = { roomy: 4, tight: 3 };

/** Distance of the plate center from the nearest side, and the ground line of each row. */
const ROOMY = { edge: { top: 14, mid: 13, bottom: 12 }, y: { top: 27, mid: 53, bottom: 81 } };
const TIGHT = { edge: { top: 17, mid: 10, bottom: 11 }, y: { top: 18, mid: 51, bottom: 84 } };

/** Homes of the seats around the Olimpo, in seat order. */
export function seatHomes(count: number): Home[] {
  const slots = SLOTS_BY_COUNT[Math.max(1, Math.min(6, count))] ?? [];
  const tight = count > 4;
  const table = tight ? TIGHT : ROOMY;
  const plateWidth = tight ? 18 : 21;
  return slots.map((slot) => {
    const left = slot.endsWith("Left");
    const row = slot.startsWith("top") ? "top" : slot.startsWith("mid") ? "mid" : "bottom";
    const edge = table.edge[row];
    const plateX = left ? edge : 100 - edge;
    return {
      x: plateX + (left ? 2.5 : -2.5),
      y: table.y[row],
      height: tight ? 18 : 26,
      left,
      plateX,
      plateY: table.y[row] + (tight ? PLATE_DROP.tight : PLATE_DROP.roomy),
      plateWidth,
    };
  });
}

/** Where the miniature is now: on its plinth, or at home. */
export function standOf(home: Home, spot: SpotId | null): Stand {
  return spot ? BOARD_SPOTS[spot] : home;
}
