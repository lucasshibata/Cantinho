import { between, rollOnce } from "@party-games/game-sdk";
import {
  BOT_CONFIRM_MS,
  BOT_MOVE_MS,
  BOT_SEARCH_NODES,
  BOT_THINK_MAX_MS,
  BOT_THINK_MIN_MS,
  JOKER_PENALTY,
  OPENING_MELD_SIZE,
  MAX_VALUE,
} from "./constants";
import { analyzeMeld, arrangeMeld, isValidMeld } from "./melds";
import { rackValue, tileById } from "./tiles";
import { validateTurn } from "./turn";
import { COLORS, type BotLevel, type Input, type Meld, type State } from "./types";

/**
 * Bot brain of Tijolinhos (also the autopilot of absent humans). Pure functions on what a human
 * would see: the player's own rack and the table. It never looks at the pool or other racks.
 *
 * Levels:
 * - easy: only melds made with its own rack (the opening is any meld of 3+ tiles from the rack).
 * - medium: after opening also adds loose rack tiles to melds on the table (run ends, missing color of a group).
 * - hard: besides that, searches (backtracking with a node budget, deterministic) a rearrangement of
 *   the whole table that puts the most rack tiles down. Melds holding a joker are never rearranged
 *   (the joker keeps its role: avoids the "recovered joker" rule), they can only be extended.
 *
 * The plan of a turn is computed once per `turn.seq` and executed as `move` inputs, one tile at a
 * time (the TV shows the bot working), then `confirm`; no play means `draw`.
 */

/* ------------------------------------------------------------------ */
/* Search over kinds (color, value)                                    */
/* ------------------------------------------------------------------ */

const KINDS = COLORS.length * MAX_VALUE;
const NO_TILE = -1; // a joker in a kind list

const kindColor = (k: number): number => Math.floor(k / MAX_VALUE);
const kindValue = (k: number): number => (k % MAX_VALUE) + 1;
const kindAt = (color: number, value: number): number => color * MAX_VALUE + value - 1;

function kindOfId(id: string): number {
  const t = tileById(id);
  return t.kind === "joker" ? NO_TILE : kindAt(COLORS.indexOf(t.color), t.value);
}

interface SearchInput {
  /** Tiles per kind on the table that MUST all end up in a meld. */
  table: readonly number[];
  /** Tiles per kind on the rack (optional). */
  rack: readonly number[];
  /** Free jokers on the rack. */
  jokers: number;
  /** The new melds together must be worth at least this (the opening). */
  minPoints: number;
  budget: number;
}

interface SearchResult {
  /** Kind lists (jokers as NO_TILE), in a valid reading order for runs. */
  melds: number[][];
  placed: number;
  value: number;
}

interface Option {
  tiles: number[];
  points: number;
}

