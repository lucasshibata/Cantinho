/** Pure queries over the board and the seats of a match, plus the small types the engine shares. */
import {
  ATELIER_MULTIPLIER,
  ATELIER_PRESTIGE,
  BAZAAR_PRESTIGE,
  BRIDGES_PER_EDGE,
  WORKSHOPS_PER_ISLE,
  WORKSHOP_PRESTIGE,
} from "./constants";
import { BAZAAR, EDGES, ISLES, edgesOf, getEdge, getIsle, type Edge, type Sector } from "./map";
import type { Bridge, Building, GameEvent, Notice, State } from "./types";

/** What the engine needs from the outside world (no clocks or randomness of its own). */
export interface Ctx {
  now: number;
  random: () => number;
  /** Bots count as connected. */
  connected: (playerId: string) => boolean;
  /** There are humans in the match and none of them is connected: nothing moves. */
  paused: boolean;
}

export type Result = { ok: true; events: GameEvent[] } | { ok: false; error: string };

export const fail = (error: string): Result => ({ ok: false, error });
export const done = (events: GameEvent[] = []): Result => ({ ok: true, events });

export type Board = Pick<State, "buildings" | "bridges">;

export function activeIds(state: State): string[] {
  return state.seatIds.filter((id) => !state.removedIds.includes(id));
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

export function buildingsAt(board: Board, nodeId: string): Building[] {
  return board.buildings.filter((b) => b.nodeId === nodeId);
}
export function bridgesAt(board: Board, edgeId: string): Bridge[] {
  return board.bridges.filter((b) => b.edgeId === edgeId);
}
export function ownBuilding(board: Board, playerId: string, nodeId: string): Building | undefined {
  return board.buildings.find((b) => b.nodeId === nodeId && b.playerId === playerId);
}

/** Isles with a building of the player plus both ends of their bridges (the Bazar included). */
export function networkOf(board: Board, playerId: string): Set<string> {
  const nodes = new Set<string>();
  for (const b of board.buildings) if (b.playerId === playerId) nodes.add(b.nodeId);
  for (const b of board.bridges) {
    const edge = b.playerId === playerId ? getEdge(b.edgeId) : undefined;
    if (edge) {
      nodes.add(edge.a);
      nodes.add(edge.b);
    }
  }
  return nodes;
}

export function edgeHasRoom(board: Board, playerId: string, edgeId: string): boolean {
  const there = bridgesAt(board, edgeId);
  return there.length < BRIDGES_PER_EDGE && !there.some((b) => b.playerId === playerId);
}
export function isleHasRoom(board: Board, playerId: string, nodeId: string): boolean {
  const there = buildingsAt(board, nodeId);
  return there.length < WORKSHOPS_PER_ISLE && !there.some((b) => b.playerId === playerId);
}

export function validBridges(board: Board, playerId: string): string[] {
  const network = networkOf(board, playerId);
  return EDGES.filter(
    (e) => (network.has(e.a) || network.has(e.b)) && edgeHasRoom(board, playerId, e.id),
  ).map((e) => e.id);
}
export function validWorkshops(board: Board, playerId: string): string[] {
  const network = networkOf(board, playerId);
  return ISLES.filter((i) => network.has(i.id) && isleHasRoom(board, playerId, i.id)).map(
    (i) => i.id,
  );
}
export function validAteliers(board: Board, playerId: string): string[] {
  return board.buildings
    .filter((b) => b.playerId === playerId && b.kind === "workshop")
    .map((b) => b.nodeId);
}

export function otherEnd(edge: Edge, nodeId: string): string {
  return edge.a === nodeId ? edge.b : edge.a;
}

/** Free isles with their free edges, for the initial placement. */
export function placementOptions(
  board: Board,
  playerId: string,
): { nodeId: string; edgeIds: string[] }[] {
  return ISLES.filter((i) => isleHasRoom(board, playerId, i.id))
    .map((i) => ({
      nodeId: i.id,
      edgeIds: edgesOf(i.id)
        .filter((e) => edgeHasRoom(board, playerId, e.id))
        .map((e) => e.id),
    }))
    .filter((o) => o.edgeIds.length > 0);
}

/**
 * A sensible initial placement from public information only: new sectors and resources first,
 * not crowded, and the bridge to the Bazar when the isle touches it. Used by the bots and by the
 * server when the clock of a placement runs out.
 */
export function bestPlacement(
  state: State,
  playerId: string,
): { nodeId: string; edgeId: string } | null {
  const mine = state.buildings.filter((b) => b.playerId === playerId).map((b) => getIsle(b.nodeId));
  const sectors = new Set(mine.map((i) => i?.sector));
  const resources = new Set(mine.map((i) => i && state.isles[i.id]));
  const score = (nodeId: string): number => {
    const isle = getIsle(nodeId);
    if (!isle) return 0;
    const resource = state.isles[nodeId];
    let value = sectors.has(isle.sector) ? 0 : 4;
    value += resources.has(resource) ? 0 : 3;
    value += resource === "amber" ? 0 : 1;
    value +=
      isle.ring === 0 && !state.bazaarLinked.includes(playerId) ? 2.5 : isle.ring === 1 ? 1 : 0;
    value -= buildingsAt(state, nodeId).length;
    return value;
  };
  const options = placementOptions(state, playerId);
  let best: (typeof options)[number] | undefined;
  for (const option of options)
    if (!best || score(option.nodeId) > score(best.nodeId)) best = option;
  if (!best) return null;
  const toBazaar = best.edgeIds.find((id) => getEdge(id)?.a === BAZAAR);
  const nodeId = best.nodeId;
  const outward = [...best.edgeIds].sort((a, b) => neighbourScore(b) - neighbourScore(a));
  function neighbourScore(edgeId: string): number {
    const edge = getEdge(edgeId);
    if (!edge) return 0;
    const next = otherEnd(edge, nodeId);
    return next === BAZAAR ? 0 : score(next);
  }
  const edgeId = (!state.bazaarLinked.includes(playerId) ? toBazaar : undefined) ?? outward[0];
  return edgeId ? { nodeId, edgeId } : null;
}

export function stormSector(state: State): Sector | null {
  return state.storm && state.round <= state.storm.untilRound ? state.storm.sector : null;
}

/** Units a building gives for a wind of `base` units. */
export function yieldOf(building: Building, base: number): number {
  return base * (building.kind === "atelier" ? ATELIER_MULTIPLIER : 1);
}

export function prestigeOf(state: State, playerId: string): number {
  const built = state.buildings
    .filter((b) => b.playerId === playerId)
    .reduce((sum, b) => sum + (b.kind === "atelier" ? ATELIER_PRESTIGE : WORKSHOP_PRESTIGE), 0);
  const bazaar = state.bazaarLinked.includes(playerId) ? BAZAAR_PRESTIGE : 0;
  return built + bazaar + (state.orderPrestige[playerId] ?? 0);
}

/** Adds a bridge and awards the one-time Bazar link. */
export function placeBridge(state: State, playerId: string, edgeId: string): void {
  state.bridges.push({ edgeId, playerId });
  if (getEdge(edgeId)?.a === BAZAAR && !state.bazaarLinked.includes(playerId)) {
    state.bazaarLinked.push(playerId);
  }
}
