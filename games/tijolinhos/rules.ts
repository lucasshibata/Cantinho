import {
  DEFAULT_OPTIONS,
  MAX_TURNS_PER_ROUND,
  MIN_SEATS,
  PENALTY_TILES,
  RACK_SIZE,
  ROUND_CHOICES,
  TURN_CHOICES,
} from "./constants";
import { arrangeMeld, insertTiles } from "./melds";
import { buildLines, activeSeatIds, matchWinners, scoreRound } from "./scoring";
import { ALL_TILES, isTileId, newPool } from "./tiles";
import { draftSummary, isDraftUntouched, validateTurn, type TurnCheck } from "./turn";
import type {
  BotLevel,
  Destination,
  GameEvent,
  Input,
  MatchOptions,
  Meld,
  RoundEndReason,
  State,
} from "./types";

/*
 * Premissas de regra (fonte das decisões):
 *
 * 1. 106 peças; 14 por suporte; quem começa a rodada 1 é sorteado (`room.random`), depois o início
 *    gira um lugar por rodada; a vez segue a ordem de `seatIds`, pulando `removedIds`.
 * 2. O rascunho fica no servidor (`State.turn`). Cada `move` mexe uma ou mais peças juntas: do
 *    suporte-rascunho e/ou da mesa-rascunho para um conjunto (com `index` opcional), para um conjunto
 *    novo ou de volta ao suporte. Dividir um conjunto é mover uma ponta dele para um conjunto novo. Com
 *    `index`, se a peça não cabe no conjunto mas o divide em dois válidos, ele é dividido
 *    (`insertTiles`: um 6 em 3-9 vira 3-6 e 6-9). Depois de cada `move`: o conjunto de destino passa por `arrangeMeld`, conjuntos vazios
 *    somem, ids novos saem de `nextMeldId` (`m<n>`). A mesa-rascunho pode ficar inválida.
 * 3. Voltar ao suporte (`to.kind === "rack"`) só vale para peças que estavam no suporte no começo da
 *    vez (`State.racks[playerId]`). Peça da mesa nunca volta.
 * 4. Abertura (decisão do usuário, 2026-12-20, no lugar dos 30 pontos): abrir é baixar pelo menos um
 *    conjunto válido de OPENING_MELD_SIZE (3) ou mais peças, todas do próprio suporte; sem pontuação
 *    mínima. Com ele, na mesma vez o jogador pode mexer na mesa como quem já abriu. O `move` não trava
 *    nada antes de abrir (a mesa-rascunho pode ficar inválida); quem confere é o `confirm`.
 * 5. `confirm { seq }` (`validateTurn`, em `turn.ts`): seq igual ao da vez; conservação (multiconjunto
 *    de mesa+suporte igual ao do começo); nenhuma peça da mesa no suporte; pelo menos 1 peça do
 *    suporte foi para a mesa; todo conjunto válido; sem abertura: pelo menos um conjunto de 3+ peças
 *    só do suporte (item 4); regra do curinga recuperado (item 6). Confirmar inválido é recusado com o motivo e o rascunho fica (não
 *    há penalidade no confirmar; a penalidade é só do tempo esgotado).
 * 6. Curinga recuperado: para cada curinga que estava na mesa no começo da vez, compare o papel dele
 *    no começo (`JokerRole` no conjunto de origem) com o papel no fim. Fica "no lugar" se o tipo do
 *    conjunto é o mesmo e o valor é o mesmo (sequência: mesma cor também). Senão foi recuperado, e
 *    só exige que o jogador já tivesse aberto antes desta vez. Não precisa pôr nenhuma peça no lugar
 *    dele e ele pode ir para qualquer conjunto válido; basta que todos os conjuntos da mesa fiquem
 *    válidos (item 5) (decisão do usuário, 2026-12-21).
 * 7. `draw { seq }`: só sem peça do suporte na mesa-rascunho; desfaz o rascunho e compra 1 do fim de
 *    `pool`. Monte vazio: vira "passar".
 * 8. `undo`: rascunho volta ao começo da vez, sem penalidade.
 * 9. Tempo (`options.turnSeconds`, padrão 90 s; null = sem limite). Ao esgotar: rascunho intocado =
 *    igual a `draw` (compra 1 ou passa); rascunho válido (`validateTurn` ok) = confirma sozinho;
 *    senão: mesa e suporte voltam ao começo da vez e compra PENALTY_TILES (ou o que houver). Evento
 *    `hurry` quando faltam TIMER_WARNING_MS (no server.ts).
 * 10. Monte vazio: quem não joga passa. Fim da vez sem peça colocada com o monte vazio soma em
 *     `consecutivePasses` (zera quando alguém coloca peça). Com `consecutivePasses >= lugares ativos`
 *     a rodada acaba (`blocked`). Trava de segurança MAX_TURNS_PER_ROUND. (Só conta como passe se o
 *     monte já estava vazio no começo da ação: comprar a última peça não é passar.)
 * 11. Pontuação da rodada (`scoring.ts`): `emptied`: perdedor -rackPoints, vencedor + soma dos
 *     perdedores. `blocked`: menor soma vence (empate: menos peças; persiste: vencedores
 *     compartilhados); perdedor -(soma - menor), cada vencedor floor(total das diferenças / k).
 *     `abandoned`: todos 0, sem vencedor da rodada.
 * 12. Partida de `options.rounds` rodadas (1, 2, 3 ou 5; padrão 1), placar somado em `State.scores`
 *     (pode ser negativo). Fim: vence o maior total (empate compartilhado). Placar da sala:
 *     os totais deslocados para ficar acima de 0 (a sala só usa a ordem). A última rodada vai direto para `final`.
 * 13. Saiu de vez (`left`): lugar em `removedIds`, as peças do suporte saem do jogo; se era a vez
 *     dele, a vez passa (rascunho descartado). Menos de 2 lugares ativos: rodada `abandoned` e vai
 *     para `final`. Sem humanos: `room.endGame` na hora (server.ts).
 * 14. Humano desconectado na vez: depois de AUTOPILOT_AFTER_MS o cérebro do bot joga por ele, um
 *     passo a cada AUTOPILOT_STEP_MS, até reconectar (server.ts). O tempo da vez continua valendo.
 * 15. Fases: `setup` (VIP: `set_options`, `start`) -> `playing` -> `round_end` (ROUND_RESULT_MS ou
 *     `next_round` do VIP ou da TV) -> próxima rodada ou `final` (FINAL_MS) -> placar.
 * 16. A TV só pode mandar `next_round` (`onHostInput`).
 * 17. Marcas (`State.marks`): as peças que cada jogador pôs ou mudou de conjunto na última vez dele
 *     ficam marcadas até a próxima vez dele começar (ou outro mexer nelas). Só informam; não são regra.
 */

