import {
  DEFAULT_TARGET,
  HAND_SIZE,
  LAST_PENALTY,
  LAST_WINDOW_MS,
  MAX_MISSED_TURNS,
  RACE_MS,
  RACE_PENALTY,
  TARGETS,
  TURN_MS,
} from "./constants";
import { buildDeck, canGroup, isWild, shuffle } from "./deck";
import { activeIds, lightestHands, matchWinners, scoreRound } from "./scoring";
import { COLORS, MASS_MODES, type Card, type Color, type DrawReason, type GameEvent, type Input, type MatchOptions, type State } from "./types";

/*
 * Pure engine of Last One. Decisions the user made where the rules document was silent:
 * - whoever leaves (or is removed) while owing an accumulated draw takes the debt with them;
 * - the clock always draws just 1 card, even with "Comprar até conseguir jogar";
 * - room placing in a quick match: lighter hand first (scoring.ts).
 * Optional rules (nines, cut, block, swapZero, mass), also the user's:
 * - a blocked draw is canceled: nobody draws and the Skip skips nobody;
 * - in the race of the 9 the last one draws; when time is over, everybody who did not tap does.
 * On the third turn in a row lost to the clock the player is removed right away: drawing first
 * would change nothing, because the hand goes back to the draw pile.
 */

export interface Ctx {
  now: number;
  random: () => number;
  /** Who sets the options and skips the round result. */
  configurerId: string | null;
}

export type Result = { ok: true; events: GameEvent[] } | { ok: false; error: string };

export const DEFAULT_OPTIONS: MatchOptions = {
  mode: "quick",
  target: DEFAULT_TARGET,
  stack: false,
  drawUntil: false,
  nines: false,
  cut: false,
  block: false,
  swapZero: false,
  mass: "off",
};

export function createInitialState(playerIds: readonly string[]): State {
  return {
    phase: "setup",
    options: { ...DEFAULT_OPTIONS },
    round: 0,
    seatIds: [...playerIds],
    removedIds: [],
    hands: {},
    drawPile: [],
    discard: [],
    activeColor: "coral",
    direction: 1,
    turnId: playerIds[0] ?? "",
    turnSeq: 0,
    turnEndsAt: 0,
    drawnId: null,
    pending: null,
    race: null,
    passedIds: [],
    missed: {},
    calledIds: [],
    windows: {},
    points: Object.fromEntries(playerIds.map((id) => [id, 0])),
    result: null,
    winnerIds: [],
    log: [],
  };
}

/* ---------------------------------------------------------------- queries */

const handOf = (state: State, id: string): Card[] => state.hands[id] ?? [];

export function topCard(state: State): Card | null {
  return state.discard.at(-1) ?? null;
}

/** Cards that can still be drawn: the pile plus the discard below its top card. */
export function availableCards(state: State): number {
  return state.drawPile.length + Math.max(0, state.discard.length - 1);
}

/** Matches the table by the normal rules (ignores whose turn it is). */
function matchesTable(state: State, hand: readonly Card[], card: Card): boolean {
  if (card.kind === "wild") return true;
  if (card.kind === "wild4") return !hand.some((c) => c.color === state.activeColor);
  if (card.color === state.activeColor) return true;
  const top = topCard(state);
  if (!top || top.kind !== card.kind) return false;
  return card.kind !== "number" || card.value === top.value;
}

/** "Corte": the very same card (color and number or action) as the top. */
function canCutWith(state: State, card: Card): boolean {
  const top = topCard(state);
  if (!state.options.cut || !top || isWild(card)) return false;
  // A draw waiting for an answer only grows with `stack`.
  if (state.pending && !(state.options.stack && card.kind === state.pending.kind)) return false;
  return card.kind === top.kind && card.color === top.color && card.value === top.value;
}

function canPlayCard(state: State, id: string, card: Card): boolean {
  if (state.race) return false;
  if (state.turnId !== id) return canCutWith(state, card);
  // Answering a draw ignores colors, but never mixes +2 and +4.
  if (state.pending) {
    return (
      (state.options.stack && card.kind === state.pending.kind) ||
      (state.options.block && card.kind === "skip")
    );
  }
  if (state.drawnId !== null && card.id !== state.drawnId) return false;
  return matchesTable(state, handOf(state, id), card);
}

