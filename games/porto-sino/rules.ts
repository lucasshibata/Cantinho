import {
  ACTION_RULES, AID_GAIN, AWAY_TURN_MS, DUEL_STARTER_COINS, EXCHANGE_DRAW, EXCHANGE_MS, FINAL_MS, FORCED_COUP_COINS,
  HAND_SIZE, LOSE_MS, ODD_JOB_GAIN, REACT_CHOICES_MS, REVEAL_MS, SHOW_MS, SHOW_SHORT_MS, START_COINS, STEAL_MAX,
  SUSPENSE_MS, TAX_GAIN, TURN_CHOICES_MS,
} from "./constants";
import {
  aliveSeat, aliveSeats, buildDeck, clockRemaining, isAlive, isPaused, seatOf, setClock, shuffle,
  type Ctx, type Seat, type State, type Step,
} from "./state";
import {
  ACTION_KINDS, CHARACTERS,
  type ActionInfo, type ActionKind, type ActionOption, type Character, type Input, type LossReason, type MatchOptions,
  type PauseReason, type WindowStage,
} from "./types";

/*
 * declaration -> challenge -> block -> challenge of the block -> effect.
 * Every function changes the state in place and adds what happened to `ctx.events`.
 */

/** Why an input was refused (pt-BR), or null when it was accepted. */
export type Refusal = string | null;
/** Refused, but not worth telling the player (a late "Deixar passar"). */
export const SILENT = "";

/* ---------- What each player may do ---------- */

export function targetsFor(state: State, kind: ActionKind, actorId: string): string[] {
  return aliveSeats(state)
    .filter((s) => s.playerId !== actorId && (kind !== "steal" || s.coins > 0))
    .map((s) => s.playerId);
}

export const mustCoup = (seat: Seat): boolean => seat.coins >= FORCED_COUP_COINS;

/** The valid actions of whoever is on turn; empty for everybody else. */
export function actionsFor(state: State, playerId: string): ActionOption[] {
  const seat = aliveSeat(state, playerId);
  if (!seat || state.phase !== "turn" || state.turnId !== playerId || isPaused(state)) return [];
  const options: ActionOption[] = [];
  for (const kind of ACTION_KINDS) {
    const rule = ACTION_RULES[kind];
    if (seat.coins < rule.cost || (mustCoup(seat) && kind !== "coup")) continue;
    const targetIds = rule.needsTarget ? targetsFor(state, kind, playerId) : null;
    if (targetIds?.length === 0) continue;
    options.push({ kind, targetIds });
  }
  return options;
}

/** Who the open window is for. */
export function eligibleIds(state: State): string[] {
  const { action, window } = state;
  if (!action || !window) return [];
  const alive = aliveSeats(state).map((s) => s.playerId);
  if (window.stage === "challenge_block") return alive.filter((id) => id !== action.block?.byId);
  if (window.stage === "block" && action.targetId) return alive.filter((id) => id === action.targetId);
  return alive.filter((id) => id !== action.actorId);
}

/** What a player may answer in the open window. Depends only on what is public. */
export function reactFor(state: State, playerId: string): { seq: number; canChallenge: boolean; blockWith: Character[] } | null {
  const { window, action } = state;
  if (state.phase !== "react" || !window || !action) return null;
  if (window.passedIds.includes(playerId) || !eligibleIds(state).includes(playerId)) return null;
  const blocking = window.stage === "block";
  return { seq: window.seq, canChallenge: !blocking, blockWith: blocking ? [...ACTION_RULES[action.kind].blockedBy] : [] };
}

/* ---------- Flow ---------- */

function show(state: State, ctx: Ctx, next: Step, ms = SHOW_MS): void {
  state.phase = "show";
  state.next = next;
  state.window = null;
  state.reveal = null;
  state.loss = null;
  setClock(state, ctx, ms);
}

function startTurn(state: State, ctx: Ctx, playerId: string): void {
  state.phase = "turn";
  state.turnId = playerId;
  state.turnSeq++;
  state.action = null;
  state.window = null;
  state.reveal = null;
  state.loss = null;
  state.next = null;
  setClock(state, ctx, seatOf(state, playerId)?.away ? AWAY_TURN_MS : state.options.turnMs);
}

