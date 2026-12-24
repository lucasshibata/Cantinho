import { ABSENT_GRACE_MS, defineGame, graceRemainingMs } from "@party-games/game-sdk";
import type { AbsentTurn, Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { AUTOPILOT_STEP_MS, FINAL_MS, ROUND_RESULT_MS } from "./constants";
import {
  applyInput,
  createInitialState,
  finalScores,
  parseInput,
  removeSeat,
  startRound,
  syncWaiting,
  type Ctx,
} from "./rules";
import { activeSeatIds } from "./scoring";
import { buildHostView, buildPlayerView } from "./views";
import type { GameEvent, HostView, Input, Phase, PlayerView, State } from "./types";

export type {
  Card,
  CardKind,
  Direction,
  GameEvent,
  HostView,
  Input,
  MatchOptions,
  MatchStats,
  Phase,
  PlayOption,
  PlayRecord,
  PlayerView,
  RoundResult,
  RoundScoreLine,
  SeatInfo,
  State,
  TurnStep,
} from "./types";

interface Timer {
  phase: Phase;
  endsAt: number;
  cancel: Cancel;
}

/** Pending phase timer per game state (kept out of the JSON-friendly state). */
const timers = new WeakMap<State, Timer>();

function emitAll(room: Room<State>, events: readonly GameEvent[]): void {
  for (const event of events) room.emit(event);
}

function isHuman(room: Room<State>, id: string): boolean {
  const p = room.getPlayer(id);
  return p !== undefined && !p.isBot;
}

/** The VIP configures; without a connected VIP, the first connected (then any) human. */
function configurerId(room: Room<State>): string | null {
  const seated = activeSeatIds(room.state);
  const humans = room.players.filter((p) => !p.isBot && seated.includes(p.id));
  return (
    humans.find((p) => p.isVip && p.connected) ??
    humans.find((p) => p.connected) ??
    humans[0]
  )?.id ?? null;
}

function makeCtx(room: Room<State>): Ctx {
  return {
    now: room.now(),
    random: () => room.random(),
    connected: (id) => {
      const p = room.getPlayer(id);
      return p ? p.isBot || p.connected : false;
    },
    isHuman: (id) => isHuman(room, id),
    configurerId: configurerId(room),
  };
}

function scores(room: Room<State>): Record<string, number> {
  return finalScores(
    room.state,
    room.players.map((p) => p.id),
  );
}

function clearTimer(state: State): void {
  timers.get(state)?.cancel();
  timers.delete(state);
}

interface AutoTimer {
  key: string;
  cancel: Cancel;
}

/** Pending autopilot timer per game state. */
const autoTimers = new WeakMap<State, AutoTimer>();

/** The dropped human whose turn it is (the table is waiting for them), if any. */
function absentOnTurn(room: Room<State>): string | null {
  const state = room.state;
  if (state.phase !== "playing" || state.waitingSince === null) return null;
  const player = room.getPlayer(state.turnId);
  return player && !player.isBot && !player.connected ? player.id : null;
}

/** Who the table waits on (or is played for by the autopilot), with the grace time left. */
function absentTurn(room: Room<State>): AbsentTurn | null {
  const state = room.state;
  const id = absentOnTurn(room);
  if (!id || state.waitingSince === null) return null;
  return {
    playerId: id,
    name: room.getPlayer(id)?.name ?? "Jogador",
    inMs: state.autopilotIds.includes(id) ? 0 : graceRemainingMs(state.waitingSince, room.now()),
  };
}

/** Next input of the bot brain for a dropped human, with a safe fallback. */
function autopilotInput(room: Room<State>, id: string): Input | null {
  const state = room.state;
  const plan = decideBot(state, id, () => room.random());
  if (plan) return plan.input;
  if (state.turnStep === "refill") return { type: "end_turn" };
  return { type: "take_pile" };
}

/** Plays one step of the turn of a dropped human with the bot brain. */
function playForAbsent(room: Room<State>, id: string): void {
  const state = room.state;
  if (!state.autopilotIds.includes(id)) state.autopilotIds.push(id);
  const input = autopilotInput(room, id);
  const result = input ? applyInput(state, id, input, makeCtx(room)) : null;
  if (result?.ok) emitAll(room, result.events);
  reconcile(room);
}

/**
 * While a dropped human is on turn: wait `ABSENT_GRACE_MS` (counted from when the wait began),
 * then play each step for them every `AUTOPILOT_STEP_MS` until they come back.
 */
function reconcileAutopilot(room: Room<State>): void {
  const state = room.state;
  const id = absentOnTurn(room);
  const key = id ? `${state.round}:${id}:${state.waitingSince}:${state.turnStep}` : null;
  const current = autoTimers.get(state);
  if (current && current.key === key) return;
  current?.cancel();
  autoTimers.delete(state);
  if (!id || key === null || state.waitingSince === null) return;
  const delay = state.autopilotIds.includes(id)
    ? AUTOPILOT_STEP_MS
    : graceRemainingMs(state.waitingSince, room.now(), ABSENT_GRACE_MS);
  const cancel = room.schedule(delay, () => {
    autoTimers.delete(state);
    if (absentOnTurn(room) === id) playForAbsent(room, id);
    else reconcile(room);
  });
  autoTimers.set(state, { key, cancel });
}

/** Keeps the timers matching the situation: next round, scoreboard, and the autopilot. */
function reconcile(room: Room<State>): void {
  reconcilePhase(room);
  reconcileAutopilot(room);
}

/** Phase timer: next round in `round_end`, scoreboard in `final`. */
function reconcilePhase(room: Room<State>): void {
  const state = room.state;
  const current = timers.get(state);
  if (current && current.phase === state.phase) return;
  clearTimer(state);
  if (state.phase === "round_end") {
    const cancel = room.schedule(ROUND_RESULT_MS, () => {
      timers.delete(state);
      if (state.phase !== "round_end") return;
      emitAll(room, startRound(state, makeCtx(room)));
      reconcile(room);
    });
    timers.set(state, { phase: "round_end", endsAt: room.now() + ROUND_RESULT_MS, cancel });
  } else if (state.phase === "final") {
    const cancel = room.schedule(FINAL_MS, () => {
      timers.delete(state);
      room.endGame(scores(room));
    });
    timers.set(state, { phase: "final", endsAt: room.now() + FINAL_MS, cancel });
    room.announceEnd(FINAL_MS);
  }
}

function nextRoundInMs(room: Room<State>): number | null {
  const timer = timers.get(room.state);
  return timer && timer.phase === "round_end" ? Math.max(0, timer.endsAt - room.now()) : null;
}

function run(room: Room<State>, playerId: string, input: Input): void {
  // Any input shows the player is back and playing: the "autopilot played for you" notice goes away.
  room.state.autopilotNoticeIds = room.state.autopilotNoticeIds.filter((id) => id !== playerId);
  const result = applyInput(room.state, playerId, input, makeCtx(room));
  if (!result.ok) {
    room.emit({ type: "rejected", playerId, message: result.error } satisfies GameEvent);
    return;
  }
  emitAll(room, result.events);
  reconcile(room);
}

/** Nobody human left to play: closes the game with the points so far. */
function endIfNoHumans(room: Room<State>): boolean {
  const state = room.state;
  if (state.phase === "final" && timers.has(state)) return false;
  const humans = activeSeatIds(state).filter((id) => isHuman(room, id));
  if (humans.length > 0) return false;
  clearTimer(state);
  room.endGame(scores(room));
  return true;
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "dobradinha",
  name: "Dobradinha",
  description:
    "Jogue igual ou maior; igualou, dobra! Quem pega a pilha leva cartas que contam contra.",
  minPlayers: 2,
  maxPlayers: 6,
  hasTutorial: true,
  category: "classic",
  soloPlayers: 4,

  createState: (players, random) => createInitialState(players, random),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    // Only bots at the table (tests): nobody can press "start", so it begins by itself.
    if (room.state.phase === "setup" && activeSeatIds(room.state).every((id) => !isHuman(room, id))) {
      emitAll(room, startRound(room.state, makeCtx(room)));
    }
    reconcile(room);
  },

  onPlayerJoin(room, player: GamePlayer) {
    // Reconnected: same seat, same hand. Stop waiting (and the autopilot) if it was their turn.
    if (player.isBot) return;
    const state = room.state;
    state.droppedAt = Object.fromEntries(Object.entries(state.droppedAt).filter(([k]) => k !== player.id));
    if (state.autopilotIds.includes(player.id) && !state.autopilotNoticeIds.includes(player.id)) {
      state.autopilotNoticeIds.push(player.id);
    }
    state.autopilotIds = state.autopilotIds.filter((id) => id !== player.id);
    syncWaiting(state, makeCtx(room));
    reconcile(room);
  },

  onPlayerLeave(room, player: GamePlayer, reason) {
    const state = room.state;
    if (reason === "left") {
      emitAll(room, removeSeat(state, player.id, makeCtx(room)));
      if (!endIfNoHumans(room)) reconcile(room);
      return;
    }
    if (!player.isBot && state.droppedAt[player.id] === undefined) state.droppedAt[player.id] = room.now();
    syncWaiting(state, makeCtx(room));
    reconcile(room);
  },

  onInput(room, player, input) {
    run(room, player.id, input);
  },

  getHostView: (room) =>
    buildHostView(room.state, { now: room.now(), nextRoundInMs: nextRoundInMs(room), absent: absentTurn(room) }),

  getPlayerView: (room, player) =>
    buildPlayerView(room.state, player, {
      now: room.now(),
      nextRoundInMs: nextRoundInMs(room),
      absent: absentTurn(room),
      configurerId: configurerId(room),
    }),
});
