/** A table for the tests: drives the rules with a fake clock and chosen dice. */
import {
  createTestRoom,
  makeBot,
  seededRandom,
  simulateWithBots,
} from "@party-games/game-sdk/testing";
import { expect } from "vitest";
import { PROPERTIES, type Deck } from "./board";
import { DECKS, jailCardIndex } from "./cards";
import { CASH_CHOICES } from "./constants";
import {
  applyInput,
  createInitialState,
  deadline,
  onTimeout,
  setConnected,
  startMatch,
  type Ctx,
  type Result,
} from "./rules";
import magnatas from "./server";
import { seatOf } from "./property";
import type { Input, MatchOptions, Seat, State } from "./types";
import { buildHostView, buildPlayerView } from "./views";

export const IDS = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

export interface TableOptions {
  players?: number;
  /** Ids that are bots. */
  bots?: string[];
  options?: Partial<MatchOptions>;
}

export class Table {
  readonly state: State;
  time = 1_000;
  readonly offline = new Set<string>();
  private readonly forced: number[] = [];
  private readonly random = seededRandom(7);

  constructor({ players = 3, bots = [], options = {} }: TableOptions = {}) {
    this.state = createInitialState(
      IDS.slice(0, players).map((id) => ({ id, bot: bots.includes(id) })),
    );
    // The scenarios count spaces: the board only shuffles when a test asks for it.
    Object.assign(this.state.options, { shuffle: false }, options);
    for (const s of this.state.seats) s.cash = this.state.options.startCash;
  }

  ctx(): Ctx {
    return {
      now: this.time,
      random: () => this.forced.shift() ?? this.random(),
      configurerId: "a",
      isConnected: (id) => !this.offline.has(id),
    };
  }

  /** Starts with the seats in a, b, c... order, the decks unshuffled and `a` about to roll. */
  start(): this {
    startMatch(this.state, this.ctx());
    this.state.seats.sort((x, y) => x.playerId.localeCompare(y.playerId));
    this.state.turnId = "a";
    for (const deck of ["manchete", "envelope"] as const)
      this.state.decks[deck] = DECKS[deck].map((_, i) => i);
    this.timeout();
    return this;
  }

  seat(id: string): Seat {
    const seat = seatOf(this.state, id);
    if (!seat) throw new Error(`no seat ${id}`);
    return seat;
  }

  holding(id: number) {
    const holding = this.state.holdings[id];
    if (!holding) throw new Error(`no holding ${id}`);
    return holding;
  }

  give(playerId: string, ...ids: number[]): this {
    for (const id of ids) this.holding(id).ownerId = playerId;
    return this;
  }

  giveJailCard(playerId: string, deck: Deck = "manchete"): this {
    this.state.decks[deck] = this.state.decks[deck].filter((c) => c !== jailCardIndex(deck));
    this.seat(playerId).jailCards.push(deck);
    return this;
  }

  /** Puts a card on top of its deck (index in `DECKS[deck]`). */
  stack(deck: Deck, card: number): this {
    this.state.decks[deck] = [card, ...this.state.decks[deck].filter((c) => c !== card)];
    return this;
  }

  act(playerId: string, input: Input): Result {
    return applyInput(this.state, playerId, input, this.ctx());
  }

  /** The input has to be accepted. */
  do(playerId: string, input: Input): this {
    expect(this.act(playerId, input)).toEqual({ ok: true });
    return this;
  }

  /** The input has to be refused without changing anything. */
  refuse(playerId: string, input: Input): string {
    const before = JSON.stringify(this.state);
    const result = this.act(playerId, input);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(this.state)).toBe(before);
    return result.ok ? "" : result.error;
  }

  dice(a: number, b: number): this {
    this.forced.push((a - 1) / 6 + 0.01, (b - 1) / 6 + 0.01);
    return this;
  }

  /** Rolls and runs the animations until somebody has to decide. */
  roll(a: number, b: number, playerId = this.state.turnId): this {
    this.dice(a, b);
    this.do(playerId, { type: "roll" });
    return this.settle();
  }

  /** Fires the clock of the current step, at its time. */
  timeout(): this {
    const at = deadline(this.state);
    if (at === null) throw new Error(`no clock in ${this.state.phase}`);
    this.time = Math.max(this.time, at);
    onTimeout(this.state, this.ctx());
    return this;
  }

  /** Skips the animations. */
  settle(): this {
    while (this.state.phase === "show" || this.state.phase === "order") this.timeout();
    return this;
  }

  /** Lets time pass, firing the clocks on the way. */
  wait(ms: number): this {
    const end = this.time + ms;
    for (;;) {
      const at = deadline(this.state);
      if (at === null || at > end || this.state.phase === "final") break;
      this.timeout();
    }
    this.time = end;
    return this;
  }

  drop(playerId: string): this {
    this.offline.add(playerId);
    setConnected(this.state, playerId, false, this.time);
    return this;
  }

  reconnect(playerId: string): this {
    this.offline.delete(playerId);
    setConnected(this.state, playerId, true, this.time);
    return this;
  }

  host() {
    return buildHostView(this.state, this.time);
  }

  view(playerId: string) {
    return buildPlayerView(this.state, { id: playerId }, { now: this.time, configurerId: "a" });
  }

  /** Puts a pawn somewhere, so the next roll lands where the test wants. */
  place(playerId: string, position: number): this {
    this.seat(playerId).position = position;
    return this;
  }
}