function nextTurn(state: State, ctx: Ctx): void {
  const from = state.seats.findIndex((s) => s.playerId === state.turnId);
  const count = state.seats.length;
  for (let i = 1; i <= count; i++) {
    const seat = state.seats[(from + i) % count];
    if (seat && isAlive(seat)) return startTurn(state, ctx, seat.playerId);
  }
}

function finishMatch(state: State, ctx: Ctx): void {
  const winner = aliveSeats(state)[0];
  if (winner) {
    winner.place = 1;
    winner.wins++;
    state.winnerId = winner.playerId;
    ctx.events.push({ type: "game_over", winnerId: winner.playerId });
  }
  for (const seat of state.seats) seat.points += state.seats.length + 1 - (seat.place ?? state.seats.length);
  state.phase = "final";
  state.turnId = null;
  state.action = null;
  state.window = null;
  state.reveal = null;
  state.loss = null;
  state.next = null;
  state.leaderPaused = false;
  setClock(state, ctx, FINAL_MS);
}

/** Goes on with the action on the table. */
function proceed(state: State, ctx: Ctx, step: Step): void {
  if (aliveSeats(state).length <= 1) return finishMatch(state, ctx);
  const { action } = state;
  if (step === "end" || !action || !aliveSeat(state, action.actorId)) return nextTurn(state, ctx);
  if (step === "block_window" && ACTION_RULES[action.kind].blockedBy.length > 0) return openWindow(state, ctx, "block");
  applyEffect(state, ctx, action);
}

function openWindow(state: State, ctx: Ctx, stage: WindowStage): void {
  state.phase = "react";
  state.reveal = null;
  state.loss = null;
  state.next = null;
  state.window = { seq: ++state.windowSeq, stage, passedIds: [] };
  setClock(state, ctx, state.options.reactMs);
  closeIfAnswered(state, ctx);
}

/** Everybody the window is for let it pass (somebody away counts as passing). */
function closeIfAnswered(state: State, ctx: Ctx): void {
  const { window } = state;
  if (!window) return;
  const waiting = eligibleIds(state).some((id) => !window.passedIds.includes(id) && !seatOf(state, id)?.away);
  if (!waiting) closeWindow(state, ctx);
}

/** Nobody reacted. */
function closeWindow(state: State, ctx: Ctx): void {
  const { window, action } = state;
  state.window = null;
  if (window?.stage === "challenge_action") return proceed(state, ctx, "block_window");
  if (window?.stage === "challenge_block" && action) {
    blockStands(ctx, action);
    return show(state, ctx, "end");
  }
  proceed(state, ctx, "effect");
}

function blockStands(ctx: Ctx, action: ActionInfo): void {
  if (!action.block) return;
  ctx.events.push({ type: "blocked", playerId: action.block.byId, actorId: action.actorId, kind: action.kind });
}

function applyEffect(state: State, ctx: Ctx, action: ActionInfo): void {
  const actor = seatOf(state, action.actorId);
  if (!actor) return nextTurn(state, ctx);
  const gain = (coins: number) => {
    actor.coins += coins;
    ctx.events.push({ type: "gained", playerId: actor.playerId, coins, kind: action.kind });
    show(state, ctx, "end", action.kind === "odd_job" ? SHOW_SHORT_MS : SHOW_MS);
  };
  switch (action.kind) {
    case "odd_job":
      return gain(ODD_JOB_GAIN);
    case "aid":
      return gain(AID_GAIN);
    case "tax":
      return gain(TAX_GAIN);
    case "swap":
      state.drawn = state.deck.splice(-EXCHANGE_DRAW);
      state.phase = "exchange";
      state.window = null;
      return setClock(state, ctx, actor.away ? AWAY_TURN_MS : EXCHANGE_MS);
  }
  const target = aliveSeat(state, action.targetId);
  if (!target) {
    // Out in the middle of the action (challenged and lost the last influence).
    ctx.events.push({ type: "fizzled", playerId: actor.playerId, kind: action.kind });
    return show(state, ctx, "end");
  }
  if (action.kind === "steal") {
    const coins = Math.min(STEAL_MAX, target.coins);
    target.coins -= coins;
    actor.coins += coins;
    ctx.events.push({ type: "stole", playerId: actor.playerId, targetId: target.playerId, coins });
    return show(state, ctx, "end");
  }
  startLoss(state, ctx, target.playerId, action.kind === "coup" ? "coup" : "strike", "end");
}

