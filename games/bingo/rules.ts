import {
  AUTO_INTERVAL_DEFAULT_S,
  AUTO_INTERVAL_MAX_S,
  AUTO_INTERVAL_MIN_S,
  CHECK_SHOW_MS,
  FALSE_CLAIM_COOLDOWN_MS,
  MAX_CHECKS_SHOWN,
  MIN_DRAW_GAP_MS,
  PLACE_POINTS,
} from "./constants";
import { cardFromId, evaluateCard, isValidCardId, normalizeCardId, randomCardId } from "./cards";
import { drawBall, drawnSet, undoBall, type Globe } from "./draw";
import { allBalls, isBall } from "./numbers";
import {
  WIN_MODES,
  type CheckResult,
  type ControlInput,
  type ControlsView,
  type GameEvent,
  type Input,
  type Phase,
  type PlayerInput,
  type Settings,
  type WinMode,
} from "./types";

/*
 * Motor puro do Bingo (sem Colyseus nem relógio próprio). Premissas decididas:
 *
 * 1. O globo é controlado pela TV e pelo celular do VIP (sortear, automático, desfazer,
 *    conferir cartela de papel, continuar, encerrar, nova partida). Os outros só jogam.
 * 2. Cada jogador recebe uma cartela digital (ID sorteado pelo servidor); quem joga no papel usa
 *    as cartelas impressas, conferidas pelo ID. O ID gera sempre a mesma cartela.
 * 3. O bingo é conferido pelos números sorteados, não pelas marcações do celular (marcar é só
 *    ajuda visual). Bingo falso mostra "Ainda não!" e dá `FALSE_CLAIM_COOLDOWN_MS` de espera.
 * 4. Bingo válido pausa o sorteio (inclusive o automático) até "Continuar" (vale 2º lugar...)
 *    ou "Encerrar". Outros bingos na mesma bolinha empatam na colocação.
 * 5. Desfazer devolve a última bolinha ao globo; não desfaz bingos já anunciados.
 * 6. "Nova partida" zera o sorteio e volta à escolha do modo, mantendo as cartelas.
 * 7. Placar da sala: `PLACE_POINTS` por colocação para quem ganhou no celular; papel não pontua.
 */

export interface Winner {
  cardId: string;
  playerId: string | null;
  ballCount: number;
}

export interface CheckEntry {
  id: number;
  cardId: string;
  playerId: string | null;
  result: CheckResult;
  cells: number[];
  winCells: number[];
  missing: number;
  /** Hora (da sala) em que sai da tela; null para bingo, que espera "Continuar". */
  expiresAt: number | null;
}

export interface State {
  phase: Phase;
  settings: Settings;
  globe: Globe;
  /** Hora (da sala) em que o sorteio começou. */
  startedAt: number;
  lastDrawAt: number | null;
  /** Base do próximo sorteio automático (última bolinha ou "Continuar"). */
  autoBaseAt: number | null;
  auto: boolean;
  /** Cartela de cada jogador: id do jogador -> ID da cartela. */
  cards: Record<string, string>;
  marks: Record<string, number[]>;
  winners: Winner[];
  checks: CheckEntry[];
  checkSeq: number;
  /** Até quando (hora da sala) cada jogador espera depois de um bingo falso. */
  cooldownUntil: Record<string, number>;
  ended: boolean;
}

/** Quem manda o input de controle: a TV ou um jogador (só o VIP pode). */
export type Actor = { kind: "host" } | { kind: "player"; id: string; isVip: boolean };

export interface Ctx {
  now: number;
  random: () => number;
}

/* ------------------------------------------------------------------ */
/* Estado inicial                                                      */
/* ------------------------------------------------------------------ */

export function freshGlobe(): Globe {
  return { remaining: allBalls(), drawn: [] };
}

