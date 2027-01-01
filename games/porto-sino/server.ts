import { ABSENT_GRACE_MS, defineGame, type Cancel, type Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { LOG_SIZE } from "./constants";
import { applyInput, leave, parseInput, setAway, setPause, SILENT, timeout } from "./rules";
import { clockRemaining, createInitialState, type Ctx, type State } from "./state";
import type { GameEvent, HostView, Input, PlayerView } from "./types";
import { buildHostView, buildPlayerView } from "./views";

export type { State } from "./state";
export type { HostView, Input, PlayerView } from "./types";

interface Runtime {
  /** Timer of the state's clock. */
  clock: { key: string; final: boolean; cancel: Cancel } | null;
  /** Grace period of each disconnected player. */
  grace: Map<string, Cancel>;
}

/** Timers of each match, kept out of the JSON-friendly state. */
const runtimes = new WeakMap<State, Runtime>();

function runtime(state: State): Runtime {
  let value = runtimes.get(state);
  if (!value) {
    value = { clock: null, grace: new Map() };
    runtimes.set(state, value);
  }
  return value;
}

/** The VIP; without a connected VIP, the first connected (then any) human of the match. */
function leaderId(room: Room<State>): string | null {
  const humans = room.players.filter((p) => !p.isBot && room.state.seats.some((s) => s.playerId === p.id && !s.gone));
  return (humans.find((p) => p.isVip && p.connected) ?? humans.find((p) => p.connected) ?? humans[0])?.id ?? null;
}

function endRoomGame(room: Room<State>): void {
  runtime(room.state).clock?.cancel();
  runtime(room.state).clock = null;
  // Ranked by the sum of the matches: who fell later gets more in each one.
  room.endGame(Object.fromEntries(room.state.seats.map((s) => [s.playerId, s.points])));
}

/** One timer for whatever the state's clock says; none while paused. */
function reconcile(room: Room<State>): void {
  const { state } = room;
  const rt = runtime(state);
  const { clock } = state;
  const key = clock && clock.left === null ? `${clock.seq}:${clock.endsAt}` : null;
  if ((rt.clock?.key ?? null) === key) return;
  if (rt.clock?.final) room.announceEnd(null);
  rt.clock?.cancel();
  rt.clock = null;
  if (!clock || key === null) return;
  const ms = clockRemaining(clock, room.now());
  const final = state.phase === "final";
  const cancel = room.schedule(ms, () => {
    rt.clock = null;
    if (final) endRoomGame(room);
    else run(room, (ctx) => timeout(state, ctx));
  });
  rt.clock = { key, final, cancel };
  if (final) room.announceEnd(ms);
}

/** Runs a change of the engine, tells everybody what happened and keeps the timer right. */
function run<T>(room: Room<State>, change: (ctx: Ctx) => T): T {
  const { state } = room;
  const ctx: Ctx = { now: room.now(), random: () => room.random(), leaderId: leaderId(room), events: [] };
  const result = change(ctx);
  for (const event of ctx.events) {
    room.emit(event);
    state.log = [...state.log, { seq: (state.log.at(-1)?.seq ?? 0) + 1, event }].slice(-LOG_SIZE);
  }
  reconcile(room);
  return result;
}

function clearGrace(room: Room<State>, playerId: string): void {
  const { grace } = runtime(room.state);
  grace.get(playerId)?.();
  grace.delete(playerId);
}

const viewCtx = (room: Room<State>) => ({ now: room.now(), leaderId: leaderId(room) });

export default defineGame<State, Input, HostView, PlayerView>({
  id: "porto-sino",
  name: "Porto Sino",
  description: "Um porto cheio de intrigas: blefe sobre quem você é, desconfie de todos e seja o último de pé.",
  minPlayers: 2,
  maxPlayers: 6,
  soloPlayers: 4,
  hasTutorial: true,

  createState: (players) => createInitialState(players),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    // Only bots (tests): nobody can press "Começar".
    if (leaderId(room) !== null) return;
    run(room, (ctx) => applyInput(room.state, { ...ctx, leaderId: "", events: ctx.events }, "", { type: "start" }));
  },

  // Same seat, same cards, same coins.
  onPlayerJoin(room, player) {
    clearGrace(room, player.id);
    run(room, (ctx) => setAway(room.state, ctx, player.id, false));
  },

  onPlayerLeave(room, player, reason) {
    clearGrace(room, player.id);
    if (reason === "disconnected") {
      const cancel = room.schedule(ABSENT_GRACE_MS, () => run(room, (ctx) => setAway(room.state, ctx, player.id, true)));
      runtime(room.state).grace.set(player.id, cancel);
      return;
    }
    run(room, (ctx) => leave(room.state, ctx, player.id));
    // Only bots left (nobody to play for), or nobody to start the match with.
    if (leaderId(room) === null || (room.state.phase === "setup" && room.state.seats.length < 2)) endRoomGame(room);
  },

  onHostConnection(room, connected) {
    run(room, (ctx) => setPause(room.state, ctx, "tv", !connected));
  },

  onInput(room, player, input) {
    const refusal = run(room, (ctx) => applyInput(room.state, ctx, player.id, input));
    if (refusal === null) {
      if (input.type === "finish") endRoomGame(room);
    } else if (refusal !== SILENT) {
      room.emit({ type: "rejected", playerId: player.id, message: refusal } satisfies GameEvent);
    }
  },

  getHostView: (room) => buildHostView(room.state, viewCtx(room)),
  getPlayerView: (room, player) => buildPlayerView(room.state, player.id, viewCtx(room)),
});
