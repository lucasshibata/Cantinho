import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { FINAL_MS, LOG_SIZE, ROUND_RESULT_MS } from "./constants";
import {
  applyInput,
  createInitialState,
  parseInput,
  pruneWindows,
  removePlayer,
  startRound,
  timeoutRace,
  timeoutTurn,
  type Ctx,
} from "./rules";
import { activeIds, roomScores } from "./scoring";
import type { GameEvent, HostView, Input, PlayerView, State } from "./types";
import { buildHostView, buildPlayerView } from "./views";

export type { HostView, Input, PlayerView, State } from "./types";

interface Timer {
  key: string;
  endsAt: number;
  cancel: Cancel;
}

/** Main timer (turn, next round or scoreboard) per game, kept out of the JSON-friendly state. */
const timers = new WeakMap<State, Timer>();
/** "Last!" windows that already have a timer, as `player:endsAt`. */
const windowTimers = new WeakMap<State, Set<string>>();

/** The VIP; without a connected VIP, the first connected (then any) human. */
function configurerId(room: Room<State>): string | null {
  const active = activeIds(room.state);
  const humans = room.players.filter((p) => !p.isBot && active.includes(p.id));
  return (
    (humans.find((p) => p.isVip && p.connected) ?? humans.find((p) => p.connected) ?? humans[0])?.id ??
    null
  );
}

function makeCtx(room: Room<State>): Ctx {
  return { now: room.now(), random: () => room.random(), configurerId: configurerId(room) };
}

/** Sends the events and keeps the last ones in the views (a burst would hide all but one). */
function publish(room: Room<State>, events: readonly GameEvent[]): void {
  const { state } = room;
  for (const event of events) {
    room.emit(event);
    const seq = (state.log.at(-1)?.seq ?? 0) + 1;
    state.log = [...state.log, { seq, event }].slice(-LOG_SIZE);
  }
}

function endRoomGame(room: Room<State>): void {
  timers.get(room.state)?.cancel();
  timers.delete(room.state);
  room.endGame(roomScores(room.state, room.players.map((p) => p.id)));
}

/** What the main timer should be doing now. */
function wantedTimer(room: Room<State>): { key: string; ms: number; run: () => void } | null {
  const { state } = room;
  switch (state.phase) {
    case "playing":
      if (state.race) {
        return {
          key: `race:${state.turnSeq}`,
          ms: state.race.endsAt - room.now(),
          run: () => after(room, timeoutRace(state, makeCtx(room))),
        };
      }
      return {
        key: `turn:${state.turnSeq}`,
        ms: state.turnEndsAt - room.now(),
        run: () => after(room, timeoutTurn(state, makeCtx(room))),
      };
    case "round_end":
      return {
        key: `round:${state.round}`,
        ms: ROUND_RESULT_MS,
        run: () => after(room, startRound(state, makeCtx(room))),
      };
    case "final":
      return { key: "final", ms: FINAL_MS, run: () => endRoomGame(room) };
    default:
      return null;
  }
}

function reconcileMain(room: Room<State>): void {
  const { state } = room;
  const current = timers.get(state);
  const wanted = wantedTimer(room);
  if (current?.key === wanted?.key) return;
  current?.cancel();
  timers.delete(state);
  if (!wanted) return;
  const cancel = room.schedule(wanted.ms, () => {
    timers.delete(state);
    wanted.run();
  });
  timers.set(state, { key: wanted.key, endsAt: room.now() + wanted.ms, cancel });
  if (wanted.key === "final") room.announceEnd(FINAL_MS);
}

/** Refreshes the views when a "Last!" window closes (the rules already check the time). */
function reconcileWindows(room: Room<State>): void {
  const { state } = room;
  const known = windowTimers.get(state) ?? new Set<string>();
  windowTimers.set(state, known);
  for (const [id, endsAt] of Object.entries(state.windows)) {
    const key = `${id}:${endsAt}`;
    if (known.has(key)) continue;
    known.add(key);
    room.schedule(endsAt - room.now() + 1, () => {
      known.delete(key);
      pruneWindows(state, room.now());
    });
  }
}

/** After any change: tells everybody and keeps the timers right. */
function after(room: Room<State>, events: readonly GameEvent[]): void {
  publish(room, events);
  // Only bots left at the table: nobody to play for.
  const removed = events.some((e) => e.type === "removed");
  if (removed && room.state.phase !== "final" && configurerId(room) === null) {
    endRoomGame(room);
    return;
  }
  reconcileMain(room);
  reconcileWindows(room);
}

function nextRoundInMs(room: Room<State>): number | null {
  const timer = timers.get(room.state);
  if (room.state.phase !== "round_end" || !timer) return null;
  return Math.max(0, timer.endsAt - room.now());
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "last-one",
  name: "Last One",
  description: "Combine cor, número ou símbolo e fique sem cartas primeiro. Falta uma? Avise: Last!",
  minPlayers: 2,
  maxPlayers: 8,
  soloPlayers: 4,
  hasTutorial: true,

  createState: (players) => createInitialState(players.map((p) => p.id)),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, room.now(), () => room.random()),

  onStart(room) {
    // Only bots (tests): nobody can press "Começar".
    if (configurerId(room) === null) after(room, startRound(room.state, makeCtx(room)));
  },

  // Same seat, same hand: a dropped player only depends on the turn clock.
  onPlayerJoin() {},

  onPlayerLeave(room, player, reason) {
    if (reason === "left") after(room, removePlayer(room.state, player.id, makeCtx(room)));
  },

  onInput(room, player, input) {
    const result = applyInput(room.state, player.id, input, makeCtx(room));
    if (result.ok) after(room, result.events);
    else room.emit({ type: "rejected", playerId: player.id, message: result.error } satisfies GameEvent);
  },

  getHostView: (room) =>
    buildHostView(room.state, { now: room.now(), nextRoundInMs: nextRoundInMs(room) }),

  getPlayerView: (room, player) =>
    buildPlayerView(room.state, player, {
      now: room.now(),
      nextRoundInMs: nextRoundInMs(room),
      configurerId: configurerId(room),
    }),
});
