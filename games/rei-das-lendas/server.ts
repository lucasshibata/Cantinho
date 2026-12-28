import { defineGame } from "@party-games/game-sdk";
import type { AbsentTurn, Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { chooseBotInput, decideBot } from "./bot";
import {
  AUTOPILOT_AFTER_MS,
  AUTOPILOT_STEP_MS,
  FINAL_MS,
  LAST_ROLL_MS,
  MAX_SEATS,
  MIN_SEATS,
  SOLO_SEATS,
} from "./constants";
import {
  abandon,
  advancePick,
  applyInput,
  beginPicking,
  createInitialState,
  finalScores,
  lastRollDone,
  parseInput,
  removeSeat,
  type Ctx,
} from "./rules";
import { buildHostView, buildPlayerView, type ViewOptions } from "./views";
import type { GameEvent, HostView, Input, PlayerView, State } from "./types";

export type {
  BuyOption,
  CardDef,
  DicePreview,
  Die,
  EndReason,
  Face,
  GameEvent,
  HostView,
  Hit,
  Input,
  MarketSlotView,
  Phase,
  PickStage,
  PickView,
  PlayerView,
  Resolution,
  SeatView,
  SpotId,
  State,
  YieldView,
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

/** Schedules one or more callbacks under one key; the first to fire clears the entry only if last. */
function setTimer(
  room: Room<State>,
  key: string,
  steps: readonly { ms: number; fire: () => void }[],
): void {
  const state = room.state;
  const cancels: Cancel[] = [];
  steps.forEach((step, i) => {
    cancels.push(
      room.schedule(Math.max(0, step.ms), () => {
        if (i === steps.length - 1) timers.delete(state);
        step.fire();
      }),
    );
  });
  const last = steps[steps.length - 1];
  timers.set(state, {
    key,
    endsAt: room.now() + (last ? Math.max(0, last.ms) : 0),
    cancel: () => cancels.forEach((c) => c()),
  });
}

function isAbsentHuman(room: Room<State>, id: string): boolean {
  const player = room.getPlayer(id);
  return player !== undefined && !player.isBot && !player.connected;
}

/** The disconnected human the match is waiting on: on turn, or asked to leave/stay. */
function awaitedAbsent(room: Room<State>): string | null {
  const { phase, turnId, pendingYield } = room.state;
  if (phase === "yield" && pendingYield) {
    const { askedIds, answers } = pendingYield;
    return askedIds.find((id) => !(id in answers) && isAbsentHuman(room, id)) ?? null;
  }
  if (phase !== "rolling" && phase !== "buying") return null;
  // The dice of the last roll resolve by themselves: nobody is awaited.
  if (lastRollDone(room.state)) return null;
  return isAbsentHuman(room, turnId) ? turnId : null;
}

/** Timer key of the autopilot for `id` in this situation. */
function autoKey(state: State, id: string): string {
  return state.phase === "yield" ? `yield:${state.resolutionSeq}:${id}` : `auto:${state.turnNo}`;
}

/** Safe fallback when the bot brain has nothing: stay, else roll, else resolve, else end the turn. */
function defaultInput(state: State, id: string): Input | null {
  const view = buildPlayerView(state, { id }, { now: 0, nextInMs: null });
  if (view.mustYield) return { type: "yield", leave: false };
  if (view.canRoll) return { type: "roll" };
  if (view.canResolve) return { type: "resolve" };
  if (view.canEndTurn) return { type: "end_turn" };
  return null;
}

/** Plays one step (of the turn, or the leave/stay answer) of an absent human with the bot brain. */
function playForAbsent(room: Room<State>, playerId: string): void {
  const state = room.state;
  if (!state.autopilotIds.includes(playerId)) state.autopilotIds.push(playerId);
  const ctx = makeCtx(room);
  const brain = chooseBotInput(state, playerId, () => room.random());
  let result = brain ? applyInput(state, playerId, brain, ctx) : null;
  if (!result || !result.ok) {
    const fallback = defaultInput(state, playerId);
    result = fallback ? applyInput(state, playerId, fallback, ctx) : null;
  }
  if (result?.ok) emitAll(room, result.events);
  reconcile(room);
}

/**
 * Keeps exactly one timer matching the situation: the stage of the creature pick,
 * the last roll on the table (time to read the dice), the scoreboard in `final`,
 * and the autopilot while the match waits on a disconnected human.
 * After the pick, connected humans have no timer to decide anything, not even to leave or stay.
 */
function reconcile(room: Room<State>): void {
  const state = room.state;
  const absentId = awaitedAbsent(room);
  let key: string | null = null;
  if (state.phase === "final") key = "final";
  else if (state.phase === "picking" && state.pick) key = `pick:${state.pick.stage}`;
  else if (lastRollDone(state)) key = `last-roll:${state.turnNo}`;
  else if (absentId) key = autoKey(state, absentId);

  const current = timers.get(state);
  if (current && current.key === key) return;
  clearTimer(state);
  if (key === null) return;

  if (state.phase === "final") {
    setTimer(room, key, [{ ms: FINAL_MS, fire: () => room.endGame(scores(room)) }]);
    room.announceEnd(FINAL_MS);
  } else if (state.phase === "picking" && state.pick) {
    const fire = () => {
      emitAll(room, advancePick(state, makeCtx(room)));
      reconcile(room);
    };
    setTimer(room, key, [{ ms: state.pick.endsAt - room.now(), fire }]);
  } else if (lastRollDone(state)) {
    const fire = () => {
      const result = applyInput(state, state.turnId, { type: "resolve" }, makeCtx(room));
      if (result.ok) emitAll(room, result.events);
      reconcile(room);
    };
    setTimer(room, key, [{ ms: LAST_ROLL_MS, fire }]);
  } else if (absentId) {
    const delay = state.autopilotIds.includes(absentId) ? AUTOPILOT_STEP_MS : AUTOPILOT_AFTER_MS;
    setTimer(room, key, [
      {
        ms: delay,
        fire: () => {
          if (awaitedAbsent(room) === absentId) playForAbsent(room, absentId);
          else reconcile(room);
        },
      },
    ]);
  }
}

function nextInMs(room: Room<State>): number | null {
  const timer = timers.get(room.state);
  return timer && room.state.phase === "final" ? Math.max(0, timer.endsAt - room.now()) : null;
}

/** Who the table waits on (or is played for by the autopilot), with the time left of the grace. */
function absentTurn(room: Room<State>): AbsentTurn | null {
  const state = room.state;
  const id = awaitedAbsent(room);
  if (!id) return null;
  const timer = timers.get(state);
  const waiting = timer?.key === autoKey(state, id) && !state.autopilotIds.includes(id);
  return {
    playerId: id,
    name: room.getPlayer(id)?.name ?? "Jogador",
    inMs: waiting && timer ? Math.max(0, timer.endsAt - room.now()) : 0,
  };
}

function viewOptions(room: Room<State>): ViewOptions {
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

/** No human left in the match: closes it at once. */
function endIfNoHumans(room: Room<State>): boolean {
  const state = room.state;
  if (state.phase === "final" && timers.has(state)) return false;
  const humanLeft = state.seatIds.some(
    (id) => isHuman(room, id) && state.monsters[id]?.removed === false,
  );
  if (humanLeft) return false;
  clearTimer(state);
  emitAll(room, abandon(state));
  room.endGame(scores(room));
  return true;
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "rei-das-lendas",
  name: "Rei das Lendas",
  description:
    "Role os dados, brigue pelo Olimpo e vire a lenda mais famosa da mitologia. Compre cartas e cuidado com as pancadas!",
  minPlayers: MIN_SEATS,
  maxPlayers: MAX_SEATS,
  hasTutorial: true,
  category: "classic",
  soloPlayers: SOLO_SEATS,

  createState: (players, random) => createInitialState(players, random),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    beginPicking(room.state, makeCtx(room));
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

  getHostView: (room) => buildHostView(room.state, viewOptions(room)),

  getPlayerView: (room, player) => buildPlayerView(room.state, player, viewOptions(room)),
});
