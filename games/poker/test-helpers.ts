import { seededRandom } from "@party-games/game-sdk/testing";
import { expect } from "vitest";
import { advance, applyInput, createInitialState, join, leave, setTv } from "./rules";
import { chipsInHand, seatOf, type Ctx, type PlayerInfo, type Seat, type State } from "./state";
import type { Action, Card, GameEvent, Input, MatchConfig } from "./types";

export const info = (id: string, overrides: Partial<PlayerInfo> = {}): PlayerInfo => ({
  id,
  connected: true,
  isBot: false,
  isVip: false,
  ...overrides,
});

/** A whole table driven straight through the engine, checking chip conservation at every step. */
export class Table {
  readonly state: State;
  players: PlayerInfo[];
  now = 0;
  events: GameEvent[] = [];
  private readonly random: () => number;
  /** Value for the next draw (the first one of a first hand picks the button). */
  private forced: number | null = null;

  constructor(ids: readonly string[], config: Partial<MatchConfig> = {}, seed = 1) {
    const seeded = seededRandom(seed);
    this.random = () => {
      const value = this.forced ?? seeded();
      this.forced = null;
      return value;
    };
    this.players = ids.map((id, i) => info(id, { isVip: i === 0 }));
    this.state = createInitialState(ids);
    if (Object.keys(config).length > 0) this.ok(ids[0] as string, { type: "set_config", config });
  }

  ctx(): Ctx {
    return { now: this.now, random: this.random, players: this.players, events: [] };
  }

  private done<T>(ctx: Ctx, value: T): T {
    this.events.push(...ctx.events);
    this.check();
    return value;
  }

  send(id: string, input: Input): string | null {
    const ctx = this.ctx();
    const before = JSON.stringify(this.state);
    const refusal = applyInput(this.state, ctx, id, input);
    if (refusal !== null) {
      expect(JSON.stringify(this.state)).toBe(before);
      expect(ctx.events).toEqual([]);
    }
    return this.done(ctx, refusal);
  }

  ok(id: string, input: Input): void {
    expect(this.send(id, input)).toBeNull();
  }

  refused(id: string, input: Input): string {
    const refusal = this.send(id, input);
    expect(refusal).not.toBeNull();
    return refusal as string;
  }

  act(action: Action, id = this.state.turnId as string): void {
    this.ok(id, { type: "act", seq: this.state.turnSeq, action });
  }

  join(id: string): void {
    if (!this.players.some((p) => p.id === id)) this.players = [...this.players, info(id)];
    const ctx = this.ctx();
    join(this.state, ctx, id);
    this.done(ctx, null);
  }

  leave(id: string): void {
    this.players = this.players.filter((p) => p.id !== id);
    const ctx = this.ctx();
    leave(this.state, ctx, id);
    this.done(ctx, null);
  }

  connect(id: string, connected: boolean): void {
    this.players = this.players.map((p) => (p.id === id ? { ...p, connected } : p));
    if (connected) this.join(id);
  }

  tv(connected: boolean): void {
    const ctx = this.ctx();
    setTv(this.state, ctx, connected);
    this.done(ctx, null);
  }

  /** Lets the current clock run out. */
  expire(): void {
    const { clock } = this.state;
    if (!clock || clock.left !== null) throw new Error("no running clock");
    this.now = Math.max(this.now, clock.endsAt);
    const ctx = this.ctx();
    advance(this.state, ctx);
    this.done(ctx, null);
  }

  /** Expires every clock that is not a turn (deal, streets). */
  toTurn(): void {
    while (this.state.clock && this.state.clock.kind !== "turn" && this.state.phase === "hand") {
      this.expire();
    }
  }

  /** `start` and the deal, up to the first turn, with the button on the given seat. */
  start(button = 0): void {
    this.forced = (button + 0.5) / this.state.seats.length;
    this.ok(this.players[0]?.id as string, { type: "start" });
    this.toTurn();
  }

  /** Runs out the clocks of the hand until the result (turns must not be pending). */
  toResult(): void {
    while (this.state.phase === "hand") this.expire();
  }

  /** The result is over: deals the next hand up to the first turn. */
  nextHand(): void {
    expect(this.state.phase).toBe("result");
    this.expire();
    this.toTurn();
  }

  /** Everybody folds until the hand ends. */
  foldOut(): void {
    this.toTurn();
    while (this.state.phase === "hand") {
      this.act({ type: "fold" });
      this.toTurn();
    }
  }

  /** Check or call until the hand ends. */
  callDown(): void {
    this.toTurn();
    while (this.state.phase === "hand") {
      const id = this.state.turnId as string;
      const seat = this.seat(id);
      const facing = this.state.currentBet > seat.bet;
      this.act(facing ? { type: "call" } : { type: "check" });
      this.toTurn();
    }
  }

  seat(id: string): Seat {
    const seat = seatOf(this.state, id);
    if (!seat) throw new Error(`no seat for ${id}`);
    return seat;
  }

  stacks(): Record<string, number> {
    return Object.fromEntries(this.state.seats.map((s) => [s.playerId, s.stack]));
  }

  /** Gives a seat another stack (before the match starts). */
  setStack(id: string, stack: number): void {
    const seat = this.seat(id);
    const change = stack - seat.stack;
    seat.stack = stack;
    const record = this.state.records[id];
    if (record) record.bought += change;
    this.state.totalBought += change;
  }

  positions(): [number | null, number | null, number | null] {
    const { buttonSeat, smallBlindSeat, smallDead, bigBlindSeat } = this.state;
    return [buttonSeat, smallDead ? null : smallBlindSeat, bigBlindSeat];
  }

  /** Replaces the hole cards and what is still to come on the board (before the flop). */
  rig(hands: Record<string, string>, board: string): void {
    for (const [id, cards] of Object.entries(hands))
      this.seat(id).cards = cards.split(" ") as Card[];
    this.state.deck = board.split(" ") as Card[];
  }

  eventsOf<T extends GameEvent["type"]>(type: T): Extract<GameEvent, { type: T }>[] {
    return this.events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);
  }

  check(): void {
    const { state } = this;
    const stacks = state.seats.reduce((sum, s) => sum + s.stack, 0);
    expect(stacks + chipsInHand(state)).toBe(state.totalBought - state.chipsOut);
    for (const seat of state.seats) {
      expect(Number.isInteger(seat.stack) && seat.stack >= 0).toBe(true);
      expect(seat.bet).toBeGreaterThanOrEqual(0);
      expect(seat.total).toBeGreaterThanOrEqual(seat.bet);
    }
  }
}
