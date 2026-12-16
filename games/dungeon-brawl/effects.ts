import { getCard } from "./cards";
import { LOG_LIMIT, MAX_BUY_LEVEL, WIN_LEVEL } from "./constants";
import { enforceEquipment, hasAbility, itemOf } from "./equipment";
import type { DeckId, Effect, GameEvent, LogEntry, PlayerState, Slot, State } from "./types";

export interface Ctx {
  now: number;
  random: () => number;
}

export { abilitiesOf, hasAbility, meetsRequirement } from "./equipment";

export type EffectOptions = {
  /** Which side a `combat_bonus` goes to (potions). Default: the players' side. */
  side?: "players" | "monsters";
};

/* ------------------------------ Basics ------------------------------ */

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const a = result[i] as T;
    result[i] = result[j] as T;
    result[j] = a;
  }
  return result;
}

export function pushLog(state: State, text: string, kind: LogEntry["kind"]): void {
  state.log.push({ id: state.nextLogId++, text, kind });
  if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
}

/** Draws one card, reshuffling the discard when the deck is empty. Null when both are empty. */
export function drawCard(state: State, deck: DeckId, ctx: Ctx): string | null {
  if (deck === "dungeon") {
    if (state.dungeonDeck.length === 0 && state.dungeonDiscard.length > 0) {
      state.dungeonDeck = shuffle(state.dungeonDiscard, ctx.random);
      state.dungeonDiscard = [];
    }
    return state.dungeonDeck.pop() ?? null;
  }
  if (state.treasureDeck.length === 0 && state.treasureDiscard.length > 0) {
    state.treasureDeck = shuffle(state.treasureDiscard, ctx.random);
    state.treasureDiscard = [];
  }
  return state.treasureDeck.pop() ?? null;
}

/** Draws up to `count` cards into the player's hand; returns the ids drawn. */
export function drawToHand(state: State, player: PlayerState, deck: DeckId, count: number, ctx: Ctx): string[] {
  const drawn: string[] = [];
  for (let i = 0; i < count; i++) {
    const id = drawCard(state, deck, ctx);
    if (id === null) break;
    drawn.push(id);
  }
  player.hand.push(...drawn);
  return drawn;
}

export function discardCard(state: State, cardId: string): void {
  if (getCard(cardId).deck === "dungeon") state.dungeonDiscard.push(cardId);
  else state.treasureDiscard.push(cardId);
}

export function setLevel(state: State, player: PlayerState, level: number, events: GameEvent[]): void {
  const next = Math.max(1, Math.min(WIN_LEVEL, level));
  if (next === player.level) return;
  const gained = next > player.level;
  player.level = next;
  events.push({ type: "level_changed", playerId: player.id, level: next });
  pushLog(state, `${player.name} ${gained ? "subiu" : "caiu"} para o nível ${next}.`, "level");
}

/* ------------------------------ Death ------------------------------- */

export function killPlayer(state: State, victimId: string, ctx: Ctx): GameEvent[] {
  const victim = state.players[victimId];
  if (!victim || victim.dead) return [];
  const pool = [...victim.hand, ...victim.equipped];
  victim.hand = [];
  victim.equipped = [];
  victim.dead = true;
  victim.stats.deaths++;
  // Out until the next game: pending secret trades with them are void.
  state.trades = state.trades.filter((t) => t.fromId !== victimId && t.toId !== victimId);
  const heirs = state.order
    .map((id, seat) => ({ player: state.players[id], seat }))
    .filter((entry) => entry.player && entry.player.id !== victimId && !entry.player.dead)
    .sort((a, b) => (b.player as PlayerState).level - (a.player as PlayerState).level || a.seat - b.seat);
  for (const { player } of heirs) {
    if (pool.length === 0) break;
    const index = Math.floor(ctx.random() * pool.length);
    const [card] = pool.splice(index, 1);
    if (card !== undefined) (player as PlayerState).hand.push(card);
  }
  for (const card of pool) discardCard(state, card);
  pushLog(state, `${victim.name} morreu e deixou tudo para trás. Que cena.`, "death");
  return [{ type: "death", playerId: victimId }];
}

/* ------------------------------ Effects ----------------------------- */

