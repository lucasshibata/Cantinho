/**
 * Rules engine of "Masmorra do Rolê". Pure functions over `State`; time and randomness come from `Ctx`.
 *
 * Assumptions (decided, keep in sync with the tests):
 *  1. Setup: every seat may equip and play class/race (no selling), then "ready". All ready (or timeout) -> turn 1.
 *  2. Death is final for this match: the dead are out (no turns, no cards, no passing, 0 points) until the
 *     next game. Their turn is skipped. One living seat left -> it wins at once. No living human left ->
 *     the game ends and the highest-level living seat wins (tie = no winner). See `checkEliminations`.
 *  3. Door: monster -> combat; curse -> hits the active player and is discarded; anything else -> hand. Then "trouble".
 *  4. Trouble: fight a monster from hand, loot (face-down dungeon card) or end the turn. Skipped after any combat.
 *  5. Charity: limit 5 (6 with hand_limit_6). Cards go to the lowest-level OTHER players (round-robin on ties);
 *     if the active player is (co-)lowest they are discarded.
 *  6. Decks reshuffle their discard when empty. Dungeon deck dry on a needed draw -> game ends (highest living level wins).
 *  7. Management (equip/unequip/sell/class/race) only out of combat: own turn in door/trouble/charity, anyone in setup.
 *     Selling is not allowed in setup. level_up works in any phase but final (own level, never to 10).
 *  8. Equipping something that conflicts returns the conflicting items to the hand (oldest first).
 *  9. Combat window: any seated player plays modifiers, wandering monsters, potions and curses; each card clears
 *     `passed` and resets the deadline. All seats passed -> resolve. A pending help request is declined on resolve.
 * 10. Wandering monster: `play_card` with the MONSTER card id while holding a wandering card (both consumed).
 * 11. Potions: target a player = players' side, target a monster = monsters' side (no target = players' side).
 *     `auto_flee` only by the fighter or the accepted helper.
 * 12. Dead players are skipped from pending flee rolls once they die; dead players cannot be helpers or curse targets.
 * 13. `charity` timeout gives away the lowest-gold cards (non items count as 0 gold).
 * 14. Winning at level 10 skips the treasure draw. Cards played in the flee phase do not touch deadlines.
 * 15. There are NO timers: the game always waits for the players (deadline stays null). Asking for help only clears `passed`.
 * 16. Charity: the excess never goes below 0 (equipping or selling during charity may remove it; [] is then valid).
 *     When the excess reaches 0 the turn passes on its own (settle).
 * 17. Auto-pass (settle, after every accepted input): in the combat window every seat except the fighter that has
 *     no card playable in combat (modifier, wandering, potion, curse) passes automatically. The fighter always
 *     decides ("Encerrar turno" on the phone).
 * 18. Piggy bank: any amount of items/potions can be sold; the gold goes to `savings` and every 1000 becomes a level
 *     at once (up to MAX_BUY_LEVEL); the rest stays saved. Savings are kept on death.
 * 19. Help counter: the asked helper may answer "I help for N" (N > offer, N <= combat treasures); the fighter then
 *     accepts (helper joins with that share) or refuses (help cancelled, may ask again). Dropped on resolve.
 * 20. Trades: secret (no log, not in the host view). Allowed out of combat/flee, between living players, in any phase
 *     but final. Offer = own cards (hand or equipped) for the other's equipped items and/or N hand cards of their
 *     choice. One pending offer per pair (a new one replaces it). Accepting re-checks ownership; everything
 *     received goes to the hand. Bots answer by value.
 * 21. Wandering: the wandering card and the monster card both offer the action; the input is always
 *     `play_card` with the MONSTER id (assumption 10).
 */
import { DUNGEON_CARDS, TREASURE_CARDS, getCard } from "./cards";
import {
  BOT_NAMES,
  FLEE_TARGET,
  HAND_LIMIT,
  MAX_BUY_LEVEL,
  MIN_SEATS,
  SELL_GOLD_PER_LEVEL,
  START_DUNGEON_CARDS,
  START_TREASURE_CARDS,
  WIN_LEVEL,
} from "./constants";
import {
  type Ctx,
  applyCurse,
  applyEffects,
  discardCard,
  drawCard,
  drawToHand,
  pushLog,
  setLevel,
  shuffle,
} from "./effects";
import { canUseItem, enforceEquipment, equipConflicts, hasAbility, itemOf, meetsRequirement } from "./equipment";
import type {
  Card,
  CardAction,
  CombatMonster,
  CombatOutcome,
  CombatState,
  GameEvent,
  Input,
  MonsterCard,
  PlayTarget,
  PlayerState,
  State,
  TradeOffer,
} from "./types";

export * from "./constants";
export type { Ctx } from "./effects";

export type ApplyResult = { ok: true; events: GameEvent[] } | { ok: false; reason: string };

const ok = (events: GameEvent[] = []): ApplyResult => ({ ok: true, events });
const fail = (reason: string): ApplyResult => ({ ok: false, reason });

/* ------------------------------ Setup ------------------------------- */

function emptyPlayer(id: string, name: string, isBot: boolean): PlayerState {
  return {
    id,
    name,
    isBot,
    level: 1,
    hand: [],
    equipped: [],
    classId: null,
    raceId: null,
    dead: false,
    curseShieldUsedTurn: null,
    savings: 0,
    stats: { monstersKilled: 0, cursesCast: 0, itemsSold: 0, deaths: 0, timesHelped: 0 },
  };
}

