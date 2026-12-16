/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known seats */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { chooseBotMove } from "./bot";
import { MAX_ROUNDS } from "./constants";
import { advanceFromTiling, applyInput, createInitialState, removeSeat, startRound } from "./rules";
import { activeSeatIds } from "./scoring";
import { makeCtx, stonesOf } from "./test-helpers";
import { wallCol, type State } from "./types";

const GAMES = 300;

interface Outcome {
  seats: number;
  rounds: number;
  scores: number[];
  endedByRow: boolean;
}

function must(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

function checkInvariants(s: State, total: number): void {
  must(stonesOf(s) === total, "stones not conserved");
  for (const id of s.seatIds) {
    const board = s.boards[id]!;
    must(board.score >= 0, "negative score");
    must(board.floor.length <= 7, "floor overflow");
    board.lines.forEach((line, r) => {
      must(line.count <= r + 1, "line over capacity");
      if (line.color) {
        must(line.count > 0, "colored empty line");
        // a line never holds a color its wall row already has
        must(board.wall[r]![wallCol(r, line.color)] === false, "color repeated on a wall row");
      } else {
        must(line.count === 0, "stones in a colorless line");
      }
    });
  }
  // the marker is in the center, or on one floor, or (full floor) only remembered by its taker
  const markers = s.seatIds.reduce(
    (n, id) => n + s.boards[id]!.floor.filter((i) => i === "marker").length,
    0,
  );
  must(markers <= 1, "marker duplicated");
  must(!s.markerInCenter || markers === 0, "marker in the center and on a floor");
}

const isFinal = (s: State): boolean => s.phase === "final";

function playMatch(seats: number, seed: number): Outcome {
  const random = seededRandom(seed);
  const ids = Array.from({ length: seats }, (_, i) => `p${i}`);
  const s = createInitialState(ids.map((id) => ({ id })), random);
  const ctx = makeCtx({ random });
  const total = stonesOf(s);
  startRound(s, ctx);
  // Some matches lose a seat at a random moment.
  const dropAt = seed % 5 === 0 && seats > 2 ? 3 + Math.floor(random() * 30) : -1;
  let steps = 0;
  while (!isFinal(s)) {
    if (++steps > 5_000) throw new Error(`match ${seats}/${seed} did not end`);
    if (steps === dropAt) removeSeat(s, ids[Math.floor(random() * seats)]!);
    if (isFinal(s)) break;
    if (s.phase === "tiling") {
      advanceFromTiling(s, ctx);
    } else {
      const move = chooseBotMove(s, s.turnId, random);
      must(move !== null, "bot found no move");
      const r = applyInput(s, s.turnId, { type: "take", ...move! }, ctx);
      must(r.ok, "bot move refused");
    }
    if (!isFinal(s)) checkInvariants(s, total);
  }
  must(stonesOf(s) === total, "stones not conserved at the end");
  const active = activeSeatIds(s);
  return {
    seats,
    rounds: s.round,
    scores: active.map((id) => s.boards[id]!.score),
    endedByRow:
      s.round < MAX_ROUNDS && active.some((id) => s.boards[id]!.wall.some((row) => row.every(Boolean))),
  };
}

describe("caleidoscopio simulation", () => {
  it(`plays ${GAMES} bot-only matches keeping every invariant`, () => {
    const outcomes: Outcome[] = [];
    for (let i = 0; i < GAMES; i++) outcomes.push(playMatch(2 + (i % 5), 1_000 + i));
    const summary: string[] = [];
    for (let seats = 2; seats <= 6; seats++) {
      const o = outcomes.filter((x) => x.seats === seats);
      const rounds = o.reduce((a, x) => a + x.rounds, 0) / o.length;
      const all = o.flatMap((x) => x.scores);
      const avg = all.reduce((a, b) => a + b, 0) / all.length;
      const byRow = o.filter((x) => x.endedByRow).length / o.length;
      summary.push(
        `${seats} lugares: ${rounds.toFixed(1)} rodadas, pontuação média ${avg.toFixed(1)}, fim por linha ${(byRow * 100).toFixed(0)}%`,
      );
    }
    console.log(`Caleidoscópio, resumo de ${GAMES} partidas:\n${summary.join("\n")}`);
    expect(outcomes.every((o) => o.rounds <= MAX_ROUNDS)).toBe(true);
    // Almost every match ends because somebody completed a row, not by the safety net.
    expect(outcomes.filter((o) => o.endedByRow).length / outcomes.length).toBeGreaterThan(0.8);
  }, 60_000);
});