export function playableCards(state: State, id: string): Card[] {
  if (state.phase !== "playing") return [];
  return handOf(state, id).filter((card) => canPlayCard(state, id, card));
}

/** Mass discard is open: normal play in the player's own turn, before drawing. */
export function canMass(state: State, id: string): boolean {
  if (state.options.mass === "off" || state.phase !== "playing" || state.race) return false;
  return state.turnId === id && !state.pending && state.drawnId === null;
}

export function canTap(state: State, id: string): boolean {
  return state.race !== null && activeIds(state).includes(id) && !state.race.tappedIds.includes(id);
}

export function canDraw(state: State, id: string): boolean {
  if (state.phase !== "playing" || state.race || state.turnId !== id || state.drawnId !== null) return false;
  return state.pending !== null || availableCards(state) > 0;
}

export function canPass(state: State, id: string): boolean {
  if (state.phase !== "playing" || state.race || state.turnId !== id || state.pending) return false;
  return state.drawnId !== null || availableCards(state) === 0;
}

function windowOpen(state: State, id: string, now: number): boolean {
  const endsAt = state.windows[id];
  return endsAt !== undefined && now <= endsAt && handOf(state, id).length === 1;
}

export function canCall(state: State, id: string, now: number): boolean {
  if (state.phase !== "playing" || state.calledIds.includes(id)) return false;
  if (!state.race && state.turnId === id && handOf(state, id).length === 2) return true;
  return windowOpen(state, id, now);
}

/** Opponents who went down to one card and have not said "Last!" yet, with the window open. */
export function catchableIds(state: State, byId: string, now: number): string[] {
  if (state.phase !== "playing") return [];
  return activeIds(state).filter((id) => id !== byId && windowOpen(state, id, now));
}

/** The active player `steps` seats ahead of `from` (who may have just been removed). */
export function seatAfter(state: State, from: string, steps = 1): string {
  const n = state.seatIds.length;
  let index = state.seatIds.indexOf(from);
  let left = steps;
  for (let guard = 0; left > 0 && guard < n * (steps + 1); guard++) {
    index = (index + state.direction + n) % n;
    if (!state.removedIds.includes(state.seatIds[index] ?? "")) left--;
  }
  return state.seatIds[index] ?? from;
}

/* ------------------------------------------------------------- mutations */

function without<T>(record: Record<string, T>, id: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => key !== id));
}

function clearLast(state: State, id: string): void {
  state.calledIds = state.calledIds.filter((x) => x !== id);
  state.windows = without(state.windows, id);
}

/** Empty pile: the discard (but its top) becomes the new pile. Wilds carry no color anyway. */
function recycle(state: State, random: () => number): void {
  if (state.drawPile.length > 0 || state.discard.length <= 1) return;
  const top = state.discard.slice(-1);
  state.drawPile = shuffle(state.discard.slice(0, -1), random);
  state.discard = top;
}

function drawOne(state: State, id: string, random: () => number): Card | null {
  recycle(state, random);
  const card = state.drawPile.pop();
  if (!card) return null;
  state.hands[id] = [...handOf(state, id), card];
  recycle(state, random);
  // More than one card (or a changed hand) ends any "Last!" and its window.
  clearLast(state, id);
  return card;
}

/** Draws up to `count` cards; what is missing is forgiven. */
function drawMany(state: State, id: string, count: number, reason: DrawReason, ctx: Ctx): GameEvent[] {
  let drawn = 0;
  while (drawn < count && drawOne(state, id, ctx.random)) drawn++;
  if (drawn > 0) state.passedIds = [];
  return [{ type: "drew", playerId: id, count: drawn, reason }];
}

function beginTurn(state: State, id: string, now: number): void {
  state.turnId = id;
  state.turnSeq += 1;
  state.turnEndsAt = now + TURN_MS;
  state.drawnId = null;
  // A "Last!" said with 2 cards is lost when the player did not go down to 1.
  state.calledIds = state.calledIds.filter((x) => handOf(state, x).length === 1);
}

