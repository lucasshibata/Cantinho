import { ACTION_RULES } from "./constants";
import { applyInput, timeout } from "./rules";
import { buildDeck, createInitialState, seatOf, type Ctx, type State } from "./state";
import type { ActionKind, Card, Character, GameEvent, Input } from "./types";

export interface SeatSetup {
  hand: Character[];
  coins?: number;
  revealed?: Character[];
}

/** A table in the middle of a match, "a" on turn and leader, with the cards each test needs. */
export function table(setup: Record<string, SeatSetup>) {
  const ids = Object.keys(setup);
  const state = createInitialState(ids.map((id) => ({ id, name: id })));
  const events: GameEvent[] = [];
  const t = {
    state,
    events,
    now: 0,
    ctx: (): Ctx => ({ now: t.now, random: () => 0, leaderId: "a", events }),
    send: (id: string, input: Input) => applyInput(state, t.ctx(), id, input),
    ok(id: string, input: Input) {
      const refusal = t.send(id, input);
      if (refusal !== null) throw new Error(`refused: ${refusal}`);
    },
    refused(id: string, input: Input): string {
      const before = JSON.stringify(state);
      const refusal = t.send(id, input);
      if (refusal === null) throw new Error("should have been refused");
      if (JSON.stringify(state) !== before) throw new Error("a refused input changed the state");
      return refusal;
    },
    act: (id: string, kind: ActionKind, targetId?: string) => t.ok(id, { type: "act", kind, ...(targetId ? { targetId } : {}) }),
    seq: () => state.window?.seq ?? -1,
    challenge: (id: string) => t.ok(id, { type: "challenge", seq: t.seq() }),
    block: (id: string, character: Character) => t.ok(id, { type: "block", seq: t.seq(), character }),
    /** These let the window pass. */
    pass(...who: string[]) {
      const seq = t.seq();
      for (const id of who) t.ok(id, { type: "pass", seq });
    },
    /** The clock runs out. */
    tick(times = 1) {
      for (let i = 0; i < times; i++) timeout(state, t.ctx());
    },
    /** Runs the suspense and the answer of a challenge. */
    settle: () => t.tick(2),
    /** Loses the card of this character. */
    lose(id: string, character: Character) {
      const card = seat(id).hand.find((c) => c.character === character);
      t.ok(id, { type: "lose", cardId: card?.id ?? "?" });
    },
    coins: () => Object.fromEntries(state.seats.map((s) => [s.playerId, s.coins])),
    hand: (id: string) => seat(id).hand.map((c) => c.character),
    seat: (id: string) => seat(id),
    types: () => events.map((e) => e.type),
  };
  const seat = (id: string) => {
    const found = seatOf(state, id);
    if (!found) throw new Error(`no seat ${id}`);
    return found;
  };

  applyInput(state, t.ctx(), "a", { type: "start" });
  const deck = buildDeck();
  const take = (character: Character): Card => {
    const index = deck.findIndex((c) => c.character === character);
    const [card] = deck.splice(index, 1);
    if (index < 0 || !card) throw new Error(`no ${character} left`);
    return card;
  };
  for (const [id, { hand, coins = 2, revealed = [] }] of Object.entries(setup)) {
    Object.assign(seat(id), { hand: hand.map(take), coins, revealed: revealed.map((c) => take(c).character) });
  }
  state.deck = deck;
  state.turnId = "a";
  events.length = 0;
  return t;
}

export const cost = (kind: ActionKind) => ACTION_RULES[kind].cost;

/** Cards face down, lost, in the deck and with the Espiã: always the 15. */
export function countCards(state: State): number {
  return state.deck.length + state.drawn.length + state.seats.reduce((n, s) => n + s.hand.length + s.revealed.length, 0);
}
