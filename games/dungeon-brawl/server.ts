import { ABSENT_GRACE_MS, defineGame, graceRemainingMs } from "@party-games/game-sdk";
import type { AbsentTurn, Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { decideBotInput, pendingBotTrades } from "./bot";
import { getCard } from "./cards";
import {
  BOT_DELAY_MS,
  BOT_PASS_MS,
  BOT_QUICK_MS,
  BOT_RESULT_MS,
  FINAL_MS,
  MAX_AUTOMATED_ACTIONS,
} from "./constants";
import { type Ctx, applyInput, createInitialState, handleTimeout, parseInput, waitingOn } from "./rules";
import type { GameEvent, HostView, Input, PlayerView, State } from "./types";
import { buildHostView, buildPlayerView } from "./views";

export type { GameEvent, HostView, Input, PlayerView, State } from "./types";

/** Timers and bookkeeping per game state (kept out of the JSON-friendly state). */
interface Runtime {
  botTimer: Cancel | null;
  finalTimer: Cancel | null;
  /** Wakes the bot timer logic when the grace of a dropped human ends. */
  graceTimer: Cancel | null;
  graceDeadline: number;
  /** When each human dropped (continuous disconnection); removed on return. */
  droppedAt: Map<string, number>;
  /** Humans the autopilot has played for (to tell them when they return). */
  autoPlayed: Set<string>;
  /** Humans who returned after the autopilot played for them and have not played since. */
  notice: Set<string>;
  streakKey: string;
  streak: number;
  /** Pause before the next automated move (depends on what was just played). */
  delay: number;
  finished: boolean;
}

const runtimes = new WeakMap<State, Runtime>();

function runtimeOf(room: Room<State>): Runtime {
  let rt = runtimes.get(room.state);
  if (!rt) {
    rt = {
      botTimer: null,
      finalTimer: null,
      graceTimer: null,
      graceDeadline: 0,
      droppedAt: new Map(),
      autoPlayed: new Set(),
      notice: new Set(),
      streakKey: "",
      streak: 0,
      delay: BOT_DELAY_MS,
      finished: false,
    };
    runtimes.set(room.state, rt);
  }
  return rt;
}

function ctxOf(room: Room<State>): Ctx {
  return { now: room.now(), random: () => room.random() };
}

function emitAll(room: Room<State>, events: GameEvent[]): void {
  for (const event of events) room.emit(event);
}

/**
 * Bots play automatically; a human only after being disconnected for `ABSENT_GRACE_MS` in a row
 * (a brief network drop must not cost them their turn). Connected humans always get all the time they want.
 */
function isAutomated(room: Room<State>, id: string): boolean {
  const seat = room.state.players[id];
  if (!seat) return false;
  if (seat.isBot) return true;
  if (room.getPlayer(id)?.connected) return false;
  const since = runtimeOf(room).droppedAt.get(id);
  return since === undefined || room.now() - since >= ABSENT_GRACE_MS;
}

/** Awaited humans who are disconnected but still inside the grace period. */
function graceWaiting(room: Room<State>): string[] {
  return waitingOn(room.state).filter((id) => {
    const seat = room.state.players[id];
    return seat && !seat.isBot && !room.getPlayer(id)?.connected && !isAutomated(room, id);
  });
}

/** The awaited absent human the TV should mention (still in grace first, then already automated). */
function absentTurn(room: Room<State>): AbsentTurn | null {
  const rt = runtimeOf(room);
  const waiting = waitingOn(room.state).filter((id) => {
    const seat = room.state.players[id];
    return seat && !seat.isBot && !room.getPlayer(id)?.connected;
  });
  const id = waiting.find((w) => !isAutomated(room, w)) ?? waiting[0];
  if (!id) return null;
  const since = rt.droppedAt.get(id);
  return {
    playerId: id,
    name: room.state.players[id]?.name ?? "Jogador",
    inMs: since === undefined ? 0 : graceRemainingMs(since, room.now()),
  };
}

function autopilotIds(room: Room<State>): Set<string> {
  const ids = new Set<string>();
  for (const id of room.state.order) {
    if (!room.state.players[id]?.isBot && isAutomated(room, id)) ids.add(id);
  }
  return ids;
}

function finalScores(room: Room<State>): Record<string, number> {
  const scores: Record<string, number> = {};
  // The dead score 0 (decided by the user); the living score their level.
  for (const p of room.players) {
    const seat = room.state.players[p.id];
    scores[p.id] = seat && !seat.dead ? seat.level : 0;
  }
  return scores;
}

function cancelTimers(rt: Runtime): void {
  rt.botTimer?.();
  rt.finalTimer?.();
  rt.graceTimer?.();
  rt.botTimer = rt.finalTimer = rt.graceTimer = null;
}

function endRoom(room: Room<State>): void {
  const rt = runtimeOf(room);
  if (rt.finished) return;
  rt.finished = true;
  cancelTimers(rt);
  room.endGame(finalScores(room));
}

/** How long the table should look at the result of a move before the next automated one. */
function pauseAfter(before: State["phase"], state: State, input: Input): number {
  const combatEnded = (before === "combat" || before === "flee") && state.combat === null && state.lastCombat !== null;
  if (combatEnded) return BOT_RESULT_MS;
  if (input.type === "pass" || input.type === "answer_trade") return BOT_PASS_MS;
  if (input.type === "equip" || input.type === "unequip" || input.type === "sell") return BOT_QUICK_MS;
  if (input.type === "play_card") {
    const kind = getCard(input.cardId).kind;
    if (kind === "class" || kind === "race" || kind === "level_up") return BOT_QUICK_MS;
  }
  return BOT_DELAY_MS;
}

/** Applies one input (human or automated) and sets the pace for what comes next. */
function play(room: Room<State>, actorId: string, input: Input): boolean {
  const state = room.state;
  const before = state.phase;
  const result = applyInput(state, actorId, input, ctxOf(room));
  if (!result.ok) return false;
  const rt = runtimeOf(room);
  rt.delay = pauseAfter(before, state, input);
  if (isAutomated(room, actorId) && !state.players[actorId]?.isBot) rt.autoPlayed.add(actorId);
  emitAll(room, result.events);
  return true;
}

/** Seats the bot timer should act for: awaited automated seats, then bots with a trade offer to answer. */
function automatedTurns(room: Room<State>): string[] {
  const state = room.state;
  const traders = state.order.filter((id) => pendingBotTrades(state, id).length > 0);
  const waiting = waitingOn(state).filter((id) => isAutomated(room, id));
  return [...new Set([...traders, ...waiting])];
}

/** Re-checks everything when the grace of the next dropped human on turn ends (reconnecting cancels it). */
function rearmGrace(room: Room<State>, rt: Runtime): void {
  const dropped = graceWaiting(room)
    .map((id) => rt.droppedAt.get(id))
    .filter((t): t is number => t !== undefined);
  if (dropped.length === 0) {
    rt.graceTimer?.();
    rt.graceTimer = null;
    return;
  }
  const deadline = Math.min(...dropped) + ABSENT_GRACE_MS;
  if (rt.graceTimer && rt.graceDeadline === deadline) return;
  rt.graceTimer?.();
  rt.graceDeadline = deadline;
  rt.graceTimer = room.schedule(Math.max(0, deadline - room.now()), () => {
    rt.graceTimer = null;
    reschedule(room);
  });
}

/** Re-arms the bot timer and the final-screen timer after any state change. */
function reschedule(room: Room<State>): void {
  const rt = runtimeOf(room);
  if (rt.finished) return;
  const state = room.state;
  if (state.phase === "final") {
    rt.botTimer?.();
    rt.botTimer = null;
    if (!rt.finalTimer) {
      rt.finalTimer = room.schedule(FINAL_MS, () => endRoom(room));
      room.announceEnd(FINAL_MS);
    }
    return;
  }
  rearmGrace(room, rt);
  if (!rt.botTimer && automatedTurns(room).length > 0) {
    rt.botTimer = room.schedule(rt.delay, () => {
      rt.botTimer = null;
      botStep(room);
    });
  }
}

/** One action for the first automated seat that is awaited. */
function botStep(room: Room<State>): void {
  const rt = runtimeOf(room);
  const state = room.state;
  if (rt.finished || state.phase === "final") return;
  const key = `${state.turn}:${state.phase}`;
  rt.streak = key === rt.streakKey ? rt.streak + 1 : 1;
  rt.streakKey = key;
  if (rt.streak > MAX_AUTOMATED_ACTIONS) {
    // Safety net against a bot loop: let the engine's default action move the game on.
    emitAll(room, handleTimeout(state, ctxOf(room)));
    rt.streak = 0;
    reschedule(room);
    return;
  }
  for (const id of automatedTurns(room)) {
    const input = decideBotInput(state, id, () => room.random());
    if (!input) continue;
    if (!play(room, id, input)) continue;
    reschedule(room);
    return;
  }
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "dungeon-brawl",
  name: "Masmorra do Rolê",
  description:
    "Jogo de cartas de masmorra com humor brasileiro: chute a porta, enfrente monstros, peça ajuda, passe a perna nos amigos e chegue primeiro ao nível 10. Bots completam a mesa.",
  minPlayers: 1,
  maxPlayers: 6,
  hasTutorial: true,
  category: "classic",

  createState: (players: readonly GamePlayer[], random: () => number) =>
    createInitialState(
      players.map((p) => ({ id: p.id, name: p.name })),
      { now: 0, random },
    ),
  parseInput,

  onStart(room) {
    const rt = runtimeOf(room);
    for (const p of room.players) if (!p.isBot && !p.connected) rt.droppedAt.set(p.id, room.now());
    reschedule(room);
  },

  onPlayerJoin(room, player) {
    const rt = runtimeOf(room);
    rt.droppedAt.delete(player.id);
    if (rt.autoPlayed.delete(player.id)) rt.notice.add(player.id);
    reschedule(room);
  },

  onPlayerLeave(room, player, reason) {
    const rt = runtimeOf(room);
    if (reason === "left") {
      rt.droppedAt.delete(player.id);
      rt.autoPlayed.delete(player.id);
      rt.notice.delete(player.id);
      if (room.players.length === 0) {
        endRoom(room);
        return;
      }
    } else if (!player.isBot && !rt.droppedAt.has(player.id)) {
      rt.droppedAt.set(player.id, room.now());
    }
    reschedule(room);
  },

  onInput(room, player, input) {
    runtimeOf(room).notice.delete(player.id);
    if (!play(room, player.id, input)) return;
    reschedule(room);
  },

  getHostView(room): HostView {
    return buildHostView(room.state, room.now(), autopilotIds(room), absentTurn(room));
  },

  getPlayerView(room, player): PlayerView {
    return buildPlayerView(
      room.state,
      player.id,
      room.now(),
      autopilotIds(room),
      absentTurn(room),
      runtimeOf(room).notice.has(player.id),
    );
  },
});