/* ---------- Challenges ---------- */

function startReveal(state: State, ctx: Ctx, challengerId: string): void {
  const { action, window } = state;
  if (!action || !window) return;
  const ofBlock = window.stage === "challenge_block";
  const claimantId = ofBlock ? action.block?.byId : action.actorId;
  const character = ofBlock ? action.block?.character : ACTION_RULES[action.kind].character;
  const claimant = seatOf(state, claimantId ?? null);
  if (!claimant || !character) return;
  ctx.events.push({ type: "challenge", playerId: challengerId, claimantId: claimant.playerId, character });
  state.phase = "reveal";
  state.window = null;
  state.reveal = {
    claimantId: claimant.playerId,
    challengerId,
    character,
    ofBlock,
    honest: null,
    truth: claimant.hand.some((c) => c.character === character),
  };
  setClock(state, ctx, SUSPENSE_MS);
}

/** End of the suspense: everybody learns the answer. */
function showAnswer(state: State, ctx: Ctx): void {
  const { reveal } = state;
  if (!reveal) return;
  reveal.honest = reveal.truth;
  const { claimantId, challengerId, character, honest } = reveal;
  ctx.events.push({ type: "revealed", claimantId, challengerId, character, honest });
  const claimant = seatOf(state, claimantId);
  const index = claimant?.hand.findIndex((c) => c.character === character) ?? -1;
  const shown = claimant?.hand[index];
  if (honest && claimant && shown) {
    // The card goes back and the deck is shuffled before the new one is drawn.
    state.deck = shuffle([...state.deck, shown], ctx.random);
    const fresh = state.deck.pop();
    if (fresh) claimant.hand[index] = fresh;
  }
  setClock(state, ctx, REVEAL_MS);
}

/** After the answer: who was wrong pays for it. */
function settleReveal(state: State, ctx: Ctx): void {
  const { reveal, action } = state;
  if (!reveal || !action) return;
  const { claimantId, challengerId, honest, ofBlock } = reveal;
  state.reveal = null;
  if (ofBlock) {
    if (honest) {
      blockStands(ctx, action);
      return startLoss(state, ctx, challengerId, "wrong_challenge", "end");
    }
    action.block = null;
    return startLoss(state, ctx, claimantId, "bluff", "effect");
  }
  if (honest) return startLoss(state, ctx, challengerId, "wrong_challenge", "block_window");
  refund(state, ctx, action);
  startLoss(state, ctx, claimantId, "bluff", "end");
}

/** The cost comes back when the claim was unmasked (not when it was blocked). */
function refund(state: State, ctx: Ctx, action: ActionInfo): void {
  const actor = seatOf(state, action.actorId);
  const { cost } = ACTION_RULES[action.kind];
  if (!actor || actor.gone || cost === 0) return;
  actor.coins += cost;
  ctx.events.push({ type: "refunded", playerId: actor.playerId, coins: cost });
}

/* ---------- Losing influences ---------- */

function startLoss(state: State, ctx: Ctx, playerId: string, reason: LossReason, next: Step): void {
  const seat = aliveSeat(state, playerId);
  if (!seat) return proceed(state, ctx, next);
  state.phase = "lose";
  state.window = null;
  state.loss = { playerId, reason };
  state.next = next;
  const [only, second] = seat.hand;
  if (only && !second) return loseCard(state, ctx, seat, only.id);
  setClock(state, ctx, seat.away ? AWAY_TURN_MS : LOSE_MS);
}

function eliminate(state: State, seat: Seat): void {
  // The coins go back to the bank.
  seat.coins = 0;
  seat.place = aliveSeats(state).length + 1;
}

function loseCard(state: State, ctx: Ctx, seat: Seat, cardId: string): void {
  const card = seat.hand.find((c) => c.id === cardId);
  const { loss, next } = state;
  if (!card || !loss) return;
  seat.hand = seat.hand.filter((c) => c.id !== cardId);
  seat.revealed.push(card.character);
  ctx.events.push({ type: "lost", playerId: seat.playerId, character: card.character, reason: loss.reason });
  if (seat.hand.length === 0) {
    eliminate(state, seat);
    ctx.events.push({ type: "eliminated", playerId: seat.playerId, place: seat.place ?? 0 });
  }
  show(state, ctx, next ?? "end");
}

