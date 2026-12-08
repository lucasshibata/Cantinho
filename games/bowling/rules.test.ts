import { describe, expect, it } from "vitest";
import { seededRandom } from "@party-games/game-sdk/testing";
import {
  PIN_POSITIONS,
  frameMarks,
  frameTotals,
  parseInput,
  progress,
  simulateRoll,
  totalScore,
} from "./rules";

const allUp = Array.from({ length: 10 }, () => true);
const repeat = (value: number, times: number): number[] =>
  Array.from({ length: times }, () => value);

describe("parseInput", () => {
  it("clamps aim, power and spin", () => {
    expect(parseInput({ type: "aim", x: 5 })).toEqual({ type: "aim", x: 0.85 });
    expect(parseInput({ type: "throw", aim: -9, power: 3, spin: -4 })).toEqual({
      type: "throw",
      aim: -0.85,
      power: 1,
      spin: -1,
    });
  });

  it("rejects malformed inputs", () => {
    expect(parseInput({ type: "aim", x: "left" })).toBeNull();
    expect(parseInput({ type: "throw", aim: 0, power: NaN, spin: 0 })).toBeNull();
    expect(parseInput({ type: "throw", aim: 0, power: 0.5 })).toBeNull();
    expect(parseInput({ type: "kick" })).toBeNull();
    expect(parseInput(null)).toBeNull();
  });
});

describe("pin layout", () => {
  it("has 10 pins in rows of 1, 2, 3 and 4", () => {
    expect(PIN_POSITIONS).toHaveLength(10);
    expect(PIN_POSITIONS[0]).toEqual({ x: 0, z: 0 });
    expect(PIN_POSITIONS.filter((p) => p.z === 0)).toHaveLength(1);
  });
});

describe("simulateRoll", () => {
  it("knocks nothing down in the gutter", () => {
    const outcome = simulateRoll(allUp, { aim: 0.85, power: 1, spin: 1 }, seededRandom(1));
    expect(outcome.gutter).toBe(true);
    expect(outcome.knocked).toEqual([]);
  });

  it("never knocks down a pin that was already down", () => {
    const standing = allUp.map((_, i) => i >= 5);
    const outcome = simulateRoll(standing, { aim: 0.1, power: 1, spin: 0 }, seededRandom(2));
    expect(outcome.knocked.every((i) => i >= 5)).toBe(true);
  });

  it("is deterministic for the same seed", () => {
    const params = { aim: 0.1, power: 0.8, spin: 0.2 };
    expect(simulateRoll(allUp, params, seededRandom(7))).toEqual(
      simulateRoll(allUp, params, seededRandom(7)),
    );
  });

  it("knocks more pins with a good, strong throw than with a weak one", () => {
    const average = (power: number): number => {
      const random = seededRandom(42);
      let total = 0;
      for (let i = 0; i < 300; i++) {
        total += simulateRoll(allUp, { aim: 0.12, power, spin: 0 }, random).knocked.length;
      }
      return total / 300;
    };
    expect(average(1)).toBeGreaterThan(8);
    expect(average(0.1)).toBeLessThan(average(1) - 2);
  });

  it("leaves pins up when the ball goes far off center", () => {
    const random = seededRandom(3);
    const outcome = simulateRoll(allUp, { aim: -0.8, power: 1, spin: 0 }, random);
    expect(outcome.knocked.length).toBeLessThan(10);
  });

  it("lets spin bring a ball from the edge into the pocket", () => {
    const outcome = simulateRoll(allUp, { aim: -0.7, power: 1, spin: 0.8 }, seededRandom(5));
    expect(outcome.gutter).toBe(false);
    expect(Math.abs(outcome.entryX)).toBeLessThan(0.3);
  });
});

describe("progress", () => {
  it("starts fresh on frame 1", () => {
    expect(progress([])).toEqual({ done: false, frame: 0, ball: 0, fresh: true });
  });

  it("moves to the second ball after an open first one", () => {
    expect(progress([3])).toEqual({ done: false, frame: 0, ball: 1, fresh: false });
  });

  it("skips the second ball after a strike", () => {
    expect(progress([10])).toEqual({ done: false, frame: 1, ball: 0, fresh: true });
  });

  it("handles the tenth frame", () => {
    const nine = repeat(0, 18);
    expect(progress([...nine, 10])).toMatchObject({ frame: 9, ball: 1, fresh: true });
    expect(progress([...nine, 10, 4])).toMatchObject({ frame: 9, ball: 2, fresh: false });
    expect(progress([...nine, 10, 10])).toMatchObject({ frame: 9, ball: 2, fresh: true });
    expect(progress([...nine, 6, 4])).toMatchObject({ frame: 9, ball: 2, fresh: true });
    expect(progress([...nine, 3, 4]).done).toBe(true);
    expect(progress([...nine, 6, 4, 7]).done).toBe(true);
    expect(progress([...nine, 10, 10, 10]).done).toBe(true);
  });
});

describe("scoring", () => {
  it("scores a perfect game as 300", () => {
    const rolls = repeat(10, 12);
    expect(totalScore(rolls)).toBe(300);
    expect(frameTotals(rolls)).toEqual([30, 60, 90, 120, 150, 180, 210, 240, 270, 300]);
  });

  it("scores a gutter game as 0", () => {
    expect(totalScore(repeat(0, 20))).toBe(0);
  });

  it("scores all spares with 5s as 150", () => {
    expect(totalScore(repeat(5, 21))).toBe(150);
  });

  it("adds the next roll after a spare and the next two after a strike", () => {
    expect(frameTotals([7, 3, 4, 2])).toEqual([
      14,
      20,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
    expect(frameTotals([10, 3, 4])).toEqual([
      17,
      24,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it("keeps a frame pending until its bonus rolls are known", () => {
    expect(frameTotals([10])[0]).toBeNull();
    expect(frameTotals([10, 5])[0]).toBeNull();
    expect(frameTotals([7, 3])[0]).toBeNull();
    expect(totalScore([10])).toBe(0);
  });

  it("matches a known game", () => {
    const rolls = [10, 7, 3, 9, 0, 10, 0, 8, 8, 2, 0, 6, 10, 10, 10, 8, 1];
    expect(totalScore(rolls)).toBe(167);
  });
});

describe("frameMarks", () => {
  it("shows strikes, spares and misses", () => {
    const marks = frameMarks([10, 7, 3, 9, 0]);
    expect(marks[0]).toEqual(["", "X"]);
    expect(marks[1]).toEqual(["7", "/"]);
    expect(marks[2]).toEqual(["9", "-"]);
    expect(marks[3]).toEqual([]);
  });

  it("shows up to three marks in the tenth frame", () => {
    expect(frameMarks([...repeat(0, 18), 10, 10, 10])[9]).toEqual(["X", "X", "X"]);
    expect(frameMarks([...repeat(0, 18), 6, 4, 7])[9]).toEqual(["6", "/", "7"]);
    expect(frameMarks([...repeat(0, 18), 10, 3, 7])[9]).toEqual(["X", "3", "/"]);
  });
});
