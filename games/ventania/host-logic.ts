/** Pure presentation helpers of the TV (no rule is computed here: it only reads the view). */
import type { SoundCue } from "@party-games/ui";
import { isleLabel } from "./board-map";
import { add, bundle, total } from "./bundle";
import { GUARDIAN_ROLL } from "./constants";
import { HOST } from "./host-texts";
import { mapOf } from "./map";
import { INVENTION_TEXT } from "./texts";
import {
  RESOURCES,
  type Bundle,
  type GameEvent,
  type LogEntry,
  type Offer,
  type Production,
  type PublicView,
  type Resource,
  type SeatView,
} from "./types";

/** Base font size of the TV columns: everything inside is in `em`, so it scales with the screen. */
export const TV_FONT = "clamp(10px, min(1.48vh, 0.84vw), 26px)";

export function cueFor(event: GameEvent): SoundCue | null {
  switch (event.type) {
    case "placed":
      return "card";
    case "rolled":
      return event.total === GUARDIAN_ROLL ? "curse" : "dice";
    case "trade":
      return "coin";
    case "invention_played":
      return "levelUp";
    case "guardian_moved":
      return event.stole ? "death" : "curse";
    case "built":
      switch (event.kind) {
        case "bridge":
          return "whoosh";
        case "order":
          return "match";
        case "invention":
          return "card";
        case "outpost":
        case "village":
        case "citadel":
          return "hit";
      }
      break;
    case "phase":
      switch (event.phase) {
        case "placement":
          return "start";
        case "roll":
          return "turn";
        case "tribute":
          return "levelDown";
        case "turn":
          return "door";
        case "final":
          return "win";
        // The dice and the Guardian already have their own events.
        case "intro":
        case "dice":
        case "guardian":
          return null;
      }
  }
  return null;
}

/** Index of the tutorial step on screen; each one gets the same share of the clock. */
export function introStep(phaseMs: number, remainingMs: number | null, steps: number): number {
  if (remainingMs === null || phaseMs <= 0) return 0;
  const elapsed = Math.max(0, phaseMs - remainingMs);
  return Math.min(steps - 1, Math.floor((elapsed / phaseMs) * steps));
}

function kinds(value: Bundle): number {
  return RESOURCES.filter((r) => value[r] > 0).length;
}

/** Newest offers that fit in `budget` lines of the wall (a long offer takes 2). */
export function fitOffers(
  offers: readonly Offer[],
  budget: number,
): { shown: Offer[]; hidden: number } {
  const shown: Offer[] = [];
  let used = 0;
  for (let i = offers.length - 1; i >= 0; i--) {
    const offer = offers[i] as Offer;
    const size =
      kinds(offer.give) + kinds(offer.want) > 3 || total(offer.give) + total(offer.want) > 30
        ? 2
        : 1;
    if (used + size > budget) break;
    used += size;
    shown.push(offer);
  }
  return { shown, hidden: offers.length - shown.length };
}

/** What each player got in this roll, in turn order; who got nothing is left out. */
export function gainsByPlayer(
  production: readonly Production[],
  turnOrder: readonly string[],
): { playerId: string; gains: Bundle }[] {
  return turnOrder.flatMap((playerId) => {
    const own = production.filter((p) => p.playerId === playerId);
    if (own.length === 0) return [];
    const gains = own.reduce((sum, p) => add(sum, bundle({ [p.resource]: p.amount })), bundle());
    return [{ playerId, gains }];
  });
}

export interface ProductionMark {
  key: string;
  x: number;
  y: number;
  amount: number;
  resource: Resource;
}

/** "+2" labels above each producing cloud; a cloud with 2 resources stacks them. */
export function productionMarks(
  view: Pick<PublicView, "mapSize" | "production">,
): ProductionMark[] {
  const map = mapOf(view.mapSize);
  const marks: ProductionMark[] = [];
  const stacked = new Map<string, number>();
  for (const p of view.production) {
    const cloud = map.cloud(p.cloudId);
    if (!cloud) continue;
    const key = `${p.cloudId}:${p.resource}`;
    const same = marks.find((m) => m.key === key);
    if (same) {
      same.amount += p.amount;
      continue;
    }
    const level = stacked.get(p.cloudId) ?? 0;
    stacked.set(p.cloudId, level + 1);
    marks.push({
      key,
      x: cloud.x,
      y: cloud.y - 52 - level * 48,
      amount: p.amount,
      resource: p.resource,
    });
  }
  return marks;
}

/** What was built last, for the map animation. */
export function freshPiece(view: Pick<PublicView, "phase" | "bases" | "bridges" | "log">): {
  cloud: string | null;
  edge: string | null;
} {
  if (view.phase === "placement") {
    return {
      cloud: view.bases.at(-1)?.cloudId ?? null,
      edge: view.bridges.at(-1)?.edgeId ?? null,
    };
  }
  const last = view.log.at(-1);
  switch (last?.kind) {
    case "bridge":
      return { cloud: null, edge: last.edgeId };
    case "outpost":
    case "village":
    case "citadel":
      return { cloud: last.cloudId, edge: null };
    default:
      return { cloud: null, edge: null };
  }
}

/** The sentence of a log entry, after the name of who did it. No private content exists here. */
export function logText(
  entry: LogEntry,
  nameOf: (playerId: string) => string,
  isles: PublicView["isles"],
): string {
  switch (entry.kind) {
    case "bridge":
    case "outpost":
    case "village":
    case "citadel":
    case "invention":
      return HOST.did[entry.kind];
    case "order":
      return HOST.did.order(entry.card.name, entry.card.prestige);
    case "played":
      return HOST.did.played(INVENTION_TEXT[entry.invention].name);
    case "trade":
      return entry.withId === null
        ? HOST.did.bankTraded
        : HOST.did.tradedWith(nameOf(entry.withId));
    case "tribute":
      return HOST.did.tribute(entry.count);
    case "guardian": {
      const where = isles[entry.isleId]?.resource ? isleLabel(entry.isleId, isles) : HOST.toLair;
      const robbed = entry.victimId === null ? "" : HOST.did.robbed(nameOf(entry.victimId));
      return HOST.did.guardian(where) + robbed;
    }
  }
}

/** Sidebar rows: turn order first, then the seats that are out of it. */
export function seatsInOrder(seats: readonly SeatView[], turnOrder: readonly string[]): SeatView[] {
  const at = (seat: SeatView) => {
    const index = turnOrder.indexOf(seat.playerId);
    return index < 0 ? turnOrder.length : index;
  };
  return [...seats].sort((a, b) => at(a) - at(b));
}
