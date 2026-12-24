import { defineGame } from "@party-games/game-sdk";
import type { AbsentTurn, Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { decideBotStep } from "./bot";
import {
  AUTOPILOT_AFTER_MS,
  AUTOPILOT_STEP_MS,
  FINAL_MS,
  MAX_SEATS,
  MIN_SEATS,
  ROUND_RESULT_MS,
  SOLO_SEATS,
  TIMER_WARNING_MS,
} from "./constants";
import {
  advanceFromRoundEnd,
  applyInput,
  createInitialState,
  finalScores,
  handleTimeout,
  parseInput,
  removeSeat,
  startRound,
  type Ctx,
} from "./rules";
import { activeSeatIds } from "./scoring";
import { buildHostView, buildPlayerView, type ViewEnv } from "./views";
import type { GameEvent, HostView, Input, PlayerView, State } from "./types";

export type {
  BotLevel,
  Color,
  Destination,
  GameEvent,
  HostView,
  Input,
  LastAction,
  MatchOptions,
  Meld,
  MeldView,
  Phase,
  PlayerView,
  RoundLine,
  RoundResult,
  SeatView,
  State,
  Tile,
  TurnView,
} from "./types";

interface Entry {
  endsAt: number;
  cancel: Cancel;
}

/** Pending timers per game state, by key (kept out of the JSON-friendly state). */
const timers = new WeakMap<State, Map<string, Entry>>();
/** Autopilot steps taken, so each step gets its own timer key. */
const autoSteps = new WeakMap<State, number>();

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
  return (humans.find((p) => p.isVip && p.connected) ?? humans.find((p) => p.connected) ?? humans[0])?.id ?? null;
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

function clearTimers(state: State): void {
  for (const entry of timers.get(state)?.values() ?? []) entry.cancel();
  timers.delete(state);
}

/** The disconnected human whose turn it is, if any. */
function absentOnTurn(room: Room<State>): string | null {
  const state = room.state;
  if (state.phase !== "playing" || !state.turn) return null;
  const player = room.getPlayer(state.turn.playerId);
  return player && !player.isBot && !player.connected ? player.id : null;
}

function autoKey(state: State): string | null {
  return state.turn ? `auto:${state.turn.seq}:${autoSteps.get(state) ?? 0}` : null;
}

/** Plays one step of the turn of an absent human with the bot brain (with safe fallbacks). */
function playForAbsent(room: Room<State>, playerId: string): void {
  const state = room.state;
  const turn = state.turn;
  if (!turn || turn.playerId !== playerId) return;
  if (!state.autopilotIds.includes(playerId)) state.autopilotIds.push(playerId);
  autoSteps.set(state, (autoSteps.get(state) ?? 0) + 1);
  const ctx = makeCtx(room);
  const step = decideBotStep(state, playerId, state.options.botLevel, () => room.random());
  const attempts: Input[] = [];
  if (step) attempts.push(step.input);
  attempts.push({ type: "draw", seq: turn.seq }, { type: "undo" }, { type: "draw", seq: turn.seq });
  for (const input of attempts) {
    const result = applyInput(state, playerId, input, ctx);
    if (result.ok) {
      emitAll(room, result.events);
      break;
    }
    if (input === attempts[attempts.length - 1]) emitAll(room, handleTimeout(state, ctx));
  }
  reconcile(room);
}

interface Wanted {
  key: string;
  ms: number;
  fire: () => void;
}

function wantedTimers(room: Room<State>): Wanted[] {
  const state = room.state;
  const now = room.now();
  if (state.phase === "round_end") {
    return [
      {
        key: `round_end:${state.round}`,
        ms: ROUND_RESULT_MS,
        fire: () => {
          emitAll(room, advanceFromRoundEnd(state, makeCtx(room)));
          reconcile(room);
        },
      },
    ];
  }
  if (state.phase === "final") {
    return [{ key: "final", ms: FINAL_MS, fire: () => room.endGame(scores(room)) }];
  }
  const turn = state.turn;
  if (state.phase !== "playing" || !turn) return [];
  const wanted: Wanted[] = [];
  if (turn.deadlineAt !== null) {
    const deadline = turn.deadlineAt;
    wanted.push({
      key: `turn:${turn.seq}`,
      ms: Math.max(0, deadline - now),
      fire: () => {
        if (state.turn?.seq !== turn.seq) return;
        emitAll(room, handleTimeout(state, makeCtx(room)));
        reconcile(room);
      },
    });
    if (deadline - TIMER_WARNING_MS > now) {
      wanted.push({
        key: `hurry:${turn.seq}`,
        ms: deadline - TIMER_WARNING_MS - now,
        fire: () => room.emit({ type: "hurry", playerId: turn.playerId } satisfies GameEvent),
      });
    }
  }
  const absent = absentOnTurn(room);
  const key = autoKey(state);
  if (absent && key) {
    wanted.push({
      key,
      ms: state.autopilotIds.includes(absent) ? AUTOPILOT_STEP_MS : AUTOPILOT_AFTER_MS,
      fire: () => {
        if (absentOnTurn(room) === absent && state.turn?.seq === turn.seq) playForAbsent(room, absent);
        else reconcile(room);
      },
    });
  }
  return wanted;
}

/**
 * Keeps exactly the timers the situation needs: the turn clock (and its "hurry" warning), the
 * autopilot for a disconnected human on turn, the next round and the scoreboard. A fired timer
 * stays registered until its key is no longer wanted, so it never fires twice.
 */
function reconcile(room: Room<State>): void {
  const state = room.state;
  const wanted = wantedTimers(room);
  const current = timers.get(state) ?? new Map<string, Entry>();
  for (const [key, entry] of current) {
    if (!wanted.some((w) => w.key === key)) {
      entry.cancel();
      current.delete(key);
    }
  }
  for (const w of wanted) {
    if (current.has(w.key)) continue;
    const cancel = room.schedule(w.ms, w.fire);
    current.set(w.key, { endsAt: room.now() + w.ms, cancel });
    if (w.key === "final") room.announceEnd(FINAL_MS);
  }
  timers.set(state, current);
}

function timerLeft(room: Room<State>, key: string): number | null {
  const entry = timers.get(room.state)?.get(key);
  return entry ? Math.max(0, entry.endsAt - room.now()) : null;
}

function nextInMs(room: Room<State>): number | null {
  const state = room.state;
  if (state.phase === "round_end") return timerLeft(room, `round_end:${state.round}`);
  if (state.phase === "final") return timerLeft(room, "final");
  return null;
}

/** Who the table waits on (or is played for by the autopilot), with the grace time left. */
function absentTurn(room: Room<State>): AbsentTurn | null {
  const state = room.state;
  const id = absentOnTurn(room);
  if (!id) return null;
  const key = autoKey(state);
  const left = key && !state.autopilotIds.includes(id) ? timerLeft(room, key) : null;
  return { playerId: id, name: room.getPlayer(id)?.name ?? "Jogador", inMs: left ?? 0 };
}

function viewEnv(room: Room<State>): ViewEnv {
  return { now: room.now(), nextInMs: nextInMs(room), absent: absentTurn(room) };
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
  clearTimers(state);
  room.endGame(scores(room));
  return true;
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "tijolinhos",
  name: "Tijolinhos",
  description:
    "Monte grupos e sequências de peças numeradas, reorganize a mesa e seja o primeiro a esvaziar o suporte.",
  minPlayers: MIN_SEATS,
  maxPlayers: MAX_SEATS,
  hasTutorial: true,
  category: "classic",
  soloPlayers: SOLO_SEATS,

  createState: (players) => createInitialState(players),
  parseInput,

  decideBot: (room, bot) =>
    decideBotStep(room.state, bot.id, room.state.options.botLevel, () => room.random()),

  onStart(room) {
    // Only bots at the table (tests): nobody can press "start", so it begins by itself.
    if (room.state.phase === "setup" && activeSeatIds(room.state).every((id) => !isHuman(room, id))) {
      emitAll(room, startRound(room.state, makeCtx(room)));
    }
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
      emitAll(room, removeSeat(state, player.id, makeCtx(room)));
      if (!endIfNoHumans(room)) reconcile(room);
      return;
    }
    reconcile(room);
  },

  onInput(room, player, input) {
    run(room, player.id, input);
  },

  onHostInput(room, input) {
    if (input.type !== "next_round" || room.state.phase !== "round_end") return;
    emitAll(room, advanceFromRoundEnd(room.state, makeCtx(room)));
    reconcile(room);
  },

  getHostView: (room) => buildHostView(room.state, viewEnv(room)),

  getPlayerView: (room, player) =>
    buildPlayerView(room.state, player, { ...viewEnv(room), configurerId: configurerId(room) }),
});
