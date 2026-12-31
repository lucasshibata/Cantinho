import { ABSENT_GRACE_MS, defineGame, graceRemainingMs } from "@party-games/game-sdk";
import type { AbsentTurn, Cancel, Room } from "@party-games/game-sdk";
import { decideBot, chooseInput } from "./bot";
import { AUTOPILOT_STEP_MS, FINAL_MS, HAND_END_MS, TABLE_SIZES, TRICK_END_MS } from "./constants";
import {
  actingId,
  advance,
  applyInput,
  createInitialState,
  parseInput,
  startMatch,
  timeout,
  type Ctx,
} from "./rules";
import { roomScores } from "./scoring";
import { buildHostView, buildPlayerView } from "./views";
import type { GameEvent, HostView, Input, PlayerView, State } from "./types";

export type { HostView, Input, PlayerView, State } from "./types";

/** A timer that can be frozen while the TV is away. */
interface Timer {
  key: string;
  endsAt: number;
  cancel: Cancel;
}

/** What the server tracks outside of the JSON-friendly state. */
interface Runtime {
  /** Turn clock, pause between tricks/hands or final screen. */
  main: Timer | null;
  /** Bot brain playing for somebody absent or gone. */
  auto: Timer | null;
  /** Disconnected humans the bot brain is already playing for. */
  autopilot: Set<string>;
  /** Action the table waits on a dropped human for, and since when. */
  waiting: { key: string; since: number } | null;
  /** Kept while paused: what was left of each timer. */
  frozen: {
    at: number;
    main: { key: string; ms: number } | null;
    auto: { key: string; ms: number } | null;
  } | null;
}

const runtimes = new WeakMap<State, Runtime>();

function runtime(state: State): Runtime {
  let value = runtimes.get(state);
  if (!value) {
    value = { main: null, auto: null, autopilot: new Set(), waiting: null, frozen: null };
    runtimes.set(state, value);
  }
  return value;
}

/** The VIP; without a connected VIP, the first connected (then any) human. */
function leaderId(room: Room<State>): string | null {
  const seated = room.state.seats.filter((s) => !s.gone && !s.isBot).map((s) => s.playerId);
  const humans = seated.flatMap((id) => room.getPlayer(id) ?? []);
  return (
    (humans.find((p) => p.isVip && p.connected) ?? humans.find((p) => p.connected) ?? humans[0])
      ?.id ?? null
  );
}

function makeCtx(room: Room<State>): Ctx {
  return { now: room.now(), random: () => room.random(), leaderId: leaderId(room) };
}

function seatOf(state: State, id: string | null) {
  return state.seats.find((s) => s.playerId === id);
}

/** The dropped (not gone) human who has to act, if any. */
function absentId(room: Room<State>): string | null {
  const id = actingId(room.state);
  const seat = seatOf(room.state, id);
  if (!seat || seat.gone || seat.isBot) return null;
  return room.getPlayer(seat.playerId)?.connected === false ? seat.playerId : null;
}

/** Who the bot brain has to play for: somebody gone or dropped. */
function brainId(room: Room<State>): string | null {
  const seat = seatOf(room.state, actingId(room.state));
  return seat?.gone ? seat.playerId : absentId(room);
}

function emitAll(room: Room<State>, events: readonly GameEvent[]): void {
  for (const event of events) room.emit(event);
}

function cancelTimers(state: State): void {
  const rt = runtime(state);
  rt.main?.cancel();
  rt.auto?.cancel();
  rt.main = null;
  rt.auto = null;
}

function endRoomGame(room: Room<State>): void {
  cancelTimers(room.state);
  room.endGame(roomScores(room.state));
}

/** Plays one step for somebody absent or gone. */
function playFor(room: Room<State>, id: string): void {
  const { state } = room;
  const rt = runtime(state);
  if (!seatOf(state, id)?.gone) rt.autopilot.add(id);
  const input = chooseInput(state, id, () => room.random());
  const result = input ? applyInput(state, id, input, makeCtx(room)) : null;
  emitAll(room, result?.ok ? result.events : timeout(state, makeCtx(room)));
  reconcile(room);
}

