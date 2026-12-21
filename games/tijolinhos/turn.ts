import { OPENING_MELD_SIZE } from "./constants";
import { analyzeMeld, type JokerRole, type MeldAnalysis } from "./melds";
import { isJoker, tileById } from "./tiles";
import type { Meld, State } from "./types";

/**
 * Checks the draft of the turn (`State.turn`) against the committed table and rack (rules 5 and 6
 * of the plan). Pure: used by the engine on `confirm`/timeout, by the views (`canConfirm`) and by
 * the bots (before confirming).
 */

export type TurnCheck =
  | { ok: true; placed: string[]; opening: boolean }
  | { ok: false; reason: string };

export interface DraftSummary {
  placedTileIds: string[];
  movedTileIds: string[];
  openingReady: boolean | null;
}

export const TURN_REASONS = {
  noTurn: "Não há vez em andamento",
  conservation: "As peças da mesa e do suporte não batem com as do começo da vez",
  tableToRack: "Peças que já estavam na mesa não voltam para o suporte",
  nothingPlaced: "Coloque pelo menos uma peça do seu suporte na mesa",
  noOpeningMeld: `Para abrir, baixe pelo menos um conjunto de ${OPENING_MELD_SIZE} peças só do seu suporte`,
  jokerNotOpened: "Você só pode pegar um curinga da mesa depois de abrir",
  jokerNoSubstitute: "Para pegar um curinga da mesa, ponha no lugar dele uma peça sua que o substitua",
  jokerNeedsTwo: "O curinga que você pegou precisa entrar num conjunto com pelo menos 2 peças do seu suporte",
} as const;

function flat(melds: readonly Meld[]): string[] {
  return melds.flatMap((m) => m.tiles);
}

function key(ids: readonly string[]): string {
  return [...ids].sort().join(",");
}

function sameMultiset(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && key(a) === key(b);
}

interface Draft {
  playerId: string;
  committedRack: Set<string>;
  committedTable: Meld[];
  committedTiles: Set<string>;
  draftTable: Meld[];
  draftRack: string[];
  /** Draft melds that are not an exact copy (as a set) of a committed meld. */
  newMelds: Meld[];
  placed: string[];
}

function readDraft(state: State): Draft | null {
  const turn = state.turn;
  if (!turn) return null;
  const committedRack = new Set(state.racks[turn.playerId] ?? []);
  const committedKeys = new Set(state.table.map((m) => key(m.tiles)));
  return {
    playerId: turn.playerId,
    committedRack,
    committedTable: state.table,
    committedTiles: new Set(flat(state.table)),
    draftTable: turn.table,
    draftRack: turn.rack,
    newMelds: turn.table.filter((m) => !committedKeys.has(key(m.tiles))),
    placed: flat(turn.table).filter((id) => committedRack.has(id)),
  };
}

function roleOf(analysis: MeldAnalysis, tileId: string): JokerRole | undefined {
  return analysis.jokers.find((j) => j.tileId === tileId);
}

/** A joker that moved to a different meaning (type, number, or color of a run). */
interface RecoveredJoker {
  tileId: string;
  role: JokerRole;
  origin: Meld;
  final: Meld;
}

function recoveredJokers(d: Draft): RecoveredJoker[] {
  const out: RecoveredJoker[] = [];
  for (const origin of d.committedTable) {
    const before = analyzeMeld(origin.tiles);
    for (const id of origin.tiles.filter(isJoker)) {
      const role = roleOf(before, id);
      const final = d.draftTable.find((m) => m.tiles.includes(id));
      if (!role || !final) continue;
      const after = analyzeMeld(final.tiles);
      const now = roleOf(after, id);
      const samePlace =
        now !== undefined &&
        after.kind === before.kind &&
        now.value === role.value &&
        (before.kind !== "run" || now.colors[0] === role.colors[0]);
      if (!samePlace) out.push({ tileId: id, role, origin, final });
    }
  }
  return out;
}

/** Tiles of the rack, placed this turn, that can stand in for the joker's old place. */
function substitutes(d: Draft, j: RecoveredJoker): string[] {
  const others = new Set(j.origin.tiles.filter((id) => id !== j.tileId));
  return d.placed.filter((id) => {
    const tile = tileById(id);
    if (tile.kind !== "number") return false;
    if (tile.value !== j.role.value || !j.role.colors.includes(tile.color)) return false;
    const meld = d.draftTable.find((m) => m.tiles.includes(id));
    return meld !== undefined && meld.tiles.some((t) => others.has(t));
  });
}