export function startRound(state: State, ctx: Ctx): GameEvent[] {
  const ids = activeIds(state);
  let pile = shuffle(buildDeck(), ctx.random);
  state.hands = {};
  for (const id of ids) state.hands[id] = pile.splice(-HAND_SIZE);
  // First card: anything but a number goes back, the pile is shuffled and another one is turned.
  while (pile.at(-1)?.kind !== "number") pile = shuffle(pile, ctx.random);
  const first = pile.pop() as Card;
  state.drawPile = pile;
  state.discard = [first];
  state.activeColor = first.color as Color;
  state.direction = 1;
  state.pending = null;
  state.race = null;
  state.passedIds = [];
  state.calledIds = [];
  state.windows = {};
  state.result = null;
  state.phase = "playing";
  state.round += 1;
  beginTurn(state, ids[Math.floor(ctx.random() * ids.length)] ?? "", ctx.now);
  return [{ type: "round_start", round: state.round }];
}

function finishMatch(state: State, winnerIds: string[]): GameEvent[] {
  state.phase = "final";
  state.winnerIds = winnerIds;
  return [{ type: "game_over", winnerIds }];
}

function finishRound(state: State, winnerIds: string[], locked: boolean): GameEvent[] {
  const result = scoreRound(state, winnerIds, locked);
  state.result = result;
  for (const line of result.lines) state.points[line.playerId] = line.total;
  state.pending = null;
  state.race = null;
  state.drawnId = null;
  state.windows = {};
  state.calledIds = [];
  const winners = matchWinners(state, result);
  if (winners) return finishMatch(state, winners);
  state.phase = "round_end";
  return [{ type: "round_end", winnerIds, locked }];
}

const DECK_SIZE = 108;
const DRAW_COUNT = { draw2: 2, wild4: 4 } as const;

/** Every hand goes to the next player. Whoever gets a single card has to say "Last!" again. */
function swapHands(state: State, now: number): GameEvent[] {
  const ids = activeIds(state);
  const given = ids.map((id) => [seatAfter(state, id), handOf(state, id)] as const);
  for (const [to, hand] of given) state.hands[to] = hand;
  state.calledIds = [];
  state.windows = Object.fromEntries(
    ids.filter((id) => handOf(state, id).length === 1).map((id) => [id, now + LAST_WINDOW_MS]),
  );
  return [{ type: "swapped" }];
}

/** Closes the race: everybody still missing draws, and the turn finally moves on. */
function settleRace(state: State, ctx: Ctx): GameEvent[] {
  const missing = activeIds(state).filter((id) => canTap(state, id));
  state.race = null;
  const events = missing.flatMap((id) => drawMany(state, id, RACE_PENALTY, "nine", ctx));
  beginTurn(state, seatAfter(state, state.turnId), ctx.now);
  return events;
}

/** Only one left to tap: that is the last one, no need to wait. */
function settleIfDecided(state: State, ctx: Ctx): GameEvent[] {
  const missing = activeIds(state).filter((id) => canTap(state, id));
  return missing.length <= 1 ? settleRace(state, ctx) : [];
}

/** Time to tap is over. */
export function timeoutRace(state: State, ctx: Ctx): GameEvent[] {
  return state.phase === "playing" && state.race ? settleRace(state, ctx) : [];
}

