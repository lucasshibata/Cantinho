import {
  CARDS_PER_HAND,
  LOG_SIZE,
  DEFAULT_TURN_MS,
  TABLE_SIZES,
  TARGET,
  TAUNTS,
  TAUNT_GAP_MS,
  TAUNT_MAX_PER_WINDOW,
  TAUNT_WINDOW_MS,
  TURN_CHOICES_MS,
  VARIANT_RULES,
} from "./constants";
import { buildDeck, manilhaLevel, shuffle, strength } from "./deck";
import { handWinner, otherTeam, seatAfter, teamOf, trickOutcome } from "./scoring";
import {
  DECKS,
  VARIANTS,
  type Card,
  type GameEvent,
  type HandEndReason,
  type HandKind,
  type Input,
  type MatchOptions,
  type RaiseName,
  type SuggestionChoice,
  type Team,
  type Trick,
  type State,
} from "./types";

/** What the engine needs from outside. */
export interface Ctx {
  now: number;
  random: () => number;
  /** Who may set up the match and ask for a rematch. */
  leaderId: string | null;
}

export type Result =
  { ok: true; events: GameEvent[]; finish?: boolean } | { ok: false; error: string };

interface PlayerRef {
  id: string;
  name: string;
  isBot: boolean;
}

export function createInitialState(players: readonly PlayerRef[]): State {
  return {
    phase: "setup",
    options: { variant: "paulista", deck: "full", turnMs: DEFAULT_TURN_MS },
    seats: players.map((p) => ({ playerId: p.id, name: p.name, isBot: p.isBot, gone: false })),
    points: [0, 0],
    wins: {},
    matches: 0,
    hand: 0,
    handKind: "normal",
    dealerId: "",
    hands: {},
    vira: null,
    value: VARIANT_RULES.paulista.base,
    lastRaiseTeam: null,
    pending: null,
    tricks: [],
    turnId: "",
    deciderId: null,
    suggestions: {},
    turnSeq: 0,
    result: null,
    winnerTeam: null,
    paused: false,
    taunts: {},
    log: [],
  };
}

/* --------------------------------- Parsing --------------------------------- */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 64;

function parseOptions(raw: unknown): Partial<MatchOptions> | null {
  if (!isRecord(raw)) return null;
  const options: Partial<MatchOptions> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key === "variant") {
      const variant = VARIANTS.find((v) => v === value);
      if (!variant) return null;
      options.variant = variant;
    } else if (key === "deck") {
      const deck = DECKS.find((d) => d === value);
      if (!deck) return null;
      options.deck = deck;
    } else if (key === "turnMs") {
      const turnMs = TURN_CHOICES_MS.find((t) => t === value);
      if (turnMs === undefined) return null;
      options.turnMs = turnMs;
    } else return null;
  }
  return options;
}

export function parseInput(raw: unknown): Input | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case "set_options": {
      const options = parseOptions(raw.options);
      return options ? { type: "set_options", options } : null;
    }
    case "swap_seats":
      return isId(raw.aId) && isId(raw.bId) && raw.aId !== raw.bId
        ? { type: "swap_seats", aId: raw.aId, bId: raw.bId }
        : null;
    case "shuffle_teams":
    case "start":
    case "raise":
    case "accept":
    case "run":
    case "finish":
      return { type: raw.type };
    case "play": {
      const { slot, faceDown } = raw;
      if (typeof slot !== "number" || !Number.isInteger(slot) || slot < 0 || slot >= CARDS_PER_HAND)
        return null;
      if (faceDown !== undefined && typeof faceDown !== "boolean") return null;
      return { type: "play", slot, ...(faceDown ? { faceDown } : {}) };
    }
    case "suggest": {
      const { choice } = raw;
      return choice === "accept" || choice === "run" || choice === "raise"
        ? { type: "suggest", choice }
        : null;
    }
    case "taunt":
      return isId(raw.tauntId) ? { type: "taunt", tauntId: raw.tauntId } : null;
    case "rematch":
      return typeof raw.swapTeams === "boolean"
        ? { type: "rematch", swapTeams: raw.swapTeams }
        : null;
    default:
      return null;
  }
}

/* --------------------------------- Queries --------------------------------- */

/** Who has to act now: play, answer a raise or decide the 11/10 hand. */
export function actingId(state: State): string | null {
  if (state.phase === "decision") return state.deciderId;
  if (state.phase === "playing") return state.pending?.responderId ?? state.turnId;
  return null;
}

/** Paulista 11 to 11: nobody sees the own cards. */
export function isBlind(state: State): boolean {
  return state.handKind === "iron" && state.options.variant === "paulista";
}

function nextRaise(state: State, above: number): { name: RaiseName; value: number } | null {
  return VARIANT_RULES[state.options.variant].raises.find((r) => r.value > above) ?? null;
}