/** Best partition of table + rack tiles into melds covering every table tile (null if none found). */
function searchMelds(input: SearchInput): SearchResult | null {
  const { table, rack, minPoints, budget } = input;
  const used = new Array<number>(KINDS).fill(0);
  const left = table.map((n, k) => n + (rack[k] as number));
  let jLeft = input.jokers;
  let jUsed = 0;
  let usedTotal = 0;
  let leftTotal = left.reduce((a, b) => a + b, 0);
  const tableTotal = table.reduce((a, b) => a + b, 0);
  const chosen: number[][] = [];
  let points = 0;
  let nodes = 0;
  let best: SearchResult | null = null;

  const mustLeft = (k: number): number => Math.max(0, (table[k] as number) - (used[k] as number));

  function options(k: number): Option[] {
    const out: Option[] = [];
    const c = kindColor(k);
    const v = kindValue(k);
    // Groups of value v.
    const others: number[] = [];
    for (let oc = 0; oc < COLORS.length; oc++) {
      if (oc !== c && (left[kindAt(oc, v)] as number) > 0) others.push(oc);
    }
    for (let mask = 0; mask < 1 << others.length; mask++) {
      const picked: number[] = [k];
      others.forEach((oc, i) => {
        if (mask & (1 << i)) picked.push(kindAt(oc, v));
      });
      const fullMask = mask === (1 << others.length) - 1;
      for (let j = 0; j <= (fullMask ? jLeft : 0); j++) {
        const size = picked.length + j;
        if (picked.length < 2 || size < 3 || size > 4) continue;
        out.push({ tiles: [...picked, ...new Array<number>(j).fill(NO_TILE)], points: v * size });
      }
    }
    // Runs of color c containing v.
    for (let s = Math.max(1, v - (MAX_VALUE - 1)); s <= v; s++) {
      const tiles: number[] = [];
      let jokersNeeded = 0;
      let reals = 0;
      let sum = 0;
      for (let p = s; p <= MAX_VALUE; p++) {
        if (p === v || (left[kindAt(c, p)] as number) > 0) {
          tiles.push(kindAt(c, p));
          reals++;
        } else {
          tiles.push(NO_TILE);
          jokersNeeded++;
          if (jokersNeeded > jLeft) break;
        }
        sum += p;
        if (p >= v && tiles.length >= 3 && reals >= 2) out.push({ tiles: [...tiles], points: sum });
      }
    }
    return out.sort((a, b) => b.tiles.length - a.tiles.length || b.points - a.points);
  }

  function take(tiles: readonly number[], sign: 1 | -1): void {
    for (const k of tiles) {
      if (k === NO_TILE) {
        jLeft -= sign;
        jUsed += sign;
      } else {
        used[k] = (used[k] as number) + sign;
        left[k] = (left[k] as number) - sign;
      }
      usedTotal += sign;
      leftTotal -= sign;
    }
    // jokers are not part of `leftTotal`: give back what the loop took from it
    const jokers = tiles.filter((t) => t === NO_TILE).length;
    leftTotal += sign * jokers;
  }

  function evaluate(): void {
    if (points < minPoints) return;
    const placed = usedTotal - tableTotal;
    let value = jUsed * JOKER_PENALTY;
    for (let k = 0; k < KINDS; k++) value += ((used[k] as number) - (table[k] as number)) * kindValue(k);
    if (best === null || placed > best.placed || (placed === best.placed && value > best.value)) {
      best = { melds: chosen.map((m) => [...m]), placed, value };
    }
  }

  function dfs(): void {
    if (++nodes > budget) return;
    // Cheap bound: everything still available goes down.
    if (best !== null && usedTotal + leftTotal + jLeft - tableTotal < best.placed) return;
    let k = -1;
    for (let i = 0; i < KINDS; i++) {
      if (mustLeft(i) > 0) {
        k = i;
        break;
      }
    }
    if (k >= 0) {
      for (const opt of options(k)) {
        take(opt.tiles, 1);
        points += opt.points;
        chosen.push(opt.tiles);
        dfs();
        chosen.pop();
        points -= opt.points;
        take(opt.tiles, -1);
        if (nodes > budget) return;
      }
      return;
    }
    for (let i = 0; i < KINDS; i++) {
      if ((left[i] as number) > 0) {
        k = i;
        break;
      }
    }
    if (k < 0) {
      evaluate();
      return;
    }
    for (const opt of options(k)) {
      take(opt.tiles, 1);
      points += opt.points;
      chosen.push(opt.tiles);
      dfs();
      chosen.pop();
      points -= opt.points;
      take(opt.tiles, -1);
      if (nodes > budget) return;
    }
    // Leave one copy of this kind on the rack.
    left[k] = (left[k] as number) - 1;
    leftTotal -= 1;
    dfs();
    left[k] = (left[k] as number) + 1;
    leftTotal += 1;
  }

  dfs();
  return best;
}

/* ------------------------------------------------------------------ */
/* Plans                                                               */
/* ------------------------------------------------------------------ */

/** What a bot wants the table to look like at the end of its turn. */
export interface TurnPlan {
  /** Every meld of the final table (existing ones included, possibly rearranged). */
  target: string[][];
  /** Rack tiles that go to the table. */
  placed: string[];
}

function planValue(plan: TurnPlan): number {
  return plan.placed.reduce((sum, id) => sum + rackValue(id), 0);
}

function better(a: TurnPlan | null, b: TurnPlan | null): TurnPlan | null {
  if (!a) return b;
  if (!b) return a;
  if (b.placed.length !== a.placed.length) return b.placed.length > a.placed.length ? b : a;
  return planValue(b) > planValue(a) ? b : a;
}

function countKinds(ids: readonly string[]): number[] {
  const counts = new Array<number>(KINDS).fill(0);
  for (const id of ids) {
    const k = kindOfId(id);
    if (k !== NO_TILE) counts[k] = (counts[k] as number) + 1;
  }
  return counts;
}

function isJokerId(id: string): boolean {
  return tileById(id).kind === "joker";
}

function without(ids: readonly string[], remove: readonly string[]): string[] {
  const gone = new Set(remove);
  return ids.filter((id) => !gone.has(id));
}