export { activeSeatIds };

export interface Ctx {
  now: number;
  random: () => number;
  /** Who may set options, start and skip the round result (the VIP, else a connected human). */
  configurerId: string | null;
  isHuman(id: string): boolean;
  connected(id: string): boolean;
}

export type Result = { ok: true; events: GameEvent[] } | { ok: false; error: string };

const ok = (events: GameEvent[] = []): Result => ({ ok: true, events });
const fail = (error: string): Result => ({ ok: false, error });

export const RULE_ERRORS = {
  notSeated: "Você não está nesta partida",
  notYourTurn: "Não é a sua vez",
  onlyConfigurer: "Só o VIP pode fazer isso",
  wrongPhase: "Isso não pode ser feito agora",
  needPlayers: "Faltam jogadores para começar",
  unknownTile: "Essa peça não está na sua mão nem na mesa",
  unknownMeld: "Esse conjunto não existe mais",
  tableToRack: "Peças que já estavam na mesa não voltam para o suporte",
  staleTurn: "Essa vez já passou",
  drawWithPlaced: "Devolva as peças ao suporte (ou desfaça tudo) antes de comprar",
} as const;

const TILE_COUNT = ALL_TILES.length;

/** Turn counter of the current round (kept out of the contract state; `turnSeq` is global). */
const roundBase = new WeakMap<State, number>();

