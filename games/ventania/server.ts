import { defineGame, rollOnce, between } from "@party-games/game-sdk";
import type { Cancel, Room } from "@party-games/game-sdk";
import { botInput, decideBotCommand } from "./bot";
import {
  BOT_MAX_MS,
  BOT_MIN_MS,
  BOT_OFFER_WAIT_MS,
  MAX_SEATS,
  MIN_SEATS,
  SOLO_SEATS,
} from "./constants";
import {
  applyInput,
  begin,
  createInitialState,
  finalScores,
  handleTimeout,
  parseInput,
  playerDropped,
  playerReturned,
  removeSeat,
  settle,
  startMatch,
} from "./rules";
import { activeIds, type Ctx } from "./network";
import { incomingOffer } from "./trade";
import type { GameEvent, HostView, Input, PlayerView, State } from "./types";
import { buildPlayerView, buildPublicView } from "./views";

export type * from "./types";

/** Server-only clock bookkeeping, kept out of the JSON state. */
interface Clock {
  key: string | null;
  cancel: Cancel | null;
  /** Time left while the clocks are stopped. */
  pausedLeft: number | null;
  announced: boolean;
}

const clocks = new WeakMap<State, Clock>();

function clockOf(state: State): Clock {
  let clock = clocks.get(state);
  if (!clock) {
    clock = { key: null, cancel: null, pausedLeft: null, announced: false };
    clocks.set(state, clock);
  }
  return clock;
}

/** Humans are in the match but none is connected. */
function isPaused(room: Room<State>): boolean {
  const humans = room.players.filter((p) => !p.isBot);
  return humans.length > 0 && !humans.some((p) => p.connected);
}

/** The VIP configures and starts; without them, the first person who is here. */
function leaderId(room: Room<State>): string | null {
  const humans = room.players.filter(
    (p) => !p.isBot && p.connected && activeIds(room.state).includes(p.id),
  );
  return (humans.find((p) => p.isVip) ?? humans[0])?.id ?? null;
}

const nameOf = (room: Room<State>) => (id: string) => room.getPlayer(id)?.name ?? "Alguém";

function makeCtx(room: Room<State>): Ctx {
  return {
    now: room.now(),
    random: () => room.random(),
    connected: (id) => {
      const p = room.getPlayer(id);
      return p ? p.isBot || p.connected : false;
    },
    nameOf: nameOf(room),
    leaderId: leaderId(room),
  };
}

function emitAll(room: Room<State>, events: readonly GameEvent[]): void {
  for (const event of events) room.emit(event);
}

const scores = (room: Room<State>) =>
  finalScores(
    room.state,
    room.players.map((p) => p.id),
  );

function onClock(room: Room<State>): void {
  if (room.state.phase === "final") {
    room.endGame(scores(room));
    return;
  }
  emitAll(room, handleTimeout(room.state, makeCtx(room)));
  emitAll(room, settle(room.state, makeCtx(room)));
  reconcile(room);
}

function stopClock(clock: Clock): void {
  clock.cancel?.();
  clock.cancel = null;
  clock.key = null;
}

/** Keeps exactly one timer, for the running clock of the state; pauses it when nobody is here. */
function reconcile(room: Room<State>): void {
  const state = room.state;
  const clock = clockOf(state);
  if (isPaused(room)) {
    if (state.deadlineAt !== null) {
      clock.pausedLeft = Math.max(0, state.deadlineAt - room.now());
      state.deadlineAt = null;
      clock.announced = false;
    }
    stopClock(clock);
    return;
  }
  if (clock.pausedLeft !== null) {
    state.deadlineAt = room.now() + clock.pausedLeft;
    clock.pausedLeft = null;
  }
  if (state.deadlineAt === null) {
    // No clock (placement, or no time limit): a timer left from before must not fire.
    stopClock(clock);
    return;
  }
  const key = `${state.phaseSeq}:${state.deadlineAt}`;
  if (clock.key === key) return;
  stopClock(clock);
  const left = Math.max(0, state.deadlineAt - room.now());
  clock.key = key;
  clock.cancel = room.schedule(left, () => onClock(room));
  if (state.phase === "final" && !clock.announced) {
    clock.announced = true;
    room.announceEnd(left);
  }
}

const viewEnv = (room: Room<State>) => ({
  now: room.now(),
  paused: isPaused(room),
  nameOf: nameOf(room),
  leaderId: leaderId(room),
});

/** A connected person can still accept an offer of this bot. */
function personMayAnswer(room: Room<State>, botId: string): boolean {
  return room.state.offers.some(
    (o) =>
      o.fromId === botId &&
      room.players.some(
        (p) => !p.isBot && p.connected && incomingOffer(room.state, p.id, o.id) !== null,
      ),
  );
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "ventania",
  name: "Ventania",
  description:
    "Ilhas voadoras: role os dados, colha recursos, negocie e erga bases nas nuvens. Cuidado com o Guardião dos Céus!",
  category: "classic",
  minPlayers: MIN_SEATS,
  maxPlayers: MAX_SEATS,
  hasTutorial: true,
  soloPlayers: SOLO_SEATS,

  createState: (players, random) =>
    createInitialState(
      players.map((p) => p.id),
      random,
    ),
  parseInput,

  decideBot(room, bot) {
    const state = room.state;
    const isBot = (id: string) => room.getPlayer(id)?.isBot === true;
    const command = decideBotCommand(state, bot.id, isBot);
    if (!command) return null;
    const key = `${state.phaseSeq}:${JSON.stringify(command)}`;
    const roll = rollOnce(state, `delay:${bot.id}:${key}`, () => room.random());
    return {
      input: botInput(state, bot.id, command),
      key,
      delayMs:
        command.type === "end_turn" && personMayAnswer(room, bot.id)
          ? BOT_OFFER_WAIT_MS
          : between(BOT_MIN_MS, BOT_MAX_MS, roll),
    };
  },

  onStart(room) {
    emitAll(room, startMatch(room.state, makeCtx(room)));
    // Only bots at the table (tests): nobody can press "start".
    if (room.players.every((p) => p.isBot)) emitAll(room, begin(room.state, makeCtx(room)));
    reconcile(room);
  },

  onPlayerJoin(room, player) {
    reconcile(room);
    playerReturned(room.state, player.id, makeCtx(room));
    emitAll(room, settle(room.state, makeCtx(room)));
    reconcile(room);
  },

  onPlayerLeave(room, player, reason) {
    if (reason === "left") {
      emitAll(room, removeSeat(room.state, player.id, makeCtx(room)));
      // Nobody human left: closes with what there is.
      if (!player.isBot && !room.players.some((p) => !p.isBot)) {
        stopClock(clockOf(room.state));
        room.endGame(scores(room));
        return;
      }
    } else {
      emitAll(room, playerDropped(room.state, player.id, makeCtx(room)));
    }
    reconcile(room);
  },

  onInput(room, player, input) {
    const result = applyInput(room.state, player.id, input, makeCtx(room));
    if (result.ok) emitAll(room, result.events);
    reconcile(room);
  },

  getHostView: (room) => buildPublicView(room.state, viewEnv(room)),
  getPlayerView: (room, player) => buildPlayerView(room.state, player.id, viewEnv(room)),
});
