import { total } from "./bundle";
import { MAX_OFFER_UNITS } from "./constants";
import { MAP_HALF, edgePoint, mapOf, type MapSize, type Point } from "./map";
import { T } from "./controller-texts";
import { RESOURCES, type Bundle, type Offer, type Resource } from "./types";

/* Pure helpers of the phone screen. None of them decides a game rule: they only shape input. */

export type Side = "give" | "want";

export interface Draft {
  /** null = everyone. */
  toId: string | null;
  give: Bundle;
  want: Bundle;
  /** Id of the offer being countered. */
  counterOf: string | null;
}

export function emptyDraft(): Draft {
  const none = () => ({ cloth: 0, copper: 0, seeds: 0, glass: 0, amber: 0 });
  return { toId: null, give: none(), want: none(), counterOf: null };
}

/** The offer with its sides swapped; what I would give is clipped to what I have. */
export function counterDraft(offer: Offer, have: Bundle): Draft {
  const give = { ...offer.want };
  for (const r of RESOURCES) give[r] = Math.min(give[r], have[r]);
  return { toId: offer.fromId, give, want: { ...offer.give }, counterOf: offer.id };
}

export function canIncrement(draft: Draft, side: Side, resource: Resource, have: Bundle): boolean {
  const other = side === "give" ? draft.want : draft.give;
  if (other[resource] > 0) return false;
  const limit = side === "give" ? Math.min(have[resource], MAX_OFFER_UNITS) : MAX_OFFER_UNITS;
  return draft[side][resource] < limit;
}

export function stepDraft(
  draft: Draft,
  side: Side,
  resource: Resource,
  delta: 1 | -1,
  have: Bundle,
): Draft {
  if (delta === 1 && !canIncrement(draft, side, resource, have)) return draft;
  const value = Math.max(0, draft[side][resource] + delta);
  return { ...draft, [side]: { ...draft[side], [resource]: value } };
}

/** Why the draft cannot be sent yet; `blocked` is the server's reason for new offers. */
export function draftProblem(draft: Draft, have: Bundle, blocked: string | null): string | null {
  if (blocked) return blocked;
  if (total(draft.give) === 0) return T.needGive;
  if (total(draft.want) === 0) return T.needWant;
  const short = RESOURCES.find((r) => draft.give[r] > have[r]);
  return short ? T.missing(draft.give[short] - have[short], short) : null;
}

/** A target the server no longer offers falls back to everyone, or to the only partner. */
export function normalizeDraft(
  draft: Draft,
  partners: readonly string[],
  canOfferAll: boolean,
): Draft {
  if (draft.counterOf !== null) return draft;
  if (draft.toId !== null && partners.includes(draft.toId)) return draft;
  const toId = canOfferAll ? null : (partners[0] ?? null);
  return toId === draft.toId ? draft : { ...draft, toId };
}

/** Offers (to me or to everyone) that were not in `seen`. */
export function newIncoming(
  seen: ReadonlySet<string>,
  incoming: readonly { offer: Offer }[],
): string[] {
  return incoming.map(({ offer }) => offer.id).filter((id) => !seen.has(id));
}

/** One step of the tribute choice: never above what I hold, never above what I owe. */
export function stepTribute(
  give: Bundle,
  resource: Resource,
  delta: 1 | -1,
  have: Bundle,
  due: number,
): Bundle {
  if (delta === 1 && (total(give) >= due || give[resource] >= have[resource])) return give;
  return { ...give, [resource]: Math.max(0, give[resource] + delta) };
}

/** The only victim is picked already; a pick the isle does not offer is dropped. */
export function chosenVictim(victims: readonly string[], picked: string | null): string | null {
  if (victims.length === 1) return victims[0] ?? null;
  return picked !== null && victims.includes(picked) ? picked : null;
}

/** The isles on both sides of a bridge. */
export function sidesOfEdge(size: MapSize, edgeId: string): string[] {
  const map = mapOf(size);
  const edge = map.edge(edgeId);
  const other = new Set(edge ? map.cloud(edge.b)?.isles : []);
  return (edge ? (map.cloud(edge.a)?.isles ?? []) : []).filter((id) => other.has(id));
}

/** The isle a bridge leaving `cloudId` heads to (the one the cloud does not touch yet). */
export function isleAhead(size: MapSize, cloudId: string, edgeId: string): string | null {
  const map = mapOf(size);
  const edge = map.edge(edgeId);
  if (!edge || (edge.a !== cloudId && edge.b !== cloudId)) return null;
  const here = map.cloud(cloudId)?.isles ?? [];
  const there = map.cloud(edge.a === cloudId ? edge.b : edge.a)?.isles ?? [];
  return there.find((id) => !here.includes(id)) ?? null;
}

export interface Focus {
  clouds?: readonly string[];
  edges?: readonly string[];
  isles?: readonly string[];
}

/** Middle of the box around the targets, as fractions (0..1) of the map. */
export function focusRatio(size: MapSize, { clouds = [], edges = [], isles = [] }: Focus): Point {
  const map = mapOf(size);
  const points = [
    ...clouds.map((id) => map.cloud(id)),
    ...edges.map((id) => edgePoint(map, id)),
    ...isles.map((id) => map.isle(id)),
  ].filter((p) => p !== undefined && p !== null);
  if (points.length === 0) return { x: 0.5, y: 0.5 };
  const middle = (values: number[]) =>
    ((Math.min(...values) + Math.max(...values)) / 2 + MAP_HALF) / (MAP_HALF * 2);
  return { x: middle(points.map((p) => p.x)), y: middle(points.map((p) => p.y)) };
}

/** Scroll position that puts `ratio` of the content in the middle of the box. */
export function scrollFor(ratio: number, scrollSize: number, clientSize: number): number {
  return Math.min(
    Math.max(0, ratio * scrollSize - clientSize / 2),
    Math.max(0, scrollSize - clientSize),
  );
}

export const ZOOMS = [1, 1.7, 2.5] as const;

export function stepZoom(index: number, delta: 1 | -1): number {
  return Math.min(ZOOMS.length - 1, Math.max(0, index + delta));
}

/** The last request sent, kept while the server has not answered. */
export interface PendingRequest {
  key: string;
  reqId: string;
}

/** Same command sent again before an answer keeps its id, so the server ignores the repeat. */
export function nextRequest(
  pending: PendingRequest | null,
  command: object,
  makeId: () => string,
): PendingRequest {
  const key = JSON.stringify(command);
  return pending?.key === key ? pending : { key, reqId: makeId() };
}

let counter = 0;
/** `crypto.randomUUID` does not exist over plain http on the local network. */
export function makeRequestId(): string {
  const bytes = new Uint32Array(2);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    bytes[0] = Math.floor(Math.random() * 0xffffffff);
    bytes[1] = Math.floor(Math.random() * 0xffffffff);
  }
  counter += 1;
  return `${(bytes[0] ?? 0).toString(36)}${(bytes[1] ?? 0).toString(36)}-${counter.toString(36)}`;
}

/** Tapping what is already chosen undoes the choice. */
export function toggled(current: string | null, tapped: string): string | null {
  return current === tapped ? null : tapped;
}