function mainDuration(state: State): number | null {
  switch (state.phase) {
    case "decision":
    case "playing":
      return state.options.turnMs;
    case "trick_end":
      return TRICK_END_MS;
    case "hand_end":
      return HAND_END_MS;
    case "final":
      return FINAL_MS;
    case "setup":
      return null;
  }
}

function onMainTimer(room: Room<State>): void {
  const { state } = room;
  if (state.phase === "final") return endRoomGame(room);
  if (state.phase === "trick_end" || state.phase === "hand_end") {
    emitAll(room, advance(state, makeCtx(room)));
  } else {
    // For somebody absent the clock only shortens the wait: the bot brain plays.
    const id = brainId(room);
    if (id) return playFor(room, id);
    emitAll(room, timeout(state, makeCtx(room)));
  }
  reconcile(room);
}

function startTimer(
  room: Room<State>,
  key: string,
  ms: number,
  slot: "main" | "auto",
  run: () => void,
): void {
  const rt = runtime(room.state);
  const cancel = room.schedule(ms, () => {
    rt[slot] = null;
    run();
  });
  rt[slot] = { key, endsAt: room.now() + ms, cancel };
}

function reconcileMain(room: Room<State>): void {
  const { state } = room;
  const rt = runtime(state);
  const duration = mainDuration(state);
  const key = duration === null ? null : `${state.phase}:${state.turnSeq}`;
  if ((rt.main?.key ?? null) === key) return;
  const wasFinal = rt.main?.key.startsWith("final:") === true;
  rt.main?.cancel();
  rt.main = null;
  if (wasFinal) room.announceEnd(null);
  if (key === null || duration === null) return;
  startTimer(room, key, duration, "main", () => onMainTimer(room));
  if (state.phase === "final") room.announceEnd(duration);
}

/**
 * Somebody gone is played at a steady pace. A dropped human gets `ABSENT_GRACE_MS` (or the turn
 * clock, whichever ends first) and is then played at the same pace until back.
 */
function reconcileAuto(room: Room<State>): void {
  const { state } = room;
  const rt = runtime(state);
  const id = brainId(room);
  const key = id ? `${state.turnSeq}:${id}` : null;
  const absent = absentId(room);
  if (!absent) rt.waiting = null;
  else if (rt.waiting?.key !== key) rt.waiting = { key: key as string, since: room.now() };

  if ((rt.auto?.key ?? null) === key) return;
  rt.auto?.cancel();
  rt.auto = null;
  if (!id || key === null) return;
  const delay =
    absent && !rt.autopilot.has(id) && rt.waiting
      ? graceRemainingMs(rt.waiting.since, room.now(), ABSENT_GRACE_MS)
      : AUTOPILOT_STEP_MS;
  startTimer(room, key, delay, "auto", () => {
    if (brainId(room) === id) playFor(room, id);
    else reconcile(room);
  });
}

/** Keeps the timers matching the situation. */
function reconcile(room: Room<State>): void {
  if (room.state.paused) return;
  reconcileMain(room);
  reconcileAuto(room);
}

function pause(room: Room<State>): void {
  const { state } = room;
  if (state.paused) return;
  state.paused = true;
  const rt = runtime(state);
  const left = (t: Timer | null) =>
    t ? { key: t.key, ms: Math.max(0, t.endsAt - room.now()) } : null;
  rt.frozen = { at: room.now(), main: left(rt.main), auto: left(rt.auto) };
  cancelTimers(state);
  if (state.phase === "final") room.announceEnd(null);
}

