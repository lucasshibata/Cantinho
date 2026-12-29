import { FINAL_MS, HORDE_STEP_MS, ROUNDS, SURVIVORS_MS } from "./constants";
import { MISSIONS } from "./map";
import { buildActions } from "./options";
import type { HostView, PlayerView, State, Survivor, SurvivorInfo } from "./types";
import { itemOf, stockAt, survivorOf, type Ctx } from "./world";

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
    ready: s.ready,
    stats: s.stats,
  };
}

function limitMs(state: State): number {
  if (state.phase === "survivors") return SURVIVORS_MS;
  if (state.phase === "horde") return state.hordeStep ? HORDE_STEP_MS[state.hordeStep] : 0;
  return state.phase === "final" ? FINAL_MS : 0;
}

export function buildHostView(state: State, now: number): HostView {
  return {
    phase: state.phase,
    mission: state.mission,
    picks: state.picks,
    survivors: state.survivors.map((s) => survivorInfo(state, s)),
    round: state.round,
    rounds: ROUNDS,
    places: state.layout.places.map((id) => ({
      id,
      noise: state.noise[id] ?? 0,
      stock: stockAt(state, id).length,
      floor: state.floor[id] ?? [],
      groups: state.groups.filter((g) => g === id).length,
    })),
    entrances: [...MISSIONS[state.mission].entrances],
    doors: state.doors,
    zombies: state.zombies,
    progress: state.progress,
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
  const inSetup = state.phase === "setup";
  const offersToMe = state.offers.flatMap(({ endsAt, ...offer }) => {
    const giver = survivorOf(state, offer.fromId);
    const item = giver && itemOf(giver, offer.itemId);
    return offer.toId === playerId && item ? [{ ...offer, item, remainingMs: Math.max(0, endsAt - ctx.now) }] : [];
  });
  const mine = state.offers.find((o) => o.fromId === playerId);
  return {
    ...buildHostView(state, ctx.now),
    canConfigure: inSetup && ctx.configurerId === playerId,
    spectator: inSetup ? !state.picks.some((p) => p.playerId === playerId) : !me,
    actions: me ? buildActions(state, ctx, me) : null,
    pending: me?.pending ?? null,
    offersToMe,
    myOffer: mine ? { id: mine.id, fromId: mine.fromId, toId: mine.toId, itemId: mine.itemId } : null,
  };
}