export function createInitialState(players: readonly { id: string }[]): State {
  const seatIds = players.map((p) => p.id);
  const zero = (): Record<string, number> => Object.fromEntries(seatIds.map((id) => [id, 0]));
  return {
    phase: "setup",
    options: { ...DEFAULT_OPTIONS },
    round: 0,
    totalRounds: DEFAULT_OPTIONS.rounds,
    seatIds,
    removedIds: [],
    racks: Object.fromEntries(seatIds.map((id) => [id, []])),
    pool: [],
    table: [],
    turn: null,
    nextMeldId: 1,
    turnSeq: 0,
    opened: Object.fromEntries(seatIds.map((id) => [id, false])),
    consecutivePasses: 0,
    startSeatIndex: 0,
    scores: zero(),
    roundResults: [],
    winnerIds: [],
    marks: {},
    lastDrawn: {},
    lastAction: null,
    autopilotIds: [],
    autopilotNoticeIds: [],
  };
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

function isRecord(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === "object" && raw !== null;
}

function parseOptions(raw: unknown): MatchOptions | null {
  if (!isRecord(raw)) return null;
  const { turnSeconds, rounds, botLevel } = raw;
  const levels: readonly unknown[] = ["easy", "medium", "hard"];
  if (!TURN_CHOICES.some((t) => t === turnSeconds)) return null;
  if (typeof rounds !== "number" || !ROUND_CHOICES.includes(rounds)) return null;
  if (!levels.includes(botLevel)) return null;
  return { turnSeconds: turnSeconds as MatchOptions["turnSeconds"], rounds, botLevel: botLevel as BotLevel };
}

function parseDestination(raw: unknown): Destination | null {
  if (!isRecord(raw)) return null;
  if (raw.kind === "new") return { kind: "new" };
  if (raw.kind === "rack") return { kind: "rack" };
  if (raw.kind !== "meld" || typeof raw.meldId !== "string" || raw.meldId.length > 16) return null;
  const { index } = raw;
  if (index === undefined) return { kind: "meld", meldId: raw.meldId };
  if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index > 200) return null;
  return { kind: "meld", meldId: raw.meldId, index };
}

/** 1 or more known tiles, no repeats. */
function parseTileIds(raw: unknown): string[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > TILE_COUNT) return null;
  const ids: unknown[] = raw;
  if (!ids.every(isTileId) || new Set(ids).size !== ids.length) return null;
  return ids;
}

function parseSeq(raw: unknown): number | null {
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 0 ? raw : null;
}

