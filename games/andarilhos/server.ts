import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { autoPlayTargets, humansIn, leaderOf } from "./auto-play";
import { decideBot } from "./bot";
import { AUTO_PLAY_AFTER_MS, FINAL_MS, MAX_PLAYERS, MIN_PLAYERS, SOLO_PLAYERS } from "./config";
import { parseInput } from "./input";
import { advance, applyInput, removePlayer, type Ctx, type Result } from "./rules";
import { roomScores } from "./scoring";
import { createState, type State } from "./state";
import type { HostView, Input, PlayerView } from "./types";
import { buildHostView, buildPlayerView } from "./views";

export type { HostView, Input, PlayerView } from "./types";
export type { State } from "./state";

/** The only timer of a match (one per step), kept out of the JSON-friendly state. */
const timers = new WeakMap<State, { stepSeq: number; cancel: Cancel }>();

const makeCtx = (room: Room<State>): Ctx => ({
  now: room.now(),
  random: () => room.random(),
  leaderId: leaderOf(room.state, room.players),
});

function endRoomGame(room: Room<State>): void {
  timers.get(room.state)?.cancel();
  timers.delete(room.state);
  room.endGame(roomScores(room.state));
}

function flushEvents(room: Room<State>): void {
  for (const event of room.state.events.splice(0)) room.emit(event);
}

/** After any change: send the events and set the timer of the current step. */
function reconcile(room: Room<State>): void {
  const { state } = room;
  flushEvents(room);
  const current = timers.get(state);
  if (current?.stepSeq === state.stepSeq) return;
  current?.cancel();
  // A step that waits for a player only needs a sync when `auto_play` becomes available.
  const endsAt = state.endsAt ?? state.stepStartedAt + AUTO_PLAY_AFTER_MS;
  const cancel = room.schedule(endsAt - room.now(), () => {
    if (state.endsAt === null) return;
    timers.delete(state);
    if (state.phase === "final") return endRoomGame(room);
    advance(state, makeCtx(room));
    reconcile(room);
  });
  timers.set(state, { stepSeq: state.stepSeq, cancel });
  if (state.phase === "final") room.announceEnd(FINAL_MS);
}

/** The leader asks the game to answer for who everybody is waiting for, with the bot brain. */
function autoPlay(room: Room<State>, playerId: string): Result {
  const { state } = room;
  const ctx = makeCtx(room);
  if (ctx.leaderId !== playerId) return { ok: false, error: "Só o líder pode fazer isso." };
  const targets = autoPlayTargets(state, room.players, ctx.now);
  if (targets.length === 0) return { ok: false, error: "Ainda não dá para jogar por quem falta." };
  for (const id of targets) {
    const plan = decideBot(state, id, ctx.random);
    if (plan) applyInput(state, id, plan.input, ctx);
  }
  return { ok: true };
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "andarilhos",
  name: "Andarilhos",
  description: "Siga pela estrada colecionando paisagens, sabores e lembranças: joga quem está atrás.",
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  soloPlayers: SOLO_PLAYERS,
  hasTutorial: true,

  createState: (players, random) =>
    createState(
      players.map((p) => p.id),
      random,
    ),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    room.state.stepStartedAt = room.now();
    reconcile(room);
  },

  // Who drops keeps the seat; coming back needs nothing.
  onPlayerJoin() {},

  onPlayerLeave(room, player, reason) {
    if (reason !== "left") return;
    removePlayer(room.state, player.id, makeCtx(room));
    // `room.players` no longer has who left; a match that had only bots goes on.
    if (!player.isBot && humansIn(room.state, room.players).length === 0) endRoomGame(room);
    else reconcile(room);
  },

  onInput(room, player, input) {
    const result =
      input.type === "auto_play"
        ? autoPlay(room, player.id)
        : applyInput(room.state, player.id, input, makeCtx(room));
    if (result.ok) reconcile(room);
    else room.emit({ type: "rejected", playerId: player.id, message: result.error });
  },

  getHostView: (room) => buildHostView(room.state, { now: room.now(), players: room.players }),
  getPlayerView: (room, player) => buildPlayerView(room.state, player, { now: room.now(), players: room.players }),
});
