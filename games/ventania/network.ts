/** Pure queries over the board and the seats of a match, plus the small types the engine shares. */
import { ABSENT_GRACE_MS, graceRemainingMs } from "@party-games/game-sdk";
import { BASE_PRESTIGE } from "./constants";
import { mapOf, type GameMap } from "./map";
import type { Base, BaseKind, GameEvent, LogAction, Notice, State } from "./types";

/** What the engine needs from the outside world (no clocks or randomness of its own). */
export interface Ctx {
  now: number;
  random: () => number;
  /** Bots count as connected. */
  connected: (playerId: string) => boolean;
  nameOf: (playerId: string) => string;
  /** Who may choose the options and start (the VIP). */
  leaderId: string | null;
}

export type Result = { ok: true; events: GameEvent[] } | { ok: false; error: string };

export const fail = (error: string): Result => ({ ok: false, error });
export const done = (events: GameEvent[] = []): Result => ({ ok: true, events });

export type Board = Pick<State, "mapSize" | "bases" | "bridges">;

export const boardMap = (board: Pick<State, "mapSize">): GameMap => mapOf(board.mapSize);

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}

export function activeIds(state: State): string[] {
  return state.seatIds.filter((id) => !state.removedIds.includes(id));
}

/** Who the table is waiting for alone (nobody in setup, tribute and final). */
export function awaitedId(state: State): string | null {
  if (state.phase === "placement") return state.placementQueue[0] ?? null;
  return state.phase === "roll" || state.phase === "guardian" || state.phase === "turn"
    ? state.activeId
    : null;
}

/** Ms until the server moves on without this player; null = they are here. */
export function absentMs(state: State, playerId: string, now: number): number | null {
  const since = state.goneAt[playerId];
  return since === undefined ? null : graceRemainingMs(since, now, ABSENT_GRACE_MS);
}

export function notify(
  state: State,
  playerId: string,
  tone: Notice["tone"],
  message: string,
): void {
  state.nextId += 1;
  state.notices[playerId] = { id: state.nextId, tone, message };
}

export function record(state: State, playerId: string, action: LogAction): void {
  state.nextId += 1;
  state.log.push({ ...action, id: `l${state.nextId}`, playerId });
}

export function baseAt(board: Board, cloudId: string): Base | undefined {
  return board.bases.find((b) => b.cloudId === cloudId);
}
export function bridgeTaken(board: Board, edgeId: string): boolean {
  return board.bridges.some((b) => b.edgeId === edgeId);
}

/** Clouds with a base of the player plus both ends of their bridges. */
export function networkOf(board: Board, playerId: string): Set<string> {
  const clouds = new Set<string>();
  for (const b of board.bases) if (b.playerId === playerId) clouds.add(b.cloudId);
  for (const b of board.bridges) {
    const edge = b.playerId === playerId ? boardMap(board).edge(b.edgeId) : undefined;
    if (edge) {
      clouds.add(edge.a);
      clouds.add(edge.b);
    }
  }
  return clouds;
}

/** Empty, and with no base on any neighbour cloud (the distance rule). */
export function cloudIsFree(board: Board, cloudId: string): boolean {
  const cloud = boardMap(board).cloud(cloudId);
  return !!cloud && ![cloudId, ...cloud.neighbours].some((id) => baseAt(board, id));
}

/** Empty clouds that nobody can build on: next to a base (the distance rule). */
export function crowdedClouds(board: Board): string[] {
  return boardMap(board)
    .clouds.filter((c) => !baseAt(board, c.id) && !cloudIsFree(board, c.id))
    .map((c) => c.id);
}

export function validBridges(board: Board, playerId: string): string[] {
  const network = networkOf(board, playerId);
  return boardMap(board)
    .edges.filter((e) => (network.has(e.a) || network.has(e.b)) && !bridgeTaken(board, e.id))
    .map((e) => e.id);
}
export function validOutposts(board: Board, playerId: string): string[] {
  return [...networkOf(board, playerId)].filter((id) => cloudIsFree(board, id));
}
/** Own bases of `kind` (to upgrade). */
export function ownBases(board: Board, playerId: string, kind: BaseKind): string[] {
  return board.bases
    .filter((b) => b.playerId === playerId && b.kind === kind)
    .map((b) => b.cloudId);
}

/** Free clouds with their free edges, for the initial placement. */
export function placementOptions(board: Board): { cloudId: string; edgeIds: string[] }[] {
  return boardMap(board)
    .clouds.filter((c) => cloudIsFree(board, c.id))
    .map((c) => ({ cloudId: c.id, edgeIds: c.edges.filter((e) => !bridgeTaken(board, e)) }))
    .filter((o) => o.edgeIds.length > 0);
}

/** In how many of the 36 rolls of 2 dice a number comes up. */
export function pips(number: number | null): number {
  return number === null ? 0 : 6 - Math.abs(7 - number);
}

/** How good a cloud is to build on, from public information: luck of its isles and new resources. */
export function cloudValue(state: State, playerId: string, cloudId: string): number {
  const map = boardMap(state);
  const mine = new Set(
    state.bases
      .filter((b) => b.playerId === playerId)
      .flatMap((b) => map.cloud(b.cloudId)?.isles ?? [])
      .map((id) => state.isles[id]?.resource),
  );
  const isles = (map.cloud(cloudId)?.isles ?? []).map((id) => state.isles[id]);
  const resources = new Set(isles.map((i) => i?.resource).filter((r) => r));
  let value = isles.reduce((sum, i) => sum + pips(i?.number ?? null), 0);
  for (const r of resources) value += mine.has(r) ? 0.5 : 2;
  return value;
}

/**
 * A sensible initial placement, from public information only. Used by the bots and by the server
 * when the clock of a placement runs out.
 */
export function bestPlacement(
  state: State,
  playerId: string,
): { cloudId: string; edgeId: string } | null {
  const map = boardMap(state);
  const value = (cloudId: string) => cloudValue(state, playerId, cloudId);
  const best = placementOptions(state).sort((a, b) => value(b.cloudId) - value(a.cloudId))[0];
  if (!best) return null;
  // The bridge that points to the best cloud two steps away.
  const promise = (edgeId: string): number => {
    const edge = map.edge(edgeId);
    const next = map.cloud(edge?.a === best.cloudId ? edge.b : (edge?.a ?? ""));
    const beyond = (next?.neighbours ?? []).filter(
      (id) => id !== best.cloudId && cloudIsFree(state, id),
    );
    return Math.max(0, ...beyond.map(value));
  };
  const edgeId = [...best.edgeIds].sort((a, b) => promise(b) - promise(a))[0];
  return edgeId ? { cloudId: best.cloudId, edgeId } : null;
}

/** Who can be robbed around an isle: owners of bases there, holding something, except `thiefId`. */
export function victimsAt(state: State, isleId: string, thiefId: string): string[] {
  const clouds = boardMap(state).isle(isleId)?.clouds ?? [];
  const owners = state.bases.filter((b) => clouds.includes(b.cloudId)).map((b) => b.playerId);
  return activeIds(state).filter(
    (id) =>
      id !== thiefId &&
      owners.includes(id) &&
      Object.values(state.hands[id] ?? {}).some((units) => units > 0),
  );
}

export function prestigeOf(state: State, playerId: string): number {
  return state.bases
    .filter((b) => b.playerId === playerId)
    .reduce((sum, b) => sum + BASE_PRESTIGE[b.kind], state.orderPrestige[playerId] ?? 0);
}
