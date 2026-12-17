/* eslint-disable @typescript-eslint/no-non-null-assertion -- tests index known monsters */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { buildDeckIds } from "./cards";
import { closeYield, createInitialState, removeSeat, startFirstTurn, applyInput } from "./rules";
import { allCards, makeCtx } from "./test-helpers";
import { buildPlayerView } from "./views";
import type { Input, State } from "./types";

const GAMES = 500;
const MAX_STEPS = 20_000;

interface Outcome {
  seats: number;
  turns: number;
  endReason: string | null;
  winners: number;
}

function must(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

const FULL_DECK = buildDeckIds().sort();

function checkInvariants(s: State): void {
  const spotted = new Set<string>();
  for (const id of s.seatIds) {
    const m = s.monsters[id]!;
    must(m.hp >= 0 && m.hp <= m.maxHp, `hp out of range ${m.hp}/${m.maxHp}`);
    must(m.fame >= 0, "negative fame");
    must(m.energy >= 0, "negative energy");
    must(m.alive === m.hp > 0 || m.removed, "alive/hp mismatch");
    must(m.alive !== (m.outOrder !== null), "outOrder must be set exactly when out");
    if (!m.alive) must(m.cards.length === 0, "an out monster keeps cards");
  }
  for (const spot of ["olimpo", "santuario"] as const) {
    const id = s.spots[spot];
    if (id === null) continue;
    must(!spotted.has(id), "one monster in two spots");
    spotted.add(id);
    const m = s.monsters[id]!;
    must(m.alive && !m.removed, "a dead monster in a spot");
  }
  if (s.spotCount === 1) must(s.spots.santuario === null, "santuario used with one spot");
  must(s.market.length === 3, "market size changed");
  must(JSON.stringify(allCards(s).sort()) === JSON.stringify(FULL_DECK), "cards not conserved");
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.floor(random() * items.length)] as T;
}

/** A random valid input for whoever can act, read only from the player views. */
function drive(s: State, random: () => number): { id: string; input: Input } | "close" {
  if (s.phase === "yield") {
    const pending = s.pendingYield!;
    const waiting = pending.askedIds.filter((id) => !(id in pending.answers));
    if (waiting.length === 0 || random() < 0.05) return "close";
    return { id: pick(waiting, random), input: { type: "yield", leave: random() < 0.5 } };
  }
  const id = s.turnId;
  const v = buildPlayerView(s, { id }, { now: 0, nextInMs: null });
  const options: Input[] = [];
  if (v.canRoll) options.push({ type: "roll" }, { type: "roll" }, { type: "roll" });
  if (v.canMark) {
    const mark: Input = {
      type: "mark",
      index: Math.floor(random() * s.dice.length),
      reroll: random() < 0.7,
    };
    options.push(mark, mark);
  }
  if (v.canResolve && random() < 0.4) options.push({ type: "resolve" });
  const affordable = v.buy.filter((o) => o.affordable);
  if (affordable.length > 0) options.push({ type: "buy", slot: pick(affordable, random).slot });
  if (v.canSweep && random() < 0.2) options.push({ type: "sweep" });
  if (v.canEndTurn) options.push({ type: "end_turn" });
  must(options.length > 0, `no option for ${id} in ${s.phase}`);
  return { id, input: pick(options, random) };
}

const isFinal = (s: State): boolean => s.phase === "final";

function playMatch(seats: number, seed: number): Outcome {
  const random = seededRandom(seed);
  const ids = Array.from({ length: seats }, (_, i) => `p${i}`);
  const s = createInitialState(
    ids.map((id) => ({ id })),
    random,
  );
  const ctx = makeCtx({ random });
  startFirstTurn(s, ctx);
  const dropAt = seed % 7 === 0 && seats > 2 ? 5 + Math.floor(random() * 80) : -1;
  let steps = 0;
  while (!isFinal(s)) {
    if (++steps > MAX_STEPS) throw new Error(`match ${seats}/${seed} did not end`);
    if (steps === dropAt) removeSeat(s, pick(ids, random));
    if (isFinal(s)) break;
    const move = drive(s, random);
    if (move === "close") {
      closeYield(s, ctx);
    } else {
      const r = applyInput(s, move.id, move.input, ctx);
      must(r.ok, `refused ${JSON.stringify(move.input)}: ${r.ok ? "" : r.error}`);
    }
    checkInvariants(s);
  }
  must(s.endReason !== null, "no end reason");
  must(s.winnerIds.length > 0, "no winner");
  for (const w of s.winnerIds) must(!s.monsters[w]!.removed, "a removed monster won");
  must(s.pendingYield === null, "yield left open at the end");
  return { seats, turns: s.turnNo, endReason: s.endReason, winners: s.winnerIds.length };
}

describe("rei-das-lendas simulation", () => {
  it(`plays ${GAMES} random matches keeping every invariant`, () => {
    const outcomes: Outcome[] = [];
    for (let i = 0; i < GAMES; i++) outcomes.push(playMatch(2 + (i % 5), 5_000 + i));
    const summary: string[] = [];
    for (let seats = 2; seats <= 6; seats++) {
      const o = outcomes.filter((x) => x.seats === seats);
      const turns = o.reduce((a, x) => a + x.turns, 0) / o.length;
      const byFame = o.filter((x) => x.endReason === "fame").length / o.length;
      summary.push(
        `${seats} lugares: ${turns.toFixed(1)} vezes por partida, fim por fama ${(byFame * 100).toFixed(0)}%, último de pé ${((1 - byFame) * 100).toFixed(0)}%`,
      );
    }
    console.log(`Rei das Lendas, resumo de ${GAMES} partidas aleatórias:\n${summary.join("\n")}`);
    expect(outcomes.every((o) => o.turns > 0)).toBe(true);
  }, 60_000);
});