export function createInitialState(playerIds: readonly string[], random: () => number): State {
  const cards: Record<string, string> = {};
  const used = new Set<string>();
  for (const id of playerIds) {
    let cardId = randomCardId(random);
    while (used.has(cardId)) cardId = randomCardId(random);
    used.add(cardId);
    cards[id] = cardId;
  }
  return {
    phase: "setup",
    settings: { winMode: "line", autoIntervalS: AUTO_INTERVAL_DEFAULT_S },
    globe: freshGlobe(),
    startedAt: 0,
    lastDrawAt: null,
    autoBaseAt: null,
    auto: false,
    cards,
    marks: {},
    winners: [],
    checks: [],
    checkSeq: 0,
    cooldownUntil: {},
    ended: false,
  };
}

/* ------------------------------------------------------------------ */
/* Validação do input (não confiável)                                  */
/* ------------------------------------------------------------------ */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function clampInterval(seconds: number): number {
  return Math.min(AUTO_INTERVAL_MAX_S, Math.max(AUTO_INTERVAL_MIN_S, Math.round(seconds)));
}

export function parseInput(raw: unknown): Input | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case "begin":
    case "draw":
    case "undo":
    case "resume":
    case "finish":
    case "reset":
    case "claim":
      return { type: raw.type };
    case "auto":
      return typeof raw.on === "boolean" ? { type: "auto", on: raw.on } : null;
    case "mark":
      return isBall(raw.n) && typeof raw.on === "boolean"
        ? { type: "mark", n: raw.n, on: raw.on }
        : null;
    case "check_card": {
      if (typeof raw.cardId !== "string" || raw.cardId.length > 20) return null;
      const cardId = normalizeCardId(raw.cardId);
      return isValidCardId(cardId) ? { type: "check_card", cardId } : null;
    }
    case "configure": {
      const out: { type: "configure"; winMode?: WinMode; autoIntervalS?: number } = {
        type: "configure",
      };
      if (raw.winMode !== undefined) {
        if (!WIN_MODES.includes(raw.winMode as WinMode)) return null;
        out.winMode = raw.winMode as WinMode;
      }
      if (raw.autoIntervalS !== undefined) {
        if (typeof raw.autoIntervalS !== "number" || !Number.isFinite(raw.autoIntervalS))
          return null;
        out.autoIntervalS = clampInterval(raw.autoIntervalS);
      }
      return out;
    }
    default:
      return null;
  }
}

export const isControlInput = (input: Input): input is ControlInput =>
  input.type !== "mark" && input.type !== "claim";

/* ------------------------------------------------------------------ */
/* Consultas                                                           */
/* ------------------------------------------------------------------ */

export const hasPendingWin = (s: State): boolean => s.checks.some((c) => c.result === "win");

export const hasWon = (s: State, cardId: string): boolean =>
  s.winners.some((w) => w.cardId === cardId);

export const canControl = (actor: Actor): boolean => actor.kind === "host" || actor.isVip;

function canDrawNow(s: State, now: number): boolean {
  if (s.phase !== "playing" || s.globe.remaining.length === 0 || hasPendingWin(s)) return false;
  return s.lastDrawAt === null || now - s.lastDrawAt >= MIN_DRAW_GAP_MS;
}

/** O que os botões do globo podem fazer agora (mesma regra para a TV e o VIP). */
export function controlsView(s: State): ControlsView {
  const playing = s.phase === "playing";
  const pendingWin = hasPendingWin(s);
  return {
    canBegin: s.phase === "setup",
    canDraw: playing && s.globe.remaining.length > 0 && !pendingWin,
    canUndo: playing && s.globe.drawn.length > 0 && !pendingWin,
    canAuto: playing && s.globe.remaining.length > 0,
    auto: s.auto,
    canCheck: playing,
    canResume: playing && pendingWin,
    canFinish: playing,
    canReset: playing,
    canConfigureMode: s.phase === "setup",
  };
}