function finishExchange(state: State, ctx: Ctx, seat: Seat, keepIds: readonly string[]): void {
  const pool = [...seat.hand, ...state.drawn];
  seat.hand = pool.filter((c) => keepIds.includes(c.id));
  state.deck = shuffle([...state.deck, ...pool.filter((c) => !keepIds.includes(c.id))], ctx.random);
  state.drawn = [];
  ctx.events.push({ type: "exchanged", playerId: seat.playerId });
  show(state, ctx, "end");
}

/* ---------- Inputs ---------- */

function startMatch(state: State, ctx: Ctx): void {
  state.seats = state.seats.filter((s) => !s.gone);
  state.match++;
  state.deck = shuffle(buildDeck(), ctx.random);
  state.drawn = [];
  state.winnerId = null;
  state.leaderPaused = false;
  for (const seat of state.seats) {
    seat.hand = state.deck.splice(-HAND_SIZE);
    seat.revealed = [];
    seat.coins = START_COINS;
    seat.place = null;
  }
  const first = state.seats[Math.floor(ctx.random() * state.seats.length)];
  if (!first) return;
  if (state.seats.length === 2) first.coins = DUEL_STARTER_COINS;
  ctx.events.push({ type: "match_start", firstId: first.playerId });
  startTurn(state, ctx, first.playerId);
}

function declare(state: State, ctx: Ctx, actor: Seat, kind: ActionKind, targetId: string | null): void {
  const rule = ACTION_RULES[kind];
  actor.coins -= rule.cost;
  state.action = { actorId: actor.playerId, kind, targetId, block: null };
  ctx.events.push({ type: "declared", playerId: actor.playerId, kind, targetId });
  if (rule.character) return openWindow(state, ctx, "challenge_action");
  // Long enough to read who is about to lose an influence.
  if (kind === "coup") return show(state, ctx, "effect", SHOW_SHORT_MS);
  proceed(state, ctx, "block_window");
}

function act(state: State, ctx: Ctx, playerId: string, kind: ActionKind, targetId: string | undefined): Refusal {
  const actor = aliveSeat(state, playerId);
  if (!actor || state.phase !== "turn" || state.turnId !== playerId) return "Não é a sua vez";
  if (mustCoup(actor) && kind !== "coup") return `Com ${FORCED_COUP_COINS} moedas ou mais, o Golpe é obrigatório`;
  if (actor.coins < ACTION_RULES[kind].cost) return "Faltam moedas";
  if (!ACTION_RULES[kind].needsTarget) {
    declare(state, ctx, actor, kind, null);
    return null;
  }
  if (!targetId || !targetsFor(state, kind, playerId).includes(targetId)) return "Escolha outro alvo";
  declare(state, ctx, actor, kind, targetId);
  return null;
}

function react(state: State, ctx: Ctx, playerId: string, input: Extract<Input, { type: "challenge" | "block" | "pass" }>): Refusal {
  const open = reactFor(state, playerId);
  const { window, action } = state;
  if (!open || !window || !action || open.seq !== input.seq) return input.type === "pass" ? SILENT : "A mesa já seguiu";
  if (input.type === "pass") {
    window.passedIds.push(playerId);
    closeIfAnswered(state, ctx);
    return null;
  }
  if (input.type === "challenge") {
    if (!open.canChallenge) return "Agora só dá para bloquear";
    startReveal(state, ctx, playerId);
    return null;
  }
  if (!open.blockWith.includes(input.character)) return "Esse personagem não bloqueia isso";
  action.block = { byId: playerId, character: input.character };
  ctx.events.push({ type: "block", playerId, character: input.character, kind: action.kind, actorId: action.actorId });
  openWindow(state, ctx, "challenge_block");
  return null;
}

function lose(state: State, ctx: Ctx, playerId: string, cardId: string): Refusal {
  const seat = aliveSeat(state, playerId);
  if (!seat || state.phase !== "lose" || state.loss?.playerId !== playerId) return SILENT;
  if (!seat.hand.some((c) => c.id === cardId)) return "Escolha uma das suas cartas";
  loseCard(state, ctx, seat, cardId);
  return null;
}

