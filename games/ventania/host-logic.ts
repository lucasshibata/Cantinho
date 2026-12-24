/** Pure presentation helpers of the TV (no rule is computed here: it only reads the view). */
import type { SoundCue } from "@party-games/ui";
import { total } from "./bundle";
import { buildingPoint } from "./board-map";
import {
  RESOURCES,
  type Bundle,
  type GameEvent,
  type Offer,
  type PublicView,
  type Resource,
  type ResolvedAction,
} from "./types";

export function cueFor(event: GameEvent): SoundCue | null {
  switch (event.type) {
    case "placed":
      return "card";
    case "trade":
      return "coin";
    case "invention_played":
      return "levelUp";
    case "resolved":
      if (!event.ok) return "wrong";
      return event.kind === "order" ? "match" : "hit";
    case "phase":
      switch (event.phase) {
        case "placement":
          return "start";
        case "wind":
          return "whoosh";
        case "fair":
        case "planning":
          return "turn";
        case "resolution":
          return "door";
        case "storm_vote":
        case "storm_result":
          return "curse";
        case "round_end":
          return "point";
        case "final":
          return "win";
        case "intro":
          return null;
      }
  }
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

export interface ProductionMark {
  key: string;
  x: number;
  y: number;
  amount: number;
  resource: Resource;
}

/** "+2" labels, above the workshop that produced. */
export function productionMarks(
  view: Pick<PublicView, "production" | "buildings" | "isles">,
): ProductionMark[] {
  return view.production.flatMap((p) => {
    const resource = view.isles[p.nodeId];
    const index = view.buildings
      .filter((b) => b.nodeId === p.nodeId)
      .findIndex((b) => b.playerId === p.playerId);
    if (!resource || index < 0 || p.amount <= 0) return [];
    const point = buildingPoint(p.nodeId, index);
    return [
      {
        key: `${p.nodeId}:${p.playerId}`,
        x: point.x + (index === 0 ? -14 : 14),
        y: point.y - 68,
        amount: p.amount,
        resource,
      },
    ];
  });
}

/** What the last resolved action built, for the map animation. */
export function freshPiece(last: ResolvedAction | null): {
  node: { nodeId: string; playerId: string } | null;
  bridge: { edgeId: string; playerId: string } | null;
} {
  const none = { node: null, bridge: null };
  if (!last?.ok) return none;
  const { action, playerId } = last;
  if (action.kind === "bridge") return { node: null, bridge: { edgeId: action.edgeId, playerId } };
  if (action.kind === "workshop" || action.kind === "atelier") {
    return { node: { nodeId: action.nodeId, playerId }, bridge: null };
  }
  return none;
}

export interface RoundSummary {
  playerId: string;
  prestige: number;
  done: number;
  orders: number;
}

/** Per player, in the given order, what the resolution of this round gave. */
export function roundSummary(
  resolved: readonly ResolvedAction[],
  playerIds: readonly string[],
): RoundSummary[] {
  return playerIds.map((playerId) => {
    const own = resolved.filter((r) => r.playerId === playerId && r.ok);
    return {
      playerId,
      prestige: own.reduce((sum, r) => sum + r.prestigeGained, 0),
      done: own.length,
      orders: own.filter((r) => r.action.kind === "order").length,
    };
  });
}
