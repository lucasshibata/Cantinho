/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known seats */
import { describe, expect, it } from "vitest";
import { pickOptions, targetPreview, validateMove } from "./moves";
import { boardWith, playingState } from "./test-helpers";
import { wallCol } from "./types";

describe("caleidoscopio targetPreview", () => {
  it("fills a line, overflows to the floor and reports the wall points", () => {
    const p = targetPreview(boardWith(), "red", 3, false, 1);
    expect(p).toMatchObject({ valid: true, placed: 2, toFloor: 1, completes: true, wallPoints: 1, floorPenalty: -1 });
  });

  it("a line that does not fill up scores nothing yet", () => {
    const p = targetPreview(boardWith(), "red", 3, false, 4);
    expect(p).toMatchObject({ valid: true, placed: 3, toFloor: 0, completes: false, wallPoints: null, floorPenalty: 0 });
  });

  it("refuses another color, a full line and a color already on the wall row", () => {
    const board = boardWith();
    board.lines[2] = { color: "blue", count: 1 };
    board.lines[1] = { color: "red", count: 2 };
    expect(targetPreview(board, "red", 1, false, 2)).toMatchObject({ valid: false, reason: "Essa fileira já tem outra cor" });
    expect(targetPreview(board, "red", 1, false, 1)).toMatchObject({ valid: false, reason: "Essa fileira já está cheia" });
    const walled = boardWith([[3, wallCol(3, "yellow")]]);
    expect(targetPreview(walled, "yellow", 1, false, 3)).toMatchObject({
      valid: false,
      reason: "Seu vitral já tem Âmbar nessa linha",
    });
  });

  it("the floor always works and counts the marker", () => {
    const p = targetPreview(boardWith(), "red", 2, true, "floor");
    expect(p).toMatchObject({ valid: true, placed: 0, toFloor: 2, floorPenalty: -4 });
  });

  it("a full floor costs nothing more (stones go to the discard, the marker does not enter)", () => {
    const board = boardWith();
    board.floor = ["red", "red", "red", "red", "red", "red", "red"];
    expect(targetPreview(board, "blue", 3, true, "floor").floorPenalty).toBe(0);
    expect(targetPreview(board, "blue", 3, true, 0).floorPenalty).toBe(0);
  });
});

describe("caleidoscopio pickOptions / validateMove", () => {
  const state = () => playingState(["a", "b"], [["red", "red", "blue", "blue"], []], ["red", "white"]);

  it("one option per (source, color) with the five lines and the floor", () => {
    const options = pickOptions(state(), "a");
    expect(options.map((o) => [o.source, o.color, o.count, o.takesMarker])).toEqual([
      [0, "red", 2, false],
      [0, "blue", 2, false],
      ["center", "white", 1, true],
      ["center", "red", 1, true],
    ]);
    for (const o of options) expect(o.targets.map((t) => t.target)).toEqual([0, 1, 2, 3, 4, "floor"]);
  });

  it("validates sources, colors and targets", () => {
    const s = state();
    expect(validateMove(s, "a", { source: 0, color: "red", target: 1 }).ok).toBe(true);
    expect(validateMove(s, "a", { source: 0, color: "white", target: 1 })).toMatchObject({ ok: false, error: "Esse forno não tem essa cor" });
    expect(validateMove(s, "a", { source: 1, color: "red", target: 1 }).ok).toBe(false);
    expect(validateMove(s, "a", { source: "center", color: "blue", target: 1 })).toMatchObject({ ok: false, error: "O meio não tem essa cor" });
    s.boards["a"]!.lines[1] = { color: "blue", count: 1 };
    expect(validateMove(s, "a", { source: 0, color: "red", target: 1 })).toMatchObject({ ok: false });
  });
});
