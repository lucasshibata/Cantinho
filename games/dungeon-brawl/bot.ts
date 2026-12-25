/**
 * Bot brain of "Masmorra do Rolê". Pure: reads a `State`, returns the next `Input` for one seat.
 * Used by bot seats and by the autopilot (disconnected or idle humans).
 *
 * Every candidate is checked with `applyInput` on a throwaway copy of the state before it is returned,
 * so the returned input is always accepted. The only memory is a per-state set of help requests
 * already made this turn (stops "ask, get refused, ask again" loops).
 *
 * Heuristics (see the CLAUDE.md of this folder for the summary):
 *  - own turn out of combat: class/race, level up, equip upgrades, curse the leader, sell unneeded cards.
 *  - fighter: boost with level ups / potions / weakeners only if that flips a loss, else ask help, else flee tools.
 *  - others: hinder only a "leader" fighter that is winning, and only if that flips the fight.
 *  - fighter facing a help counter: accepts if the pair then wins.
 *  - trades (bot seats only, never autopilot): accept when what comes in is worth at least what goes out
 *    (keepValue), giving away its least valuable hand cards.
 */
import { getCard } from "./cards";
import { MAX_BUY_LEVEL, SELL_GOLD_PER_LEVEL, WIN_LEVEL } from "./constants";
import { canUseItem, hasAbility, itemOf } from "./equipment";
import {
  applyInput,
  canManage,
  canSell,
  canTrade,
  combatTotals,
  combatTreasures,
  handLimitOf,
  playerPower,
  tradeProblem,
  waitingOn,
} from "./rules";
import type { Card, Input, MonsterCard, PlayerState, State, TradeOffer } from "./types";

type Random = () => number;

const TRIAL_CTX = { now: 0, random: (): number => 0.5 };
/** Margin the bot wants before it picks a fight from its hand. */
const COMFORT_MARGIN = 2;
/** Potions kept in hand when selling. */
const POTIONS_KEPT = 2;
/** A fighter at this level or above is considered a threat. */
const THREAT_LEVEL = 8;
const LEADER_MIN_LEVEL = 4;
/** Hand-selling is skipped once the player's level reaches this. */
const SELL_BELOW_LEVEL = MAX_BUY_LEVEL;

const askedHelp = new WeakMap<State, Set<string>>();

/* ------------------------------ Helpers ----------------------------- */

function me(state: State, botId: string): PlayerState {
  return state.players[botId] as PlayerState;
}

/** Applies `input` to a copy of the state; null when the engine rejects it. */
function trial(state: State, botId: string, input: Input): State | null {
  const copy = structuredClone(state);
  return applyInput(copy, botId, input, TRIAL_CTX).ok ? copy : null;
}

function accepted(state: State, botId: string, input: Input): boolean {
  return trial(state, botId, input) !== null;
}

function handCards(player: PlayerState): Card[] {
  return player.hand.map(getCard);
}

function goldOf(card: Card): number {
  return card.kind === "item" || card.kind === "potion" ? card.gold : 0;
}

function potionBonus(card: Card): number {
  if (card.kind !== "potion") return 0;
  return card.effects.reduce((sum, e) => sum + (e.type === "combat_bonus" ? e.value : 0), 0);
}

function isAutoFlee(card: Card): boolean {
  return card.kind === "potion" && card.effects.some((e) => e.type === "auto_flee");
}

function isFleeBonus(card: Card): boolean {
  return card.kind === "potion" && card.effects.some((e) => e.type === "flee_bonus");
}

function livingOthers(state: State, botId: string): PlayerState[] {
  return state.order.filter((id) => id !== botId && !state.players[id]?.dead).map((id) => state.players[id] as PlayerState);
}

/** How valuable a card is to keep (used by charity: lowest goes first). */
function keepValue(player: PlayerState, card: Card): number {
  switch (card.kind) {
    case "level_up":
      return 5000;
    case "item": {
      if (!canUseItem(player, card)) return card.gold / 2;
      return card.gold + card.bonus * 400;
    }
    case "potion":
      return card.gold + 300 + potionBonus(card) * 100 + (isAutoFlee(card) ? 400 : 0);
    case "class":
      return player.classId ? 100 : 900;
    case "race":
      return player.raceId ? 100 : 900;
    case "monster":
      return 400 + card.level * 40;
    case "modifier":
      return 300 + Math.abs(card.value) * 50;
    case "curse":
      return 350;
    case "wandering":
      return 250;
  }
}