/** The card is already on the discard: applies its effect and moves the turn. */
function resolveEffect(state: State, id: string, card: Card, ctx: Ctx): GameEvent[] {
  const won = handOf(state, id).length === 0;

  if (card.kind === "draw2" || card.kind === "wild4") {
    const count = (state.pending?.count ?? 0) + DRAW_COUNT[card.kind];
    const next = seatAfter(state, id);
    if ((state.options.stack || state.options.block) && !won) {
      state.pending = { kind: card.kind, count };
      beginTurn(state, next, ctx.now);
      return [];
    }
    state.pending = null;
    const events = drawMany(state, next, count, "effect", ctx);
    if (won) return [...events, ...finishRound(state, [id], false)];
    beginTurn(state, seatAfter(state, next), ctx.now);
    return events;
  }

  if (won) return finishRound(state, [id], false);

  // A Skip over a waiting draw is a block: it only cancels the draw.
  if (state.pending) {
    const { count } = state.pending;
    state.pending = null;
    beginTurn(state, seatAfter(state, id), ctx.now);
    return [{ type: "blocked", playerId: id, count }];
  }

  if (card.kind === "reverse") state.direction = state.direction === 1 ? -1 : 1;
  const skips = card.kind === "skip" || (card.kind === "reverse" && activeIds(state).length === 2);
  const events: GameEvent[] = skips ? [{ type: "skipped", playerId: seatAfter(state, id) }] : [];
  beginTurn(state, seatAfter(state, id, skips ? 2 : 1), ctx.now);
  return events;
}

function play(state: State, id: string, input: Extract<Input, { type: "play" }>, ctx: Ctx): Result {
  const hand = handOf(state, id);
  const card = hand.find((c) => c.id === input.cardId);
  if (!card) return { ok: false, error: "Essa carta não está na sua mão." };
  if (!canPlayCard(state, id, card)) return { ok: false, error: whyNot(state, id, card) };
  const last = hand.length === 1;
  if (isWild(card) && !last && !input.color) return { ok: false, error: "Escolha uma cor." };
  const extras = extraCards(state, id, card, input.extraIds ?? []);
  if (!extras) return { ok: false, error: "Essas cartas não podem ser jogadas juntas." };

  const played = [card, ...extras];
  const top = played.at(-1) ?? card;
  const left = hand.filter((c) => !played.includes(c));
  const cut = state.turnId !== id;
  // A cut: the game goes on from who made it.
  state.turnId = id;
  state.drawnId = null;
  state.hands[id] = left;
  state.discard.push(...played);
  state.activeColor = top.color ?? input.color ?? state.activeColor;
  state.passedIds = [];
  state.missed[id] = 0;
  if (left.length === 1 && !state.calledIds.includes(id)) state.windows[id] = ctx.now + LAST_WINDOW_MS;
  const events: GameEvent[] = [
    { type: "played", playerId: id, card: top, color: state.activeColor, count: played.length, cut },
  ];
  const has = (value: number) => played.some((c) => c.kind === "number" && c.value === value);
  if (left.length > 0 && state.options.swapZero && has(0)) events.push(...swapHands(state, ctx.now));
  if (left.length > 0 && state.options.nines && has(9)) {
    state.race = { endsAt: ctx.now + RACE_MS, tappedIds: [] };
    return { ok: true, events: [...events, { type: "race" }] };
  }
  return { ok: true, events: [...events, ...resolveEffect(state, id, top, ctx)] };
}

/** The cards that go down with the first one, or null when any of them may not. */
function extraCards(state: State, id: string, first: Card, extraIds: readonly string[]): Card[] | null {
  if (extraIds.length === 0) return [];
  if (!canMass(state, id) || new Set(extraIds).size !== extraIds.length) return null;
  const extras = extraIds.flatMap((x) => handOf(state, id).filter((c) => c.id === x));
  const ok = extras.length === extraIds.length && extras.every((c) => canGroup(state.options.mass, first, c));
  return ok ? extras : null;
}

function whyNot(state: State, id: string, card: Card): string {
  if (state.turnId !== id) return "Fora da sua vez, só vale uma carta idêntica à da mesa.";
  if (state.pending) {
    const answers = [
      ...(state.options.stack ? [state.pending.kind === "draw2" ? "outro +2" : "outro Coringa +4"] : []),
      ...(state.options.block ? ["um Pular"] : []),
    ];
    return `Responda com ${answers.join(" ou ")}, ou compre.`;
  }
  if (state.drawnId !== null) return "Agora só dá para jogar a carta que você comprou.";
  if (card.kind === "wild4") return "O Coringa +4 só vale sem carta da cor ativa na mão.";
  return "Essa carta não combina com a mesa.";
}

