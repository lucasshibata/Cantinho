import { defineGame } from "@party-games/game-sdk";
import type { AbsentTurn, Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { decideBot, chooseBotMove } from "./bot";
import { AUTOPILOT_AFTER_MS, AUTOPILOT_MOVE_MS, FINAL_MS, MAX_SEATS, MIN_SEATS, SOLO_SEATS } from "./constants";
import {
  advanceFromTiling,
  applyInput,
  createInitialState,
  finalScores,
  parseInput,
  removeSeat,
  startRound,
  tilingMs,
  type Ctx,
} from "./rules";
import { activeSeatIds } from "./scoring";
import { buildHostView, buildPlayerView, type ViewOptions } from "./views";
import type { GameEvent, HostView, Input, PlayerView, State } from "./types";

export type {
  Board,
  Color,
  EndBonusLine,
  Focus,
  GameEvent,
  HostView,
  Input,
  Move,
  Phase,
  PickOption,
  PlayerView,
  SeatView,
  Source,
  State,
  Target,
  TargetPreview,
  TilingReport,
} from "./types";

interface Timer {
  /** What the timer is for; a new key replaces it. */
  key: string;
  endsAt: number;
  cancel: Cancel;
}

/** Pending timer per game state (kept out of the JSON-friendly state). */
const timers = new WeakMap<State, Timer>();

function emitAll(room: Room<State>, events: readonly GameEvent[]): void {
  for (const event of events) room.emit(event);
}

function isHuman(room: Room<State>, id: string): boolean {
  const p = room.getPlayer(id);
  return p !== undefined && !p.isBot;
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

function set(room: Room<State>, key: string, ms: number, fire: () => void): void {
  const state = room.state;
  const cancel = room.schedule(ms, () => {
    timers.delete(state);
    fire();
  });
  timers.set(state, { key, endsAt: room.now() + ms, cancel });
}

/** The disconnected human whose turn it is, if any. */
function absentOnTurn(room: Room<State>): string | null {
  const state = room.state;
  if (state.phase !== "playing") return null;
  const player = room.getPlayer(state.turnId);
  return player && !player.isBot && !player.connected ? player.id : null;
}

/** Plays the turn of an absent human with the bot brain. */
function playForAbsent(room: Room<State>, playerId: string): void {
  const state = room.state;
  if (!state.autopilotIds.includes(playerId)) state.autopilotIds.push(playerId);
  const move = chooseBotMove(state, playerId, () => room.random());
  if (move) {
    const result = applyInput(state, playerId, { type: "take", ...move }, makeCtx(room));
    if (result.ok) emitAll(room, result.events);
  }
  reconcile(room);
}

/**
 * Keeps exactly one timer matching the situation: next round in `tiling`, scoreboard in `final`,
 * the autopilot while a disconnected human is on turn. Connected humans have no timer at all.
 */
function reconcile(room: Room<State>): void {
  const state = room.state;
  let key: string | null = null;
  if (state.phase === "tiling") key = `tiling:${state.round}`;
  else if (state.phase === "final") key = "final";
  else if (absentOnTurn(room)) key = `auto:${state.round}:${state.turnNo}`;

  const current = timers.get(state);
  if (current && current.key === key) return;
  clearTimer(state);
  if (key === null) return;

  if (state.phase === "tiling") {
    set(room, key, tilingMs(activeSeatIds(state).length), () => {
      if (state.phase !== "tiling") return;
      emitAll(room, advanceFromTiling(state, makeCtx(room)));
      reconcile(room);
    });
  } else if (state.phase === "final") {
    set(room, key, FINAL_MS, () => room.endGame(scores(room)));
    room.announceEnd(FINAL_MS);
  } else {
    const id = state.turnId;
    const delay = state.autopilotIds.includes(id) ? AUTOPILOT_MOVE_MS : AUTOPILOT_AFTER_MS;
    set(room, key, delay, () => {
      if (absentOnTurn(room) === id && state.turnId === id) playForAbsent(room, id);
      else reconcile(room);
    });
  }
}

function nextInMs(room: Room<State>): number | null {
  const timer = timers.get(room.state);
  const phase = room.state.phase;
  return timer && (phase === "tiling" || phase === "final")
    ? Math.max(0, timer.endsAt - room.now())
    : null;
}

/** Who the table waits on (or is played for by the autopilot), with the time left of the grace. */
function absentTurn(room: Room<State>): AbsentTurn | null {
  const state = room.state;
  const id = absentOnTurn(room);
  if (!id) return null;
  const timer = timers.get(state);
  const waiting = timer?.key === `auto:${state.round}:${state.turnNo}` && !state.autopilotIds.includes(id);
  return {
    playerId: id,
    name: room.getPlayer(id)?.name ?? "Jogador",
    inMs: waiting && timer ? Math.max(0, timer.endsAt - room.now()) : 0,
  };
}

function viewOptions(room: Room<State>): ViewOptions {
  return { nextInMs: nextInMs(room), absent: absentTurn(room) };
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
  if (activeSeatIds(state).some((id) => isHuman(room, id))) return false;
  clearTimer(state);
  room.endGame(scores(room));
  return true;
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "caleidoscopio",
  name: "Caleidoscópio",
  description:
    "Escolha vidros coloridos dos fornos e monte seu vitral de caleidoscópio. Cuidado com os cacos!",
  minPlayers: MIN_SEATS,
  maxPlayers: MAX_SEATS,
  hasTutorial: true,
  category: "classic",
  soloPlayers: SOLO_SEATS,

  createState: (players, random) => createInitialState(players, random),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    if (room.state.round === 0) emitAll(room, startRound(room.state, makeCtx(room)));
    reconcile(room);
  },

  onPlayerJoin(room, player: GamePlayer) {
    if (player.isBot) return;
    const state = room.state;
    if (state.autopilotIds.includes(player.id) && !state.autopilotNoticeIds.includes(player.id)) {
      state.autopilotNoticeIds.push(player.id);
    }
    state.autopilotIds = state.autopilotIds.filter((id) => id !== player.id);
    reconcile(room);
  },

  onPlayerLeave(room, player: GamePlayer, reason) {
    const state = room.state;
    if (reason === "left") {
      emitAll(room, removeSeat(state, player.id));
      if (!endIfNoHumans(room)) reconcile(room);
      return;
    }
    reconcile(room);
  },

  onInput(room, player, input) {
    run(room, player.id, input);
  },

  getHostView: (room) => buildHostView(room.state, viewOptions(room)),

  getPlayerView: (room, player) => buildPlayerView(room.state, player, viewOptions(room)),
});