export function createInitialState(
  humans: { id: string; name: string }[],
  ctx: Ctx,
  options: { minSeats?: number } = {},
): State {
  const minSeats = options.minSeats ?? MIN_SEATS;
  const seats = humans.map((h) => emptyPlayer(h.id, h.name, false));
  for (let n = 1; seats.length < minSeats; n++) {
    const name = BOT_NAMES[(n - 1) % BOT_NAMES.length] ?? `Bot ${n}`;
    seats.push(emptyPlayer(`bot-${n}`, name, true));
  }
  const players: Record<string, PlayerState> = {};
  for (const seat of seats) players[seat.id] = seat;
  const order = shuffle(
    seats.map((s) => s.id),
    ctx.random,
  );
  const state: State = {
    phase: "setup",
    order,
    players,
    activeId: order[0] as string,
    turn: 1,
    dungeonDeck: shuffle(
      DUNGEON_CARDS.map((c) => c.id),
      ctx.random,
    ),
    dungeonDiscard: [],
    treasureDeck: shuffle(
      TREASURE_CARDS.map((c) => c.id),
      ctx.random,
    ),
    treasureDiscard: [],
    doorCardId: null,
    combat: null,
    ready: [],
    lastCombat: null,
    log: [],
    nextLogId: 1,
    trades: [],
    nextTradeId: 1,
    notices: {},
    winnerId: null,
  };
  for (const id of order) {
    const player = players[id] as PlayerState;
    drawToHand(state, player, "dungeon", START_DUNGEON_CARDS, ctx);
    drawToHand(state, player, "treasure", START_TREASURE_CARDS, ctx);
  }
  pushLog(state, "A masmorra abriu o portão. Prepare-se!", "info");
  return state;
}

/* ------------------------------ Helpers ----------------------------- */

function active(state: State): PlayerState {
  return state.players[state.activeId] as PlayerState;
}

function handLimit(player: PlayerState): number {
  return hasAbility(player, "hand_limit_6") ? HAND_LIMIT + 1 : HAND_LIMIT;
}

export function handLimitOf(state: State, playerId: string): number {
  const player = state.players[playerId];
  return player ? handLimit(player) : HAND_LIMIT;
}

function removeFromHand(player: PlayerState, cardId: string): void {
  const index = player.hand.indexOf(cardId);
  if (index >= 0) player.hand.splice(index, 1);
}

export function playerPower(state: State, playerId: string): number {
  const player = state.players[playerId];
  if (!player) return 0;
  let total = player.level + (hasAbility(player, "power_bonus") ? 1 : 0);
  for (const id of player.equipped) {
    const item = itemOf(id);
    if (!item) continue;
    total += item.bonus;
    if (item.bonusFor && meetsRequirement(player, item.bonusFor.for)) total += item.bonusFor.value;
  }
  return total;
}

function monsterPowerOf(state: State, combat: CombatState, monster: CombatMonster): number {
  const card = getCard(monster.cardId) as MonsterCard;
  let power = card.level;
  for (const id of monster.modifierIds) {
    const mod = getCard(id);
    if (mod.kind === "modifier") power += mod.value;
  }
  const against = card.trait?.bonusAgainst;
  if (against) {
    const fighter = state.players[combat.fighterId];
    const helper = combat.helperId ? state.players[combat.helperId] : undefined;
    if (
      (fighter && meetsRequirement(fighter, against.against)) ||
      (helper && meetsRequirement(helper, against.against))
    ) {
      power += against.value;
    }
  }
  return power;
}

export function combatTotals(state: State): {
  playerPower: number;
  monsterPower: number;
  monsterPowers: number[];
  winning: boolean;
} {
  const combat = state.combat;
  if (!combat) return { playerPower: 0, monsterPower: 0, monsterPowers: [], winning: false };
  const monsterPowers = combat.monsters.map((m) => monsterPowerOf(state, combat, m));
  const players =
    playerPower(state, combat.fighterId) +
    (combat.helperId ? playerPower(state, combat.helperId) : 0) +
    combat.playerBonus;
  const monsters = monsterPowers.reduce((a, b) => a + b, 0) + combat.monsterBonus;
  const fighter = state.players[combat.fighterId];
  const helper = combat.helperId ? state.players[combat.helperId] : undefined;
  const tie = (fighter && hasAbility(fighter, "wins_ties")) || (helper && hasAbility(helper, "wins_ties"));
  return {
    playerPower: players,
    monsterPower: monsters,
    monsterPowers,
    winning: players > monsters || (players === monsters && Boolean(tie)),
  };
}

/** Treasures the monsters of this combat give (before the solo bonus). */
export function combatTreasures(combat: CombatState): number {
  let total = 0;
  for (const m of combat.monsters) {
    const card = getCard(m.cardId) as MonsterCard;
    let n = card.treasures;
    for (const id of m.modifierIds) {
      const mod = getCard(id);
      if (mod.kind === "modifier") n += mod.treasureDelta;
    }
    total += Math.max(0, n);
  }
  return total;
}

/* ------------------------------ Permissions ------------------------- */

/** Equip / unequip / class / race: setup (anyone) or own turn out of combat. */
export function canManage(state: State, playerId: string): boolean {
  if (!state.players[playerId]) return false;
  if (state.phase === "setup") return true;
  return (
    playerId === state.activeId &&
    (state.phase === "door" || state.phase === "trouble" || state.phase === "charity")
  );
}

export function canSell(state: State, playerId: string): boolean {
  const player = state.players[playerId];
  return (
    player !== undefined &&
    state.phase !== "setup" &&
    canManage(state, playerId) &&
    player.level < MAX_BUY_LEVEL
  );
}

function canCurse(state: State): boolean {
  return state.phase !== "setup" && state.phase !== "final";
}

function isCombatant(state: State, playerId: string): boolean {
  const c = state.combat;
  return c !== null && (c.fighterId === playerId || c.helperId === playerId);
}

/** Seats still in the match (the dead are out until the next game, assumption 2). */
export function livingIds(state: State): string[] {
  return state.order.filter((id) => !(state.players[id] as PlayerState).dead);
}

function allPassed(state: State): boolean {
  const passed = state.combat?.passed ?? [];
  return livingIds(state).every((id) => passed.includes(id));
}

function wanderingInHand(player: PlayerState): string | undefined {
  return player.hand.find((id) => getCard(id).kind === "wandering");
}