function draw(state: State, id: string, ctx: Ctx): Result {
  if (state.drawnId !== null) return { ok: false, error: "Você já comprou neste turno." };
  if (state.pending) {
    const { count } = state.pending;
    state.pending = null;
    state.missed[id] = 0;
    const events = drawMany(state, id, count, "effect", ctx);
    beginTurn(state, seatAfter(state, id), ctx.now);
    return { ok: true, events };
  }
  if (availableCards(state) === 0) return { ok: false, error: "Acabaram as cartas. Você pode passar." };

  let count = 0;
  let playable = false;
  do {
    const card = drawOne(state, id, ctx.random);
    if (!card) break;
    count++;
    playable = matchesTable(state, handOf(state, id), card);
    if (playable) state.drawnId = card.id;
  } while (state.options.drawUntil && !playable);
  state.passedIds = [];
  // Still deciding: the turn is not finished, so the lost-turn count waits.
  if (!playable) {
    state.missed[id] = 0;
    beginTurn(state, seatAfter(state, id), ctx.now);
  }
  return { ok: true, events: [{ type: "drew", playerId: id, count, reason: "choice" }] };
}

/** Passing after a draw, or with nothing left to draw (which may lock the round). */
function pass(state: State, id: string, timeout: boolean, ctx: Ctx): GameEvent[] {
  const events: GameEvent[] = [{ type: "passed", playerId: id, timeout }];
  if (state.drawnId === null) {
    state.passedIds = [...state.passedIds.filter((x) => x !== id), id];
    if (activeIds(state).every((x) => state.passedIds.includes(x))) {
      return [...events, ...finishRound(state, lightestHands(state), true)];
    }
  }
  beginTurn(state, seatAfter(state, id), ctx.now);
  return events;
}

/** Takes a player out for good: hand back to the pile, no points, the turn moves on. */
export function removePlayer(state: State, id: string, ctx: Ctx): GameEvent[] {
  if (state.phase === "final" || !activeIds(state).includes(id)) return [];
  const events: GameEvent[] = [{ type: "removed", playerId: id }];
  state.removedIds.push(id);
  const hand = handOf(state, id);
  state.hands = without(state.hands, id);
  clearLast(state, id);
  const left = activeIds(state);
  if (left.length <= 1) return [...events, ...finishMatch(state, left)];
  if (state.phase !== "playing") return events;
  state.drawPile = shuffle([...state.drawPile, ...hand], ctx.random);
  // There are cards to draw again, so the "nobody can draw" sequence is over.
  state.passedIds = [];
  // The race goes on without them; the turn waits for it.
  if (state.race) return [...events, ...settleIfDecided(state, ctx)];
  if (state.turnId === id) {
    state.pending = null;
    beginTurn(state, seatAfter(state, id), ctx.now);
  }
  return events;
}

/** The clock ran out for the player on turn. */
export function timeoutTurn(state: State, ctx: Ctx): GameEvent[] {
  if (state.phase !== "playing" || state.race) return [];
  const id = state.turnId;
  const missed = (state.missed[id] ?? 0) + 1;
  state.missed[id] = missed;
  if (missed >= MAX_MISSED_TURNS) return removePlayer(state, id, ctx);
  if (state.drawnId !== null || (!state.pending && availableCards(state) === 0)) {
    return pass(state, id, true, ctx);
  }
  const count = state.pending?.count ?? 1;
  state.pending = null;
  const events = drawMany(state, id, count, "timeout", ctx);
  beginTurn(state, seatAfter(state, id), ctx.now);
  return events;
}

/** Drops the "Last!" windows that are over. */
export function pruneWindows(state: State, now: number): void {
  state.windows = Object.fromEntries(
    Object.entries(state.windows).filter(([id]) => windowOpen(state, id, now)),
  );
}

const ok = (events: GameEvent[] = []): Result => ({ ok: true, events });
const no = (error: string): Result => ({ ok: false, error });

