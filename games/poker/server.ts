import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { LOG_SIZE, MAX_SEATS } from "./constants";
import {
  advance,
  applyInput,
  createInitialState,
  join,
  leaderId,
  leave,
  parseInput,
  setTv,
} from "./rules";
import { roomScores } from "./scoring";
import { clockRemaining, type Ctx, type State } from "./state";
import type { GameEvent, HostView, Input, PlayerView } from "./types";
import { buildHostView, buildPlayerView } from "./views";

export type { State } from "./state";
export type { HostView, Input, PlayerView } from "./types";

interface Timer {
  key: string;
  cancel: Cancel;
}

/** The main timer of each match, kept out of the JSON-friendly state. */
const timers = new WeakMap<State, Timer>();

function makeCtx(room: Room<State>): Ctx {
  return { now: room.now(), random: () => room.random(), players: room.players, events: [] };
}

/** Sends the events and keeps the last ones in the views. */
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
  room.endGame(
    roomScores(
      room.state,
      room.players.map((p) => p.id),
    ),
  );
}

/** One timer for whatever the state's clock says; none while paused. */
function reconcile(room: Room<State>): void {
  const { state } = room;
  const { clock } = state;
  const key = clock && clock.left === null ? `${clock.kind}:${clock.seq}` : null;
  const current = timers.get(state);
  if ((current?.key ?? null) === key) return;
  current?.cancel();
  timers.delete(state);
  if (!clock || key === null) return;
  const ms = clockRemaining(state, room.now());
  const cancel = room.schedule(ms, () => {
    timers.delete(state);
    if (clock.kind === "final") return endRoomGame(room);
    const ctx = makeCtx(room);
    advance(state, ctx);
    after(room, ctx.events);
  });
  timers.set(state, { key, cancel });
  if (clock.kind === "final") room.announceEnd(ms);
}

/** After any change: tells everybody and keeps the timer right. */
function after(room: Room<State>, events: readonly GameEvent[]): void {
  publish(room, events);
  reconcile(room);
}

/** Runs a change of the engine and publishes what happened. */
function run(room: Room<State>, change: (ctx: Ctx) => void): void {
  const ctx = makeCtx(room);
  change(ctx);
  after(room, ctx.events);
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "poker",
  name: "Poker",
  description:
    "Texas Hold'em sem limite com fichas virtuais: a TV é a mesa, as cartas ficam no celular.",
  minPlayers: 2,
  maxPlayers: MAX_SEATS,
  soloPlayers: 4,
  acceptsLatePlayers: true,
  hasTutorial: true,

  createState: (players) => createInitialState(players.map((p) => p.id)),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    // Only bots (tests): nobody can press "Começar".
    run(room, (ctx) => {
      if (leaderId(room.state, ctx.players) !== null) return;
      const [first] = ctx.players;
      if (first)
        applyInput(room.state, { ...ctx, players: [{ ...first, isBot: false }] }, first.id, {
          type: "start",
        });
    });
  },

  onPlayerJoin(room, player) {
    run(room, (ctx) => join(room.state, ctx, player.id));
  },

  onPlayerLeave(room, player, reason) {
    if (reason !== "left") return;
    run(room, (ctx) => leave(room.state, ctx, player.id));
    // Only bots left: nobody to play for.
    if (room.state.phase !== "final" && leaderId(room.state, room.players) === null)
      endRoomGame(room);
  },

  onHostConnection(room, connected) {
    run(room, (ctx) => setTv(room.state, ctx, connected));
  },

  onInput(room, player, input) {
    const ctx = makeCtx(room);
    const refusal = applyInput(room.state, ctx, player.id, input);
    if (refusal === null) after(room, ctx.events);
    else room.emit({ type: "rejected", playerId: player.id, message: refusal } satisfies GameEvent);
  },

  getHostView: (room) => buildHostView(room.state, room.now()),
  getPlayerView: (room, player) => buildPlayerView(room.state, player.id, room.now(), room.players),
});