/** What `card` (in `player`'s hand) can do right now. Mirrors applyInput's checks. */
export function cardActions(state: State, player: PlayerState, card: Card): CardAction[] {
  if (state.phase === "final") return [];
  const actions: CardAction[] = [];
  const inCombat = state.phase === "combat" && state.combat !== null;
  switch (card.kind) {
    case "item":
      if (canManage(state, player.id) && canUseItem(player, card)) actions.push("equip");
      if (canSell(state, player.id)) actions.push("sell");
      break;
    case "potion": {
      const auto = card.effects.some((e) => e.type === "auto_flee");
      if (inCombat && (!auto || isCombatant(state, player.id))) actions.push("use_potion");
      if (canSell(state, player.id)) actions.push("sell");
      break;
    }
    case "class":
    case "race":
      if (canManage(state, player.id)) actions.push("play");
      break;
    case "level_up":
      if (player.level < MAX_BUY_LEVEL) actions.push("play");
      break;
    case "modifier":
      if (inCombat) actions.push("modifier");
      break;
    case "monster":
      if (state.phase === "trouble" && state.activeId === player.id) actions.push("fight");
      if (inCombat && wanderingInHand(player)) actions.push("wandering");
      break;
    case "curse":
      if (canCurse(state) && Object.values(state.players).some((p) => !p.dead)) actions.push("curse");
      break;
    case "wandering":
      if (inCombat && player.hand.some((id) => getCard(id).kind === "monster")) actions.push("wandering");
      break;
  }
  return actions;
}

/* ------------------------------ Turn flow --------------------------- */

function finishGame(state: State, winnerId: string | null): GameEvent[] {
  state.phase = "final";
  state.winnerId = winnerId;
  state.combat = null;
  const name = winnerId ? (state.players[winnerId]?.name ?? "?") : null;
  pushLog(state, name ? `${name} venceu a masmorra!` : "A masmorra acabou sem vencedor.", "info");
  return [{ type: "game_over", winnerId }];
}

/** Highest level among the living wins; ties (or nobody alive) = no winner. */
function endByHighestLevel(state: State): GameEvent[] {
  const living = livingIds(state);
  if (living.length === 0) return finishGame(state, null);
  const levelOf = (id: string) => (state.players[id] as PlayerState).level;
  const top = Math.max(...living.map(levelOf));
  const leaders = living.filter((id) => levelOf(id) === top);
  return finishGame(state, leaders.length === 1 ? (leaders[0] as string) : null);
}

/** Dungeon deck ran dry: highest living level wins; ties = no winner. */
function endByExhaustion(state: State): GameEvent[] {
  return endByHighestLevel(state);
}

/**
 * After a death (assumption 2): one living seat left wins; no living human left ends the game
 * (highest living level wins). Returns null when the match goes on.
 */
export function checkEliminations(state: State): GameEvent[] | null {
  if (state.phase === "final") return null;
  const living = livingIds(state);
  if (living.length <= 1) {
    const survivor = living[0] ?? null;
    if (survivor) pushLog(state, `${state.players[survivor]?.name ?? "?"} é o último de pé!`, "death");
    return finishGame(state, survivor);
  }
  if (!living.some((id) => !(state.players[id] as PlayerState).isBot)) {
    pushLog(state, "Não sobrou nenhuma pessoa viva na masmorra.", "death");
    return endByHighestLevel(state);
  }
  return null;
}

function beginTurn(state: State): void {
  const player = active(state);
  state.doorCardId = null;
  state.combat = null;
  state.phase = "door";
  pushLog(state, `Vez de ${player.name}.`, "turn");
}

function startGame(state: State, _ctx: Ctx): void {
  state.ready = [...state.order];
  state.activeId = state.order[0] as string;
  state.turn = 1;
  beginTurn(state);
}

function nextTurn(state: State, _ctx: Ctx): void {
  const index = state.order.indexOf(state.activeId);
  // The dead are skipped (assumption 2); `checkEliminations` guarantees two or more are alive.
  for (let step = 1; step <= state.order.length; step++) {
    const id = state.order[(index + step) % state.order.length] as string;
    if (!(state.players[id] as PlayerState).dead) {
      state.activeId = id;
      break;
    }
  }
  state.turn++;
  beginTurn(state);
}

/** Ends the active player's actions: charity if the hand is too big, else the next turn. */
function afterTurn(state: State, ctx: Ctx): void {
  const player = active(state);
  state.combat = null;
  if (player.hand.length <= handLimit(player)) {
    nextTurn(state, ctx);
    return;
  }
  state.phase = "charity";
  pushLog(state, `${player.name} tem cartas demais e precisa fazer caridade.`, "turn");
}

/** Who gets the active player's charity cards: the lowest-level others; [] when they are discarded. */
export function charityRecipients(state: State): string[] {
  const player = active(state);
  const others = livingIds(state)
    .filter((id) => id !== player.id)
    .map((id) => state.players[id] as PlayerState);
  if (others.length === 0) return [];
  const minOther = Math.min(...others.map((p) => p.level));
  if (player.level <= minOther) return [];
  return others.filter((p) => p.level === minOther).map((p) => p.id);
}

function applyCharity(state: State, cardIds: string[], ctx: Ctx): void {
  const player = active(state);
  for (const id of cardIds) removeFromHand(player, id);
  const recipientIds = charityRecipients(state);
  if (recipientIds.length === 0) {
    for (const id of cardIds) discardCard(state, id);
    pushLog(state, `${player.name} descartou ${cardIds.length} carta(s) por caridade.`, "turn");
  } else {
    const recipients = recipientIds.map((id) => state.players[id] as PlayerState);
    cardIds.forEach((id, i) => (recipients[i % recipients.length] as PlayerState).hand.push(id));
    pushLog(
      state,
      `${player.name} doou ${cardIds.length} carta(s) para ${recipients.map((p) => p.name).join(" e ")}.`,
      "turn",
    );
  }
  nextTurn(state, ctx);
}

/* ------------------------------ Combat ------------------------------ */

function startCombat(state: State, fighterId: string, monsterIds: string[]): void {
  state.lastCombat = null;
  state.combat = {
    fighterId,
    helperId: null,
    help: null,
    monsters: monsterIds.map((cardId) => ({ cardId, modifierIds: [] })),
    playerBonus: 0,
    monsterBonus: 0,
    fleeBonus: 0,
    escaped: false,
    passed: [],
    pendingFlee: [],
    fleeRolls: [],
  };
  state.phase = "combat";
}

function touchWindow(state: State): void {
  if (state.phase !== "combat" || !state.combat) return;
  state.combat.passed = [];
}