/** Turns kind lists into real tile ids (table tiles first, then rack ones), reusing existing melds. */
function assignIds(
  melds: readonly (readonly number[])[],
  tableIds: readonly string[],
  rackIds: readonly string[],
  jokerIds: readonly string[],
  existing: readonly (readonly string[])[],
): string[][] | null {
  const spareJokers = [...jokerIds];
  const pool = (ids: readonly string[]): Map<number, string[]> => {
    const map = new Map<number, string[]>();
    for (const id of ids) {
      const k = kindOfId(id);
      map.set(k, [...(map.get(k) ?? []), id]);
    }
    return map;
  };
  const tablePool = pool(tableIds);
  const rackPool = pool(rackIds);
  const out: string[][] = [];
  for (const meld of melds) {
    const wanted = new Map<number, number>();
    for (const k of meld) wanted.set(k, (wanted.get(k) ?? 0) + 1);
    let preferred = new Set<string>();
    let bestOverlap = 0;
    for (const e of existing) {
      const seen = new Map<number, number>();
      let overlap = 0;
      for (const id of e) {
        const k = kindOfId(id);
        const n = seen.get(k) ?? 0;
        if (n < (wanted.get(k) ?? 0)) overlap++;
        seen.set(k, n + 1);
      }
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        preferred = new Set(e);
      }
    }
    const ids: string[] = [];
    for (const k of meld) {
      if (k === NO_TILE) {
        const joker = spareJokers.shift();
        if (joker === undefined) return null;
        ids.push(joker);
        continue;
      }
      const tp = tablePool.get(k) ?? [];
      const at = tp.findIndex((id) => preferred.has(id));
      const id = at >= 0 ? tp.splice(at, 1)[0] : (tp.shift() ?? rackPool.get(k)?.shift());
      if (id === undefined) return null;
      ids.push(id);
    }
    const arranged = arrangeMeld(ids);
    if (!isValidMeld(arranged)) return null;
    out.push(arranged);
  }
  return out;
}

/** Melds made only from rack tiles. `minPoints` > 0 is the opening. */
function newMeldsFromRack(rack: readonly string[], minPoints: number, budget: number): string[][] | null {
  const numbers = rack.filter((id) => !isJokerId(id));
  const jokers = rack.filter(isJokerId);
  const found = searchMelds({
    table: new Array<number>(KINDS).fill(0),
    rack: countKinds(numbers),
    jokers: jokers.length,
    minPoints,
    budget,
  });
  if (!found || found.placed === 0) return null;
  return assignIds(found.melds, [], numbers, jokers, []);
}

/** Same jokers, same numbers they stand for: the meld still reads the way it did. */
function rolesKept(before: readonly string[], after: readonly string[]): boolean {
  const a = analyzeMeld(before);
  const b = analyzeMeld(after);
  if (!b.valid) return false;
  if (!a.valid) return true;
  if (a.kind !== b.kind) return false;
  return a.jokers.every((role) => {
    const now = b.jokers.find((j) => j.tileId === role.tileId);
    return now !== undefined && now.value === role.value;
  });
}

