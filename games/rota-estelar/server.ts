import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { FINAL_MS } from "./constants";
import { advance, applyInput, createInitialState, parseInput, removePlayer, startMatch, type Ctx } from "./rules";
import { roomScores } from "./standings";
import type { HostView, Input, PlayerView, RejectedEvent, State } from "./types";
import { buildHostView, buildPlayerView } from "./views";

export type { HostView, Input, PlayerView, State } from "./types";

/** The only timer of a match (one per step), kept out of the JSON-friendly state. */
const timers = new WeakMap<State, { stepSeq: number; cancel: Cancel }>();

/** Humans still in the match, the ones who already finished included. */
function humans(room: Room<State>) {
  return room.players.filter((p) => !p.isBot && room.state.seats.some((s) => s.playerId === p.id && !s.removed));
}

/** The VIP; without a connected VIP, the first connected (then any) human. */
function configurerId(room: Room<State>): string | null {
  const people = humans(room);
  const chosen = people.find((p) => p.isVip && p.connected) ?? people.find((p) => p.connected) ?? people[0];
  return chosen?.id ?? null;
}

const makeCtx = (room: Room<State>): Ctx => ({
  now: room.now(),
  random: () => room.random(),
  configurerId: configurerId(room),
});

function endRoomGame(room: Room<State>): void {
  timers.get(room.state)?.cancel();
  timers.delete(room.state);
  room.endGame(roomScores(room.state));
}

/** After any change: the timer of the current step. */
function reconcile(room: Room<State>): void {
  const { state } = room;
  const current = timers.get(state);
  if (state.phase === "setup" || current?.stepSeq === state.stepSeq) return;
  current?.cancel();
  const cancel = room.schedule(state.endsAt - room.now(), () => {
    timers.delete(state);
    if (state.phase === "final") return endRoomGame(room);
    step(room, () => advance(state, makeCtx(room)));
  });
  timers.set(state, { stepSeq: state.stepSeq, cancel });
  if (state.phase === "final") room.announceEnd(FINAL_MS);
}

/** Runs a change that may remove somebody: with only bots left there is nobody to play for. */
function step(room: Room<State>, change: () => void): void {
  const before = humans(room).length;
  change();
  if (room.state.phase !== "final" && before > 0 && humans(room).length === 0) endRoomGame(room);
  else reconcile(room);
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "rota-estelar",
  name: "Rota Estelar",
  description: "Lance o dado, dê a volta na órbita e leve suas 4 naves ao Portal antes dos outros.",
  minPlayers: 2,
  maxPlayers: 4,
  soloPlayers: 4,
  hasTutorial: true,

  createState: (players) => createInitialState(players.map((p) => p.id)),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    // Only bots (tests): nobody can press "Começar".
    if (configurerId(room) === null) startMatch(room.state, makeCtx(room));
    reconcile(room);
  },

  // Who drops keeps the seat and only depends on the clock.
  onPlayerJoin() {},

  onPlayerLeave(room, player, reason) {
    if (reason !== "left") return;
    removePlayer(room.state, player.id, makeCtx(room));
    // `room.players` no longer has who left.
    if (room.state.phase !== "final" && humans(room).length === 0) endRoomGame(room);
    else reconcile(room);
  },

  onInput(room, player, input) {
    const result = applyInput(room.state, player.id, input, makeCtx(room));
    if (result.ok) reconcile(room);
    else room.emit({ type: "rejected", playerId: player.id, message: result.error } satisfies RejectedEvent);
  },

  getHostView: (room) => buildHostView(room.state, room.now()),
  getPlayerView: (room, player) =>
    buildPlayerView(room.state, player, { now: room.now(), configurerId: configurerId(room) }),
});