/** The raise `playerId` may ask for now, or null. */
export function raiseFor(
  state: State,
  playerId: string,
): { name: RaiseName; value: number } | null {
  if (state.phase !== "playing" || state.handKind !== "normal") return null;
  const { pending } = state;
  if (pending) return pending.responderId === playerId ? nextRaise(state, pending.value) : null;
  if (state.turnId !== playerId || state.lastRaiseTeam === teamOf(state, playerId)) return null;
  return nextRaise(state, state.value);
}

/** Weakest card still in hand (the first slot when the cards are blind). */
export function weakestSlot(state: State, playerId: string): number {
  const hand = state.hands[playerId] ?? [];
  let best = -1;
  let low = Infinity;
  hand.forEach((card, slot) => {
    if (!card) return;
    const value = isBlind(state) ? 0 : strength(card, state.options, state.vira);
    if (value < low) {
      low = value;
      best = slot;
    }
  });
  return best;
}

/** 0 when the player may taunt now; otherwise how long to wait. */
export function tauntWaitMs(state: State, playerId: string, now: number): number {
  const recent = (state.taunts[playerId] ?? []).filter((t) => now - t < TAUNT_WINDOW_MS);
  const last = recent.at(-1);
  const gap = last === undefined ? 0 : last + TAUNT_GAP_MS - now;
  const full =
    recent.length >= TAUNT_MAX_PER_WINDOW ? (recent[0] as number) + TAUNT_WINDOW_MS - now : 0;
  return Math.max(0, gap, full);
}

/* -------------------------------- Mutations -------------------------------- */

/** Records a public event for the caller to send and keeps the last ones in the views. */
function emit(state: State, events: GameEvent[], event: GameEvent): void {
  events.push(event);
  const seq = (state.log.at(-1)?.seq ?? 0) + 1;
  state.log = [...state.log, { seq, event }].slice(-LOG_SIZE);
}

const emptyTrick = (): Trick => ({ cards: [], winnerTeam: null, winnerId: null, done: false });

function dealHand(state: State, ctx: Ctx, events: GameEvent[]): void {
  const ids = state.seats.map((s) => s.playerId);
  state.hand += 1;
  state.dealerId =
    state.hand === 1
      ? (ids[Math.floor(ctx.random() * ids.length)] as string)
      : seatAfter(state, state.dealerId);

  const deck = shuffle(buildDeck(state.options), ctx.random);
  state.hands = Object.fromEntries(ids.map((id) => [id, deck.splice(0, CARDS_PER_HAND)]));
  state.vira = state.options.variant === "paulista" ? (deck[0] as Card) : null;

  const rules = VARIANT_RULES[state.options.variant];
  const there = state.points.filter((p) => p >= rules.specialAt).length;
  const kind: HandKind = there === 2 ? "iron" : there === 1 ? "eleven" : "normal";
  state.handKind = kind;
  state.value =
    kind === "eleven" || (kind === "iron" && state.options.variant === "mineiro")
      ? rules.specialValue
      : rules.base;
  state.lastRaiseTeam = null;
  state.pending = null;
  state.suggestions = {};
  state.result = null;
  state.tricks = [emptyTrick()];
  state.turnId = seatAfter(state, state.dealerId);
  state.deciderId = null;
  state.phase = "playing";
  if (kind === "eleven") {
    const team: Team = state.points[0] >= rules.specialAt ? 0 : 1;
    // First of that team counting from the "mão".
    state.deciderId =
      teamOf(state, state.turnId) === team ? state.turnId : seatAfter(state, state.turnId);
    state.phase = "decision";
  }
  state.turnSeq += 1;
  emit(state, events, {
    type: "hand_start",
    hand: state.hand,
    kind,
    value: state.value,
    vira: state.vira,
  });
}

/** Deals the first hand of a match (points at zero). */
export function startMatch(state: State, ctx: Ctx): GameEvent[] {
  const events: GameEvent[] = [];
  state.points = [0, 0];
  state.hand = 0;
  state.winnerTeam = null;
  emit(state, events, { type: "match_start", variant: state.options.variant });
  dealHand(state, ctx, events);
  return events;
}

function backToSetup(state: State): void {
  state.phase = "setup";
  state.points = [0, 0];
  state.hand = 0;
  state.handKind = "normal";
  state.dealerId = "";
  state.hands = {};
  state.vira = null;
  state.value = VARIANT_RULES[state.options.variant].base;
  state.lastRaiseTeam = null;
  state.pending = null;
  state.tricks = [];
  state.turnId = "";
  state.deciderId = null;
  state.suggestions = {};
  state.result = null;
  state.winnerTeam = null;
  state.turnSeq += 1;
}

