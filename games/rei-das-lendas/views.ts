import type { AbsentTurn } from "@party-games/game-sdk";
import { defIdOf, cardDefOf } from "./cards";
import { MONSTER_NAMES, SWEEP_COST } from "./constants";
import { previewDice } from "./dice";
import { effectiveCost, spotOf } from "./effects";
import type {
  BuyOption,
  HostView,
  MarketSlotView,
  PickView,
  Monster,
  PlayerView,
  SeatView,
  State,
  YieldView,
} from "./types";

export interface ViewOptions {
  /** Room time (`room.now()`), to turn the yield deadline into a remaining time. */
  now: number;
  /** Time left in `final`, null otherwise. */
  nextInMs: number | null;
  /** The disconnected human the table is waiting on (computed by server.ts). */
  absent?: AbsentTurn | null;
}

function seatView(state: State, m: Monster): SeatView {
  return {
    playerId: m.playerId,
    monsterIndex: m.monsterIndex,
    monsterName: MONSTER_NAMES[m.monsterIndex % MONSTER_NAMES.length] ?? "Lenda",
    hp: m.hp,
    maxHp: m.maxHp,
    fame: m.fame,
    energy: m.energy,
    cardIds: m.cards.map(defIdOf),
    alive: m.alive,
    removed: m.removed,
    spot: spotOf(state, m.playerId),
    isTurn:
      state.turnNo > 0 &&
      state.phase !== "final" &&
      state.turnId === m.playerId &&
      m.alive &&
      !m.removed,
    autopilot: state.autopilotIds.includes(m.playerId),
  };
}

function yieldView(state: State, now: number): YieldView | null {
  const p = state.pendingYield;
  if (state.phase !== "yield" || !p) return null;
  return {
    attackerId: p.attackerId,
    askedIds: [...p.askedIds],
    answeredIds: p.askedIds.filter((id) => id in p.answers),
    remainingMs: Math.max(0, p.deadline - now),
  };
}

function pickView(state: State, now: number): PickView | null {
  if (state.phase !== "picking" || !state.pick) return null;
  const { stage, endsAt, pickedIds, drawnIds } = state.pick;
  return {
    stage,
    remainingMs: Math.max(0, endsAt - now),
    pickedIds: [...pickedIds],
    drawnIds: [...drawnIds],
  };
}

export function buildHostView(state: State, options: ViewOptions): HostView {
  return {
    phase: state.phase,
    pick: pickView(state, options.now),
    turnNo: state.turnNo,
    round: state.round,
    seats: state.seatIds.flatMap((id) => {
      const m = state.monsters[id];
      return m ? [seatView(state, m)] : [];
    }),
    spots: { ...state.spots },
    spotCount: state.spotCount,
    turnId: state.turnId,
    dice: state.dice.map((d) => ({ ...d })),
    rollsUsed: state.rollsUsed,
    rollsMax: state.rollsMax,
    market: state.market.map((card, slot): MarketSlotView | null =>
      card ? { slot, cardId: defIdOf(card), cost: cardDefOf(card).cost } : null,
    ),
    deckCount: state.deck.length,
    pendingYield: yieldView(state, options.now),
    lastResolution: state.lastResolution,
    preview: previewDice(state, state.turnId),
    feed: [...state.feed],
    winnerIds: [...state.winnerIds],
    endReason: state.endReason,
    nextInMs: state.phase === "final" ? options.nextInMs : null,
    absent: options.absent ?? null,
  };
}

export function buildPlayerView(
  state: State,
  player: { id: string },
  options: ViewOptions,
): PlayerView {
  const host = buildHostView(state, options);
  const m = state.monsters[player.id];
  const active = m !== undefined && m.alive && !m.removed;
  const myTurn =
    active && state.turnNo > 0 && state.phase !== "final" && state.turnId === player.id;
  const rolling = myTurn && state.phase === "rolling";
  const buying = myTurn && state.phase === "buying";
  const pending = state.pendingYield;
  const buy: BuyOption[] = [];
  if (buying && m) {
    state.market.forEach((card, slot) => {
      if (!card) return;
      const cost = effectiveCost(m, cardDefOf(card).cost);
      buy.push({ slot, cost, affordable: m.energy >= cost });
    });
  }
  return {
    ...host,
    spectator: m === undefined,
    me: m ? seatView(state, m) : null,
    canPick:
      active &&
      state.phase === "picking" &&
      state.pick?.stage === "open" &&
      !state.pick.pickedIds.includes(player.id),
    myTurn,
    canRoll:
      rolling &&
      state.rollsUsed < state.rollsMax &&
      (state.rollsUsed === 0 || state.dice.some((d) => d.reroll)),
    canMark: rolling && state.rollsUsed >= 1 && state.rollsUsed < state.rollsMax,
    canResolve: rolling && state.rollsUsed >= 1,
    mustYield:
      active &&
      state.phase === "yield" &&
      pending !== null &&
      pending.askedIds.includes(player.id) &&
      !(player.id in pending.answers),
    buy,
    canSweep: buying && !!m && m.energy >= SWEEP_COST && state.market.some((c) => c !== null),
    sweepCost: SWEEP_COST,
    canEndTurn: buying,
    autopilot: state.autopilotIds.includes(player.id),
    autopilotNotice: state.autopilotNoticeIds.includes(player.id),
  };
}
