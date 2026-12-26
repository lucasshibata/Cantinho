import {
  AUTO_INTERVAL_DEFAULT_S,
  AUTO_INTERVAL_MAX_S,
  AUTO_INTERVAL_MIN_S,
  CHECK_SHOW_MS,
  FALSE_CLAIM_COOLDOWN_MS,
  MAX_CARDS_PER_PLAYER,
  MAX_CHECKS_SHOWN,
  MAX_PAPER_CARDS,
  MAX_STAGES,
  MIN_DRAW_GAP_MS,
  PLACE_POINTS,
  PRIZE_MAX_LENGTH,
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
  type Stage,
  type WinMode,
} from "./types";

/*
 * Motor puro do Bingo (sem Colyseus nem relógio próprio). Premissas decididas:
 *
 * 1. O globo é controlado pela TV e pelo celular do VIP (sortear, automático, desfazer,
 *    conferir cartela de papel, continuar, encerrar, nova partida, registrar papel). Os outros
 *    só jogam.
 * 2. Cada jogador começa com uma cartela digital (ID sorteado pelo servidor) e pode pedir de 1 a
 *    `MAX_CARDS_PER_PLAYER` no setup (`set_cards`: mantém as existentes, cria IDs novos únicos
 *    na sala e no papel registrado, ou tira as do fim). Quem joga no papel usa cartelas
 *    impressas, conferidas pelo ID. O ID gera sempre a mesma cartela.
 * 3. O bingo é conferido pelos números sorteados, não pelas marcações do celular (marcar é só
 *    ajuda visual, por cartela). "Bingo!" confere todas as cartelas do jogador que ainda não
 *    ganharam o prêmio ATUAL; cada uma que completa vira um "win" (empate na mesma bolinha); se
 *    nenhuma completa, um "Ainda não!" com a mais perto e `FALSE_CLAIM_COOLDOWN_MS` de espera.
 * 4. A partida tem de 1 a `MAX_STAGES` prêmios em sequência (modo + texto), sem zerar o globo.
 *    Bingo válido pausa o sorteio (inclusive o automático) até "Continuar" (mesmo prêmio, vale
 *    2º lugar...), "Próximo prêmio" (`resume {advance: true}`, só se houver outro) ou
 *    "Encerrar". Outros bingos na mesma bolinha empatam na colocação, que é contada por prêmio.
 *    Uma cartela pode ganhar prêmios diferentes; "already_won" vale só para o prêmio atual.
 * 5. Desfazer devolve a última bolinha ao globo; não desfaz bingos já anunciados.
 * 6. "Nova partida" zera o sorteio, os vencedores, o prêmio atual e as estatísticas e volta ao
 *    setup, mantendo cartelas, configuração e cartelas de papel registradas.
 * 7. Placar da sala: por prêmio, `PLACE_POINTS` pela colocação (a melhor de cada jogador no
 *    prêmio), somados. Papel não pontua; bots pontuam.
 * 8. Estatísticas: "por uma!" conta a ENTRADA em missing == 1 (melhor cartela que ainda não
 *    ganhou o prêmio atual), conferida depois de cada sorteio; trocar de prêmio, desfazer e
 *    bingos só recalculam o estado, sem contar.
 */

export interface Winner {
  cardId: string;
  playerId: string | null;
  ballCount: number;
  /** Índice do prêmio ganho. */
  stage: number;
}

export interface CheckEntry {
  id: number;
  cardId: string;
  playerId: string | null;
  /** Prêmio que estava valendo. */
  stage: number;
  result: CheckResult;
  cells: number[];
  winCells: number[];
  missing: number;
  /** Hora (da sala) em que sai da tela; null para bingo, que espera "Continuar". */
  expiresAt: number | null;
}

/** Contadores que alimentam as estatísticas da tela final. */
export interface StatsState {
  /** Quantas vezes cada jogador entrou em "por uma!". */
  nearCounts: Record<string, number>;
  /** Quem está em "por uma!" agora (para detectar a entrada). */
  nearNow: Record<string, boolean>;
  falseClaims: Record<string, number>;
  /** Hora (da sala) em que a partida terminou (`finish`); null enquanto não terminou. */
  finishedAt: number | null;
}