/** Remembers how the combat ended so the TV can keep showing it after the cards are gone. */
function recordCombat(state: State, outcome: CombatOutcome, levels = 0, treasures = 0): void {
  const combat = state.combat;
  if (!combat) return;
  const totals = combatTotals(state);
  state.lastCombat = {
    fighterId: combat.fighterId,
    helperId: combat.helperId,
    monsterIds: combat.monsters.map((m) => m.cardId),
    modifierIds: combat.monsters.flatMap((m) => m.modifierIds),
    outcome,
    levels,
    treasures,
    playerPower: totals.playerPower,
    monsterPower: totals.monsterPower,
  };
}

function discardCombatCards(state: State): void {
  const combat = state.combat;
  if (!combat) return;
  for (const m of combat.monsters) {
    discardCard(state, m.cardId);
    for (const id of m.modifierIds) discardCard(state, id);
  }
}

function endCombatEscaped(state: State, ctx: Ctx): void {
  recordCombat(state, "escaped");
  discardCombatCards(state);
  pushLog(state, "O grupo fugiu da briga sem rolar dado nenhum. Covardia estratégica!", "combat");
  afterTurn(state, ctx);
}

function resolveCombat(state: State, ctx: Ctx): GameEvent[] {
  const combat = state.combat;
  if (!combat) return [];
  if (combat.help && combat.help.status !== "accepted") {
    combat.help = null;
    pushLog(state, "O pedido de ajuda ficou no vácuo.", "help");
  }
  const totals = combatTotals(state);
  const fighter = state.players[combat.fighterId] as PlayerState;
  const helper = combat.helperId ? (state.players[combat.helperId] as PlayerState) : null;
  if (!totals.winning) {
    pushLog(
      state,
      `${fighter.name} perdeu a briga (${totals.playerPower} x ${totals.monsterPower}) e precisa fugir!`,
      "combat",
    );
    const queue: CombatState["pendingFlee"] = [];
    for (const who of [fighter, helper]) {
      if (!who) continue;
      combat.monsters.forEach((_, monsterIndex) => queue.push({ playerId: who.id, monsterIndex }));
    }
    combat.pendingFlee = queue;
    combat.passed = [];
    state.phase = "flee";
    return [];
  }
  const events: GameEvent[] = [];
  const levels = combat.monsters.reduce((sum, m) => sum + (getCard(m.cardId) as MonsterCard).levels, 0);
  const treasureCount = combatTreasures(combat) + (!helper && hasAbility(fighter, "extra_treasure_solo") ? 1 : 0);
  const share = combat.help?.status === "accepted" ? combat.help.share : 0;
  fighter.stats.monstersKilled += combat.monsters.length;
  if (helper) helper.stats.timesHelped++;
  const names = combat.monsters.map((m) => getCard(m.cardId).name).join(" e ");
  pushLog(state, `${fighter.name} derrotou ${names}!`, "combat");
  recordCombat(state, "won", levels, treasureCount);
  discardCombatCards(state);
  state.combat = null;
  events.push({ type: "combat_won", playerId: fighter.id, levels });
  setLevel(state, fighter, fighter.level + levels, events);
  if (fighter.level >= WIN_LEVEL) {
    events.push(...finishGame(state, fighter.id));
    return events;
  }
  const drawn: string[] = [];
  for (let i = 0; i < treasureCount; i++) {
    const id = drawCard(state, "treasure", ctx);
    if (id === null) break;
    drawn.push(id);
  }
  const helperCount = helper ? Math.min(share, drawn.length) : 0;
  const split = drawn.length - helperCount;
  fighter.hand.push(...drawn.slice(0, split));
  if (helper) helper.hand.push(...drawn.slice(split));
  if (drawn.length > 0) {
    const extra = helperCount ? `, ${helperCount} para ${helper?.name ?? ""}` : "";
    pushLog(state, `${fighter.name} saqueou ${drawn.length} tesouro(s)${extra}.`, "item");
  }
  afterTurn(state, ctx);
  return events;
}

function rollFlee(state: State, ctx: Ctx): GameEvent[] {
  const combat = state.combat;
  const entry = combat?.pendingFlee[0];
  if (!combat || !entry) return [];
  combat.pendingFlee.shift();
  const player = state.players[entry.playerId] as PlayerState;
  const monsterRef = combat.monsters[entry.monsterIndex] as CombatMonster;
  const monster = getCard(monsterRef.cardId) as MonsterCard;
  const die = 1 + Math.floor(ctx.random() * 6);
  const bonus = (hasAbility(player, "flee_bonus") ? 1 : 0) + combat.fleeBonus + (monster.trait?.fleeModifier ?? 0);
  const limit = monster.trait?.ignoresUpToLevel;
  const ignored = limit !== undefined && player.level <= limit;
  const success = ignored || die + bonus >= FLEE_TARGET;
  combat.fleeRolls.push({ playerId: player.id, monsterCardId: monster.id, die, bonus, success });
  const events: GameEvent[] = [{ type: "flee_roll", playerId: player.id, die, success }];
  if (success) {
    pushLog(state, `${player.name} tirou ${die} e escapou de ${monster.name}.`, "combat");
  } else {
    pushLog(state, `${player.name} tirou ${die} e ${monster.name} o pegou!`, "combat");
    events.push(...applyEffects(state, player.id, monster.badStuff, ctx));
    if (player.dead) {
      combat.pendingFlee = combat.pendingFlee.filter((e) => e.playerId !== player.id);
      const ended = checkEliminations(state);
      if (ended) return [...events, ...ended];
    }
  }
  if (combat.pendingFlee.length === 0) {
    recordCombat(state, combat.fleeRolls.some((roll) => !roll.success) ? "caught" : "fled");
    discardCombatCards(state);
    afterTurn(state, ctx);
  }
  return events;
}

/* ------------------------------ Door / trouble ---------------------- */

function kickDoor(state: State, ctx: Ctx): GameEvent[] {
  const player = active(state);
  const id = drawCard(state, "dungeon", ctx);
  if (id === null) return endByExhaustion(state);
  const card = getCard(id);
  state.doorCardId = id;
  state.lastCombat = null;
  const events: GameEvent[] = [{ type: "door_opened", playerId: player.id, cardId: id, faceUp: true }];
  if (card.kind === "monster") {
    pushLog(state, `${player.name} chutou a porta e deu de cara com ${card.name}!`, "door");
    startCombat(state, player.id, [id]);
    return events;
  }
  if (card.kind === "curse") {
    pushLog(state, `${player.name} chutou a porta e caiu em "${card.name}"!`, "door");
    events.push(...applyCurse(state, player.id, id, ctx));
    discardCard(state, id);
  } else {
    pushLog(state, `${player.name} chutou a porta e achou ${card.name}.`, "door");
    player.hand.push(id);
  }
  state.phase = "trouble";
  return events;
}