/** Validates untrusted input (null rejects). */
export function parseInput(raw: unknown): Input | null {
  if (!isRecord(raw)) return null;
  switch (raw.type) {
    case "set_options": {
      const options = parseOptions(raw.options);
      return options ? { type: "set_options", options } : null;
    }
    case "start":
    case "undo":
    case "next_round":
      return { type: raw.type };
    case "move": {
      const to = parseDestination(raw.to);
      const tileIds = parseTileIds(raw.tileIds);
      return to && tileIds ? { type: "move", tileIds, to } : null;
    }
    case "confirm":
    case "draw": {
      const seq = parseSeq(raw.seq);
      return seq === null ? null : { type: raw.type, seq };
    }
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function cloneMelds(melds: readonly Meld[]): Meld[] {
  return melds.map((m) => ({ id: m.id, tiles: [...m.tiles] }));
}

function nextSeatId(state: State, from: string): string | null {
  const n = state.seatIds.length;
  const start = state.seatIds.indexOf(from);
  for (let k = 1; k <= n; k++) {
    const id = state.seatIds[(start + k) % n] as string;
    if (!state.removedIds.includes(id)) return id;
  }
  return null;
}

function clearMarks(state: State, playerId: string): void {
  state.marks = Object.fromEntries(Object.entries(state.marks).filter(([, m]) => m.playerId !== playerId));
}

export function beginTurn(state: State, playerId: string, ctx: Ctx): GameEvent[] {
  clearMarks(state, playerId);
  state.turnSeq += 1;
  const seconds = state.options.turnSeconds;
  state.turn = {
    playerId,
    seq: state.turnSeq,
    table: cloneMelds(state.table),
    rack: [...(state.racks[playerId] ?? [])],
    startedAt: ctx.now,
    deadlineAt: seconds === null ? null : ctx.now + seconds * 1000,
  };
  return [{ type: "turn", playerId }];
}

/** After a turn ends (or a seat leaves): round over, or the next seat starts. */
function advanceTurn(state: State, from: string, ctx: Ctx): GameEvent[] {
  state.turn = null;
  const active = activeSeatIds(state);
  if (active.length < MIN_SEATS) return endRound(state, "abandoned", null);
  const base = roundBase.get(state) ?? 0;
  if (state.consecutivePasses >= active.length || state.turnSeq - base >= MAX_TURNS_PER_ROUND) {
    return endRound(state, "blocked", null);
  }
  const next = nextSeatId(state, from);
  return next === null ? endRound(state, "abandoned", null) : beginTurn(state, next, ctx);
}

function endRound(state: State, reason: RoundEndReason, emptiedId: string | null): GameEvent[] {
  state.turn = null;
  const active = activeSeatIds(state);
  const inputs = active.map((id) => ({ playerId: id, rack: state.racks[id] ?? [] }));
  const scoring = scoreRound(reason, inputs, emptiedId);
  for (const [id, points] of Object.entries(scoring.scores)) {
    state.scores[id] = (state.scores[id] ?? 0) + points;
  }
  state.roundResults.push({
    round: state.round,
    reason,
    winnerIds: scoring.winnerIds,
    lines: buildLines(inputs, scoring, state.scores),
  });
  const events: GameEvent[] = [
    { type: "round_end", round: state.round, reason, winnerIds: scoring.winnerIds },
  ];
  if (reason === "abandoned" || state.round >= state.totalRounds) {
    state.phase = "final";
    state.winnerIds = matchWinners(state.scores, active);
    events.push({ type: "game_over", winnerIds: state.winnerIds });
  } else {
    state.phase = "round_end";
  }
  return events;
}

/* ------------------------------------------------------------------ */
/* Round lifecycle                                                     */
/* ------------------------------------------------------------------ */

/** Deals a new round (from `setup` or `round_end`). */
export function startRound(state: State, ctx: Ctx): GameEvent[] {
  const active = activeSeatIds(state);
  if (state.round === 0) state.totalRounds = state.options.rounds;
  state.round += 1;
  state.pool = newPool(ctx.random);
  state.table = [];
  state.turn = null;
  state.consecutivePasses = 0;
  state.marks = {};
  state.lastDrawn = {};
  state.lastAction = null;
  state.autopilotNoticeIds = [];
  state.opened = Object.fromEntries(state.seatIds.map((id) => [id, false]));
  state.racks = Object.fromEntries(
    state.seatIds.map((id) => [id, active.includes(id) ? state.pool.splice(-RACK_SIZE) : []]),
  );
  const n = state.seatIds.length;
  let index = state.round === 1 ? Math.floor(ctx.random() * n) : (state.startSeatIndex + 1) % n;
  while (state.removedIds.includes(state.seatIds[index] as string)) index = (index + 1) % n;
  state.startSeatIndex = index;
  state.phase = "playing";
  roundBase.set(state, state.turnSeq);
  return [
    { type: "round_start", round: state.round },
    ...beginTurn(state, state.seatIds[index] as string, ctx),
  ];
}

/** `round_end` -> next round. Ends the match when too few seats are left. */
export function advanceFromRoundEnd(state: State, ctx: Ctx): GameEvent[] {
  if (state.phase !== "round_end") return [];
  if (activeSeatIds(state).length < MIN_SEATS) {
    state.phase = "final";
    state.winnerIds = matchWinners(state.scores, activeSeatIds(state));
    return [{ type: "game_over", winnerIds: state.winnerIds }];
  }
  return startRound(state, ctx);
}

/** A seat left for good: its tiles leave the game and the turn passes if it was theirs. */
export function removeSeat(state: State, playerId: string, ctx: Ctx): GameEvent[] {
  if (!state.seatIds.includes(playerId) || state.removedIds.includes(playerId)) return [];
  state.removedIds.push(playerId);
  state.racks[playerId] = [];
  clearMarks(state, playerId);
  state.autopilotIds = state.autopilotIds.filter((id) => id !== playerId);
  if (state.phase !== "playing") return [];
  state.lastAction = { type: "left", playerId };
  if (state.turn?.playerId === playerId) return advanceTurn(state, playerId, ctx);
  if (activeSeatIds(state).length < MIN_SEATS) return endRound(state, "abandoned", null);
  return [];
}

/* ------------------------------------------------------------------ */
/* Turn actions                                                        */
/* ------------------------------------------------------------------ */

function finishPlay(state: State, playerId: string, check: Extract<TurnCheck, { ok: true }>, ctx: Ctx): GameEvent[] {
  const turn = state.turn;
  if (!turn) return [];
  const { placedTileIds, movedTileIds } = draftSummary(state);
  for (const id of movedTileIds) state.marks[id] = { playerId, kind: "moved" };
  for (const id of placedTileIds) state.marks[id] = { playerId, kind: "placed" };
  state.table = cloneMelds(turn.table);
  state.racks[playerId] = [...turn.rack];
  if (check.opening) state.opened[playerId] = true;
  state.consecutivePasses = 0;
  state.lastDrawn[playerId] = [];
  const tiles = check.placed.length;
  state.lastAction = { type: "played", playerId, tiles, opened: check.opening };
  const events: GameEvent[] = [{ type: "played", playerId, tiles, opened: check.opening }];
  if ((state.racks[playerId] ?? []).length === 0) return [...events, ...endRound(state, "emptied", playerId)];
  return [...events, ...advanceTurn(state, playerId, ctx)];
}

function finishDraw(state: State, playerId: string, ctx: Ctx): GameEvent[] {
  const tile = state.pool.pop();
  const events: GameEvent[] = [];
  if (tile === undefined) {
    state.consecutivePasses += 1;
    state.lastDrawn[playerId] = [];
    state.lastAction = { type: "passed", playerId };
    events.push({ type: "passed", playerId });
  } else {
    (state.racks[playerId] as string[]).push(tile);
    state.lastDrawn[playerId] = [tile];
    state.lastAction = { type: "drew", playerId };
    events.push({ type: "drew", playerId });
  }
  return [...events, ...advanceTurn(state, playerId, ctx)];
}

function finishPenalty(state: State, playerId: string, ctx: Ctx): GameEvent[] {
  const wasEmpty = state.pool.length === 0;
  const drawn = state.pool.splice(Math.max(0, state.pool.length - PENALTY_TILES)).reverse();
  (state.racks[playerId] as string[]).push(...drawn);
  state.lastDrawn[playerId] = drawn;
  if (wasEmpty) state.consecutivePasses += 1;
  state.lastAction = { type: "penalty", playerId, drawn: drawn.length };
  return [
    { type: "penalty", playerId, drawn: drawn.length },
    ...advanceTurn(state, playerId, ctx),
  ];
}

/** The turn clock ran out (rule 9). */
export function handleTimeout(state: State, ctx: Ctx): GameEvent[] {
  const turn = state.turn;
  if (state.phase !== "playing" || !turn) return [];
  if (isDraftUntouched(state)) return finishDraw(state, turn.playerId, ctx);
  const check = validateTurn(state);
  if (check.ok) return finishPlay(state, turn.playerId, check, ctx);
  return finishPenalty(state, turn.playerId, ctx);
}

/* ------------------------------------------------------------------ */
/* Moving tiles in the draft                                           */
/* ------------------------------------------------------------------ */

/**
 * Moves the tiles together. The melds they leave are re-arranged: what stays may now fit in a valid
 * order (e.g. a group turned into a run while the old tiles were still there).
 */
function moveTiles(state: State, playerId: string, tileIds: readonly string[], to: Destination): Result {
  const turn = state.turn;
  if (!turn) return fail(RULE_ERRORS.notYourTurn);
  const committedRack = state.racks[playerId] ?? [];
  const known = new Set([...turn.rack, ...turn.table.flatMap((m) => m.tiles)]);
  if (!tileIds.every((id) => known.has(id))) return fail(RULE_ERRORS.unknownTile);
  if (to.kind === "rack" && !tileIds.every((id) => committedRack.includes(id))) return fail(RULE_ERRORS.tableToRack);
  const target = to.kind === "meld" ? turn.table.find((m) => m.id === to.meldId) : undefined;
  if (to.kind === "meld" && !target) return fail(RULE_ERRORS.unknownMeld);

  const moving = new Set(tileIds);
  const newMeld = (tiles: string[]): Meld => {
    const meld = { id: `m${state.nextMeldId}`, tiles };
    state.nextMeldId += 1;
    return meld;
  };
  // `index` counts the tiles on screen, moving ones included: keep only the ones that stay before it.
  const index =
    target && to.kind === "meld" && to.index !== undefined
      ? target.tiles.slice(0, to.index).filter((id) => !moving.has(id)).length
      : undefined;
  const sources = turn.table.filter((m) => m.tiles.some((id) => moving.has(id)));
  turn.rack = turn.rack.filter((id) => !moving.has(id));
  for (const meld of sources) meld.tiles = arrangeMeld(meld.tiles.filter((id) => !moving.has(id)));

  if (to.kind === "rack") {
    turn.rack.push(...tileIds);
  } else if (target) {
    const [first = [], second] = insertTiles(target.tiles, tileIds, index);
    target.tiles = first;
    if (second) turn.table.splice(turn.table.indexOf(target) + 1, 0, newMeld(second));
  } else {
    const fromTable = sources.length === 1 && tileIds.every((id) => !committedRack.includes(id));
    const at = fromTable ? turn.table.indexOf(sources[0] as Meld) + 1 : turn.table.length;
    turn.table.splice(at, 0, newMeld(arrangeMeld(tileIds)));
  }
  turn.table = turn.table.filter((m) => m.tiles.length > 0);
  return ok([{ type: "moved", playerId, tileIds: [...tileIds] }]);
}

function undoDraft(state: State, playerId: string): void {
  const turn = state.turn;
  if (!turn) return;
  turn.table = cloneMelds(state.table);
  turn.rack = [...(state.racks[playerId] ?? [])];
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

function applyConfigurerInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  if (!activeSeatIds(state).includes(playerId)) return fail(RULE_ERRORS.notSeated);
  if (ctx.configurerId !== playerId) return fail(RULE_ERRORS.onlyConfigurer);
  if (input.type === "set_options") {
    if (state.phase !== "setup") return fail(RULE_ERRORS.wrongPhase);
    state.options = { ...input.options };
    state.totalRounds = input.options.rounds;
    return ok();
  }
  if (input.type === "start") {
    if (state.phase !== "setup") return fail(RULE_ERRORS.wrongPhase);
    if (activeSeatIds(state).length < MIN_SEATS) return fail(RULE_ERRORS.needPlayers);
    return ok(startRound(state, ctx));
  }
  if (state.phase !== "round_end") return fail(RULE_ERRORS.wrongPhase);
  return ok(advanceFromRoundEnd(state, ctx));
}

function applyTurnInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  if (!activeSeatIds(state).includes(playerId)) return fail(RULE_ERRORS.notSeated);
  const turn = state.turn;
  if (state.phase !== "playing" || !turn || turn.playerId !== playerId) return fail(RULE_ERRORS.notYourTurn);
  switch (input.type) {
    case "move":
      return moveTiles(state, playerId, input.tileIds, input.to);
    case "undo":
      undoDraft(state, playerId);
      return ok();
    case "confirm": {
      if (input.seq !== turn.seq) return fail(RULE_ERRORS.staleTurn);
      const check = validateTurn(state);
      return check.ok ? ok(finishPlay(state, playerId, check, ctx)) : fail(check.reason);
    }
    case "draw": {
      if (input.seq !== turn.seq) return fail(RULE_ERRORS.staleTurn);
      const draft = validateDraftPlaced(state);
      if (draft) return fail(draft);
      return ok(finishDraw(state, playerId, ctx));
    }
    default:
      return fail(RULE_ERRORS.wrongPhase);
  }
}

/** Reason why drawing is not allowed (rack tiles on the draft table), else null. */
function validateDraftPlaced(state: State): string | null {
  const turn = state.turn;
  if (!turn) return RULE_ERRORS.notYourTurn;
  const rack = new Set(state.racks[turn.playerId] ?? []);
  const placed = turn.table.some((m) => m.tiles.some((id) => rack.has(id)));
  return placed ? RULE_ERRORS.drawWithPlaced : null;
}

/** Applies one validated input. Mutates `state` only on success. */
export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Result {
  switch (input.type) {
    case "set_options":
    case "start":
    case "next_round":
      return applyConfigurerInput(state, playerId, input, ctx);
    default:
      return applyTurnInput(state, playerId, input, ctx);
  }
}

/** Room scoreboard: the match total, never below zero, for every participant. */
export function finalScores(state: State, participantIds: readonly string[]): Record<string, number> {
  // Totals can be negative; the room only ranks scores above 0, so everybody is shifted up.
  const totals = participantIds.flatMap((id) => state.scores[id] ?? []);
  const shift = 1 - Math.min(1, ...totals);
  return Object.fromEntries(
    participantIds.map((id) => [id, id in state.scores ? (state.scores[id] ?? 0) + shift : 0]),
  );
}
