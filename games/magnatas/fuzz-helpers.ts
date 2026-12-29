/** Random inputs from random players, with drops, departures and time passing. */
import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { PROPERTIES } from "./board";
import { BID_RAISES } from "./constants";
import { deadline, parseInput, removePlayer } from "./rules";
import { decideBot } from "./bot";
import { checkInvariants, Table } from "./test-helpers";
import type { Goods, Input } from "./types";

function fuzz(seed: number): { steps: number; phases: Set<string>; table: Table } {
  const random = seededRandom(seed);
  const int = (n: number) => Math.floor(random() * n);
  const pick = <T>(items: readonly T[]): T => items[int(items.length)] as T;
  const table = new Table({
    players: 2 + (seed % 7),
    options: {
      auction: seed % 3 !== 0,
      pot: seed % 2 === 0,
      clock: seed % 5 !== 0,
      minutes: seed % 4 === 0 ? null : 60,
    },
  }).start();
  const { state } = table;
  const ids = state.seats.map((s) => s.playerId);
  const phases = new Set<string>();

  const goods = (ownerId: string): Goods => {
    const seat = table.seat(ownerId);
    const owned = PROPERTIES.filter((p) => table.holding(p.id).ownerId === ownerId);
    return {
      cash: random() < 0.5 ? int(seat.cash + 20) : 0,
      properties: owned.filter(() => random() < 0.25).map((p) => p.id),
      jailCards: random() < 0.1 ? 1 : 0,
    };
  };

  const input = (actor: string): Input => {
    const owned = PROPERTIES.filter((p) => table.holding(p.id).ownerId === actor);
    const property = owned.length > 0 && random() < 0.9 ? pick(owned).id : pick(PROPERTIES).id;
    const level = state.holdings[property]?.level ?? 0;
    const tradeId = state.trade && random() < 0.9 ? state.trade.id : int(5);
    const other = pick(ids);
    const price = state.auction && random() < 0.9 ? state.auction.price : int(100);
    return pick<Input>([
      { type: "roll" },
      { type: "roll" },
      { type: "buy" },
      { type: "buy" },
      { type: "decline" },
      { type: "end" },
      { type: "end" },
      { type: "jail_pay" },
      { type: "jail_card" },
      { type: "bid", price, raise: pick(BID_RAISES) },
      { type: "build", property, level },
      { type: "build", property, level },
      { type: "sell", property, level },
      { type: "mortgage", property },
      { type: "redeem", property },
      { type: "propose", toId: other, give: goods(actor), want: goods(other) },
      {
        type: "counter",
        tradeId,
        give: goods(actor),
        want: goods(state.trade?.proposerId ?? other),
      },
      { type: "answer", tradeId, accept: random() < 0.7 },
      { type: "liquidate" },
    ]);
  };

  // Some properties from the start, so that groups and rents show up.
  for (const p of PROPERTIES) if (table.state.layout.includes(p.id) && random() < 0.5) table.holding(p.id).ownerId = pick(ids);

  let steps = 0;
  for (; steps < 6_000 && state.phase !== "final"; steps++) {
    const actor = state.actorId && random() < 0.8 ? state.actorId : pick(ids);
    const roll = random();
    if (roll < 0.62) {
      const sent = input(actor);
      expect(parseInput(sent), JSON.stringify(sent)).not.toBeNull();
      const before = JSON.stringify(state);
      const result = table.act(actor, sent);
      if (!result.ok) expect(JSON.stringify(state), JSON.stringify(sent)).toBe(before);
    } else if (roll < 0.7) {
      const plan = decideBot(state, actor, random);
      if (plan) table.act(actor, plan.input);
    } else if (roll < 0.73) table.drop(actor);
    else if (roll < 0.77) table.reconnect(actor);
    else if (roll < 0.7705) table.act(pick(ids), { type: "quit" });
    else if (roll < 0.771) removePlayer(state, pick(ids), table.ctx());
    else if (roll < 0.95 || deadline(state) === null) table.time += int(5_000);
    else table.timeout();
    // The server fires the clock as soon as it is due.
    const at = deadline(state);
    if (at !== null && at <= table.time) table.timeout();
    checkInvariants(state);
    phases.add(state.phase);
    table.host();
    table.view(actor);
  }
  return { steps, phases, table };
}

/**
 * One match per seed. The 60 seeds are split among the `fuzz-*.test.ts` files, which run side by side:
 * each match has its own time limit, so a busy computer does not fail the test.
 */
export function fuzzSeeds(first: number, last: number): void {
  describe("fuzz: nunca quebra, trava ou fura as regras", () => {
    const seen = new Set<string>();
    it.each(Array.from({ length: last - first + 1 }, (_, i) => first + i))(
      "partida %i",
      (seed) => {
        const { phases, table } = fuzz(seed);
        phases.forEach((p) => seen.add(p));
        // Left alone, the match goes on: only a decision without a clock can wait forever.
        const rolls = table.state.rollSeq;
        const over = () => table.state.phase === "final";
        for (let i = 0; i < 200 && !over(); i++) {
          if (deadline(table.state) === null) table.state.seats.forEach((s) => table.drop(s.playerId));
          table.timeout();
          checkInvariants(table.state);
        }
        if (table.state.phase !== "final") expect(table.state.rollSeq, `seed ${seed}`).toBeGreaterThan(rolls);
      },
      30_000,
    );
    it("passa por todas as fases", () => {
      for (const phase of ["auction", "trade", "debt", "buy", "jail", "final"]) expect(seen).toContain(phase);
    });
  });
}