function resume(room: Room<State>): void {
  const { state } = room;
  if (!state.paused) return;
  state.paused = false;
  const rt = runtime(state);
  const { frozen } = rt;
  rt.frozen = null;
  if (!frozen) return reconcile(room);
  // Time under pause does not count against anybody.
  const shift = (since: number) => since + room.now() - Math.max(since, frozen.at);
  if (rt.waiting) rt.waiting.since = shift(rt.waiting.since);
  if (frozen.main) {
    startTimer(room, frozen.main.key, frozen.main.ms, "main", () => onMainTimer(room));
    if (state.phase === "final") room.announceEnd(frozen.main.ms);
  }
  const id = brainId(room);
  if (frozen.auto && id && frozen.auto.key === `${state.turnSeq}:${id}`) {
    startTimer(room, frozen.auto.key, frozen.auto.ms, "auto", () => {
      if (brainId(room) === id) playFor(room, id);
      else reconcile(room);
    });
  }
  reconcile(room);
}

function remaining(
  room: Room<State>,
  timer: Timer | null,
  frozenMs: number | undefined,
): number | null {
  if (frozenMs !== undefined) return frozenMs;
  return timer ? Math.max(0, timer.endsAt - room.now()) : null;
}

function turnRemaining(room: Room<State>): number | null {
  const rt = runtime(room.state);
  if (actingId(room.state) === null) return null;
  return remaining(room, rt.main, rt.frozen?.main?.ms);
}

function absentTurn(room: Room<State>): AbsentTurn | null {
  const id = absentId(room);
  if (!id) return null;
  const rt = runtime(room.state);
  const waits = [remaining(room, rt.auto, rt.frozen?.auto?.ms), turnRemaining(room)].filter(
    (ms): ms is number => ms !== null,
  );
  return {
    playerId: id,
    name: seatOf(room.state, id)?.name ?? "Jogador",
    inMs: rt.autopilot.has(id) ? 0 : waits.length > 0 ? Math.min(...waits) : ABSENT_GRACE_MS,
  };
}

const viewCtx = (room: Room<State>) => ({
  turnRemainingMs: turnRemaining(room),
  absent: absentTurn(room),
});

export default defineGame<State, Input, HostView, PlayerView>({
  id: "truco",
  name: "Truco",
  description: "Paulista ou Mineiro, em duplas ou trios: grite truco, blefe e provoque a mesa.",
  minPlayers: 2,
  maxPlayers: 6,
  tableSizes: TABLE_SIZES,
  hasTutorial: true,

  createState: (players) => createInitialState(players),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    // Only bots (tests): nobody can press "Começar".
    if (leaderId(room) === null) emitAll(room, startMatch(room.state, makeCtx(room)));
    reconcile(room);
  },

  // Back to the same seat and the same cards.
  onPlayerJoin(room, player) {
    const rt = runtime(room.state);
    rt.autopilot.delete(player.id);
    reconcile(room);
  },

  onPlayerLeave(room, player, reason) {
    const rt = runtime(room.state);
    if (reason === "left") {
      const seat = seatOf(room.state, player.id);
      if (!seat) return;
      seat.gone = true;
      rt.autopilot.delete(player.id);
      // No human left at the table: nobody to play for.
      if (room.state.seats.every((s) => s.isBot || s.gone)) return endRoomGame(room);
    }
    reconcile(room);
  },

  onHostConnection(room, connected) {
    if (connected) resume(room);
    else pause(room);
  },

  onInput(room, player, input) {
    const result = applyInput(room.state, player.id, input, makeCtx(room));
    if (!result.ok) {
      room.emit({
        type: "rejected",
        playerId: player.id,
        message: result.error,
      } satisfies GameEvent);
      return;
    }
    emitAll(room, result.events);
    if (result.finish) return endRoomGame(room);
    reconcile(room);
  },

  getHostView: (room) => buildHostView(room.state, viewCtx(room)),

  getPlayerView: (room, player) =>
    buildPlayerView(room.state, player, {
      ...viewCtx(room),
      leaderId: leaderId(room),
      now: room.now(),
    }),
});