function loseItems(
  state: State,
  player: PlayerState,
  which: "best" | "random" | "all",
  slot: Slot | undefined,
  ctx: Ctx,
): void {
  const candidates = player.equipped.filter((id) => {
    const item = itemOf(id);
    return item !== null && (slot === undefined || item.slot === slot);
  });
  if (candidates.length === 0) return;
  let lost: string[];
  if (which === "all") lost = candidates;
  else if (which === "random") lost = [candidates[Math.floor(ctx.random() * candidates.length)] as string];
  else {
    let best = candidates[0] as string;
    for (const id of candidates) {
      if ((itemOf(id)?.bonus ?? 0) > (itemOf(best)?.bonus ?? 0)) best = id;
    }
    lost = [best];
  }
  player.equipped = player.equipped.filter((id) => !lost.includes(id));
  for (const id of lost) {
    discardCard(state, id);
    pushLog(state, `${player.name} perdeu ${getCard(id).name}.`, "item");
  }
}

function loseClassOrRace(state: State, player: PlayerState, which: "class" | "race"): void {
  const id = which === "class" ? player.classId : player.raceId;
  if (!id) return;
  if (which === "class") player.classId = null;
  else player.raceId = null;
  discardCard(state, id);
  pushLog(state, `${player.name} perdeu ${getCard(id).name}.`, "item");
  enforceEquipment(player);
}

function discardFromHand(state: State, player: PlayerState, count: number | "all", ctx: Ctx): void {
  const total = count === "all" ? player.hand.length : Math.min(count, player.hand.length);
  for (let i = 0; i < total; i++) {
    const index = Math.floor(ctx.random() * player.hand.length);
    const [card] = player.hand.splice(index, 1);
    if (card !== undefined) discardCard(state, card);
  }
  if (total > 0) pushLog(state, `${player.name} descartou ${total} carta(s) da mão.`, "item");
}

export function applyEffects(
  state: State,
  playerId: string,
  effects: readonly Effect[],
  ctx: Ctx,
  options: EffectOptions = {},
): GameEvent[] {
  const player = state.players[playerId];
  if (!player) return [];
  const events: GameEvent[] = [];
  for (const effect of effects) {
    switch (effect.type) {
      case "lose_levels":
        setLevel(state, player, player.level - effect.value, events);
        break;
      case "gain_levels":
        if (player.level < MAX_BUY_LEVEL) {
          setLevel(state, player, Math.min(MAX_BUY_LEVEL, player.level + effect.value), events);
        }
        break;
      case "lose_item":
        loseItems(state, player, effect.which, effect.slot, ctx);
        break;
      case "lose_class":
        loseClassOrRace(state, player, "class");
        break;
      case "lose_race":
        loseClassOrRace(state, player, "race");
        break;
      case "discard_hand":
        discardFromHand(state, player, effect.count, ctx);
        break;
      case "draw":
        drawToHand(state, player, effect.deck, effect.count, ctx);
        break;
      case "death":
        events.push(...killPlayer(state, playerId, ctx));
        break;
      case "combat_bonus":
        if (state.combat) {
          if (options.side === "monsters") state.combat.monsterBonus += effect.value;
          else state.combat.playerBonus += effect.value;
        }
        break;
      case "flee_bonus":
        if (state.combat) state.combat.fleeBonus += effect.value;
        break;
      case "auto_flee":
        if (state.combat) state.combat.escaped = true;
        break;
    }
  }
  return events;
}

/** Applies a curse's effects to `targetId`, honouring `cancel_first_curse`. The caller discards the card. */
export function applyCurse(state: State, targetId: string, curseId: string, ctx: Ctx): GameEvent[] {
  const target = state.players[targetId];
  const card = getCard(curseId);
  if (!target || card.kind !== "curse") return [];
  if (hasAbility(target, "cancel_first_curse") && target.curseShieldUsedTurn !== state.turn) {
    target.curseShieldUsedTurn = state.turn;
    pushLog(state, `${target.name} ignorou a maldição "${card.name}" com a cara de paisagem.`, "curse");
    return [];
  }
  pushLog(state, `${target.name} foi atingido por "${card.name}".`, "curse");
  return applyEffects(state, targetId, card.effects, ctx);
}