export function applyInput(state: State, id: string, input: Input, ctx: Ctx): Result {
  if (!activeIds(state).includes(id)) return no("Você não está nesta partida.");
  switch (input.type) {
    case "set_options":
    case "start":
      if (state.phase !== "setup") return no("A partida já começou.");
      if (ctx.configurerId !== id) return no("Só o VIP escolhe as opções.");
      if (input.type === "start") return ok(startRound(state, ctx));
      state.options = { ...state.options, ...input.options };
      return ok();
    case "next_round":
      if (state.phase !== "round_end") return no("A rodada ainda não acabou.");
      if (ctx.configurerId !== id) return no("Só o VIP pode adiantar a rodada.");
      return ok(startRound(state, ctx));
    case "call":
      if (!canCall(state, id, ctx.now)) return no("Agora não dá para avisar.");
      state.calledIds.push(id);
      state.windows = without(state.windows, id);
      return ok([{ type: "called", playerId: id }]);
    case "denounce":
      return ok(
        catchableIds(state, id, ctx.now).flatMap((target) => [
          { type: "denounced", playerId: target, byId: id } as const,
          ...drawMany(state, target, LAST_PENALTY, "forgot", ctx),
        ]),
      );
    default:
      break;
  }
  if (state.phase !== "playing") return no("Espere a rodada começar.");
  if (input.type === "tap") {
    // A tap that arrives after the race is over is not a mistake worth a warning.
    if (!state.race || !canTap(state, id)) return ok();
    state.race.tappedIds.push(id);
    return ok(settleIfDecided(state, ctx));
  }
  if (state.race) return no("Regra do 9: toque no monte!");
  if (state.turnId !== id && !(input.type === "play" && state.options.cut)) return no("Não é a sua vez.");
  if (input.type === "play") return play(state, id, input, ctx);
  if (input.type === "draw") return draw(state, id, ctx);
  if (!canPass(state, id)) return no("Compre uma carta antes de passar.");
  state.missed[id] = 0;
  return ok(pass(state, id, false, ctx));
}

/* --------------------------------------------------------------- parsing */

const FLAGS = ["stack", "drawUntil", "nines", "cut", "block", "swapZero"] as const;

/** Validates each option that came; null when any of them is wrong. */
function parseOptions(value: unknown): Partial<MatchOptions> | null {
  if (typeof value !== "object" || value === null) return null;
  const { mode, target, mass, ...rest } = value as Record<string, unknown>;
  const out: Partial<MatchOptions> = {};
  if (mode === "quick" || mode === "points") out.mode = mode;
  else if (mode !== undefined) return null;
  const known = TARGETS.find((t) => t === target);
  if (known !== undefined) out.target = known;
  else if (target !== undefined) return null;
  const knownMass = MASS_MODES.find((m) => m === mass);
  if (knownMass !== undefined) out.mass = knownMass;
  else if (mass !== undefined) return null;
  for (const key of FLAGS) {
    const flag = rest[key];
    if (typeof flag === "boolean") out[key] = flag;
    else if (flag !== undefined) return null;
  }
  return out;
}

function parseIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > DECK_SIZE) return null;
  const ids = value.filter((x): x is string => typeof x === "string" && x.length <= 24);
  return ids.length === value.length ? ids : null;
}

export function parseInput(value: unknown): Input | null {
  if (typeof value !== "object" || value === null) return null;
  const o = value as Record<string, unknown>;
  switch (o.type) {
    case "start":
    case "draw":
    case "pass":
    case "call":
    case "denounce":
    case "tap":
    case "next_round":
      return { type: o.type };
    case "set_options": {
      const options = parseOptions(o.options);
      return options && { type: "set_options", options };
    }
    case "play": {
      if (typeof o.cardId !== "string" || o.cardId.length > 24) return null;
      const color = COLORS.find((c) => c === o.color);
      if (o.color !== undefined && !color) return null;
      const extraIds = parseIds(o.extraIds);
      if (o.extraIds !== undefined && !extraIds) return null;
      return {
        type: "play",
        cardId: o.cardId,
        ...(color ? { color } : {}),
        ...(extraIds ? { extraIds } : {}),
      };
    }
    default:
      return null;
  }
}