/** Quando (hora da sala) o automático deve sortear, ou null se não deve. */
export function nextAutoDrawAt(s: State): number | null {
  if (!s.auto || s.phase !== "playing" || s.globe.remaining.length === 0 || hasPendingWin(s))
    return null;
  if (s.autoBaseAt === null) return s.lastDrawAt === null ? 0 : s.lastDrawAt + MIN_DRAW_GAP_MS;
  const byInterval = s.autoBaseAt + s.settings.autoIntervalS * 1000;
  const byGap = s.lastDrawAt === null ? 0 : s.lastDrawAt + MIN_DRAW_GAP_MS;
  return Math.max(byInterval, byGap);
}

/* ------------------------------------------------------------------ */
/* Ações                                                               */
/* ------------------------------------------------------------------ */

/** Sorteia uma bolinha (botão ou automático). Devolve os eventos, ou [] se não pôde. */
export function draw(s: State, ctx: Ctx): GameEvent[] {
  if (!canDrawNow(s, ctx.now)) return [];
  const n = drawBall(s.globe, ctx.random, ctx.now - s.startedAt);
  if (n === null) return [];
  s.lastDrawAt = ctx.now;
  s.autoBaseAt = ctx.now;
  if (s.globe.remaining.length === 0) s.auto = false;
  return [{ type: "draw", n, count: s.globe.drawn.length }];
}

/** Tira da tela os "Ainda não!" vencidos. Devolve true se mudou algo. */
export function pruneChecks(s: State, now: number): boolean {
  const before = s.checks.length;
  s.checks = s.checks.filter((c) => c.expiresAt === null || c.expiresAt > now);
  return s.checks.length !== before;
}

function addCheck(s: State, entry: Omit<CheckEntry, "id">): CheckEntry {
  s.checkSeq += 1;
  const check = { ...entry, id: s.checkSeq };
  s.checks.push(check);
  while (s.checks.length > MAX_CHECKS_SHOWN) {
    const oldNo = s.checks.findIndex((c) => c.result !== "win");
    s.checks.splice(oldNo >= 0 ? oldNo : 0, 1);
  }
  return check;
}

/** Dono da cartela entre os jogadores (se o ID impresso por acaso for o de um celular). */
function ownerOf(s: State, cardId: string): string | null {
  for (const [playerId, id] of Object.entries(s.cards)) if (id === cardId) return playerId;
  return null;
}

/** Confere uma cartela (grito no celular ou ID de papel) e registra o resultado. */
export function checkCard(s: State, cardId: string, playerId: string | null, now: number): CheckEntry {
  const { cells } = cardFromId(cardId);
  if (hasWon(s, cardId)) {
    return addCheck(s, {
      cardId,
      playerId,
      result: "already_won",
      cells,
      winCells: [],
      missing: 0,
      expiresAt: now + CHECK_SHOW_MS,
    });
  }
  const evaluation = evaluateCard(cells, drawnSet(s.globe), s.settings.winMode);
  if (evaluation.won) {
    s.winners.push({ cardId, playerId, ballCount: s.globe.drawn.length });
    return addCheck(s, {
      cardId,
      playerId,
      result: "win",
      cells,
      winCells: evaluation.winCells,
      missing: 0,
      expiresAt: null,
    });
  }
  return addCheck(s, {
    cardId,
    playerId,
    result: "not_yet",
    cells,
    winCells: [],
    missing: evaluation.missing,
    expiresAt: now + CHECK_SHOW_MS,
  });
}

function reset(s: State): void {
  s.phase = "setup";
  s.globe = freshGlobe();
  s.lastDrawAt = null;
  s.autoBaseAt = null;
  s.auto = false;
  s.marks = {};
  s.winners = [];
  s.checks = [];
  s.cooldownUntil = {};
}