function loot(state: State, ctx: Ctx): GameEvent[] {
  const player = active(state);
  const id = drawCard(state, "dungeon", ctx);
  if (id === null) return endByExhaustion(state);
  player.hand.push(id);
  pushLog(state, `${player.name} foi fuçar a masmorra e pegou uma carta.`, "door");
  afterTurn(state, ctx);
  return [{ type: "door_opened", playerId: player.id, cardId: id, faceUp: false }];
}

/* ------------------------------ Input handlers ---------------------- */

function validTarget(state: State, target: PlayTarget): boolean {
  if (target.kind === "player") return Boolean(state.players[target.playerId]);
  return target.index >= 0 && target.index < (state.combat?.monsters.length ?? 0);
}

function handleEquip(state: State, actor: PlayerState, cardId: string): ApplyResult {
  if (!canManage(state, actor.id)) return fail("Agora não dá para equipar.");
  const item = actor.hand.includes(cardId) ? itemOf(cardId) : null;
  if (!item) return fail("Essa carta não é um item da sua mão.");
  if (!canUseItem(actor, item)) return fail("Você não pode usar esse item.");
  const returned = equipConflicts(actor, item);
  actor.equipped = actor.equipped.filter((id) => !returned.includes(id));
  actor.hand.push(...returned);
  removeFromHand(actor, cardId);
  actor.equipped.push(cardId);
  pushLog(state, `${actor.name} equipou ${item.name}.`, "item");
  return ok([{ type: "card_played", playerId: actor.id, cardId }]);
}

function handleSell(state: State, actor: PlayerState, cardIds: string[]): ApplyResult {
  if (!canSell(state, actor.id)) {
    return fail(actor.level >= MAX_BUY_LEVEL ? "Nível 9: o último nível só se ganha na briga." : "Agora não dá para vender.");
  }
  if (cardIds.length === 0 || new Set(cardIds).size !== cardIds.length) return fail("Seleção inválida.");
  let total = 0;
  for (const id of cardIds) {
    if (!actor.hand.includes(id) && !actor.equipped.includes(id)) return fail("Carta que você não tem.");
    const card = getCard(id);
    if (card.kind !== "item" && card.kind !== "potion") return fail("Só itens e poções valem ouro.");
    total += card.gold;
  }
  if (hasAbility(actor, "sell_bonus")) total = Math.floor(total * 1.5);
  actor.savings += total;
  const levels = Math.min(Math.floor(actor.savings / SELL_GOLD_PER_LEVEL), MAX_BUY_LEVEL - actor.level);
  actor.savings -= levels * SELL_GOLD_PER_LEVEL;
  for (const id of cardIds) {
    removeFromHand(actor, id);
    actor.equipped = actor.equipped.filter((other) => other !== id);
    discardCard(state, id);
  }
  actor.stats.itemsSold += cardIds.length;
  const events: GameEvent[] = [];
  pushLog(state, `${actor.name} vendeu ${cardIds.length} carta(s) por ${total} de ouro.`, "item");
  setLevel(state, actor, actor.level + levels, events);
  return ok(events);
}

function handlePlayCard(
  state: State,
  actor: PlayerState,
  cardId: string,
  target: PlayTarget | undefined,
  ctx: Ctx,
): ApplyResult {
  if (!actor.hand.includes(cardId)) return fail("Você não tem essa carta.");
  const card = getCard(cardId);
  const events: GameEvent[] = [{ type: "card_played", playerId: actor.id, cardId }];
  if (target && !validTarget(state, target)) return fail("Alvo inválido.");
  switch (card.kind) {
    case "class":
    case "race": {
      if (!canManage(state, actor.id)) return fail("Agora não dá para jogar essa carta.");
      const key = card.kind === "class" ? "classId" : "raceId";
      const old = actor[key];
      removeFromHand(actor, cardId);
      if (old) discardCard(state, old);
      actor[key] = cardId;
      enforceEquipment(actor);
      pushLog(state, `${actor.name} agora é ${card.name}.`, "item");
      return ok(events);
    }
    case "level_up": {
      if (actor.level >= MAX_BUY_LEVEL) return fail("Nível 10 só vence na briga.");
      removeFromHand(actor, cardId);
      discardCard(state, cardId);
      setLevel(state, actor, actor.level + 1, events);
      touchWindow(state);
      return ok(events);
    }
    case "modifier": {
      if (state.phase !== "combat" || !state.combat) return fail("Só durante uma briga.");
      if (target && target.kind !== "monster") return fail("Escolha um monstro.");
      const monster = state.combat.monsters[target?.kind === "monster" ? target.index : 0];
      if (!monster) return fail("Escolha um monstro.");
      removeFromHand(actor, cardId);
      monster.modifierIds.push(cardId);
      pushLog(state, `${actor.name} jogou "${card.name}" em ${getCard(monster.cardId).name}.`, "combat");
      touchWindow(state);
      return ok(events);
    }
    case "monster": {
      const wandering = wanderingInHand(actor);
      if (state.phase !== "combat" || !state.combat || !wandering) {
        return fail("Precisa de uma carta Andarilha e de uma briga.");
      }
      removeFromHand(actor, cardId);
      removeFromHand(actor, wandering);
      discardCard(state, wandering);
      state.combat.monsters.push({ cardId, modifierIds: [] });
      pushLog(state, `${actor.name} soltou ${card.name} na briga!`, "combat");
      touchWindow(state);
      return ok(events);
    }
    case "potion": {
      const combat = state.combat;
      if (state.phase !== "combat" || !combat) return fail("Só durante uma briga.");
      if (card.effects.some((e) => e.type === "auto_flee") && !isCombatant(state, actor.id)) {
        return fail("Só quem está na briga pode fugir.");
      }
      removeFromHand(actor, cardId);
      discardCard(state, cardId);
      const side = target?.kind === "monster" ? "monsters" : "players";
      events.push(...applyEffects(state, actor.id, card.effects, ctx, { side }));
      pushLog(state, `${actor.name} usou ${card.name}.`, "combat");
      if (combat.escaped) endCombatEscaped(state, ctx);
      else touchWindow(state);
      return ok(events);
    }
    case "curse": {
      if (!canCurse(state)) return fail("Agora não dá para amaldiçoar.");
      if (target?.kind !== "player") return fail("Escolha um jogador.");
      const victim = state.players[target.playerId] as PlayerState;
      if (victim.dead) return fail("Esse jogador já está morto.");
      removeFromHand(actor, cardId);
      actor.stats.cursesCast++;
      pushLog(state, `${actor.name} lançou uma maldição em ${victim.name}.`, "curse");
      events.push(...applyCurse(state, victim.id, cardId, ctx));
      discardCard(state, cardId);
      touchWindow(state);
      return ok(events);
    }
    default:
      return fail("Essa carta não se joga assim.");
  }
}

