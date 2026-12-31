import type { ZombieKind } from "./constants";
import type { PlaceId } from "./map";
import type { LogEntry } from "./types";

/** Who walks together over the map, through every place of the way. */
export interface ZombieWalk {
  kind: ZombieKind;
  ids: number[];
  path: PlaceId[];
}

export interface PlayerWalk {
  playerId: string;
  path: PlaceId[];
}

/** The whole way of each zombie (some take two steps), told together when kind and way are the same. */
export function zombieWalks(events: readonly LogEntry[]): ZombieWalk[] {
  const single = new Map<number, { kind: ZombieKind; path: PlaceId[] }>();
  for (const e of events) {
    if (e.type !== "zombies_moved") continue;
    for (const id of e.ids) {
      const walk = single.get(id);
      if (walk) walk.path.push(e.to);
      else single.set(id, { kind: e.kind, path: [e.from, e.to] });
    }
  }
  const groups = new Map<string, ZombieWalk>();
  for (const [id, { kind, path }] of single) {
    const key = [kind, ...path].join(">");
    const group = groups.get(key);
    if (group) group.ids.push(id);
    else groups.set(key, { kind, ids: [id], path });
  }
  return [...groups.values()];
}

export function playerWalks(events: readonly LogEntry[]): PlayerWalk[] {
  const walks = new Map<string, PlayerWalk>();
  for (const e of events) {
    if (e.type !== "moved") continue;
    const walk = walks.get(e.playerId);
    if (walk) walk.path.push(e.to);
    else walks.set(e.playerId, { playerId: e.playerId, path: [e.from, e.to] });
  }
  return [...walks.values()];
}
