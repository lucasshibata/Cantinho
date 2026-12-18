import type { AbsentTurn } from "@party-games/game-sdk";
import { CLASSES, RACES, getCard } from "./cards";
import { HAND_LIMIT, MAX_BUY_LEVEL } from "./constants";
import { hasAbility } from "./equipment";
import {
  canManage,
  canSell,
  canTrade,
  cardActions,
  charityRecipients,
  combatTotals,
  combatTreasures,
  playerPower,
  tradeProblem,
} from "./rules";
import type {
  Card,
  CombatSummaryView,
  CombatView,
  HandCard,
  HostView,
  PlayerState,
  PlayerView,
  PublicPlayerInfo,
  RankingEntry,
  State,
  TradeOffer,
  TradeView,
} from "./types";

const REQUIREMENT_NAMES: Record<string, string> = Object.fromEntries(
  [...CLASSES, ...RACES].map((c) => [c.id, c.name]),
);

function publicInfo(state: State, p: PlayerState, autopilot: ReadonlySet<string>): PublicPlayerInfo {
  return {
    id: p.id,
    name: p.name,
    isBot: p.isBot,
    autopilot: !p.isBot && autopilot.has(p.id),
    level: p.level,
    handCount: p.hand.length,
    equipped: p.equipped.map(getCard),
    classCard: p.classId ? getCard(p.classId) : null,
    raceCard: p.raceId ? getCard(p.raceId) : null,
    power: playerPower(state, p.id),
    dead: p.dead,
    stats: { ...p.stats },
  };
}

function combatView(state: State): CombatView | null {
  const combat = state.combat;
  if (!combat) return null;
  const totals = combatTotals(state);
  const next = state.phase === "flee" ? combat.pendingFlee[0] : undefined;
  return {
    fighterId: combat.fighterId,
    helperId: combat.helperId,
    help: combat.help ? { ...combat.help } : null,
    monsters: combat.monsters.map((m, i) => ({
      card: getCard(m.cardId),
      modifiers: m.modifierIds.map(getCard),
      power: totals.monsterPowers[i] ?? 0,
    })),
    monsterPower: totals.monsterPower,
    playerPower: totals.playerPower,
    winning: totals.winning,
    passed: [...combat.passed],
    fleeRolls: combat.fleeRolls.map((r) => ({ ...r })),
    nextFlee: next
      ? { playerId: next.playerId, monsterCardId: combat.monsters[next.monsterIndex]?.cardId ?? "" }
      : null,
  };
}

/** Level desc, then monsters killed desc; ties share the rank (1, 1, 3). */
export function buildRanking(state: State): RankingEntry[] {
  if (state.phase !== "final") return [];
  const sorted = state.order
    .map((id) => state.players[id] as PlayerState)
    // The winner first, then the living (the dead are out, 0 points), then level and kills.
    .sort(
      (a, b) =>
        Number(b.id === state.winnerId) - Number(a.id === state.winnerId) ||
        Number(a.dead) - Number(b.dead) ||
        b.level - a.level ||
        b.stats.monstersKilled - a.stats.monstersKilled,
    );
  const result: RankingEntry[] = [];
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1];
    const tied =
      prev &&
      prev.id !== state.winnerId &&
      prev.dead === p.dead &&
      prev.level === p.level &&
      prev.stats.monstersKilled === p.stats.monstersKilled;
    const rank = tied ? (result[i - 1] as RankingEntry).rank : i + 1;
    result.push({ playerId: p.id, name: p.name, level: p.level, rank, stats: { ...p.stats } });
  });
  return result;
}

function lastCombatView(state: State): CombatSummaryView | null {
  const last = state.lastCombat;
  if (!last) return null;
  return {
    fighterId: last.fighterId,
    helperId: last.helperId,
    monsters: last.monsterIds.map((id) => getCard(id)),
    modifiers: last.modifierIds.map((id) => getCard(id)),
    outcome: last.outcome,
    levels: last.levels,
    treasures: last.treasures,
    playerPower: last.playerPower,
    monsterPower: last.monsterPower,
  };
}