function handleAskHelp(state: State, actor: PlayerState, helperId: string, share: number): ApplyResult {
  const combat = state.combat;
  if (state.phase !== "combat" || !combat) return fail("Só durante uma briga.");
  if (combat.fighterId !== actor.id) return fail("Só quem luta pede ajuda.");
  if (combat.help) return fail("Você já pediu ajuda.");
  const helper = state.players[helperId];
  if (!helper || helperId === actor.id || helper.dead) return fail("Ajudante inválido.");
  if (share < 0 || share > combatTreasures(combat)) return fail("Parte do tesouro inválida.");
  combat.help = { helperId, share, status: "pending" };
  pushLog(state, `${actor.name} pediu ajuda a ${helper.name} (${share} tesouro(s)).`, "help");
  return ok();
}

function handleAnswerHelp(state: State, actor: PlayerState, accept: boolean): ApplyResult {
  const combat = state.combat;
  if (state.phase !== "combat" || !combat?.help || combat.help.status !== "pending") {
    return fail("Não há pedido de ajuda.");
  }
  if (combat.help.helperId !== actor.id) return fail("O pedido não é para você.");
  if (accept) {
    combat.help.status = "accepted";
    combat.helperId = actor.id;
    touchWindow(state);
    pushLog(state, `${actor.name} topou ajudar na briga.`, "help");
  } else {
    combat.help = null;
    pushLog(state, `${actor.name} recusou ajudar.`, "help");
  }
  return ok();
}

function handleCounterHelp(state: State, actor: PlayerState, share: number): ApplyResult {
  const combat = state.combat;
  if (state.phase !== "combat" || !combat?.help || combat.help.status !== "pending") {
    return fail("Não há pedido de ajuda.");
  }
  if (combat.help.helperId !== actor.id) return fail("O pedido não é para você.");
  if (share <= combat.help.share || share > combatTreasures(combat)) return fail("Peça mais do que a oferta, até o total de tesouros.");
  combat.help.share = share;
  combat.help.status = "countered";
  pushLog(state, `${actor.name} topa ajudar por ${share} tesouro(s).`, "help");
  return ok();
}

function handleAnswerCounter(state: State, actor: PlayerState, accept: boolean): ApplyResult {
  const combat = state.combat;
  if (state.phase !== "combat" || !combat?.help || combat.help.status !== "countered") {
    return fail("Não há contraproposta.");
  }
  if (combat.fighterId !== actor.id) return fail("Só quem luta responde.");
  const helper = state.players[combat.help.helperId] as PlayerState;
  if (accept) {
    combat.help.status = "accepted";
    combat.helperId = helper.id;
    touchWindow(state);
    pushLog(state, `${actor.name} aceitou: ${helper.name} entra na briga.`, "help");
  } else {
    combat.help = null;
    pushLog(state, `${actor.name} achou caro demais e dispensou ${helper.name}.`, "help");
  }
  return ok();
}

/* ------------------------------ Trades (secret) --------------------- */

export function canTrade(state: State, playerId: string): boolean {
  const player = state.players[playerId];
  return player !== undefined && !player.dead && state.phase !== "combat" && state.phase !== "flee" && state.phase !== "final";
}

function owns(player: PlayerState, cardId: string): boolean {
  return player.hand.includes(cardId) || player.equipped.includes(cardId);
}

/** Why `offer` cannot be accepted right now (pt-BR), or null. */
export function tradeProblem(state: State, offer: TradeOffer): string | null {
  const from = state.players[offer.fromId];
  const to = state.players[offer.toId];
  if (!from || !to) return "Um dos jogadores saiu.";
  if (!canTrade(state, from.id) || !canTrade(state, to.id)) return "Só dá para trocar fora da briga.";
  if (!offer.giveIds.every((id) => owns(from, id))) return `${from.name} não tem mais o que ofereceu.`;
  if (!offer.wantIds.every((id) => to.equipped.includes(id))) return "Um item pedido não está mais equipado.";
  if (to.hand.length < offer.wantHandCount) return "Não há cartas suficientes na mão.";
  return null;
}

function notify(state: State, playerId: string, text: string): void {
  state.notices[playerId] = { id: state.nextTradeId++, text };
}

function takeCard(player: PlayerState, cardId: string): void {
  removeFromHand(player, cardId);
  player.equipped = player.equipped.filter((id) => id !== cardId);
}

function handleProposeTrade(
  state: State,
  actor: PlayerState,
  input: Extract<Input, { type: "propose_trade" }>,
): ApplyResult {
  if (!canTrade(state, actor.id)) return fail("Só dá para trocar fora da briga.");
  const to = state.players[input.toId];
  if (!to || to.id === actor.id || to.dead) return fail("Jogador inválido para troca.");
  const unique = (ids: string[]) => new Set(ids).size === ids.length;
  if (!unique(input.giveIds) || !unique(input.wantIds)) return fail("Seleção inválida.");
  if (!input.giveIds.every((id) => owns(actor, id))) return fail("Você não tem essa carta.");
  if (!input.wantIds.every((id) => to.equipped.includes(id))) return fail("Só dá para pedir itens equipados.");
  if (input.wantHandCount > to.hand.length) return fail(`${to.name} não tem tantas cartas na mão.`);
  if (input.giveIds.length === 0 && input.wantIds.length === 0 && input.wantHandCount === 0) {
    return fail("A proposta está vazia.");
  }
  state.trades = state.trades.filter((t) => !(t.fromId === actor.id && t.toId === to.id));
  state.trades.push({
    id: state.nextTradeId++,
    fromId: actor.id,
    toId: to.id,
    giveIds: [...input.giveIds],
    wantIds: [...input.wantIds],
    wantHandCount: input.wantHandCount,
  });
  return ok();
}