function exchange(state: State, ctx: Ctx, playerId: string, keepIds: readonly string[]): Refusal {
  const seat = aliveSeat(state, playerId);
  if (!seat || state.phase !== "exchange" || state.action?.actorId !== playerId) return SILENT;
  const pool = [...seat.hand, ...state.drawn].map((c) => c.id);
  const valid = new Set(keepIds).size === seat.hand.length && keepIds.length === seat.hand.length && keepIds.every((id) => pool.includes(id));
  if (!valid) return `Fique com ${seat.hand.length} ${seat.hand.length === 1 ? "carta" : "cartas"}`;
  finishExchange(state, ctx, seat, keepIds);
  return null;
}

const ALWAYS: ReadonlySet<Input["type"]> = new Set(["pause", "resume", "set_options", "start", "rematch", "finish"]);

/** `finish` is accepted here (leader, final) and carried out by the server. */
export function applyInput(state: State, ctx: Ctx, playerId: string, input: Input): Refusal {
  if (isPaused(state) && !ALWAYS.has(input.type)) return "A partida está pausada";
  if (ALWAYS.has(input.type) && ctx.leaderId !== playerId) return "Só o líder pode fazer isso";
  switch (input.type) {
    case "set_options":
      if (state.phase !== "setup") return "A partida já começou";
      state.options = { ...state.options, ...input.options };
      return null;
    case "start":
      if (state.phase !== "setup") return SILENT;
      if (state.seats.length < 2) return "Faltam jogadores";
      startMatch(state, ctx);
      return null;
    case "rematch":
      if (state.phase !== "final") return SILENT;
      if (state.seats.filter((s) => !s.gone).length < 2) return "Faltam jogadores para a revanche";
      startMatch(state, ctx);
      return null;
    case "finish":
      return state.phase === "final" ? null : SILENT;
    case "pause":
    case "resume":
      if (state.phase === "setup" || state.phase === "final") return SILENT;
      setPause(state, ctx, "leader", input.type === "pause");
      return null;
    case "act":
      return act(state, ctx, playerId, input.kind, input.targetId);
    case "lose":
      return lose(state, ctx, playerId, input.cardId);
    case "exchange":
      return exchange(state, ctx, playerId, input.keepIds);
    default:
      return react(state, ctx, playerId, input);
  }
}

/** Freezes the clock while anybody (the leader or the missing TV) holds the match. */
export function setPause(state: State, ctx: Ctx, reason: PauseReason, on: boolean): void {
  if (reason === "leader") state.leaderPaused = on;
  else state.tvGone = on;
  const { clock } = state;
  if (!clock) return;
  const paused = isPaused(state);
  if (paused && clock.left === null) {
    clock.left = clockRemaining(clock, ctx.now);
    clock.endsAt = null;
  } else if (!paused && clock.left !== null) {
    clock.endsAt = ctx.now + clock.left;
    clock.left = null;
  }
}

/* ---------- Clock and absences ---------- */

/** The clock ran out. In `final` the server ends the game instead. */
export function timeout(state: State, ctx: Ctx): void {
  const pick = <T>(items: readonly T[]): T | undefined => items[Math.floor(ctx.random() * items.length)];
  switch (state.phase) {
    case "turn": {
      const actor = aliveSeat(state, state.turnId);
      if (!actor) return nextTurn(state, ctx);
      if (!mustCoup(actor)) return declare(state, ctx, actor, "odd_job", null);
      return declare(state, ctx, actor, "coup", pick(targetsFor(state, "coup", actor.playerId)) ?? null);
    }
    case "react":
      return closeWindow(state, ctx);
    case "reveal":
      return state.reveal?.honest === null ? showAnswer(state, ctx) : settleReveal(state, ctx);
    case "lose": {
      const seat = aliveSeat(state, state.loss?.playerId ?? null);
      const card = seat && pick(seat.hand);
      return seat && card ? loseCard(state, ctx, seat, card.id) : proceed(state, ctx, state.next ?? "end");
    }
    case "exchange": {
      const seat = aliveSeat(state, state.action?.actorId ?? null);
      return seat ? finishExchange(state, ctx, seat, seat.hand.map((c) => c.id)) : nextTurn(state, ctx);
    }
    case "show":
      return proceed(state, ctx, state.next ?? "end");
    case "setup":
    case "final":
  }
}

/** Who the table is waiting for outside of a window. */
export function actingId(state: State): string | null {
  if (state.phase === "turn") return state.turnId;
  if (state.phase === "lose") return state.loss?.playerId ?? null;
  return state.phase === "exchange" ? (state.action?.actorId ?? null) : null;
}

