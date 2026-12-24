import { defineGame } from "@party-games/game-sdk";
import type { Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { matchAt, stageName, upcomingFor } from "./bracket";
import {
  BRACKET_MS,
  FINAL_MS,
  REVEAL_MS,
  autoPlayMissing,
  callNextFight,
  canGuess,
  canStart,
  closeFight,
  configure,
  createInitialState,
  fightWinner,
  finalScores,
  guess,
  handElements,
  isRoundComplete,
  parseInput,
  pickDuelists,
  placementOf,
  playCard,
  presentIds,
  resolveRound,
  setFighters,
  startRound,
  startTournament,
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

export type { Card, Element, GameEvent, HostView, Input, PlayerView, State } from "./types";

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

function finish(room: Room<State>): void {
  clearTimer(room);
  room.endGame(
    finalScores(
      room.state,
      room.players.map((p) => p.id),
    ),
  );
}

const isBot = (room: Room<State>, id: string): boolean => room.getPlayer(id)?.isBot ?? false;

/** The VIP is in charge; without a connected VIP, the first connected human. */
function chiefId(room: Room<State>): string | null {
  const humans = room.players.filter((p) => !p.isBot && p.connected);
  return (humans.find((p) => p.isVip) ?? humans[0])?.id ?? null;
}

function start(room: Room<State>): void {
  const s = room.state;
  if (!canStart(s)) return;
  if (s.settings.mode === "tournament") {
    startTournament(s, room.random);
    toNextFight(room);
    return;
  }
  setFighters(s, pickDuelists(s, (id) => isBot(room, id), room.random), room.random);
  beginRound(room, 1);
}

/** Shows the bracket for a while, then the next fight starts; or ends the tournament. */
function toNextFight(room: Room<State>): void {
  const s = room.state;
  if (!callNextFight(s, room.random)) {
    showFinal(room);
    return;
  }
  s.deadline = room.now() + BRACKET_MS;
  emit(room, { type: "bracket" });
  setTimer(room, BRACKET_MS, () => beginRound(room, 1));
}

function beginRound(room: Room<State>, round: number): void {
  const s = room.state;
  startRound(s, round, room.now());
  setTimer(room, s.settings.chooseSeconds * 1000, () => closeRound(room));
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
  const winnerId = fightWinner(room.state, room.random);
  if (winnerId) endFight(room, winnerId, false);
  else beginRound(room, room.state.round + 1);
}

function endFight(room: Room<State>, winnerId: string, walkover: boolean): void {
  const s = room.state;
  closeFight(s, winnerId, walkover);
  if (s.bracket) {
    toNextFight(room);
    return;
  }
  s.championId = winnerId;
  showFinal(room);
}

function showFinal(room: Room<State>): void {
  const s = room.state;
  s.phase = "final";
  s.deadline = null;
  emit(room, { type: "game_over", winnerIds: s.championId ? [s.championId] : [] });
  room.announceEnd(FINAL_MS);
  setTimer(room, FINAL_MS, () => finish(room));
}

/** Someone left for good: out of the setup, or a walkover in the current fight. */
function handleDeparture(room: Room<State>, playerId: string): void {
  const s = room.state;
  if (!s.participantIds.includes(playerId) || s.removedIds.includes(playerId)) return;
  s.removedIds.push(playerId);
  s.settings = {
    ...s.settings,
    duelIds: s.settings.duelIds.filter((id) => id !== playerId),
  };
  if (s.phase === "final") return;
  if (s.phase === "setup") {
    if (presentIds(s).length < 2) finish(room);
    return;
  }
  const opponentId = opponentOf(s, playerId);
  if (s.playerIds.includes(playerId) && opponentId) endFight(room, opponentId, true);
}

function handleControl(room: Room<State>, input: Input): void {
  const s = room.state;
  if (input.type === "configure") configure(s, input.settings);
  if (input.type === "start") start(room);
  if (input.type === "next_fight" && s.phase === "bracket") beginRound(room, 1);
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
  const { deadline } = room.state;
  return deadline !== null ? Math.max(0, deadline - room.now()) : null;
}

function currentReveal(state: State): RoundRecord | null {
  return state.phase === "reveal" ? (state.history[state.history.length - 1] ?? null) : null;
}

function nextFightOf(state: State, playerId: string): PlayerView["nextFight"] {
  const ref = state.bracket && upcomingFor(state.bracket, playerId);
  const match = state.bracket && ref ? matchAt(state.bracket, ref) : undefined;
  if (!state.bracket || !ref || !match) return null;
  return {
    stage: stageName(ref.round, state.bracket.length),
    opponentId: match.a === playerId ? match.b : match.a,
  };
}

/** What the fight looks like from one phone. */
function fightView(state: State, playerId: string) {
  const status = playerStatus(state, playerId);
  const fighting = state.playerIds.includes(playerId);
  const opponentId = fighting ? opponentOf(state, playerId) : null;
  const reveal = currentReveal(state);
  const mine = reveal?.plays.find((p) => p.playerId === playerId);
  const theirs = reveal?.plays.find((p) => p.playerId !== playerId);
  return {
    status,
    hand: state.hands[playerId] ?? [],
    chosenCardId: state.chosen[playerId] ?? null,
    wins: state.wins[playerId] ?? 0,
    opponentId,
    opponentWins: opponentId ? (state.wins[opponentId] ?? 0) : 0,
    opponentHasChosen: opponentId !== null && opponentId in state.chosen,
    opponentElements:
      opponentId && state.settings.openElements ? handElements(state, opponentId) : null,
    outcomes: fighting ? state.history.map((record) => outcomeOf(record, playerId)) : [],
    reveal:
      reveal && mine && theirs
        ? {
            myCard: mine.card,
            opponentCard: theirs.card,
            outcome: outcomeOf(reveal, playerId),
            reason: reveal.reason,
          }
        : null,
  };
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "elemental-cards",
  name: "Duelo Elemental",
  description:
    "Duelo de cartas: água vence fogo, fogo vence gelo, gelo vence água. Só dois jogam o Duelo, ou a turma toda disputa o Torneio!",
  minPlayers: 2,
  maxPlayers: 12,
  // Alone with bots there is a table big enough for a small tournament.
  soloPlayers: 4,
  hasTutorial: true,

  createState: (players) => createInitialState(players),
  parseInput,

  decideBot: (room, bot) =>
    decideBot(
      room.state,
      bot.id,
      () => room.random(),
      room.state.playerIds.every((id) => isBot(room, id)),
    ),

  onStart() {
    // Waits in `setup` until the TV or the VIP starts.
  },

  onPlayerJoin() {
    // Reconnected: keeps the hand and any card already picked. Nothing to do.
  },

  onPlayerLeave(room, player: GamePlayer, reason) {
    // A dropped phone may come back: the choosing timeout plays for them meanwhile.
    if (reason === "left") handleDeparture(room, player.id);
  },

  /** The TV sets the match up and calls the fights; it never plays. */
  onHostInput: handleControl,

  onInput(room, player, input) {
    const s = room.state;
    if (input.type === "guess") {
      guess(s, player.id, input.playerId);
      return;
    }
    if (input.type !== "play") {
      if (player.id === chiefId(room)) handleControl(room, input);
      return;
    }
    if (playCard(s, player.id, input.cardId) !== "accepted") return;
    emit(room, { type: "card_played", playerId: player.id });
    if (isRoundComplete(s)) {
      clearTimer(room);
      closeRound(room);
    }
  },

  getHostView(room): HostView {
    const s = room.state;
    return {
      phase: s.phase,
      settings: s.settings,
      participantIds: presentIds(s),
      bracket: s.bracket,
      current: s.current,
      fight: s.fight,
      lastFight: s.lastFight,
      guesses: Object.entries(s.guesses).map(([playerId, targetId]) => ({ playerId, targetId })),
      topGuessers:
        s.phase === "final"
          ? presentIds(s)
              .map((playerId) => ({ playerId, hits: s.guessHits[playerId] ?? 0 }))
              .filter((g) => g.hits > 0)
              .sort((a, b) => b.hits - a.hits)
              .slice(0, 3)
          : [],
      bestOf: s.bestOf,
      round: s.round,
      remainingMs: remainingMs(room),
      players: s.playerIds.map((playerId) => ({
        playerId,
        wins: s.wins[playerId] ?? 0,
        hasChosen: playerId in s.chosen,
        cardsLeft: s.hands[playerId]?.length ?? 0,
        elements: s.settings.openElements ? handElements(s, playerId) : null,
      })),
      reveal: currentReveal(s),
      history: s.history,
      championId: s.phase === "final" ? s.championId : null,
    };
  },

  getPlayerView(room, player): PlayerView {
    const s = room.state;
    const inCharge = player.id === chiefId(room);
    const duelist = !s.bracket && s.playerIds.includes(player.id);
    return {
      phase: s.phase,
      mode: s.settings.mode,
      setup:
        s.phase === "setup" && inCharge
          ? { settings: s.settings, participantIds: presentIds(s) }
          : null,
      canCallFight: s.phase === "bracket" && inCharge,
      fight: s.fight,
      stage: s.bracket && s.current ? stageName(s.current.round, s.bracket.length) : null,
      fighters: s.playerIds.map((playerId) => ({ playerId, wins: s.wins[playerId] ?? 0 })),
      lastFight: s.lastFight,
      roundWinnerId: currentReveal(s)?.winnerId ?? null,
      canGuess: canGuess(s, player.id),
      myGuess: s.guesses[player.id] ?? null,
      guessHits: s.guessHits[player.id] ?? 0,
      nextFight: nextFightOf(s, player.id),
      placement: placementOf(s, player.id),
      bestOf: s.bestOf,
      round: s.round,
      remainingMs: remainingMs(room),
      ...fightView(s, player.id),
      finalOutcome:
        s.phase === "final" && duelist ? (s.championId === player.id ? "win" : "lose") : null,
    };
  },
});