function endHand(
  state: State,
  winnerTeam: Team | null,
  points: number,
  reason: HandEndReason,
  events: GameEvent[],
): void {
  if (winnerTeam !== null) {
    state.points[winnerTeam] = Math.min(TARGET, state.points[winnerTeam] + points);
  }
  state.pending = null;
  state.suggestions = {};
  state.deciderId = null;
  state.result = { hand: state.hand, reason, winnerTeam, points: winnerTeam === null ? 0 : points };
  state.phase = "hand_end";
  emit(state, events, { type: "hand_end", result: state.result });
}

/** Ends the `trick_end` or `hand_end` pause. */
export function advance(state: State, ctx: Ctx): GameEvent[] {
  const events: GameEvent[] = [];
  if (state.phase === "trick_end") {
    const winner = handWinner(state.tricks.map((t) => t.winnerTeam));
    if (winner === "nobody") endHand(state, null, 0, "all_tied", events);
    else if (winner !== null) {
      // Paulista 11 to 11: the hand decides the match.
      const points = isBlind(state) ? TARGET - state.points[winner] : state.value;
      endHand(state, winner, points, "tricks", events);
    } else {
      state.turnId = trickOutcome(state, state.tricks.at(-1)?.cards ?? []).nextId;
      state.tricks.push(emptyTrick());
      state.phase = "playing";
      state.turnSeq += 1;
    }
  } else if (state.phase === "hand_end") {
    const winnerTeam = state.points[0] >= TARGET ? 0 : state.points[1] >= TARGET ? 1 : null;
    if (winnerTeam === null) dealHand(state, ctx, events);
    else {
      state.phase = "final";
      state.winnerTeam = winnerTeam;
      state.matches += 1;
      state.seats.forEach((seat, index) => {
        if (index % 2 === winnerTeam)
          state.wins[seat.playerId] = (state.wins[seat.playerId] ?? 0) + 1;
      });
      emit(state, events, { type: "game_over", winnerTeam });
    }
  }
  return events;
}

function play(state: State, playerId: string, slot: number, faceDown: boolean): Result {
  if (state.phase !== "playing" || state.turnId !== playerId) return fail("Não é a sua vez.");
  if (state.pending) return fail("Espere a resposta do pedido.");
  if (faceDown && state.tricks.length < 2) return fail("Carta encoberta só a partir da 2ª vaza.");
  const hand = state.hands[playerId];
  const card = hand?.[slot];
  const trick = state.tricks.at(-1);
  if (!hand || !card || !trick) return fail("Essa carta não está na sua mão.");

  const events: GameEvent[] = [];
  hand[slot] = null;
  // A face down card is forgotten here: its identity never leaves this function.
  const shown = faceDown ? null : card;
  trick.cards.push({ playerId, card: shown });
  emit(state, events, {
    type: "played",
    playerId,
    card: shown,
    manilha: shown ? manilhaLevel(shown, state.options, state.vira) : null,
  });

  state.turnSeq += 1;
  if (trick.cards.length < state.seats.length) {
    state.turnId = seatAfter(state, playerId);
  } else {
    const { winnerTeam, winnerId } = trickOutcome(state, trick.cards);
    trick.winnerTeam = winnerTeam;
    trick.winnerId = winnerId;
    trick.done = true;
    state.phase = "trick_end";
    emit(state, events, { type: "trick_end", trick: state.tricks.length, winnerTeam, winnerId });
  }
  return { ok: true, events };
}

function raise(state: State, playerId: string): Result {
  const next = raiseFor(state, playerId);
  const team = teamOf(state, playerId);
  if (!next || team === null) return fail("Agora não dá para pedir isso.");
  // Raising as the responder accepts what was pending.
  if (state.pending) {
    state.value = state.pending.value;
    state.lastRaiseTeam = state.pending.byTeam;
  }
  state.pending = {
    raise: next.name,
    value: next.value,
    byId: playerId,
    byTeam: team,
    responderId: seatAfter(state, playerId),
  };
  state.suggestions = {};
  state.turnSeq += 1;
  const events: GameEvent[] = [];
  emit(state, events, { type: "raised", playerId, raise: next.name, value: next.value });
  return { ok: true, events };
}

