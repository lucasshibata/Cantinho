import { defineGame } from "@party-games/game-sdk";
import type { Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import {
  CHOOSE_MS,
  FINAL_MS,
  REVEAL_MS,
  autoPlayMissing,
  createInitialState,
  finalScores,
  hasDeparted,
  isLastRound,
  isRoundComplete,
  matchWinners,
  parseInput,
  playCard,
  resolveRound,
  startRound,
} from "./rules";
import type {
  GameEvent,
  HostView,
  Input,
  Outcome,
  PlayerStatus,
  PlayerView,
  RoundRecord,
  State,
} from "./types";

export type {
  Card,
  Element,
  GameEvent,
  HostView,
  Input,
  Outcome,
  Phase,
  PlayerStatus,
  PlayerView,
  Reason,
  RoundRecord,
  State,
} from "./types";

/** Pending timer per game state (kept out of the JSON-friendly state). */
const timers = new WeakMap<State, Cancel>();

function emit(room: Room<State>, event: GameEvent): void {
  room.emit(event);
}

function setTimer(room: Room<State>, ms: number, callback: () => void): void {
  timers.get(room.state)?.();
  timers.set(room.state, room.schedule(ms, callback));
}

function clearTimer(room: Room<State>): void {
  timers.get(room.state)?.();
  timers.delete(room.state);
}

function endEarly(room: Room<State>): void {
  clearTimer(room);
  room.endGame(
    finalScores(
      room.state,
      room.players.map((p) => p.id),
    ),
  );
}

function beginRound(room: Room<State>, round: number): void {
  startRound(room.state, round, room.now());
  setTimer(room, CHOOSE_MS, () => closeRound(room));
}

/** Plays a random card for whoever is missing, then reveals the round. */
function closeRound(room: Room<State>): void {
  if (room.state.phase !== "choosing") return;
  const auto = autoPlayMissing(room.state, room.random);
  const record = resolveRound(room.state, auto);
  emit(room, { type: "reveal", winnerId: record.winnerId });
  setTimer(room, REVEAL_MS, () => afterReveal(room));
}

function afterReveal(room: Room<State>): void {
  if (!isLastRound(room.state)) {
    beginRound(room, room.state.round + 1);
    return;
  }
  room.state.phase = "final";
  emit(room, { type: "game_over", winnerIds: matchWinners(room.state) });
  room.announceEnd(FINAL_MS);
  setTimer(room, FINAL_MS, () =>
    room.endGame(
      finalScores(
        room.state,
        room.players.map((p) => p.id),
      ),
    ),
  );
}

/** The game is a duel: it can't go on if a participant left for good. Returns true if ended. */
function reconcile(room: Room<State>): boolean {
  if (room.state.phase === "final") return false;
  if (hasDeparted(room.state, room.players)) {
    endEarly(room);
    return true;
  }
  return false;
}

function opponentOf(state: State, playerId: string): string | null {
  return state.playerIds.find((id) => id !== playerId) ?? null;
}

function outcomeOf(record: RoundRecord, playerId: string): Outcome {
  if (record.winnerId === null) return "draw";
  return record.winnerId === playerId ? "win" : "lose";
}

function playerStatus(state: State, playerId: string): PlayerStatus {
  if (!state.playerIds.includes(playerId)) return "spectator";
  if (state.phase === "final") return "final";
  if (state.phase === "reveal") return "reveal";
  return playerId in state.chosen ? "waiting" : "choosing";
}

function remainingMs(room: Room<State>): number | null {
  const { phase, deadline } = room.state;
  return phase === "choosing" && deadline !== null ? Math.max(0, deadline - room.now()) : null;
}

function currentReveal(state: State): RoundRecord | null {
  return state.phase === "reveal" ? (state.history[state.history.length - 1] ?? null) : null;
}

function finalOutcome(state: State, playerId: string): Outcome | null {
  if (state.phase !== "final") return null;
  const winners = matchWinners(state);
  if (winners.length === 0) return "draw";
  return winners.includes(playerId) ? "win" : "lose";
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "elemental-cards",
  name: "Duelo Elemental",
  description:
    "Duelo de cartas para dois: água vence fogo, fogo vence gelo, gelo vence água. No mesmo elemento, o maior número ganha. Cinco rodadas!",
  minPlayers: 2,
  maxPlayers: 2,
  hasTutorial: true,

  createState: (players, random) => createInitialState(players, random),
  parseInput,

  decideBot: (room, bot) => decideBot(room.state, bot.id, () => room.random()),

  onStart(room) {
    if (reconcile(room)) return;
    beginRound(room, 1);
  },

  onPlayerJoin() {
    // Reconnected: keeps the hand and any card already picked. Nothing to do.
  },

  onPlayerLeave(room, _player: GamePlayer, reason) {
    // A dropped phone may come back: the choosing timeout plays for them meanwhile.
    if (reason === "left") reconcile(room);
  },

  onInput(room, player, input) {
    if (playCard(room.state, player.id, input.cardId) !== "accepted") return;
    emit(room, { type: "card_played", playerId: player.id });
    if (isRoundComplete(room.state)) {
      clearTimer(room);
      closeRound(room);
    }
  },

  getHostView(room): HostView {
    const s = room.state;
    return {
      phase: s.phase,
      round: s.round,
      totalRounds: s.totalRounds,
      remainingMs: remainingMs(room),
      players: s.playerIds.map((playerId) => ({
        playerId,
        wins: s.wins[playerId] ?? 0,
        hasChosen: playerId in s.chosen,
        cardsLeft: s.hands[playerId]?.length ?? 0,
      })),
      reveal: currentReveal(s),
      history: s.history,
      winnerIds: s.phase === "final" ? matchWinners(s) : [],
    };
  },

  getPlayerView(room, player): PlayerView {
    const s = room.state;
    const status = playerStatus(s, player.id);
    const opponentId = status === "spectator" ? null : opponentOf(s, player.id);
    const reveal = currentReveal(s);
    const mine = reveal?.plays.find((p) => p.playerId === player.id);
    const theirs = reveal?.plays.find((p) => p.playerId !== player.id);
    return {
      phase: s.phase,
      round: s.round,
      totalRounds: s.totalRounds,
      status,
      hand: s.hands[player.id] ?? [],
      chosenCardId: s.chosen[player.id] ?? null,
      remainingMs: remainingMs(room),
      wins: s.wins[player.id] ?? 0,
      opponentId,
      opponentWins: opponentId ? (s.wins[opponentId] ?? 0) : 0,
      opponentHasChosen: opponentId !== null && opponentId in s.chosen,
      outcomes:
        status === "spectator" ? [] : s.history.map((record) => outcomeOf(record, player.id)),
      reveal:
        reveal && mine && theirs
          ? {
              myCard: mine.card,
              opponentCard: theirs.card,
              outcome: outcomeOf(reveal, player.id),
              reason: reveal.reason,
            }
          : null,
      finalOutcome: status === "spectator" ? null : finalOutcome(s, player.id),
    };
  },
});