/** Adds loose tiles to melds (run ends, missing color of a group) while any fits. */
function extendMelds(
  melds: readonly (readonly string[])[],
  loose: readonly string[],
): { melds: string[][]; leftover: string[] } {
  const out = melds.map((m) => [...m]);
  let rest = [...loose].sort((a, b) => rackValue(b) - rackValue(a));
  for (let changed = true; changed; ) {
    changed = false;
    for (const id of rest) {
      for (let i = 0; i < out.length; i++) {
        const meld = out[i] as string[];
        const candidate = arrangeMeld([...meld, id]);
        if (isValidMeld(candidate) && rolesKept(meld, candidate)) {
          out[i] = candidate;
          rest = rest.filter((x) => x !== id);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }
  return { melds: out, leftover: rest };
}

function planFrom(rack: readonly string[], base: readonly (readonly string[])[], target: string[][]): TurnPlan | null {
  const onTable = new Set(base.flat());
  const placed = rack.filter((id) => target.some((m) => m.includes(id)) && !onTable.has(id));
  return placed.length > 0 ? { target, placed } : null;
}

function easyPlan(rack: readonly string[], table: readonly (readonly string[])[], opened: boolean): TurnPlan | null {
  void opened; // any rack-only meld also opens
  const fresh = newMeldsFromRack(rack, 0, EASY_NODES);
  if (!fresh) return null;
  return planFrom(rack, table, [...table.map((m) => [...m]), ...fresh]);
}

function mediumPlan(rack: readonly string[], table: readonly (readonly string[])[]): TurnPlan | null {
  // (a) new melds first, then loose tiles onto anything.
  const fresh = newMeldsFromRack(rack, 0, EASY_NODES) ?? [];
  const base = [...table.map((m) => [...m]), ...fresh];
  const freshIds = new Set(fresh.flat());
  const afterA = extendMelds(base, rack.filter((id) => !freshIds.has(id)));
  const a = planFrom(rack, table, afterA.melds);
  // (b) loose tiles onto the table first, then new melds with what is left.
  const ext = extendMelds(table, rack);
  const fresh2 = newMeldsFromRack(ext.leftover, 0, EASY_NODES) ?? [];
  const b = planFrom(rack, table, [...ext.melds, ...fresh2]);
  return better(a, b);
}

function hardPlan(rack: readonly string[], table: readonly (readonly string[])[]): TurnPlan | null {
  const medium = mediumPlan(rack, table);
  const fixed = table.filter((m) => m.some(isJokerId)).map((m) => [...m]);
  const free = table.filter((m) => !m.some(isJokerId));
  const tableIds = free.flat();
  const rackNumbers = rack.filter((id) => !isJokerId(id));
  const rackJokers = rack.filter(isJokerId);
  const found = searchMelds({
    table: countKinds(tableIds),
    rack: countKinds(rackNumbers),
    jokers: rackJokers.length,
    minPoints: 0,
    budget: BOT_SEARCH_NODES,
  });
  if (!found) return medium;
  const melds = assignIds(found.melds, tableIds, rackNumbers, rackJokers, free);
  if (!melds) return medium;
  const placedNow = rack.filter((id) => melds.some((m) => m.includes(id)));
  const extended = extendMelds([...fixed, ...melds], without(rack, placedNow));
  const search = planFrom(rack, table, extended.melds);
  // Tie: the medium plan moves fewer tiles.
  if (!search) return medium;
  if (!medium) return search;
  return search.placed.length > medium.placed.length ? search : medium;
}

const EASY_NODES = 4_000;

function hasRackOnlyMeld(target: readonly (readonly string[])[], rack: readonly string[]): boolean {
  const own = new Set(rack);
  return target.some((m) => m.length >= OPENING_MELD_SIZE && m.every((id) => own.has(id)) && isValidMeld(m));
}

/**
 * The table the bot wants at the end of its turn, or null when it has no play. `table` are the
 * melds committed at the start of the turn; `opened` says whether it already made the opening.
 */
export function planTurn(
  rack: readonly string[],
  table: readonly (readonly string[])[],
  opened: boolean,
  level: BotLevel,
  random: () => number,
): TurnPlan | null {
  void random; // reserved: the search is deterministic, ties are broken by value
  if (level === "easy") return easyPlan(rack, table, opened);
  let plan = level === "medium" ? mediumPlan(rack, table) : hardPlan(rack, table);
  // Before opening the plan must carry a meld of OPENING_MELD_SIZE+ tiles all from the rack.
  if (!opened && plan && !hasRackOnlyMeld(plan.target, rack)) plan = null;
  // The plan is always at least what the easy brain would play.
  return better(plan, easyPlan(rack, table, opened));
}

/* ------------------------------------------------------------------ */
/* Executing a plan: one `move` at a time                              */
/* ------------------------------------------------------------------ */

/** For each target meld, the committed meld it grows from (most tiles in common), or null (new). */
export function matchTargets(target: readonly (readonly string[])[], committed: readonly Meld[]): (string | null)[] {
  const pairs: { t: number; d: number; overlap: number }[] = [];
  target.forEach((t, ti) => {
    const set = new Set(t);
    committed.forEach((d, di) => {
      const overlap = d.tiles.filter((id) => set.has(id)).length;
      if (overlap > 0) pairs.push({ t: ti, d: di, overlap });
    });
  });
  pairs.sort((x, y) => y.overlap - x.overlap || x.t - y.t || x.d - y.d);
  const matched: (string | null)[] = target.map(() => null);
  const taken = new Set<number>();
  for (const p of pairs) {
    if (matched[p.t] !== null || taken.has(p.d)) continue;
    matched[p.t] = (committed[p.d] as Meld).id;
    taken.add(p.d);
  }
  return matched;
}

export interface NextMove {
  input: Input | null;
  /** Target tiles already where they belong (grows by one per move). */
  inPlace: number;
}

/** The next `move` that brings the draft closer to `target`, or null input when it is there. */
export function nextMove(
  target: readonly (readonly string[])[],
  matched: readonly (string | null)[],
  committed: readonly Meld[],
  draft: readonly Meld[],
): NextMove {
  const committedIds = new Set(committed.map((m) => m.id));
  const where = new Map<string, string>();
  for (const m of draft) for (const id of m.tiles) where.set(id, m.id);
  const draftIds = new Set(draft.map((m) => m.id));
  let inPlace = 0;
  let first: Input | null = null;
  target.forEach((t, i) => {
    let dest: string | null = matched[i] ?? null;
    if (dest !== null && !draftIds.has(dest)) dest = null;
    if (dest === null) {
      const fresh = draft.find((m) => !committedIds.has(m.id) && m.tiles.some((id) => t.includes(id)));
      dest = fresh ? fresh.id : null;
    }
    for (const id of t) {
      if (dest !== null && where.get(id) === dest) {
        inPlace++;
      } else if (first === null) {
        first = {
          type: "move",
          tileIds: [id],
          to: dest !== null ? { kind: "meld", meldId: dest } : { kind: "new" },
        };
      }
    }
  });
  return { input: first, inPlace };
}

/* ------------------------------------------------------------------ */
/* The brain                                                           */
/* ------------------------------------------------------------------ */

interface Cached {
  seq: number;
  playerId: string;
  /** null: no play, draw. */
  target: string[][] | null;
  matched: (string | null)[];
}

const cache = new WeakMap<State, Cached>();

function pristine(state: State): boolean {
  const turn = state.turn;
  if (!turn) return true;
  const mine = state.racks[turn.playerId] ?? [];
  if ([...turn.rack].sort().join() !== [...mine].sort().join()) return false;
  const a = turn.table.map((m) => `${m.id}:${m.tiles.join(",")}`).join("|");
  const b = state.table.map((m) => `${m.id}:${m.tiles.join(",")}`).join("|");
  return a === b;
}

/**
 * Next step of seat `playerId` (a bot, or an absent human on autopilot), or null when it is not
 * its turn. Safe to call many times per step: the plan is made once per turn.
 */
export function decideBotStep(
  state: State,
  playerId: string,
  level: BotLevel,
  random: () => number,
): { input: Input; delayMs: number; key: string } | null {
  const turn = state.turn;
  if (state.phase !== "playing" || !turn || turn.playerId !== playerId) return null;
  const seq = turn.seq;
  const think = (): number =>
    between(BOT_THINK_MIN_MS, BOT_THINK_MAX_MS, rollOnce(state, `tijolinhos-think:${seq}`, random));

  let entry = cache.get(state);
  if (entry && (entry.seq !== seq || entry.playerId !== playerId)) entry = undefined;
  const isPristine = pristine(state);

  if (!entry) {
    // A draft someone else touched (a human who dropped): start over before planning.
    if (!isPristine) return { input: { type: "undo" }, delayMs: BOT_MOVE_MS, key: `${seq}:undo` };
    const committed = state.table;
    const plan = planTurn(
      state.racks[playerId] ?? [],
      committed.map((m) => m.tiles),
      state.opened[playerId] === true,
      level,
      random,
    );
    entry = {
      seq,
      playerId,
      target: plan ? plan.target : null,
      matched: plan ? matchTargets(plan.target, committed) : [],
    };
    cache.set(state, entry);
  }

  const giveUp = (): { input: Input; delayMs: number; key: string } => {
    (entry as Cached).target = null;
    return { input: { type: "undo" }, delayMs: BOT_MOVE_MS, key: `${seq}:undo-fallback` };
  };

  if (entry.target === null) {
    if (!isPristine) return { input: { type: "undo" }, delayMs: BOT_MOVE_MS, key: `${seq}:undo-fallback` };
    return { input: { type: "draw", seq }, delayMs: think(), key: `${seq}:draw` };
  }

  const step = nextMove(entry.target, entry.matched, state.table, turn.table);
  if (step.input) {
    return {
      input: step.input,
      delayMs: step.inPlace === 0 ? think() : BOT_MOVE_MS,
      key: `${seq}:${step.inPlace}`,
    };
  }
  const check = validateTurn(state);
  if (!check.ok) return giveUp();
  return { input: { type: "confirm", seq }, delayMs: BOT_CONFIRM_MS, key: `${seq}:confirm` };
}
