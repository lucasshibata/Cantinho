import { describe, expect, it } from "vitest";
import {
  ARENA_H,
  ARENA_W,
  SEAT_ORBIT,
  angleOfSeat,
  betSpot,
  dealOrder,
  seatAngles,
  spotAt,
} from "./host-layout";

describe("poker table layout", () => {
  it("spreads the occupied seats evenly, clockwise from the bottom", () => {
    expect([...seatAngles([6, 0, 3])]).toEqual([
      [0, 90],
      [3, 210],
      [6, 330],
    ]);
    expect([...seatAngles([2, 5]).values()]).toEqual([90, 270]);
  });

  it("keeps every seat box of a full table inside the arena and apart", () => {
    const spots = [...seatAngles([0, 1, 2, 3, 4, 5, 6, 7, 8]).values()].map((a) =>
      spotAt(a, SEAT_ORBIT),
    );
    for (const [i, a] of spots.entries()) {
      // Seat box: 16em x 10em.
      expect(a.x - 8).toBeGreaterThanOrEqual(0);
      expect(a.x + 8).toBeLessThanOrEqual(ARENA_W);
      expect(a.y - 5).toBeGreaterThanOrEqual(3);
      expect(a.y + 5).toBeLessThanOrEqual(ARENA_H);
      for (const b of spots.slice(i + 1))
        expect(Math.abs(a.x - b.x) >= 16 || Math.abs(a.y - b.y) >= 10).toBe(true);
    }
  });

  it("keeps the chips of a bet out of the seat and on the way to the center", () => {
    for (const angle of seatAngles([0, 1, 2, 3, 4, 5, 6, 7, 8]).values()) {
      const seat = spotAt(angle, SEAT_ORBIT);
      const bet = betSpot(seat);
      expect(Math.abs(bet.x - seat.x) >= 11.7 || Math.abs(bet.y - seat.y) >= 6).toBe(true);
    }
  });

  it("puts an empty seat between its neighbours (dead button)", () => {
    const angles = seatAngles([1, 4, 7]);
    expect(angleOfSeat(4, angles)).toBe(210);
    expect(angleOfSeat(5, angles)).toBe(270);
    expect(angleOfSeat(0, angles)).toBe(30);
    expect(angleOfSeat(8, angles)).toBe(30);
    expect(angleOfSeat(3, seatAngles([]))).toBeNull();
    expect(angleOfSeat(0, seatAngles([5]))).toBe(270);
  });

  it("deals from the left of the button", () => {
    expect(dealOrder([0, 2, 5, 8], 2)).toEqual([5, 8, 0, 2]);
    expect(dealOrder([0, 2], null)).toEqual([0, 2]);
  });
});
