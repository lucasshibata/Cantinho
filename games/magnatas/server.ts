import { defineGame } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { FINAL_MS } from "./constants";
import {
  applyInput,
  createInitialState,
  deadline,
  endMatch,
  onTimeout,
  parseInput,
  removePlayer,
  setConnected,
  startMatch,
  type Ctx,
} from "./rules";
import { roomScores } from "./standings";
import type { HostView, Input, PlayerView, RejectedEvent, State } from "./types";
import { buildHostView, buildPlayerView } from "./views";

export type { HostView, Input, PlayerView, State } from "./types";

interface Timer {
  stepSeq: number;
  at: number | null;
  cancel: Cancel;
}

/** The only timer of a match, kept out of the JSON-friendly state. */
const timers = new WeakMap<State, Timer>();

const humans = (room: Room<State>) => room.players.filter((p) => !p.isBot);

/** The VIP; without a connected VIP, the first connected (then any) human. */
function configurerId(room: Room<State>): string | null {
  const people = humans(room).filter((p) => room.state.seats.some((s) => s.playerId === p.id));
  const chosen =
    people.find((p) => p.isVip && p.connected) ?? people.find((p) => p.connected) ?? people[0];
  return chosen?.id ?? null;
}

const makeCtx = (room: Room<State>): Ctx => ({
  now: room.now(),
  random: () => room.random(),
  configurerId: configurerId(room),
  isConnected: (id) => room.getPlayer(id)?.connected ?? false,
});

/** After any change: the clock of the current step (dropping and coming back move it). */
function reconcile(room: Room<State>): void {
  const { state } = room;
  if (state.phase === "setup") return;
  const at = deadline(state);
  const current = timers.get(state);
  if (current?.stepSeq === state.stepSeq && current.at === at) return;
  current?.cancel();
  const cancel =
    at === null
      ? () => {}
      : room.schedule(Math.max(0, at - room.now()), () => {
          timers.delete(state);
          if (state.phase === "final") return room.endGame(roomScores(state));
          onTimeout(state, makeCtx(room));
          reconcile(room);
        });
  timers.set(state, { stepSeq: state.stepSeq, at, cancel });
  if (state.phase === "final") room.announceEnd(FINAL_MS);
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "magnatas",
  name: "Magnatas",
  description: "Compre, cobre aluguel e negocie para ser o último magnata de pé.",
  minPlayers: 2,
  maxPlayers: 8,
  soloPlayers: 4,

  createState: (players) => createInitialState(players.map((p) => ({ id: p.id, bot: p.isBot }))),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    // Only bots (tests): nobody can press "Começar".
    if (configurerId(room) === null) startMatch(room.state, makeCtx(room));
    reconcile(room);
  },

  // Who drops keeps everything; their decisions get a short clock until they come back.
  onPlayerJoin(room, player) {
    setConnected(room.state, player.id, true, room.now());
    reconcile(room);
  },

  onPlayerLeave(room, player, reason) {
    if (reason === "left") {
      removePlayer(room.state, player.id, makeCtx(room));
      // `room.players` no longer has who left.
      if (humans(room).length === 0) endMatch(room.state, makeCtx(room));
    } else setConnected(room.state, player.id, false, room.now());
    reconcile(room);
  },

  onInput(room, player, input) {
    const result = applyInput(room.state, player.id, input, makeCtx(room));
    if (result.ok) reconcile(room);
    else
      room.emit({
        type: "rejected",
        playerId: player.id,
        message: result.error,
      } satisfies RejectedEvent);
  },

  getHostView: (room) => buildHostView(room.state, room.now()),
  getPlayerView: (room, player) =>
    buildPlayerView(room.state, player, { now: room.now(), configurerId: configurerId(room) }),
});
