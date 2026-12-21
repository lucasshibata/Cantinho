/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known seats */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBotStep } from "./bot";
import { isValidMeld } from "./melds";
import { advanceFromRoundEnd, applyInput, createInitialState, startRound, type Ctx } from "./rules";
import { ALL_TILE_IDS } from "./tiles";
import type { BotLevel, State } from "./types";

const proc = (
  globalThis as {
    process?: { env: Record<string, string | undefined>; stderr: { write(text: string): void } };
  }
).process;
const GAMES = Number(proc?.env.SIM_GAMES ?? 60);
const LEVELS: BotLevel[] = ["easy", "medium", "hard"];
const MAX_STEPS = 60_000;

interface Outcome {
  level: BotLevel;
  seats: number;
  rounds: number;
  turns: number;
  emptied: number;
  blocked: number;
  /** Tiles left on racks at the end of the rounds (sum). */
  left: number;
  maxTurnsInRound: number;
}

function must(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

function allTiles(s: State): string[] {
  return [...s.pool, ...Object.values(s.racks).flat(), ...s.table.flatMap((m) => m.tiles)];
}

/** At every turn boundary: the committed table is valid and every tile is somewhere (once). */
function checkBoundary(s: State, label: string): void {
  const tiles = allTiles(s);
  must(new Set(tiles).size === tiles.length, `${label}: duplicated tile`);
  // Tiles of seats that left the game are out; nobody leaves in this simulation.
  must(tiles.length === ALL_TILE_IDS.length, `${label}: ${tiles.length} tiles instead of 106`);
  for (const meld of s.table) must(isValidMeld(meld.tiles), `${label}: invalid meld ${meld.tiles.join(",")}`);
}

function playMatch(level: BotLevel, seats: number, seed: number): Outcome {
  const random = seededRandom(seed);
  const ctx: Ctx = { now: 0, random, configurerId: null, isHuman: () => false, connected: () => true };
  const ids = Array.from({ length: seats }, (_, i) => `p${i}`);
  const s = createInitialState(ids.map((id) => ({ id })));
  s.options = { turnSeconds: null, rounds: seed % 5 === 0 ? 2 : 1, botLevel: level };
  startRound(s, ctx);
  const out: Outcome = { level, seats, rounds: 0, turns: 0, emptied: 0, blocked: 0, left: 0, maxTurnsInRound: 0 };
  let lastSeq = -1;
  let turnsThisRound = 0;
  for (let steps = 0; s.phase !== "final"; steps++) {
    must(steps < MAX_STEPS, `match ${level}/${seats}/${seed} did not end`);
    if (s.phase === "round_end") {
      out.maxTurnsInRound = Math.max(out.maxTurnsInRound, turnsThisRound);
      turnsThisRound = 0;
      advanceFromRoundEnd(s, ctx);
      lastSeq = -1;
      continue;
    }
    must(s.phase === "playing" && s.turn !== null, "unexpected phase");
    const turn = s.turn!;
    if (turn.seq !== lastSeq) {
      lastSeq = turn.seq;
      out.turns++;
      turnsThisRound++;
      checkBoundary(s, `${level}/${seats}/${seed} seq ${turn.seq}`);
    }
    const step = decideBotStep(s, turn.playerId, level, random);
    must(step !== null, "bot found no step");
    const r = applyInput(s, turn.playerId, step!.input, ctx);
    must(r.ok, `bot input refused: ${JSON.stringify(step!.input)} -> ${r.ok ? "" : r.error}`);
  }
  checkBoundary(s, `${level}/${seats}/${seed} end`);
  out.maxTurnsInRound = Math.max(out.maxTurnsInRound, turnsThisRound);
  for (const result of s.roundResults) {
    out.rounds++;
    if (result.reason === "emptied") out.emptied++;
    if (result.reason === "blocked") out.blocked++;
    out.left += result.lines.reduce((n, l) => n + l.rack.length, 0);
  }
  must(out.rounds === s.totalRounds, "wrong number of rounds");
  return out;
}

describe("tijolinhos simulation", () => {
  it(`plays ${GAMES} bot-only matches keeping every invariant`, () => {
    const outcomes: Outcome[] = [];
    for (let i = 0; i < GAMES; i++) {
      outcomes.push(playMatch(LEVELS[i % 3]!, 2 + (Math.floor(i / 3) % 3), 5_000 + i));
    }
    const lines: string[] = [];
    for (const level of LEVELS) {
      for (let seats = 2; seats <= 4; seats++) {
        const o = outcomes.filter((x) => x.level === level && x.seats === seats);
        if (o.length === 0) continue;
        const rounds = o.reduce((a, x) => a + x.rounds, 0);
        const turns = o.reduce((a, x) => a + x.turns, 0);
        const emptied = o.reduce((a, x) => a + x.emptied, 0);
        const left = o.reduce((a, x) => a + x.left, 0);
        lines.push(
          `${level.padEnd(6)} ${seats} lugares: ${o.length} partidas, ${(turns / rounds).toFixed(1)} vezes/rodada, ` +
            `${((emptied / rounds) * 100).toFixed(0)}% por suporte vazio, ${(left / rounds).toFixed(1)} peças sobrando/rodada, máx ${Math.max(...o.map((x) => x.maxTurnsInRound))} vezes numa rodada`,
        );
      }
    }
    proc?.stderr.write(`Tijolinhos, resumo de ${GAMES} partidas:\n${lines.join("\n")}\n`);
    expect(outcomes.length).toBe(GAMES);
  }, 300_000);
});