function handleAnswerTrade(
  state: State,
  actor: PlayerState,
  input: Extract<Input, { type: "answer_trade" }>,
): ApplyResult {
  const offer = state.trades.find((t) => t.id === input.tradeId);
  if (!offer || offer.toId !== actor.id) return fail("Proposta não encontrada.");
  const from = state.players[offer.fromId] as PlayerState;
  if (!input.accept) {
    state.trades = state.trades.filter((t) => t.id !== offer.id);
    notify(state, from.id, `${actor.name} recusou sua troca.`);
    return ok();
  }
  const problem = tradeProblem(state, offer);
  if (problem) return fail(problem);
  const chosen = input.handCardIds;
  if (
    chosen.length !== offer.wantHandCount ||
    new Set(chosen).size !== chosen.length ||
    !chosen.every((id) => actor.hand.includes(id))
  ) {
    return fail(`Escolha exatamente ${offer.wantHandCount} carta(s) da sua mão.`);
  }
  for (const id of offer.giveIds) {
    takeCard(from, id);
    actor.hand.push(id);
  }
  for (const id of [...offer.wantIds, ...chosen]) {
    takeCard(actor, id);
    from.hand.push(id);
  }
  enforceEquipment(from);
  enforceEquipment(actor);
  state.trades = state.trades.filter((t) => t.id !== offer.id);
  notify(state, from.id, `${actor.name} aceitou sua troca. As cartas estão na sua mão.`);
  return ok();
}

function handleCancelTrade(state: State, actor: PlayerState, tradeId: number): ApplyResult {
  const offer = state.trades.find((t) => t.id === tradeId);
  if (!offer || offer.fromId !== actor.id) return fail("Proposta não encontrada.");
  state.trades = state.trades.filter((t) => t.id !== tradeId);
  return ok();
}

/* ------------------------------ Settle ------------------------------ */

const COMBAT_ACTIONS: ReadonlySet<CardAction> = new Set(["modifier", "wandering", "use_potion", "curse"]);

/** True when `player` holds a card that can be played in the current combat window. */
export function hasCombatPlay(state: State, player: PlayerState): boolean {
  return player.hand.some((id) => cardActions(state, player, getCard(id)).some((a) => COMBAT_ACTIONS.has(a)));
}

/**
 * Automatic steps after every accepted input: auto-pass seats with nothing to play in combat (17) and
 * end a charity that is no longer needed (16).
 */
function settle(state: State, ctx: Ctx): GameEvent[] {
  if (state.phase === "combat" && state.combat) {
    const combat = state.combat;
    for (const id of livingIds(state)) {
      if (id === combat.fighterId || combat.passed.includes(id)) continue;
      if (!hasCombatPlay(state, state.players[id] as PlayerState)) combat.passed.push(id);
    }
    return allPassed(state) ? resolveCombat(state, ctx) : [];
  }
  if (state.phase === "charity") {
    const player = active(state);
    if (player.hand.length <= handLimit(player)) nextTurn(state, ctx);
  }
  return [];
}

export function applyInput(state: State, actorId: string, input: Input, ctx: Ctx): ApplyResult {
  const result = applyInputCore(state, actorId, input, ctx);
  if (!result.ok) return result;
  return ok([...result.events, ...settle(state, ctx)]);
}

function applyInputCore(state: State, actorId: string, input: Input, ctx: Ctx): ApplyResult {
  const actor = state.players[actorId];
  if (!actor) return fail("Você não está na partida.");
  if (state.phase === "final") return fail("A partida acabou.");
  if (actor.dead) return fail("Você morreu: está fora até a próxima partida.");
  const isActive = state.activeId === actorId;
  switch (input.type) {
    case "ready": {
      if (state.phase !== "setup") return fail("Fora da preparação.");
      if (state.ready.includes(actorId)) return fail("Você já está pronto.");
      state.ready.push(actorId);
      if (state.order.every((id) => state.ready.includes(id))) startGame(state, ctx);
      return ok();
    }
    case "kick_door":
      if (state.phase !== "door" || !isActive) return fail("Não é a hora de chutar a porta.");
      return ok(kickDoor(state, ctx));
    case "look_for_trouble": {
      if (state.phase !== "trouble" || !isActive) return fail("Agora não dá para procurar encrenca.");
      const card = actor.hand.includes(input.cardId) ? getCard(input.cardId) : null;
      if (card?.kind !== "monster") return fail("Escolha um monstro da mão.");
      removeFromHand(actor, input.cardId);
      pushLog(state, `${actor.name} foi procurar encrenca com ${card.name}.`, "combat");
      startCombat(state, actor.id, [input.cardId]);
      return ok();
    }
    case "loot":
      if (state.phase !== "trouble" || !isActive) return fail("Agora não dá para saquear.");
      return ok(loot(state, ctx));
    case "end_turn":
      if (state.phase !== "trouble" || !isActive) return fail("Agora não dá para encerrar a vez.");
      afterTurn(state, ctx);
      return ok();
    case "equip":
      return handleEquip(state, actor, input.cardId);
    case "unequip": {
      if (!canManage(state, actorId)) return fail("Agora não dá para desequipar.");
      if (!actor.equipped.includes(input.cardId)) return fail("Item não equipado.");
      actor.equipped = actor.equipped.filter((id) => id !== input.cardId);
      actor.hand.push(input.cardId);
      return ok();
    }
    case "sell":
      return handleSell(state, actor, input.cardIds);
    case "play_card":
      return handlePlayCard(state, actor, input.cardId, input.target, ctx);
    case "pass": {
      const combat = state.combat;
      if (state.phase !== "combat" || !combat) return fail("Não há briga.");
      if (combat.passed.includes(actorId)) return fail("Você já passou.");
      combat.passed.push(actorId);
      return ok(allPassed(state) ? resolveCombat(state, ctx) : []);
    }
    case "ask_help":
      return handleAskHelp(state, actor, input.helperId, input.share);
    case "answer_help":
      return handleAnswerHelp(state, actor, input.accept);
    case "counter_help":
      return handleCounterHelp(state, actor, input.share);
    case "answer_counter":
      return handleAnswerCounter(state, actor, input.accept);
    case "propose_trade":
      return handleProposeTrade(state, actor, input);
    case "answer_trade":
      return handleAnswerTrade(state, actor, input);
    case "cancel_trade":
      return handleCancelTrade(state, actor, input.tradeId);
    case "roll_flee":
      if (state.phase !== "flee" || state.combat?.pendingFlee[0]?.playerId !== actorId) {
        return fail("Não é a sua vez de rolar.");
      }
      return ok(rollFlee(state, ctx));
    case "charity": {
      if (state.phase !== "charity" || !isActive) return fail("Sem caridade agora.");
      const excess = Math.max(0, actor.hand.length - handLimit(actor));
      const ids = input.cardIds;
      if (ids.length !== excess || new Set(ids).size !== ids.length || !ids.every((id) => actor.hand.includes(id))) {
        return fail(`Escolha exatamente ${excess} carta(s) da mão.`);
      }
      applyCharity(state, ids, ctx);
      return ok();
    }
  }
}