function lowestValue(player: PlayerState, count: number): string[] {
  return player.hand
    .map((id, index) => ({ id, index, value: keepValue(player, getCard(id)) }))
    .sort((a, b) => a.value - b.value || a.index - b.index)
    .slice(0, count)
    .map((entry) => entry.id);
}

/* ------------------------------ Management -------------------------- */

function bestEquip(state: State, botId: string): Input | null {
  const player = me(state, botId);
  const before = playerPower(state, botId);
  let best: { input: Input; gain: number } | null = null;
  for (const id of player.hand) {
    const item = itemOf(id);
    if (!item || !canUseItem(player, item)) continue;
    const input: Input = { type: "equip", cardId: id };
    const after = trial(state, botId, input);
    if (!after) continue;
    const gain = playerPower(after, botId) - before;
    if (gain > 0 && (!best || gain > best.gain)) best = { input, gain };
  }
  return best?.input ?? null;
}

function leaderOf(state: State, botId: string): PlayerState | null {
  const others = livingOthers(state, botId);
  const top = Math.max(...others.map((p) => p.level), 0);
  const leaders = others.filter((p) => p.level === top && top > me(state, botId).level);
  return leaders.length === 1 && top >= 6 ? (leaders[0] as PlayerState) : null;
}

function curseLeader(state: State, botId: string): Input | null {
  const leader = leaderOf(state, botId);
  if (!leader) return null;
  const curse = me(state, botId).hand.find((id) => getCard(id).kind === "curse");
  if (!curse) return null;
  const input: Input = { type: "play_card", cardId: curse, target: { kind: "player", playerId: leader.id } };
  return accepted(state, botId, input) ? input : null;
}

function sellPlan(state: State, botId: string): Input | null {
  const player = me(state, botId);
  if (player.level >= SELL_BELOW_LEVEL || !canSell(state, botId)) return null;
  const cards = handCards(player);
  const potions = cards
    .filter((c) => c.kind === "potion")
    .sort((a, b) => potionBonus(b) + (isAutoFlee(b) ? 2 : 0) - (potionBonus(a) + (isAutoFlee(a) ? 2 : 0)));
  const keep = new Set(potions.slice(0, POTIONS_KEPT).map((c) => c.id));
  const sellable = cards.filter((c) => (c.kind === "item" || c.kind === "potion") && !keep.has(c.id));
  const multiplier = hasAbility(player, "sell_bonus") ? 1.5 : 1;
  const total = Math.floor(sellable.reduce((sum, c) => sum + goldOf(c), 0) * multiplier);
  // Sells only when it buys at least one level now; the piggy bank counts.
  if (player.savings + total < SELL_GOLD_PER_LEVEL) return null;
  const levels = Math.min(Math.floor((player.savings + total) / SELL_GOLD_PER_LEVEL), MAX_BUY_LEVEL - player.level);
  const picked: string[] = [];
  let sum = 0;
  for (const card of [...sellable].sort((a, b) => goldOf(a) - goldOf(b))) {
    if (player.savings + Math.floor(sum * multiplier) >= levels * SELL_GOLD_PER_LEVEL) break;
    picked.push(card.id);
    sum += goldOf(card);
  }
  const input: Input = { type: "sell", cardIds: picked };
  return accepted(state, botId, input) ? input : null;
}

/** Everything that does not end the turn: class/race, level up, equip, curse the leader, sell. */
function management(state: State, botId: string): Input | null {
  if (!canManage(state, botId)) return null;
  const player = me(state, botId);
  const cards = handCards(player);
  const candidates: (Input | null)[] = [];
  if (!player.classId) {
    const c = cards.find((x) => x.kind === "class");
    if (c) candidates.push({ type: "play_card", cardId: c.id });
  }
  if (!player.raceId) {
    const c = cards.find((x) => x.kind === "race");
    if (c) candidates.push({ type: "play_card", cardId: c.id });
  }
  if (player.level < MAX_BUY_LEVEL) {
    const c = cards.find((x) => x.kind === "level_up");
    if (c) candidates.push({ type: "play_card", cardId: c.id });
  }
  candidates.push(bestEquip(state, botId));
  if (state.phase !== "setup") {
    candidates.push(curseLeader(state, botId));
    candidates.push(sellPlan(state, botId));
  }
  for (const input of candidates) {
    if (input && accepted(state, botId, input)) return input;
  }
  return null;
}

