import { MAX_GROUP_SIZE, MAX_VALUE, MIN_MELD_SIZE } from "./constants";
import { tileById } from "./tiles";
import { COLORS, type Color, type MeldKind } from "./types";

/**
 * Validation of ONE meld (pure; the engine, the bot and the views use it).
 *
 * - Group: 3 or 4 tiles with the same number and all colors different.
 * - Run: 3 to 13 tiles of one color with consecutive numbers, read in the given order
 *   (no wrap-around: 12-13-1 is invalid).
 * - Jokers stand for any tile. A meld with ONE number tile and jokers is ambiguous: it is read as a
 *   group (decision of the spec; `arrangeMeld` keeps it so).
 *
 * Valid melds also tell what each joker stands for (`JokerRole`), used by the opening points and by
 * the joker retrieval rule.
 */

export interface JokerRole {
  tileId: string;
  /** The number the joker stands for. */
  value: number;
  /** Run: the one color of the run. Group: every color still missing (any of them may replace it). */
  colors: Color[];
}

export interface MeldAnalysis {
  valid: boolean;
  /** null when invalid. */
  kind: MeldKind | null;
  /** pt-BR reason when invalid, else null. */
  reason: string | null;
  /** Sum of the values, jokers counted as the number they stand for (0 when invalid). */
  points: number;
  /** One entry per joker, in meld order (empty when invalid). */
  jokers: JokerRole[];
}

export const MELD_REASONS = {
  tooShort: "Precisa de pelo menos 3 peças",
  repeatedColor: "Cor repetida no grupo",
  groupTooBig: "Grupo tem no máximo 4 peças",
  mixed: "Misture só números iguais (grupo) ou uma cor seguida (sequência)",
  gap: "Os números não estão seguidos",
  pastTop: "A sequência passa do 13",
  belowOne: "A sequência começa antes do 1",
} as const;

interface NumberAt {
  index: number;
  value: number;
  color: Color;
}

function invalid(reason: string): MeldAnalysis {
  return { valid: false, kind: null, reason, points: 0, jokers: [] };
}

function split(ids: readonly string[]): { numbers: NumberAt[]; jokerIds: string[] } {
  const numbers: NumberAt[] = [];
  const jokerIds: string[] = [];
  ids.forEach((id, index) => {
    const tile = tileById(id);
    if (tile.kind === "joker") jokerIds.push(id);
    else numbers.push({ index, value: tile.value, color: tile.color });
  });
  return { numbers, jokerIds };
}

function analyzeGroup(ids: readonly string[], numbers: NumberAt[], jokerIds: string[]): MeldAnalysis {
  if (ids.length > MAX_GROUP_SIZE) return invalid(MELD_REASONS.groupTooBig);
  const used = new Set<Color>();
  for (const n of numbers) {
    if (used.has(n.color)) return invalid(MELD_REASONS.repeatedColor);
    used.add(n.color);
  }
  const value = (numbers[0] as NumberAt).value;
  const missing = COLORS.filter((c) => !used.has(c));
  return {
    valid: true,
    kind: "group",
    reason: null,
    points: value * ids.length,
    jokers: jokerIds.map((tileId) => ({ tileId, value, colors: [...missing] })),
  };
}

function analyzeRun(ids: readonly string[], numbers: NumberAt[]): MeldAnalysis {
  const color = (numbers[0] as NumberAt).color;
  if (numbers.some((n) => n.color !== color)) return invalid(MELD_REASONS.mixed);
  const first = numbers[0] as NumberAt;
  const start = first.value - first.index;
  if (numbers.some((n) => n.value - n.index !== start)) return invalid(MELD_REASONS.gap);
  if (start < 1) return invalid(MELD_REASONS.belowOne);
  const end = start + ids.length - 1;
  if (end > MAX_VALUE) return invalid(MELD_REASONS.pastTop);
  const jokers: JokerRole[] = [];
  ids.forEach((id, index) => {
    if (tileById(id).kind === "joker") jokers.push({ tileId: id, value: start + index, colors: [color] });
  });
  return {
    valid: true,
    kind: "run",
    reason: null,
    points: ((start + end) * ids.length) / 2,
    jokers,
  };
}