/** Disconnected for too long (stops holding the table) or back. */
export function setAway(state: State, ctx: Ctx, playerId: string, away: boolean): void {
  const seat = seatOf(state, playerId);
  if (!seat || seat.away === away) return;
  seat.away = away;
  if (!away) return;
  if (state.phase === "react") closeIfAnswered(state, ctx);
  else if (actingId(state) === playerId && state.clock && clockRemaining(state.clock, ctx.now) > AWAY_TURN_MS)
    setClock(state, ctx, AWAY_TURN_MS);
}

/** Left the room for good: the influences are turned over and the play goes on without them. */
export function leave(state: State, ctx: Ctx, playerId: string): void {
  const seat = seatOf(state, playerId);
  if (!seat || seat.gone) return;
  if (state.phase === "setup") {
    state.seats = state.seats.filter((s) => s !== seat);
    return;
  }
  const wasAlive = isAlive(seat);
  seat.gone = true;
  if (state.phase === "final" || !wasAlive) return;
  const wasActing = actingId(state) === playerId;
  const { action, reveal } = state;
  seat.revealed.push(...seat.hand.map((c) => c.character));
  seat.hand = [];
  eliminate(state, seat);
  ctx.events.push({ type: "left", playerId });
  if (state.phase === "exchange" && wasActing) {
    state.deck = shuffle([...state.deck, ...state.drawn], ctx.random);
    state.drawn = [];
  }
  if (aliveSeats(state).length <= 1) return finishMatch(state, ctx);
  if (wasActing) return proceed(state, ctx, state.phase === "lose" ? (state.next ?? "end") : "end");
  if (state.phase === "reveal" && reveal?.claimantId === playerId && reveal.honest === null) {
    if (action) action.block = null;
    return proceed(state, ctx, reveal.ofBlock ? "effect" : "end");
  }
  if (state.phase !== "react" || !action) return;
  if (action.actorId === playerId) return show(state, ctx, "end", SHOW_SHORT_MS);
  if (action.targetId === playerId) {
    refund(state, ctx, action);
    return show(state, ctx, "end", SHOW_SHORT_MS);
  }
  if (action.block?.byId === playerId) {
    action.block = null;
    return proceed(state, ctx, "effect");
  }
  closeIfAnswered(state, ctx);
}

/* ---------- Untrusted inputs ---------- */

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
const oneOf = <T>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v);

function parseOptions(raw: unknown): Partial<MatchOptions> | null {
  if (!isRecord(raw)) return null;
  const options: Partial<MatchOptions> = {};
  if (raw.turnMs !== undefined) {
    if (!oneOf(TURN_CHOICES_MS, raw.turnMs)) return null;
    options.turnMs = raw.turnMs;
  }
  if (raw.reactMs !== undefined) {
    if (!oneOf(REACT_CHOICES_MS, raw.reactMs)) return null;
    options.reactMs = raw.reactMs;
  }
  return options;
}

export function parseInput(raw: unknown): Input | null {
  if (!isRecord(raw)) return null;
  const { type } = raw;
  switch (type) {
    case "start":
    case "pause":
    case "resume":
    case "rematch":
    case "finish":
      return { type };
    case "set_options": {
      const options = parseOptions(raw.options);
      return options && { type, options };
    }
    case "act":
      if (!oneOf(ACTION_KINDS, raw.kind)) return null;
      if (raw.targetId === undefined || raw.targetId === null) return { type, kind: raw.kind };
      return isId(raw.targetId) ? { type, kind: raw.kind, targetId: raw.targetId } : null;
    case "challenge":
    case "pass":
      return Number.isSafeInteger(raw.seq) ? { type, seq: raw.seq as number } : null;
    case "block":
      if (!Number.isSafeInteger(raw.seq) || !oneOf(CHARACTERS, raw.character)) return null;
      return { type, seq: raw.seq as number, character: raw.character };
    case "lose":
      return isId(raw.cardId) ? { type, cardId: raw.cardId } : null;
    case "exchange":
      if (!Array.isArray(raw.keepIds) || raw.keepIds.length > HAND_SIZE || !raw.keepIds.every(isId)) return null;
      return { type, keepIds: raw.keepIds };
    default:
      return null;
  }
}