/* ------------------------------ Door / trouble ---------------------- */

function effectiveMonsterLevel(player: PlayerState, monster: MonsterCard): number {
  const bonus = monster.trait?.bonusAgainst;
  const applies =
    bonus && ("classId" in bonus.against ? player.classId === bonus.against.classId : player.raceId === bonus.against.raceId);
  return monster.level + (applies && bonus ? bonus.value : 0);
}

function pickFight(state: State, botId: string): Input | null {
  const player = me(state, botId);
  const power = playerPower(state, botId);
  const tie = hasAbility(player, "wins_ties") ? 1 : 0;
  let best: { id: string; score: number } | null = null;
  for (const card of handCards(player)) {
    if (card.kind !== "monster") continue;
    const margin = power - effectiveMonsterLevel(player, card);
    const wouldWin = player.level + card.levels >= WIN_LEVEL;
    if (margin + tie < (wouldWin ? 1 : COMFORT_MARGIN)) continue;
    const score = card.levels * 100 + card.treasures * 10 + card.level;
    if (!best || score > best.score) best = { id: card.id, score };
  }
  if (!best) return null;
  const input: Input = { type: "look_for_trouble", cardId: best.id };
  return accepted(state, botId, input) ? input : null;
}

/* ------------------------------ Combat ------------------------------ */

function score(state: State): number {
  const t = combatTotals(state);
  return t.playerPower - t.monsterPower + (t.winning ? 0.5 : 0);
}

function boostCandidates(state: State, botId: string, mode: "help" | "hinder"): Input[] {
  const player = me(state, botId);
  const combat = state.combat;
  if (!combat) return [];
  const result: Input[] = [];
  const cards = handCards(player);
  const hasWandering = cards.some((c) => c.kind === "wandering");
  for (const card of cards) {
    if (mode === "help") {
      if (card.kind === "level_up" && player.level < MAX_BUY_LEVEL) result.push({ type: "play_card", cardId: card.id });
      if (card.kind === "potion" && potionBonus(card) > 0) {
        result.push({ type: "play_card", cardId: card.id, target: { kind: "player", playerId: botId } });
      }
      if (card.kind === "modifier" && card.value < 0) {
        combat.monsters.forEach((_, index) =>
          result.push({ type: "play_card", cardId: card.id, target: { kind: "monster", index } }),
        );
      }
    } else {
      if (card.kind === "modifier" && card.value > 0) {
        combat.monsters.forEach((_, index) =>
          result.push({ type: "play_card", cardId: card.id, target: { kind: "monster", index } }),
        );
      }
      if (card.kind === "monster" && hasWandering) result.push({ type: "play_card", cardId: card.id });
      if (card.kind === "potion" && potionBonus(card) > 0) {
        result.push({ type: "play_card", cardId: card.id, target: { kind: "monster", index: 0 } });
      }
      if (card.kind === "curse") {
        for (const id of [combat.fighterId, combat.helperId]) {
          if (id) result.push({ type: "play_card", cardId: card.id, target: { kind: "player", playerId: id } });
        }
      }
    }
  }
  return result;
}

/**
 * Looks for a chain of cards that turns the fight (loss -> win for "help", win -> loss for "hinder").
 * Returns the first card of the cheapest chain found, or null when it cannot be done.
 */