/** Is this meld valid, as what, worth how much, and what do its jokers stand for. */
export function analyzeMeld(ids: readonly string[]): MeldAnalysis {
  if (ids.length < MIN_MELD_SIZE) return invalid(MELD_REASONS.tooShort);
  const { numbers, jokerIds } = split(ids);
  if (numbers.length === 0) return invalid(MELD_REASONS.mixed);
  const sameValue = numbers.every((n) => n.value === (numbers[0] as NumberAt).value);
  // Two tiles with the same number can never be in a run, so "all the same number" means group.
  if (sameValue) return analyzeGroup(ids, numbers, jokerIds);
  return analyzeRun(ids, numbers);
}

export function isValidMeld(ids: readonly string[]): boolean {
  return analyzeMeld(ids).valid;
}

/**
 * The same tiles in an order that makes a valid meld, preferring the given order: returns `ids`
 * untouched when already a valid run (or when no order works, so the player sees the problem).
 * Groups (order never matters): always by color, jokers last. Runs: ascending, jokers fill the gaps first; spare jokers go to
 * the front if they were in front of the first number in the given order (and fit), else to the end.
 */
export function arrangeMeld(ids: readonly string[]): string[] {
  const current = analyzeMeld(ids);
  if (current.valid && current.kind === "run") return [...ids];
  if (ids.length === 0) return [];
  const { numbers, jokerIds } = split(ids);
  if (numbers.length === 0) return [...ids];
  const numberIds = numbers.map((n) => ids[n.index] as string);

  const sameValue = numbers.every((n) => n.value === (numbers[0] as NumberAt).value);
  if (sameValue) {
    const sorted = [...numberIds].sort(
      (a, b) => COLORS.indexOf(colorOf(a)) - COLORS.indexOf(colorOf(b)),
    );
    const grouped = [...sorted, ...jokerIds];
    return analyzeMeld(grouped).valid ? grouped : [...ids];
  }

  const color = (numbers[0] as NumberAt).color;
  if (numbers.some((n) => n.color !== color)) return [...ids];
  const sorted = [...numbers].sort((a, b) => a.value - b.value);
  const out: string[] = [];
  const spare = [...jokerIds];
  for (let i = 0; i < sorted.length; i++) {
    const cur = sorted[i] as NumberAt;
    if (i > 0) {
      const prev = sorted[i - 1] as NumberAt;
      if (cur.value === prev.value) return [...ids];
      for (let gap = prev.value + 1; gap < cur.value; gap++) {
        const joker = spare.shift();
        if (joker === undefined) return [...ids];
        out.push(joker);
      }
    }
    out.push(ids[cur.index] as string);
  }

  const firstNumberIndex = (numbers[0] as NumberAt).index;
  const jokersInFront = ids.slice(0, firstNumberIndex).length;
  const low = (sorted[0] as NumberAt).value;
  const high = (sorted[sorted.length - 1] as NumberAt).value;
  let roomBelow = low - 1;
  let roomAbove = MAX_VALUE - high;
  const front: string[] = [];
  const back: string[] = [];
  spare.forEach((joker, k) => {
    const wantsFront = k < jokersInFront;
    if ((wantsFront && roomBelow > 0) || roomAbove === 0) {
      front.unshift(joker);
      roomBelow--;
    } else {
      back.push(joker);
      roomAbove--;
    }
  });
  const run = [...front, ...out, ...back];
  return analyzeMeld(run).valid ? run : [...ids];
}

/**
 * Puts `moving` into a meld, before the tile at `index` (default: the end). One meld comes out,
 * unless the drop asked for a place (`index`), does not fit as one meld and splits the old one in two
 * valid melds: a 6 into 3-4-5-6-7-8-9 gives 3-4-5-6 and 6-7-8-9. The cut nearest to `index` wins.
 */
export function insertTiles(tiles: readonly string[], moving: readonly string[], index?: number): string[][] {
  const at = Math.min(index ?? tiles.length, tiles.length);
  const whole = arrangeMeld([...tiles.slice(0, at), ...moving, ...tiles.slice(at)]);
  if (index === undefined || isValidMeld(whole)) return [whole];
  const cuts = tiles.map((_, i) => i).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
  for (const cut of cuts) {
    const left = tiles.slice(0, cut);
    const right = tiles.slice(cut);
    for (const pair of [
      [[...left, ...moving], right],
      [left, [...moving, ...right]],
    ]) {
      const halves = pair.map(arrangeMeld);
      if (halves.every(isValidMeld)) return halves;
    }
  }
  return [whole];
}

function colorOf(id: string): Color {
  const tile = tileById(id);
  return tile.kind === "joker" ? "black" : tile.color;
}
