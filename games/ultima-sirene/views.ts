import { dangerOf, DANGERS, FINAL_MS, ORDER_ROLL_MS, ORDER_SHOW_MS } from "./constants";
import { stepMs } from "./horde";
import { buildActions } from "./options";
import type { PlaceId } from "./map";
import type { HostView, PlaceInfo, PlayerView, State, Survivor, SurvivorInfo } from "./types";
import { actingAs, controls, perkFor, takeoversFor } from "./takeover";
import { watchError } from "./actions";
import { crewNeeded, hordeDanger, itemOf, survivorOf, trapAt, type Ctx } from "./world";

function survivorInfo(state: State, s: Survivor): SurvivorInfo {
  return {
    playerId: s.playerId,
    character: s.character,
    place: s.place,
    health: s.health,
    maxHealth: s.maxHealth,
    energy: s.energy,
    status: s.status,
    roundsToLive: s.status === "down" && s.downRound !== null ? Math.max(1, s.downRound + 2 - state.round) : null,
    items: s.items,
    level: s.level,
    danger: dangerOf(s.level),
    nextDanger: DANGERS[dangerOf(s.level)]?.from ?? null,
    done: s.done,
    searched: s.searched,
    perk: s.perk,
    controlledBy: state.controls[s.playerId] ?? null,
    stats: s.stats,
  };
}

function trapInfo(state: State, place: PlaceId): PlaceInfo["trap"] {
  const trap = trapAt(state, place);
  return trap ? { kind: trap.kind, left: trap.left } : null;
}

function limitMs(state: State): number {
  if (state.phase === "order") return state.order.waiting.length > 0 ? ORDER_ROLL_MS : ORDER_SHOW_MS;
  if (state.phase === "horde") return state.hordeStep ? stepMs(state, state.hordeStep) : 0;
  return state.phase === "final" ? FINAL_MS : 0;
}

export function buildHostView(state: State, now: number): HostView {
  return {
    phase: state.phase,
    setup: state.setup,
    mission: state.mission,
    map: state.map,
    difficulty: state.difficulty,
    picks: state.picks,
    survivors: state.survivors.map((s) => survivorInfo(state, s)),
    round: state.round,
    order: state.order,
    turnOrder: state.turnOrder,
    turn: state.turn,
    gate: state.gate,
    hordeDanger: hordeDanger(state),
    places: state.layout.places.map((id) => ({
      trap: trapInfo(state, id),
      id,
      noise: state.noise[id] ?? 0,
      floor: state.floor[id] ?? [],
      groups: state.groups.filter((g) => g === id).length + (state.event?.id === "cry" && state.event.place === id ? 1 : 0),
    })),
    entrances: state.entrances,
    decks: { items: state.itemDeck.length, zombies: state.zombieDeck.length },
    unexplored: state.unexplored,
    doors: state.doors,
    zombies: state.zombies,
    event: state.event,
    progress: state.progress,
    determination: state.determination && {
      waiting: state.determination.waiting,
      remainingMs: Math.max(0, state.determination.endsAt - now),
    },
    crewNeeded: crewNeeded(state),
    hordeStep: state.hordeStep,
    result: state.result,
    stepSeq: state.stepSeq,
    remainingMs: state.endsAt === null ? null : Math.max(0, state.endsAt - now),
    limitMs: limitMs(state),
    log: state.log,
  };
}

export function buildPlayerView(state: State, playerId: string, ctx: Ctx): PlayerView {
  const me = survivorOf(state, playerId);
  const actingId = actingAs(state, playerId);
  const actor = survivorOf(state, actingId);
  const inSetup = state.phase === "setup";
  const offersToMe = state.offers.flatMap((offer) => {
    const giver = survivorOf(state, offer.fromId);
    const item = giver && itemOf(giver, offer.itemId);
    return controls(state, playerId, offer.toId) && item ? [{ ...offer, item }] : [];
  });
  const mine = state.offers.find((o) => o.fromId === actingId);
  return {
    ...buildHostView(state, ctx.now),
    canConfigure: inSetup && ctx.configurerId === playerId,
    spectator: inSetup ? !state.picks.some((p) => p.playerId === playerId) : !me,
    actingAs: actingId,
    perkFor: me ? perkFor(state, playerId) : null,
    watch: me?.status === "dead" ? { blocked: watchError(state, me), peeked: me.peeked } : null,
    takeovers: me ? takeoversFor(state, ctx, playerId) : [],
    actions: actor ? buildActions(state, ctx, actor) : null,
    pending: actor?.pending ?? null,
    offersToMe,
    myOffer: mine ?? null,
  };
}