function planFlip(state: State, botId: string, mode: "help" | "hinder"): Input | null {
  const wantWin = mode === "help";
  const sign = wantWin ? 1 : -1;
  let sim = structuredClone(state);
  let first: Input | null = null;
  for (let step = 0; step < 8; step++) {
    if (combatTotals(sim).winning === wantWin) return first;
    const base = score(sim) * sign;
    let best: { input: Input; state: State; value: number } | null = null;
    let finisher: { input: Input; state: State; value: number } | null = null;
    for (const input of boostCandidates(sim, botId, mode)) {
      const next = trial(sim, botId, input);
      if (!next) continue;
      const value = score(next) * sign;
      if (value <= base) continue;
      const entry = { input, state: next, value };
      if (combatTotals(next).winning === wantWin) {
        if (!finisher || value < finisher.value) finisher = entry;
      } else if (!best || value > best.value) {
        best = entry;
      }
    }
    const pick = finisher ?? best;
    if (!pick) return null;
    first ??= pick.input;
    sim = pick.state;
  }
  return null;
}

function winsTheGame(state: State, fighterId: string): boolean {
  const combat = state.combat;
  const fighter = state.players[fighterId];
  if (!combat || !fighter) return false;
  const levels = combat.monsters.reduce((sum, m) => sum + (getCard(m.cardId) as MonsterCard).levels, 0);
  return fighter.level + levels >= WIN_LEVEL;
}

function isThreat(state: State, fighterId: string): boolean {
  const fighter = state.players[fighterId];
  if (!fighter) return false;
  const topOther = Math.max(...state.order.filter((id) => id !== fighterId).map((id) => state.players[id]?.level ?? 0), 0);
  return (
    fighter.level >= THREAT_LEVEL ||
    winsTheGame(state, fighterId) ||
    (fighter.level >= LEADER_MIN_LEVEL && fighter.level > topOther)
  );
}

function askHelp(state: State, botId: string, random: Random): Input | null {
  const combat = state.combat;
  if (!combat || combat.help || combat.fighterId !== botId) return null;
  const asked = askedHelp.get(state) ?? new Set<string>();
  const totals = combatTotals(state);
  const tie = hasAbility(me(state, botId), "wins_ties") ? 0 : 1;
  const needed = totals.monsterPower - totals.playerPower + tie;
  const treasures = combatTreasures(combat);
  const share = Math.min(treasures, Math.ceil(treasures / 2));
  const options = livingOthers(state, botId)
    .filter((p) => !asked.has(`${state.turn}:${p.id}`) && playerPower(state, p.id) >= needed)
    .map((p) => ({ id: p.id, power: playerPower(state, p.id), r: random() }))
    .sort((a, b) => b.power - a.power || a.r - b.r);
  for (const option of options) {
    const input: Input = { type: "ask_help", helperId: option.id, share };
    if (!accepted(state, botId, input)) continue;
    asked.add(`${state.turn}:${option.id}`);
    askedHelp.set(state, asked);
    return input;
  }
  return null;
}

function answerHelp(state: State, botId: string): Input {
  const help = state.combat?.help;
  const accept = trial(state, botId, { type: "answer_help", accept: true });
  const worthIt =
    accept !== null &&
    combatTotals(accept).winning &&
    help !== null &&
    help !== undefined &&
    (help.share >= 1 || !winsTheGame(state, state.combat?.fighterId ?? ""));
  return { type: "answer_help", accept: worthIt };
}

/** Fighter facing a counter-offer: accept if the pair wins. */
function answerCounter(state: State, botId: string): Input {
  const accepted = trial(state, botId, { type: "answer_counter", accept: true });
  return { type: "answer_counter", accept: accepted !== null && combatTotals(accepted).winning };
}

function fleeTools(state: State, botId: string, canFlipToWin: boolean): Input | null {
  const cards = handCards(me(state, botId));
  const order = canFlipToWin ? [isFleeBonus] : [isAutoFlee, isFleeBonus];
  for (const test of order) {
    const card = cards.find(test);
    if (!card) continue;
    const input: Input = { type: "play_card", cardId: card.id, target: { kind: "player", playerId: botId } };
    if (accepted(state, botId, input)) return input;
  }
  return null;
}