export function buildHostView(
  state: State,
  _now = 0,
  autopilotIds: ReadonlySet<string> = new Set(),
  absent: AbsentTurn | null = null,
): HostView {
  return {
    phase: state.phase,
    turn: state.turn,
    activeId: state.activeId,
    players: state.order.map((id) => publicInfo(state, state.players[id] as PlayerState, autopilotIds)),
    doorCard: state.doorCardId ? getCard(state.doorCardId) : null,
    combat: combatView(state),
    lastCombat: lastCombatView(state),
    dungeonDeckCount: state.dungeonDeck.length + state.dungeonDiscard.length,
    treasureDeckCount: state.treasureDeck.length + state.treasureDiscard.length,
    log: state.log.map((l) => ({ ...l })),
    winnerId: state.winnerId,
    ranking: buildRanking(state),
    readyIds: state.phase === "setup" ? [...state.ready] : [],
    absent,
    requirementNames: { ...REQUIREMENT_NAMES },
  };
}

export function handActions(state: State, playerId: string): HandCard[] {
  const player = state.players[playerId];
  if (!player) return [];
  return player.hand.map((id) => {
    const card: Card = getCard(id);
    return { card, actions: cardActions(state, player, card) };
  });
}

function tradeView(state: State, offer: TradeOffer): TradeView {
  return {
    id: offer.id,
    fromId: offer.fromId,
    toId: offer.toId,
    give: offer.giveIds.map(getCard),
    want: offer.wantIds.map(getCard),
    wantHandCount: offer.wantHandCount,
    problem: tradeProblem(state, offer),
  };
}

export function buildPlayerView(
  state: State,
  playerId: string,
  now: number,
  autopilotIds: ReadonlySet<string> = new Set(),
  absent: AbsentTurn | null = null,
  autopilotNotice = false,
): PlayerView {
  const base = buildHostView(state, now, autopilotIds, absent);
  const me = state.players[playerId];
  if (!me) {
    return {
      ...base,
      meId: playerId,
      seated: false,
      hand: [],
      canManageItems: false,
      canSell: false,
      canReady: false,
      curseTargets: [],
      canKickDoor: false,
      canLoot: false,
      canEndTurn: false,
      canPass: false,
      canAskHelp: false,
      helpRequest: null,
      helpCounter: null,
      canRollFlee: false,
      charityCount: 0,
      charityTo: [],
      savings: 0,
      canTrade: false,
      trades: { incoming: [], outgoing: [] },
      notice: null,
      autopilotNotice: false,
      maxBuyLevel: MAX_BUY_LEVEL,
    };
  }
  const combat = state.combat;
  const isActive = state.activeId === playerId;
  const inCombat = state.phase === "combat" && combat !== null;
  const limit = hasAbility(me, "hand_limit_6") ? HAND_LIMIT + 1 : HAND_LIMIT;
  return {
    ...base,
    meId: playerId,
    seated: true,
    hand: handActions(state, playerId),
    canManageItems: state.phase !== "final" && canManage(state, playerId),
    canSell: canSell(state, playerId),
    canReady: state.phase === "setup" && !state.ready.includes(playerId),
    curseTargets:
      state.phase === "setup" || state.phase === "final"
        ? []
        : state.order.filter((id) => id !== playerId && !(state.players[id] as PlayerState).dead),
    canKickDoor: state.phase === "door" && isActive,
    canLoot: state.phase === "trouble" && isActive,
    canEndTurn: state.phase === "trouble" && isActive,
    canPass: inCombat && !combat.passed.includes(playerId),
    canAskHelp:
      inCombat &&
      combat.fighterId === playerId &&
      combat.help === null &&
      Object.values(state.players).some((p) => p.id !== playerId && !p.dead),
    helpRequest:
      inCombat && combat.help?.status === "pending" && combat.help.helperId === playerId
        ? { fighterId: combat.fighterId, share: combat.help.share, maxShare: combatTreasures(combat) }
        : null,
    helpCounter:
      inCombat && combat.help?.status === "countered" && combat.fighterId === playerId
        ? { helperId: combat.help.helperId, share: combat.help.share }
        : null,
    canRollFlee: state.phase === "flee" && combat?.pendingFlee[0]?.playerId === playerId,
    charityCount: state.phase === "charity" && isActive ? Math.max(0, me.hand.length - limit) : 0,
    charityTo: state.phase === "charity" && isActive ? charityRecipients(state) : [],
    savings: me.savings,
    canTrade: canTrade(state, playerId),
    trades: {
      incoming: state.trades.filter((t) => t.toId === playerId).map((t) => tradeView(state, t)),
      outgoing: state.trades.filter((t) => t.fromId === playerId).map((t) => tradeView(state, t)),
    },
    notice: state.notices[playerId] ?? null,
    autopilotNotice,
    maxBuyLevel: MAX_BUY_LEVEL,
  };
}