export interface State {
  phase: Phase;
  settings: Settings;
  /** Índice do prêmio que está valendo. */
  stage: number;
  globe: Globe;
  /** Hora (da sala) em que o sorteio começou. */
  startedAt: number;
  lastDrawAt: number | null;
  /** Base do próximo sorteio automático (última bolinha ou "Continuar"). */
  autoBaseAt: number | null;
  auto: boolean;
  /** Cartelas de cada jogador: id do jogador -> IDs das cartelas. */
  cards: Record<string, string[]>;
  /** Cartelas de papel registradas (IDs). */
  paper: string[];
  /** Marcações por cartela: ID da cartela -> números marcados. */
  marks: Record<string, number[]>;
  winners: Winner[];
  checks: CheckEntry[];
  checkSeq: number;
  /** Até quando (hora da sala) cada jogador espera depois de um bingo falso. */
  cooldownUntil: Record<string, number>;
  stats: StatsState;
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

export function freshStats(): StatsState {
  return { nearCounts: {}, nearNow: {}, falseClaims: {}, finishedAt: null };
}

export const defaultStages = (): Stage[] => [{ mode: "line", prize: "" }];

/** Todos os IDs de cartela em uso na sala (celulares e papel). */
function usedCardIds(s: Pick<State, "cards" | "paper">): Set<string> {
  const used = new Set<string>(s.paper);
  for (const ids of Object.values(s.cards)) for (const id of ids) used.add(id);
  return used;
}

function uniqueCardId(used: Set<string>, random: () => number): string {
  let id = randomCardId(random);
  while (used.has(id)) id = randomCardId(random);
  used.add(id);
  return id;
}

export function createInitialState(playerIds: readonly string[], random: () => number): State {
  const cards: Record<string, string[]> = {};
  const used = new Set<string>();
  for (const id of playerIds) cards[id] = [uniqueCardId(used, random)];
  return {
    phase: "setup",
    settings: { stages: defaultStages(), autoIntervalS: AUTO_INTERVAL_DEFAULT_S },
    stage: 0,
    globe: freshGlobe(),
    startedAt: 0,
    lastDrawAt: null,
    autoBaseAt: null,
    auto: false,
    cards,
    paper: [],
    marks: {},
    winners: [],
    checks: [],
    checkSeq: 0,
    cooldownUntil: {},
    stats: freshStats(),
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

/** Tira caracteres de controle, apara e corta o texto do prêmio. */
export function cleanPrize(raw: string): string {
  // eslint-disable-next-line no-control-regex
  const noControl = raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ");
  return noControl.replace(/\s+/g, " ").trim().slice(0, PRIZE_MAX_LENGTH).trim();
}

function parseStages(raw: unknown): Stage[] | null {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_STAGES) return null;
  const out: Stage[] = [];
  for (const item of raw) {
    if (!isRecord(item) || !WIN_MODES.includes(item.mode as WinMode)) return null;
    if (item.prize !== undefined && typeof item.prize !== "string") return null;
    out.push({ mode: item.mode as WinMode, prize: cleanPrize(item.prize ?? "") });
  }
  return out;
}

/** IDs digitados/escaneados do papel: no máximo o dobro do limite, todos válidos. */
function parseCardIds(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_PAPER_CARDS * 2) return null;
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string" || item.length > 20) return null;
    const id = normalizeCardId(item);
    if (!isValidCardId(id)) return null;
    out.push(id);
  }
  return out;
}