function answer(state: State, playerId: string, accept: boolean): Result {
  if (actingId(state) !== playerId) return fail("Não é você quem responde.");
  const team = teamOf(state, playerId) as Team;
  const events: GameEvent[] = [];
  if (state.phase === "decision") {
    const rules = VARIANT_RULES[state.options.variant];
    if (accept) {
      state.value = rules.specialValue;
      state.phase = "playing";
      state.deciderId = null;
      state.suggestions = {};
      state.turnSeq += 1;
      emit(state, events, { type: "eleven_play", playerId, value: state.value });
    } else {
      emit(state, events, { type: "eleven_run", playerId });
      endHand(state, otherTeam(team), rules.specialRun, "eleven_run", events);
    }
    return { ok: true, events };
  }
  const { pending } = state;
  if (!pending) return fail("Não há pedido para responder.");
  if (accept) {
    state.value = pending.value;
    state.lastRaiseTeam = pending.byTeam;
    state.pending = null;
    state.suggestions = {};
    state.turnSeq += 1;
    emit(state, events, { type: "accepted", playerId, value: state.value });
  } else {
    emit(state, events, { type: "ran", playerId });
    endHand(state, pending.byTeam, state.value, "run", events);
  }
  return { ok: true, events };
}

function suggest(state: State, playerId: string, choice: SuggestionChoice): Result {
  const acting = actingId(state);
  const asked = acting !== null && (state.phase === "decision" || state.pending !== null);
  const team = teamOf(state, playerId);
  if (!asked || acting === playerId || team === null || team !== teamOf(state, acting)) {
    return fail("Não há o que sugerir agora.");
  }
  if (choice === "raise" && !raiseFor(state, acting)) return fail("Não dá para aumentar.");
  state.suggestions[playerId] = choice;
  // No event: events reach every phone, opponents included.
  return { ok: true, events: [] };
}

function taunt(state: State, playerId: string, tauntId: string, now: number): Result {
  if (state.phase === "setup") return fail("Espere a partida começar.");
  if (!TAUNTS.some((t) => t.id === tauntId)) return fail("Provocação desconhecida.");
  if (tauntWaitMs(state, playerId, now) > 0)
    return fail("Calma! Espere um pouco para provocar de novo.");
  state.taunts[playerId] = [
    ...(state.taunts[playerId] ?? []).filter((t) => now - t < TAUNT_WINDOW_MS),
    now,
  ];
  const events: GameEvent[] = [];
  emit(state, events, { type: "taunt", playerId, tauntId });
  return { ok: true, events };
}

const fail = (error: string): Result => ({ ok: false, error });

export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  if (state.paused) return fail("Jogo pausado: a TV caiu.");
  if (!state.seats.some((s) => s.playerId === playerId)) return fail("Você está só assistindo.");
  const leader = ctx.leaderId === playerId;

  switch (input.type) {
    case "set_options":
    case "swap_seats":
    case "shuffle_teams":
    case "start": {
      if (!leader) return fail("Só o líder da mesa faz isso.");
      if (state.phase !== "setup") return fail("A partida já começou.");
      if (input.type === "set_options") {
        state.options = { ...state.options, ...input.options };
        state.value = VARIANT_RULES[state.options.variant].base;
      } else if (input.type === "swap_seats") {
        const a = state.seats.findIndex((s) => s.playerId === input.aId);
        const b = state.seats.findIndex((s) => s.playerId === input.bId);
        const first = state.seats[a];
        const second = state.seats[b];
        if (!first || !second) return fail("Jogador não está na mesa.");
        state.seats[a] = second;
        state.seats[b] = first;
      } else if (input.type === "shuffle_teams") {
        state.seats = shuffle(state.seats, ctx.random);
      } else {
        if (!TABLE_SIZES.some((size) => size === state.seats.length)) {
          return fail("Truco é 2x2 ou 3x3: falta gente para fechar as duplas.");
        }
        return { ok: true, events: startMatch(state, ctx) };
      }
      return { ok: true, events: [] };
    }
    case "play":
      return play(state, playerId, input.slot, input.faceDown === true);
    case "raise":
      return raise(state, playerId);
    case "accept":
      return answer(state, playerId, true);
    case "run":
      return answer(state, playerId, false);
    case "suggest":
      return suggest(state, playerId, input.choice);
    case "taunt":
      return taunt(state, playerId, input.tauntId, ctx.now);
    case "rematch":
    case "finish": {
      if (!leader) return fail("Só o líder da mesa faz isso.");
      if (state.phase !== "final") return fail("A partida ainda não acabou.");
      if (input.type === "finish") return { ok: true, events: [], finish: true };
      if (!input.swapTeams) return { ok: true, events: startMatch(state, ctx) };
      backToSetup(state);
      return { ok: true, events: [] };
    }
  }
}

/** The clock ran out for whoever had to act: runs, or plays the weakest card open. */
export function timeout(state: State, ctx: Ctx): GameEvent[] {
  const id = actingId(state);
  if (id === null) return [];
  const events: GameEvent[] = [];
  emit(state, events, { type: "timeout", playerId: id });
  const answering = state.phase === "decision" || state.pending !== null;
  const result = applyInput(
    state,
    id,
    answering ? { type: "run" } : { type: "play", slot: weakestSlot(state, id) },
    ctx,
  );
  return result.ok ? [...events, ...result.events] : events;
}