/** Input de controle do globo (TV ou VIP). Devolve os eventos ([] = nada mudou). */
export function applyControl(s: State, actor: Actor, input: ControlInput, ctx: Ctx): GameEvent[] {
  if (s.ended || !canControl(actor)) return [];
  const c = controlsView(s);
  switch (input.type) {
    case "configure":
      if (s.phase === "final") return [];
      if (input.winMode !== undefined && c.canConfigureMode) s.settings.winMode = input.winMode;
      if (input.autoIntervalS !== undefined)
        s.settings.autoIntervalS = clampInterval(input.autoIntervalS);
      return [];
    case "begin":
      if (!c.canBegin) return [];
      s.phase = "playing";
      s.startedAt = ctx.now;
      return [{ type: "begin" }];
    case "draw":
      return draw(s, ctx);
    case "auto":
      if (input.on && !c.canAuto) return [];
      s.auto = input.on;
      return [];
    case "undo": {
      if (!c.canUndo) return [];
      const n = undoBall(s.globe);
      if (n === null) return [];
      for (const id of Object.keys(s.marks)) s.marks[id] = (s.marks[id] ?? []).filter((m) => m !== n);
      s.lastDrawAt = null;
      s.autoBaseAt = ctx.now;
      return [{ type: "undo", n }];
    }
    case "check_card": {
      if (!c.canCheck) return [];
      const check = checkCard(s, input.cardId, ownerOf(s, input.cardId), ctx.now);
      return [{ type: "check", id: check.id, result: check.result }];
    }
    case "resume":
      if (!c.canResume) return [];
      s.checks = [];
      s.autoBaseAt = ctx.now;
      return [];
    case "finish":
      if (!c.canFinish) return [];
      s.phase = "final";
      s.auto = false;
      s.checks = s.checks.filter((check) => check.result === "win");
      return [{ type: "final" }];
    case "reset":
      if (!c.canReset) return [];
      reset(s);
      return [{ type: "reset" }];
  }
}

/** Input de jogador (marcar a cartela, gritar BINGO). */
export function applyPlayer(s: State, playerId: string, input: PlayerInput, ctx: Ctx): GameEvent[] {
  if (s.ended || s.phase !== "playing") return [];
  const cardId = s.cards[playerId];
  if (!cardId) return [];
  switch (input.type) {
    case "mark": {
      if (!cardFromId(cardId).cells.includes(input.n)) return [];
      const marks = new Set(s.marks[playerId] ?? []);
      if (input.on) marks.add(input.n);
      else marks.delete(input.n);
      s.marks[playerId] = [...marks].sort((a, b) => a - b);
      return [];
    }
    case "claim": {
      if (!canClaim(s, playerId, ctx.now)) return [];
      const check = checkCard(s, cardId, playerId, ctx.now);
      if (check.result === "not_yet") s.cooldownUntil[playerId] = ctx.now + FALSE_CLAIM_COOLDOWN_MS;
      return [{ type: "check", id: check.id, result: check.result }];
    }
  }
}

export function canClaim(s: State, playerId: string, now: number): boolean {
  const cardId = s.cards[playerId];
  if (s.phase !== "playing" || !cardId || hasWon(s, cardId)) return false;
  if (s.globe.drawn.length === 0) return false;
  return (s.cooldownUntil[playerId] ?? 0) <= now;
}

/* ------------------------------------------------------------------ */
/* Resultado                                                           */
/* ------------------------------------------------------------------ */

/** Colocação de cada vencedor: empates na mesma bolinha dividem o lugar (1, 1, 3...). */
export function placeOf(s: State, winner: Winner): number {
  return 1 + s.winners.filter((w) => w.ballCount < winner.ballCount).length;
}

export function pointsForPlace(place: number): number {
  return PLACE_POINTS[place - 1] ?? PLACE_POINTS[PLACE_POINTS.length - 1] ?? 0;
}

/** Pontos do placar da sala: só vencedores no celular. */
export function finalScores(s: State, participantIds: readonly string[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const id of participantIds) scores[id] = 0;
  for (const w of s.winners) {
    if (w.playerId && w.playerId in scores) {
      scores[w.playerId] = Math.max(scores[w.playerId] ?? 0, pointsForPlace(placeOf(s, w)));
    }
  }
  return scores;
}