export function parseInput(raw: unknown): Input | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case "begin":
    case "draw":
    case "undo":
    case "finish":
    case "reset":
    case "claim":
    case "clear_paper":
    case "dismiss_checks":
      return { type: raw.type };
    case "resume":
      if (raw.advance !== undefined && typeof raw.advance !== "boolean") return null;
      return raw.advance === true ? { type: "resume", advance: true } : { type: "resume" };
    case "auto":
      return typeof raw.on === "boolean" ? { type: "auto", on: raw.on } : null;
    case "mark":
      if (typeof raw.cardId !== "string" || raw.cardId.length > 20) return null;
      return isBall(raw.n) && typeof raw.on === "boolean"
        ? { type: "mark", cardId: normalizeCardId(raw.cardId), n: raw.n, on: raw.on }
        : null;
    case "set_cards":
      return typeof raw.count === "number" &&
        Number.isInteger(raw.count) &&
        raw.count >= 1 &&
        raw.count <= MAX_CARDS_PER_PLAYER
        ? { type: "set_cards", count: raw.count }
        : null;
    case "check_card": {
      if (typeof raw.cardId !== "string" || raw.cardId.length > 20) return null;
      const cardId = normalizeCardId(raw.cardId);
      return isValidCardId(cardId) ? { type: "check_card", cardId } : null;
    }
    case "register_paper": {
      const cardIds = parseCardIds(raw.cardIds);
      return cardIds ? { type: "register_paper", cardIds } : null;
    }
    case "configure": {
      const out: { type: "configure"; stages?: Stage[]; autoIntervalS?: number } = {
        type: "configure",
      };
      if (raw.stages !== undefined) {
        const stages = parseStages(raw.stages);
        if (!stages) return null;
        out.stages = stages;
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
  input.type !== "mark" && input.type !== "claim" && input.type !== "set_cards";

/* ------------------------------------------------------------------ */
/* Consultas                                                           */
/* ------------------------------------------------------------------ */

export const hasPendingWin = (s: State): boolean => s.checks.some((c) => c.result === "win");

/** Modo de vitória do prêmio atual. */
export const currentMode = (s: State): WinMode => s.settings.stages[s.stage]?.mode ?? "line";

/** A cartela já ganhou o prêmio `stage` (padrão: o atual)? */
export const hasWon = (s: State, cardId: string, stage: number = s.stage): boolean =>
  s.winners.some((w) => w.cardId === cardId && w.stage === stage);

/** Prêmios que a cartela já ganhou. */
export const wonStages = (s: State, cardId: string): number[] =>
  s.winners.filter((w) => w.cardId === cardId).map((w) => w.stage);

export const hasNextStage = (s: State): boolean => s.stage + 1 < s.settings.stages.length;

export const canControl = (actor: Actor): boolean => actor.kind === "host" || actor.isVip;

/** Quantos números faltam na cartela para o prêmio atual (0 = completa). */
export function missingFor(s: State, cardId: string): number {
  return evaluateCard(cardFromId(cardId).cells, drawnSet(s.globe), currentMode(s)).missing;
}

/** Cartelas do jogador que ainda não ganharam o prêmio atual. */
export const openCards = (s: State, playerId: string): string[] =>
  (s.cards[playerId] ?? []).filter((id) => !hasWon(s, id));

/** Menor `missing` entre as cartelas abertas do jogador (null se não há nenhuma). */
export function bestMissing(s: State, playerId: string): number | null {
  const open = openCards(s, playerId);
  if (open.length === 0) return null;
  return Math.min(...open.map((id) => missingFor(s, id)));
}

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
    canAdvance: playing && pendingWin && hasNextStage(s),
    canRegisterPaper: s.phase === "setup" || playing,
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

/** Cartelas de papel que completam o prêmio atual e ainda não ganharam. */
export function paperReadyIds(s: State): string[] {
  if (s.phase !== "playing") return [];
  return s.paper.filter((id) => !hasWon(s, id) && missingFor(s, id) === 0);
}

/** Cartelas de papel a uma bolinha do prêmio atual. */
export function paperNearIds(s: State): string[] {
  if (s.phase !== "playing") return [];
  return s.paper.filter((id) => !hasWon(s, id) && missingFor(s, id) === 1);
}

/** Jogadores com alguma cartela aberta a uma bolinha do prêmio atual. */
export function nearPlayerIds(s: State, playerIds: readonly string[]): string[] {
  if (s.phase !== "playing") return [];
  return playerIds.filter((id) => bestMissing(s, id) === 1);
}

/* ------------------------------------------------------------------ */
/* Estatísticas                                                        */
/* ------------------------------------------------------------------ */

/** Atualiza quem está em "por uma!"; `count` soma a entrada (só depois de um sorteio). */
function refreshNear(s: State, count: boolean): void {
  for (const id of Object.keys(s.cards)) {
    const near = s.phase === "playing" && bestMissing(s, id) === 1;
    if (count && near && !s.stats.nearNow[id]) {
      s.stats.nearCounts[id] = (s.stats.nearCounts[id] ?? 0) + 1;
    }
    s.stats.nearNow[id] = near;
  }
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
  refreshNear(s, true);
  return [{ type: "draw", n, count: s.globe.drawn.length }];
}

/** Tira da tela os "Ainda não!" vencidos. Devolve true se mudou algo. */
export function pruneChecks(s: State, now: number): boolean {
  const before = s.checks.length;
  s.checks = s.checks.filter((c) => c.expiresAt === null || c.expiresAt > now);
  return s.checks.length !== before;
}

function addCheck(s: State, entry: Omit<CheckEntry, "id" | "stage">): CheckEntry {
  s.checkSeq += 1;
  const check = { ...entry, id: s.checkSeq, stage: s.stage };
  s.checks.push(check);
  while (s.checks.length > MAX_CHECKS_SHOWN) {
    const oldNo = s.checks.findIndex((c) => c.result !== "win");
    s.checks.splice(oldNo >= 0 ? oldNo : 0, 1);
  }
  return check;
}

/** Dono da cartela entre os jogadores (se o ID impresso por acaso for o de um celular). */
function ownerOf(s: State, cardId: string): string | null {
  for (const [playerId, ids] of Object.entries(s.cards)) if (ids.includes(cardId)) return playerId;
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
  const evaluation = evaluateCard(cells, drawnSet(s.globe), currentMode(s));
  if (evaluation.won) {
    s.winners.push({ cardId, playerId, ballCount: s.globe.drawn.length, stage: s.stage });
    refreshNear(s, false);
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
  s.stage = 0;
  s.globe = freshGlobe();
  s.lastDrawAt = null;
  s.autoBaseAt = null;
  s.auto = false;
  s.marks = {};
  s.winners = [];
  s.checks = [];
  s.cooldownUntil = {};
  s.stats = freshStats();
}

function registerPaper(s: State, cardIds: readonly string[]): void {
  for (const raw of cardIds) {
    const id = normalizeCardId(raw);
    if (!isValidCardId(id) || s.paper.includes(id)) continue;
    if (s.paper.length >= MAX_PAPER_CARDS) return;
    s.paper.push(id);
  }
}

/** Input de controle do globo (TV ou VIP). Devolve os eventos ([] = nada mudou). */
export function applyControl(s: State, actor: Actor, input: ControlInput, ctx: Ctx): GameEvent[] {
  if (s.ended || !canControl(actor)) return [];
  const c = controlsView(s);
  switch (input.type) {
    case "configure":
      if (s.phase === "final") return [];
      if (input.stages !== undefined && c.canConfigureMode) {
        const stages = parseStages(input.stages);
        if (stages) {
          s.settings.stages = stages;
          s.stage = 0;
        }
      }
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
      refreshNear(s, false);
      return [{ type: "undo", n }];
    }
    case "check_card": {
      if (!c.canCheck) return [];
      const check = checkCard(s, input.cardId, ownerOf(s, input.cardId), ctx.now);
      return [{ type: "check", id: check.id, result: check.result }];
    }
    case "resume":
      if (!c.canResume || (input.advance && !c.canAdvance)) return [];
      s.autoBaseAt = ctx.now;
      if (input.advance) {
        s.checks = [];
        s.stage += 1;
        refreshNear(s, false);
        return [{ type: "stage", stage: s.stage }];
      }
      s.checks = [];
      return [];
    case "dismiss_checks":
      s.checks = s.checks.filter((check) => check.result === "win");
      return [];
    case "finish":
      if (!c.canFinish) return [];
      s.phase = "final";
      s.auto = false;
      s.stats.finishedAt = ctx.now;
      s.checks = s.checks.filter((check) => check.result === "win");
      return [{ type: "final" }];
    case "reset":
      if (!c.canReset) return [];
      reset(s);
      return [{ type: "reset" }];
    case "register_paper":
      if (!c.canRegisterPaper) return [];
      registerPaper(s, input.cardIds);
      return [];
    case "clear_paper":
      if (!c.canRegisterPaper) return [];
      s.paper = [];
      return [];
  }
}

/** Muda quantas cartelas o jogador tem (só no setup): mantém as primeiras, cria ou tira do fim. */
function setCards(s: State, playerId: string, count: number, random: () => number): void {
  const current = s.cards[playerId];
  if (!current || !Number.isInteger(count) || count < 1 || count > MAX_CARDS_PER_PLAYER) return;
  if (count < current.length) {
    s.marks = Object.fromEntries(
      Object.entries(s.marks).filter(([id]) => !current.slice(count).includes(id)),
    );
    s.cards[playerId] = current.slice(0, count);
    return;
  }
  const used = usedCardIds(s);
  const next = [...current];
  while (next.length < count) next.push(uniqueCardId(used, random));
  s.cards[playerId] = next;
}

/** Input de jogador (marcar a cartela, gritar BINGO, escolher quantas cartelas). */
export function applyPlayer(s: State, playerId: string, input: PlayerInput, ctx: Ctx): GameEvent[] {
  if (s.ended) return [];
  const own = s.cards[playerId];
  if (!own) return [];
  switch (input.type) {
    case "set_cards":
      if (s.phase === "setup") setCards(s, playerId, input.count, ctx.random);
      return [];
    case "mark": {
      if (s.phase !== "playing" || !own.includes(input.cardId)) return [];
      if (!cardFromId(input.cardId).cells.includes(input.n)) return [];
      const marks = new Set(s.marks[input.cardId] ?? []);
      if (input.on) marks.add(input.n);
      else marks.delete(input.n);
      s.marks[input.cardId] = [...marks].sort((a, b) => a - b);
      return [];
    }
    case "claim": {
      if (!canClaim(s, playerId, ctx.now)) return [];
      return claim(s, playerId, ctx.now);
    }
  }
}

/** Confere todas as cartelas abertas do jogador no prêmio atual. */
function claim(s: State, playerId: string, now: number): GameEvent[] {
  const drawn = drawnSet(s.globe);
  const open = openCards(s, playerId);
  const evaluations = open.map((id) => ({
    id,
    evaluation: evaluateCard(cardFromId(id).cells, drawn, currentMode(s)),
  }));
  const winning = evaluations.filter((e) => e.evaluation.won);
  if (winning.length > 0) {
    return winning.map(({ id }) => {
      const check = checkCard(s, id, playerId, now);
      return { type: "check", id: check.id, result: check.result } as const;
    });
  }
  const closest = evaluations.reduce((best, e) =>
    e.evaluation.missing < best.evaluation.missing ? e : best,
  );
  const check = checkCard(s, closest.id, playerId, now);
  s.cooldownUntil[playerId] = now + FALSE_CLAIM_COOLDOWN_MS;
  s.stats.falseClaims[playerId] = (s.stats.falseClaims[playerId] ?? 0) + 1;
  return [{ type: "check", id: check.id, result: check.result }];
}

export function canClaim(s: State, playerId: string, now: number): boolean {
  if (s.phase !== "playing" || openCards(s, playerId).length === 0) return false;
  if (s.globe.drawn.length === 0) return false;
  return (s.cooldownUntil[playerId] ?? 0) <= now;
}

/** Alguma cartela do jogador completa o prêmio atual e ainda não ganhou (para os bots). */
export function hasCompleteCard(s: State, playerId: string): boolean {
  return openCards(s, playerId).some((id) => missingFor(s, id) === 0);
}

/* ------------------------------------------------------------------ */
/* Resultado                                                           */
/* ------------------------------------------------------------------ */

/** Colocação de cada vencedor no seu prêmio: empates na mesma bolinha dividem o lugar. */
export function placeOf(s: State, winner: Winner): number {
  return (
    1 +
    s.winners.filter((w) => w.stage === winner.stage && w.ballCount < winner.ballCount).length
  );
}

export function pointsForPlace(place: number): number {
  return PLACE_POINTS[place - 1] ?? PLACE_POINTS[PLACE_POINTS.length - 1] ?? 0;
}

/** Pontos do placar da sala: soma dos prêmios ganhos no celular (papel não pontua). */
export function finalScores(s: State, participantIds: readonly string[]): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const id of participantIds) scores[id] = 0;
  const best = new Map<string, number>();
  for (const w of s.winners) {
    if (!w.playerId || !(w.playerId in scores)) continue;
    const key = `${w.playerId}:${w.stage}`;
    best.set(key, Math.max(best.get(key) ?? 0, pointsForPlace(placeOf(s, w))));
  }
  for (const [key, points] of best) {
    const playerId = key.slice(0, key.lastIndexOf(":"));
    scores[playerId] = (scores[playerId] ?? 0) + points;
  }
  return scores;
}