/* ------------------------------ Timeouts / waiting ------------------ */

export function waitingOn(state: State): string[] {
  switch (state.phase) {
    case "setup":
      return state.order.filter((id) => !state.ready.includes(id));
    case "door":
    case "trouble":
    case "charity":
      return [state.activeId];
    case "combat": {
      const combat = state.combat;
      if (!combat) return [];
      const ids = livingIds(state).filter((id) => !combat.passed.includes(id));
      if (combat.help?.status === "pending" && !ids.includes(combat.help.helperId)) ids.push(combat.help.helperId);
      if (combat.help?.status === "countered" && !ids.includes(combat.fighterId)) ids.push(combat.fighterId);
      return ids;
    }
    case "flee": {
      const next = state.combat?.pendingFlee[0];
      return next ? [next.playerId] : [];
    }
    case "final":
      return [];
  }
}

function goldOf(id: string): number {
  const card = getCard(id);
  return card.kind === "item" || card.kind === "potion" ? card.gold : 0;
}

/** Default action for whatever is awaited when the deadline passes. */
export function handleTimeout(state: State, ctx: Ctx): GameEvent[] {
  switch (state.phase) {
    case "setup":
      startGame(state, ctx);
      return [];
    case "door":
      return kickDoor(state, ctx);
    case "combat":
      return resolveCombat(state, ctx);
    case "flee":
      return rollFlee(state, ctx);
    case "trouble":
      return loot(state, ctx);
    case "charity": {
      const player = active(state);
      const excess = Math.max(0, player.hand.length - handLimit(player));
      const cheapest = player.hand
        .map((id, index) => ({ id, index, gold: goldOf(id) }))
        .sort((a, b) => a.gold - b.gold || a.index - b.index)
        .slice(0, excess)
        .map((entry) => entry.id);
      applyCharity(state, cheapest, ctx);
      return [];
    }
    case "final":
      return [];
  }
}

/* ------------------------------ parseInput -------------------------- */

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= 64 ? value : null;
}

function int(value: unknown, min: number, max: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null;
}

function strList(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 20) return null;
  const result: string[] = [];
  for (const item of value) {
    const s = str(item);
    if (s === null) return null;
    result.push(s);
  }
  return result;
}

function parseTarget(value: unknown): PlayTarget | null | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "object" || value === null) return null;
  const t = value as { kind?: unknown; playerId?: unknown; index?: unknown };
  if (t.kind === "player") {
    const playerId = str(t.playerId);
    return playerId === null ? null : { kind: "player", playerId };
  }
  if (t.kind === "monster") {
    const index = int(t.index, 0, 19);
    return index === null ? null : { kind: "monster", index };
  }
  return null;
}

export function parseInput(raw: unknown): Input | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  switch (r.type) {
    case "ready":
    case "kick_door":
    case "loot":
    case "pass":
    case "roll_flee":
    case "end_turn":
      return { type: r.type };
    case "look_for_trouble":
    case "equip":
    case "unequip": {
      const cardId = str(r.cardId);
      return cardId === null ? null : { type: r.type, cardId };
    }
    case "sell":
    case "charity": {
      const cardIds = strList(r.cardIds);
      return cardIds === null ? null : { type: r.type, cardIds };
    }
    case "play_card": {
      const cardId = str(r.cardId);
      const target = parseTarget(r.target);
      if (cardId === null || target === null) return null;
      return target ? { type: "play_card", cardId, target } : { type: "play_card", cardId };
    }
    case "ask_help": {
      const helperId = str(r.helperId);
      const share = int(r.share, 0, 99);
      return helperId === null || share === null ? null : { type: "ask_help", helperId, share };
    }
    case "answer_help":
    case "answer_counter":
      return typeof r.accept === "boolean" ? { type: r.type, accept: r.accept } : null;
    case "counter_help": {
      const share = int(r.share, 1, 99);
      return share === null ? null : { type: "counter_help", share };
    }
    case "propose_trade": {
      const toId = str(r.toId);
      const giveIds = strList(r.giveIds);
      const wantIds = strList(r.wantIds);
      const wantHandCount = int(r.wantHandCount, 0, 20);
      if (toId === null || giveIds === null || wantIds === null || wantHandCount === null) return null;
      return { type: "propose_trade", toId, giveIds, wantIds, wantHandCount };
    }
    case "answer_trade": {
      const tradeId = int(r.tradeId, 1, 1_000_000);
      const handCardIds = r.handCardIds === undefined ? [] : strList(r.handCardIds);
      if (tradeId === null || typeof r.accept !== "boolean" || handCardIds === null) return null;
      return { type: "answer_trade", tradeId, accept: r.accept, handCardIds };
    }
    case "cancel_trade": {
      const tradeId = int(r.tradeId, 1, 1_000_000);
      return tradeId === null ? null : { type: "cancel_trade", tradeId };
    }
    default:
      return null;
  }
}
