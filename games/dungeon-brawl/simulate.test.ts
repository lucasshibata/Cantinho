import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { decideBotInput } from "./bot";
import { ALL_CARDS } from "./cards";
import { type Ctx, applyInput, combatTotals, createInitialState, handleTimeout, waitingOn } from "./rules";
import type { PlayerState, State } from "./types";

const TURN_CAP = 600;
const STEP_CAP = 40_000;
const BANDS = ["<=5", "6-9", "10-14", "15+"] as const;
type Band = (typeof BANDS)[number];

function bandOf(power: number): Band {
  return power <= 5 ? "<=5" : power <= 9 ? "6-9" : power <= 14 ? "10-14" : "15+";
}

/** Every card must live in exactly one place (the face-up door card is only a pointer). */
function checkInvariants(state: State): void {
  const seen = new Map<string, number>();
  const add = (id: string | null): void => {
    if (id) seen.set(id, (seen.get(id) ?? 0) + 1);
  };
  for (const id of [...state.dungeonDeck, ...state.dungeonDiscard, ...state.treasureDeck, ...state.treasureDiscard]) add(id);
  for (const p of Object.values(state.players)) {
    expect(p.level).toBeGreaterThanOrEqual(1);
    expect(p.level).toBeLessThanOrEqual(10);
    for (const id of [...p.hand, ...p.equipped]) add(id);
    add(p.classId);
    add(p.raceId);
  }
  for (const m of state.combat?.monsters ?? []) {
    add(m.cardId);
    for (const id of m.modifierIds) add(id);
  }
  const dupes = [...seen].filter(([, n]) => n !== 1).map(([id]) => id);
  expect(dupes).toEqual([]);
  expect(seen.size).toBe(ALL_CARDS.length);
}

interface GameStats {
  turns: number;
  endedByLevel10: boolean;
  seats: number;
  kills: number;
  deaths: number;
  curses: number;
  sells: number;
  bands: Record<Band, { wins: number; losses: number }>;
  timeouts: number;
}

function totalKills(state: State): number {
  return Object.values(state.players).reduce((s, p) => s + p.stats.monstersKilled, 0);
}

function playGame(seed: number, seats: number): GameStats {
  const random = seededRandom(seed);
  let now = 0;
  const ctx: Ctx = { get now() { return now; }, random };
  const state = createInitialState([], ctx, { minSeats: seats });
  const bands = Object.fromEntries(BANDS.map((b) => [b, { wins: 0, losses: 0 }])) as GameStats["bands"];
  let timeouts = 0;
  for (let step = 0; step < STEP_CAP && state.phase !== "final" && state.turn <= TURN_CAP; step++) {
    now += 500;
    checkInvariants(state);
    const before = { phase: state.phase, kills: totalKills(state), power: state.combat ? combatTotals(state).monsterPower : 0 };
    let acted = false;
    for (const id of waitingOn(state)) {
      const input = decideBotInput(state, id, random);
      if (!input) continue;
      const result = applyInput(state, id, input, ctx);
      expect(result.ok, `${seed}/${seats}: ${JSON.stringify(input)} in ${state.phase}: ${result.ok ? "" : result.reason}`).toBe(true);
      acted = true;
      break;
    }
    if (!acted) {
      timeouts++;
      handleTimeout(state, ctx);
    }
    if (before.phase === "combat" && state.phase !== "combat") {
      const band = bands[bandOf(before.power)];
      if (totalKills(state) > before.kills) band.wins++;
      else if (state.phase === "flee") band.losses++;
    }
  }
  const players = Object.values(state.players) as PlayerState[];
  const sum = (pick: (p: PlayerState) => number): number => players.reduce((s, p) => s + pick(p), 0);
  return {
    turns: state.turn,
    endedByLevel10: players.some((p) => p.level >= 10),
    seats,
    kills: sum((p) => p.stats.monstersKilled),
    deaths: sum((p) => p.stats.deaths),
    curses: sum((p) => p.stats.cursesCast),
    sells: sum((p) => p.stats.itemsSold),
    bands,
    timeouts,
  };
}

describe("bot-only simulation", () => {
  it("finishes every game with all invariants intact and prints a balance summary", () => {
    const games: GameStats[] = [];
    const unfinished: string[] = [];
    for (let i = 0; i < 200; i++) {
      const seats = [3, 4, 6][i % 3] as number;
      const seed = 1000 + i;
      const game = playGame(seed, seats);
      games.push(game);
      if (game.turns > TURN_CAP) unfinished.push(`${seed}/${seats}`);
    }
    const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
    const lines: string[] = [];
    for (const seats of [3, 4, 6]) {
      const g = games.filter((x) => x.seats === seats);
      lines.push(
        `${seats} seats (${g.length} games): turns avg ${avg(g.map((x) => x.turns)).toFixed(1)} (max ${Math.max(...g.map((x) => x.turns))}), ` +
          `level-10 finish ${((g.filter((x) => x.endedByLevel10).length / g.length) * 100).toFixed(0)}%, ` +
          `per player kills ${avg(g.map((x) => x.kills / seats)).toFixed(1)}, deaths ${avg(g.map((x) => x.deaths / seats)).toFixed(1)}, ` +
          `curses ${avg(g.map((x) => x.curses / seats)).toFixed(1)}, sold cards ${avg(g.map((x) => x.sells / seats)).toFixed(1)}`,
      );
    }
    for (const band of BANDS) {
      const wins = games.reduce((s, g) => s + g.bands[band].wins, 0);
      const losses = games.reduce((s, g) => s + g.bands[band].losses, 0);
      lines.push(`monster power ${band}: win rate ${((wins / Math.max(1, wins + losses)) * 100).toFixed(0)}% (${wins}W/${losses}L)`);
    }
    lines.push(`forced timeouts (bot returned nothing): ${games.reduce((s, g) => s + g.timeouts, 0)}`);
    console.log(`\n=== dungeon-brawl simulation ===\n${lines.join("\n")}\n`);
    expect(unfinished).toEqual([]);
    expect(games.reduce((s, g) => s + g.timeouts, 0)).toBe(0);
  }, 300_000);
});
