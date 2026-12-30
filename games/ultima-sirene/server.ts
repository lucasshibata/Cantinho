import { defineGame } from "@party-games/game-sdk";
import type { Cancel, GameScores, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { FINAL_MS } from "./constants";
import { createInitialState, startMatch } from "./match";
import { applyHostInput, applyInput, deadline, onTimeout, parseInput, removePlayer, setConnected } from "./rules";
import type { HostView, Input, PlayerView, RejectedEvent, State } from "./types";
import { buildHostView, buildPlayerView } from "./views";
import type { Ctx } from "./world";

export type { HostView, Input, PlayerView, State } from "./types";

interface Timer {
  stepSeq: number;
  at: number;
  cancel: Cancel;
}

/** The only timer of a match, kept out of the JSON-friendly state. */
const timers = new WeakMap<State, Timer>();

const humans = (room: Room<State>) => room.players.filter((p) => !p.isBot);

/** The VIP; without a connected VIP, the first connected (then any) person. Never a bot. */
function configurerId(room: Room<State>): string | null {
  const players = humans(room);
  const chosen = players.find((p) => p.isVip && p.connected) ?? players.find((p) => p.connected) ?? players[0];
  return chosen?.id ?? null;
}

const makeCtx = (room: Room<State>): Ctx => ({
  now: room.now(),
  random: () => room.random(),
  configurerId: configurerId(room),
  isConnected: (id) => room.getPlayer(id)?.connected ?? false,
  isBot: (id) => room.getPlayer(id)?.isBot ?? false,
});

/** Everybody wins or loses together. */
const scores = (room: Room<State>): GameScores =>
  Object.fromEntries(room.players.map((p) => [p.id, room.state.result === "won" ? 1 : 0]));

/** After any change: the next moment something happens by itself. */
function reconcile(room: Room<State>): void {
  const { state } = room;
  const at = deadline(state, room.now());
  if (at === null) return;
  const current = timers.get(state);
  if (current?.stepSeq === state.stepSeq && current.at === at) return;
  current?.cancel();
  const cancel = room.schedule(Math.max(0, at - room.now()), () => {
    timers.delete(state);
    if (state.phase === "final") return room.endGame(scores(room));
    onTimeout(state, makeCtx(room));
    reconcile(room);
  });
  timers.set(state, { stepSeq: state.stepSeq, at, cancel });
  if (state.phase === "final") room.announceEnd(FINAL_MS);
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "ultima-sirene",
  name: "Última Sirene",
  description: "Sobrevivam juntos à cidade tomada por zumbis, cumpram a missão e fujam.",
  minPlayers: 2,
  maxPlayers: 6,
  soloPlayers: 4,
  hasTutorial: true,

  createState: (players) => createInitialState(players.map((p) => p.id)),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, makeCtx(room), bot.id),

  onStart(room) {
    // Only bots (tests): nobody can press "Começar".
    if (configurerId(room) === null) startMatch(room.state, makeCtx(room));
    reconcile(room);
  },

  onPlayerJoin(room, player) {
    setConnected(room.state, player.id, true, room.now());
    reconcile(room);
  },

  onPlayerLeave(room, player, reason) {
    if (reason === "left") {
      removePlayer(room.state, player.id, makeCtx(room));
      // `room.players` no longer has who left.
      if (humans(room).length === 0) return room.endGame({});
    } else setConnected(room.state, player.id, false, room.now());
    reconcile(room);
  },

  onInput(room, player, input) {
    const result = applyInput(room.state, player.id, input, makeCtx(room));
    if (result.ok) reconcile(room);
    else room.emit({ type: "rejected", playerId: player.id, message: result.error } satisfies RejectedEvent);
  },

  onHostInput(room, input) {
    if (applyHostInput(room.state, input).ok) reconcile(room);
  },

  getHostView: (room) => buildHostView(room.state, room.now()),
  getPlayerView: (room, player) => buildPlayerView(room.state, player.id, makeCtx(room)),
});