/** Every recovered joker needs its own substitute (small backtracking, at most 2 jokers). */
function assignSubstitutes(options: string[][], index = 0, used: Set<string> = new Set()): boolean {
  if (index >= options.length) return true;
  for (const id of options[index] as string[]) {
    if (used.has(id)) continue;
    used.add(id);
    if (assignSubstitutes(options, index + 1, used)) return true;
    used.delete(id);
  }
  return false;
}

function checkJokers(state: State, d: Draft): string | null {
  const recovered = recoveredJokers(d);
  if (recovered.length === 0) return null;
  if (!state.opened[d.playerId]) return TURN_REASONS.jokerNotOpened;
  if (!assignSubstitutes(recovered.map((j) => substitutes(d, j)))) return TURN_REASONS.jokerNoSubstitute;
  const placed = new Set(d.placed);
  for (const j of recovered) {
    if (j.final.tiles.filter((id) => placed.has(id)).length < 2) return TURN_REASONS.jokerNeedsTwo;
  }
  return null;
}

/** The draft has a valid meld of OPENING_MELD_SIZE+ tiles, every one from the committed rack. */
function hasOpeningMeld(d: Draft): boolean {
  return d.draftTable.some(
    (m) =>
      m.tiles.length >= OPENING_MELD_SIZE &&
      m.tiles.every((id) => d.committedRack.has(id)) &&
      analyzeMeld(m.tiles).valid,
  );
}

/** Confere o rascunho de state.turn contra a mesa/suporte comprometidos (regras 5 e 6). Puro. */
export function validateTurn(state: State): TurnCheck {
  const d = readDraft(state);
  if (!d) return { ok: false, reason: TURN_REASONS.noTurn };
  const before = [...flat(d.committedTable), ...(state.racks[d.playerId] ?? [])];
  const after = [...flat(d.draftTable), ...d.draftRack];
  if (!sameMultiset(before, after)) return { ok: false, reason: TURN_REASONS.conservation };
  if (d.draftRack.some((id) => d.committedTiles.has(id))) return { ok: false, reason: TURN_REASONS.tableToRack };
  if (d.placed.length === 0) return { ok: false, reason: TURN_REASONS.nothingPlaced };
  for (const meld of d.draftTable) {
    const a = analyzeMeld(meld.tiles);
    if (!a.valid) return { ok: false, reason: `Conjunto inválido: ${a.reason ?? "confira as peças"}` };
  }
  const opened = state.opened[d.playerId] === true;
  if (!opened && !hasOpeningMeld(d)) return { ok: false, reason: TURN_REASONS.noOpeningMeld };
  const joker = checkJokers(state, d);
  if (joker) return { ok: false, reason: joker };
  return { ok: true, placed: d.placed, opening: !opened };
}

/** Tiles on the draft table whose committed meld lost a piece or whose neighbours changed. */
function movedTiles(d: Draft): string[] {
  const originOf = new Map<string, Meld>();
  for (const meld of d.committedTable) for (const id of meld.tiles) originOf.set(id, meld);
  const moved: string[] = [];
  for (const meld of d.draftTable) {
    const here = new Set(meld.tiles);
    for (const id of meld.tiles) {
      const origin = originOf.get(id);
      if (origin && !origin.tiles.every((t) => here.has(t))) moved.push(id);
    }
  }
  return moved;
}

/** Para as views: peças do suporte na mesa, peças da mesa que mudaram de lugar, se a abertura já está no rascunho. */
export function draftSummary(state: State): DraftSummary {
  const d = readDraft(state);
  if (!d) return { placedTileIds: [], movedTileIds: [], openingReady: null };
  return {
    placedTileIds: d.placed,
    movedTileIds: movedTiles(d),
    openingReady: state.opened[d.playerId] ? null : hasOpeningMeld(d),
  };
}

/** The draft is exactly the committed table and rack (nothing moved yet). */
export function isDraftUntouched(state: State): boolean {
  const turn = state.turn;
  if (!turn) return true;
  const rack = state.racks[turn.playerId] ?? [];
  if (!sameMultiset(rack, turn.rack)) return false;
  if (turn.table.length !== state.table.length) return false;
  return turn.table.every((m, i) => {
    const c = state.table[i] as Meld;
    return m.id === c.id && m.tiles.length === c.tiles.length && m.tiles.every((t, k) => t === c.tiles[k]);
  });
}