function combatMove(state: State, botId: string, random: Random): Input | null {
  const combat = state.combat;
  if (!combat) return null;
  const pending = combat.help;
  if (pending?.status === "pending" && pending.helperId === botId) return answerHelp(state, botId);
  if (pending?.status === "countered" && combat.fighterId === botId) return answerCounter(state, botId);
  if (combat.passed.includes(botId)) return null;
  const totals = combatTotals(state);
  const combatant = combat.fighterId === botId || combat.helperId === botId;
  if (combatant) {
    if (totals.winning) return { type: "pass" };
    const flip = planFlip(state, botId, "help");
    if (flip) return flip;
    const help = askHelp(state, botId, random);
    if (help) return help;
    const tools = fleeTools(state, botId, false);
    if (tools) return tools;
    return { type: "pass" };
  }
  if (totals.winning && isThreat(state, combat.fighterId)) {
    const hinder = planFlip(state, botId, "hinder");
    if (hinder) return hinder;
  }
  return { type: "pass" };
}

/* ------------------------------ Entry point ------------------------- */

function primaryMove(state: State, botId: string, random: Random): Input | null {
  switch (state.phase) {
    case "setup":
      return management(state, botId) ?? { type: "ready" };
    case "door":
      return management(state, botId) ?? { type: "kick_door" };
    case "trouble":
      return management(state, botId) ?? pickFight(state, botId) ?? { type: "loot" };
    case "charity": {
      const managed = management(state, botId);
      if (managed) return managed;
      const player = me(state, botId);
      const excess = Math.max(0, player.hand.length - handLimitOf(state, botId));
      return { type: "charity", cardIds: lowestValue(player, excess) };
    }
    case "combat":
      return combatMove(state, botId, random);
    case "flee":
      return { type: "roll_flee" };
    case "final":
      return null;
  }
}

function fallbackMoves(state: State, botId: string): Input[] {
  switch (state.phase) {
    case "setup":
      return [{ type: "ready" }];
    case "door":
      return [{ type: "kick_door" }];
    case "trouble":
      return [{ type: "loot" }, { type: "end_turn" }];
    case "charity": {
      const player = me(state, botId);
      const excess = Math.max(0, player.hand.length - handLimitOf(state, botId));
      return [{ type: "charity", cardIds: player.hand.slice(0, excess) }];
    }
    case "combat":
      return [{ type: "pass" }, { type: "answer_help", accept: false }, { type: "answer_counter", accept: false }];
    case "flee":
      return [{ type: "roll_flee" }];
    case "final":
      return [];
  }
}

/* ------------------------------ Trades ------------------------------ */

/** Offers waiting for bot `botId` that it can answer now. */
export function pendingBotTrades(state: State, botId: string): TradeOffer[] {
  if (!state.players[botId]?.isBot || !canTrade(state, botId)) return [];
  return state.trades.filter((t) => t.toId === botId);
}

/** Accept when the value received covers the value given; else refuse. */
export function answerTrade(state: State, botId: string, offer: TradeOffer): Input {
  const refuse: Input = { type: "answer_trade", tradeId: offer.id, accept: false, handCardIds: [] };
  if (tradeProblem(state, offer)) return refuse;
  const bot = me(state, botId);
  const handCardIds = lowestValue(bot, offer.wantHandCount);
  const value = (ids: string[]) => ids.reduce((sum, id) => sum + keepValue(bot, getCard(id)), 0);
  const gain = value(offer.giveIds);
  const cost = value([...offer.wantIds, ...handCardIds]);
  const accept: Input = { type: "answer_trade", tradeId: offer.id, accept: true, handCardIds };
  return gain >= cost && accepted(state, botId, accept) ? accept : refuse;
}

/**
 * Next input for seat `botId`, or null when the seat has nothing to do (not awaited, or game over).
 * Whenever the seat is in `waitingOn(state)`, an input accepted by `applyInput` is returned.
 */
export function decideBotInput(state: State, botId: string, random: Random): Input | null {
  if (!state.players[botId] || state.phase === "final") return null;
  const offer = pendingBotTrades(state, botId)[0];
  if (offer) return answerTrade(state, botId, offer);
  const pendingHelp = state.combat?.help;
  const answering = state.phase === "combat" && pendingHelp?.status === "pending" && pendingHelp.helperId === botId;
  if (!waitingOn(state).includes(botId) && !answering) return null;
  const primary = primaryMove(state, botId, random);
  if (primary && accepted(state, botId, primary)) return primary;
  for (const input of fallbackMoves(state, botId)) {
    if (accepted(state, botId, input)) return input;
  }
  return null;
}
