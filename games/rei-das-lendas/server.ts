import { defineGame } from "@party-games/game-sdk";
import type { AbsentTurn, Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { chooseBotInput, decideBot } from "./bot";
import {
  AUTOPILOT_AFTER_MS,
  AUTOPILOT_STEP_MS,
  FINAL_MS,
  MAX_SEATS,
  MIN_SEATS,
  SOLO_SEATS,
  YIELD_ABSENT_MS,
} from "./constants";
import {
  abandon,
  advancePick,
  applyInput,
  beginPicking,
  closeYield,
  createInitialState,
  finalScores,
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

/** The disconnected human whose turn it is (rolling or buying), if any. */
function absentOnTurn(room: Room<State>): string | null {
  const state = room.state;
  if (state.phase !== "rolling" && state.phase !== "buying") return null;
  const player = room.getPlayer(state.turnId);
  return player && !player.isBot && !player.connected ? player.id : null;
}

/** Safe fallback when the bot brain has nothing: roll, else resolve, else end the turn. */
function defaultInput(state: State, id: string): Input | null {
  const view = buildPlayerView(state, { id }, { now: 0, nextInMs: null });
  if (view.canRoll) return { type: "roll" };
  if (view.canResolve) return { type: "resolve" };
  if (view.canEndTurn) return { type: "end_turn" };
  return null;
}

/** Plays one step of the turn of an absent human with the bot brain. */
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

/** Absent humans asked to leave/stay answer through the bot brain. */
function answerForAbsent(room: Room<State>): void {
  const state = room.state;
  const pending = state.pendingYield;
  if (state.phase !== "yield" || !pending) return;
  for (const id of [...pending.askedIds]) {
    if (state.phase !== "yield" || !state.pendingYield) break;
    if (id in state.pendingYield.answers) continue;
    const p = room.getPlayer(id);
    if (!p || p.isBot || p.connected) continue;
    const input = chooseBotInput(state, id, () => room.random());
    if (!input || input.type !== "yield") continue;
    const result = applyInput(state, id, input, makeCtx(room));
    if (result.ok) emitAll(room, result.events);
  }
  reconcile(room);
}

/**
 * Keeps exactly one timer matching the situation: the stage of the creature pick, the leave/stay prompt (absent humans answer
 * early, the rest stay at the deadline), the scoreboard in `final`, and the autopilot while a
 * disconnected human is on turn. Connected humans have no timer at all.
 */
function reconcile(room: Room<State>): void {
  const state = room.state;
  let key: string | null = null;
  if (state.phase === "final") key = "final";
  else if (state.phase === "picking" && state.pick) key = `pick:${state.pick.stage}`;
  else if (state.phase === "yield" && state.pendingYield) key = `yield:${state.resolutionSeq}`;
  else if (absentOnTurn(room)) key = `auto:${state.turnNo}`;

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
  } else if (state.phase === "yield" && state.pendingYield) {
    const remaining = state.pendingYield.deadline - room.now();
    const absentMs = Math.min(YIELD_ABSENT_MS, remaining);
    setTimer(room, key, [
      { ms: absentMs, fire: () => answerForAbsent(room) },
      {
        ms: remaining,
        fire: () => {
          if (state.phase !== "yield") return;
          emitAll(room, closeYield(state, makeCtx(room)));
          reconcile(room);
        },
      },
    ]);
  } else {
    const id = state.turnId;
    const delay = state.autopilotIds.includes(id) ? AUTOPILOT_STEP_MS : AUTOPILOT_AFTER_MS;
    setTimer(room, key, [
      {
        ms: delay,
        fire: () => {
          if (absentOnTurn(room) === id && state.turnId === id) playForAbsent(room, id);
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
  const id = absentOnTurn(room);
  if (!id) return null;
  const timer = timers.get(state);
  const waiting = timer?.key === `auto:${state.turnNo}` && !state.autopilotIds.includes(id);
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