/** What has to hold at every moment of any match. */
export function checkInvariants(state: State): void {
  const fail = (what: string): never => {
    throw new Error(
      `${what} (phase ${state.phase}, step ${state.stepSeq}, log ${JSON.stringify(state.log.slice(-4))})`,
    );
  };
  for (const s of state.seats) {
    if (!Number.isInteger(s.cash) || s.cash < 0) fail(`cash of ${s.playerId}: ${s.cash}`);
    if (s.out && (s.cash !== 0 || s.jailCards.length > 0))
      fail(`${s.playerId} is out and still has things`);
  }
  for (const p of PROPERTIES) {
    const h = state.holdings[p.id];
    if (!h) return fail(`no holding ${p.id}`);
    if (h.ownerId && !state.layout.includes(p.id)) fail(`${p.id} has an owner out of the board`);
    if (h.ownerId && state.seats.find((s) => s.playerId === h.ownerId)?.out !== null)
      fail(`owner of ${p.id}`);
    if (h.level > 0) {
      if (p.kind !== "lot" || h.ownerId === null) return fail(`building on ${p.id}`);
      const group = PROPERTIES.filter((q) => q.kind === "lot" && q.group === p.group && q.set === p.set).map(
        (q) => state.holdings[q.id],
      );
      for (const q of group) {
        if (q?.ownerId !== h.ownerId || q.mortgaged || Math.abs(q.level - h.level) > 1)
          fail(`group of ${p.id}`);
      }
    }
  }
  for (const deck of ["manchete", "envelope"] as const) {
    const held = state.seats.reduce((n, s) => n + s.jailCards.filter((d) => d === deck).length, 0);
    if (
      state.decks[deck].length + held !== 12 ||
      new Set(state.decks[deck]).size !== state.decks[deck].length
    ) {
      fail(`cards of ${deck}`);
    }
  }
  if (state.phase === "setup") return;
  const tokens = state.seats.flatMap((s) => s.token ?? []);
  if (new Set(tokens).size !== tokens.length) fail("two players with the same piece");
  if (state.phase !== "pick" && state.phase !== "final" && tokens.length !== state.seats.length) fail("somebody without a piece");
  if (state.phase === "auction" ? !state.auction : state.actorId !== null) {
    const seat = state.seats.find((s) => s.playerId === state.actorId);
    if (state.phase !== "auction" && seat?.out !== null) fail("waiting on somebody who can't act");
  }
  if (["pick", "order", "show", "auction", "final"].includes(state.phase) && state.endsAt === null)
    fail("no clock");
  if (
    ["jail", "roll", "buy", "free", "trade", "debt"].includes(state.phase) &&
    state.actorId === null
  )
    fail("no actor");
  if (state.options.clock && state.endsAt === null) fail("no deadline");
  if (state.phase === "debt" && state.debt?.debtorId !== state.actorId) fail("debt without debtor");
  if (state.phase === "trade" && state.trade?.responderId !== state.actorId)
    fail("trade without responder");
}

/** `minutes` is kept short so the suite stays fast. */
export function playBots(seed: number, minutes: number | null): State {
  const random = seededRandom(seed * 31 + 5);
  const players = IDS.slice(0, 2 + (seed % 7)).map((id) => makeBot(id));
  const room = createTestRoom(magnatas, players, { seed });
  Object.assign(room.state.options, {
    minutes,
    startCash: CASH_CHOICES[seed % 3],
    auction: random() < 0.7,
    pot: random() < 0.5,
    clock: random() < 0.6,
  });
  let step = -1;
  simulateWithBots(magnatas, room, {
    maxMs: 4 * 3_600_000,
    onStep: () => {
      if (room.state.stepSeq !== step) {
        step = room.state.stepSeq;
        checkInvariants(room.state);
      }
    },
  });
  checkInvariants(room.state);
  expect(room.events, `seed ${seed}: a bot input was refused`).toEqual([]);
  if (minutes !== null) expect(room.endedWith, `seed ${seed} did not end`).not.toBeNull();
  return room.state;
}
