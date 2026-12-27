/*
 * Noite de Trívia: fluxo da partida no servidor.
 * setup -> round_intro -> reading -> answering -> reveal -> leaderboard | round_ranking | final.
 * Os tempos são do servidor. Entre as perguntas, as telas avançam sozinhas (`auto`) ou esperam a TV.
 */
import { defineGame, type GamePlayer, type Room } from "@party-games/game-sdk";
import { MAX_PLAYERS_PER_ROOM } from "@party-games/protocol";
import {
  AUTO_EXPLANATION_CHAR_MS,
  AUTO_EXPLANATION_MAX_MS,
  AUTO_LEADERBOARD_MS,
  AUTO_REVEAL_MS,
  AUTO_ROUND_INTRO_MS,
  AUTO_ROUND_RANKING_MS,
  MAX_ERRORS_SHOWN,
  QUIZ_MAX_BYTES,
  READING_MS,
} from "./constants";
import { buildPreview, parseQuiz } from "./parser";
import {
  EMPTY_STATS,
  answerPoints,
  createInitialState,
  placePoints,
  prepareRounds,
  type Phase,
  type State,
} from "./rules";
import type { AnswerInput, GameEvent, HostView, Input, OptionIndex, PlayerView } from "./types";
import {
  buildHostView,
  buildPlayerView,
  currentQuestion,
  currentRound,
  eligiblePlayers,
  ranking,
} from "./views";

export type { State } from "./rules";

type TRoom = Room<State>;

const emit = (room: TRoom, type: GameEvent["type"]): void => room.emit({ type } satisfies GameEvent);

function stopTimer(state: State): void {
  state.cancelTimer?.();
  state.cancelTimer = null;
}

const without = <T>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([id]) => id !== key));

/** Troca de tela: cancela o tempo, tira a pausa, sobe o `step` e arma o avanço automático. */
function enter(room: TRoom, phase: Phase): void {
  const state = room.state;
  stopTimer(state);
  state.paused = null;
  state.phase = phase;
  state.step++;
  armAutoAdvance(room);
}

/* ---------------------------------- Timers ---------------------------------- */

const isTimed = (phase: Phase): boolean => phase === "reading" || phase === "answering";

function runTimer(room: TRoom, ms: number): void {
  const state = room.state;
  stopTimer(state);
  state.deadline = room.now() + ms;
  state.cancelTimer = room.schedule(ms, () => {
    if (state.phase === "reading") openAnswers(room);
    else if (state.phase === "answering") reveal(room);
    else advance(room);
  });
}

/** Tempo da tela de espera atual no modo automático; null nas que não avançam sozinhas. */
function autoAdvanceMs(state: State): number | null {
  switch (state.phase) {
    case "round_intro":
      return AUTO_ROUND_INTRO_MS;
    case "reveal": {
      const letters = currentQuestion(state)?.explanation?.length ?? 0;
      return AUTO_REVEAL_MS + Math.min(AUTO_EXPLANATION_MAX_MS, letters * AUTO_EXPLANATION_CHAR_MS);
    }
    case "leaderboard":
      return AUTO_LEADERBOARD_MS;
    case "round_ranking":
      return AUTO_ROUND_RANKING_MS;
    default:
      return null;
  }
}

/** Liga (ou desliga) o relógio da tela de espera. Sem a TV ninguém vê a tela: ela espera. */
function armAutoAdvance(room: TRoom): void {
  const state = room.state;
  const ms = autoAdvanceMs(state);
  if (ms === null) return;
  if (state.auto && !state.hostAway) runTimer(room, ms);
  else stopTimer(state);
}

function pause(room: TRoom, reason: NonNullable<State["paused"]>): void {
  const state = room.state;
  if (!isTimed(state.phase) || state.paused) return;
  state.pausedRemainingMs = Math.max(0, state.deadline - room.now());
  stopTimer(state);
  state.paused = reason;
  emit(room, "paused");
}

function resume(room: TRoom): void {
  const state = room.state;
  if (!isTimed(state.phase) || !state.paused) return;
  state.paused = null;
  runTimer(room, state.pausedRemainingMs);
  emit(room, "resumed");
  revealIfAllAnswered(room);
}

/* ----------------------------------- Flow ----------------------------------- */

/** Começa (ou recomeça) a partida com o quiz carregado. */
function startMatch(room: TRoom): void {
  const state = room.state;
  if (!state.quiz) return;
  state.rounds = prepareRounds(state.quiz, () => room.random());
  state.roundIndex = 0;
  state.questionIndex = 0;
  state.questionsPlayed = 0;
  state.stats = {};
  state.answers = {};
  state.eligible = [];
  openRound(room);
}

function openRound(room: TRoom): void {
  enter(room, "round_intro");
  emit(room, "round_intro");
}

function openQuestion(room: TRoom): void {
  const state = room.state;
  enter(room, "reading");
  state.answers = {};
  state.eligible = room.players.map((p) => p.id);
  for (const stats of Object.values(state.stats)) stats.gained = 0;
  state.durationMs = READING_MS;
  runTimer(room, READING_MS);
  emit(room, "question");
}

function openAnswers(room: TRoom): void {
  const state = room.state;
  const question = currentQuestion(state);
  if (!question) return;
  enter(room, "answering");
  state.durationMs = question.seconds * 1000;
  runTimer(room, state.durationMs);
  emit(room, "options");
}

function reveal(room: TRoom): void {
  const state = room.state;
  const question = currentQuestion(state);
  if (state.phase !== "answering" || !question) return;
  for (const { id } of eligiblePlayers(room)) {
    const stats = (state.stats[id] ??= { ...EMPTY_STATS });
    const answer = state.answers[id];
    if (answer?.option !== question.correct) continue;
    stats.gained = answerPoints(question.points, answer.ms, state.durationMs);
    stats.points += stats.gained;
    stats.correct++;
    stats.correctMs += answer.ms;
  }
  state.questionsPlayed++;
  enter(room, "reveal");
  emit(room, "reveal");
}

/** Encerra antes do tempo quando todos os conectados que podem jogar já responderam. */
function revealIfAllAnswered(room: TRoom): void {
  const state = room.state;
  if (state.phase !== "answering" || state.paused) return;
  const connected = eligiblePlayers(room).filter((p) => p.connected);
  if (connected.length > 0 && connected.every((p) => p.id in state.answers)) reveal(room);
}

const hasNextQuestion = (state: State): boolean =>
  state.questionIndex + 1 < (currentRound(state)?.questions.length ?? 0);

const hasNextRound = (state: State): boolean => state.roundIndex + 1 < state.rounds.length;

function showRanking(room: TRoom, phase: "leaderboard" | "round_ranking"): void {
  enter(room, phase);
  emit(room, "ranking");
}

/** Pódio. Os pontos do placar da sala entram aqui, uma vez por partida. */
function finishMatch(room: TRoom): void {
  const state = room.state;
  enter(room, "final");
  for (const entry of ranking(room)) {
    state.roomPoints[entry.playerId] =
      (state.roomPoints[entry.playerId] ?? 0) + placePoints(entry.rank, entry.correct);
  }
  emit(room, "final");
}

function advance(room: TRoom): void {
  const state = room.state;
  switch (state.phase) {
    case "round_intro":
      openQuestion(room);
      break;
    case "reveal":
      if (hasNextQuestion(state)) showRanking(room, "leaderboard");
      else if (hasNextRound(state)) showRanking(room, "round_ranking");
      else finishMatch(room);
      break;
    case "leaderboard":
      state.questionIndex++;
      openQuestion(room);
      break;
    case "round_ranking":
      state.roundIndex++;
      state.questionIndex = 0;
      openRound(room);
      break;
  }
}

/** Pula a pergunta sem pontuar. */
function skip(room: TRoom): void {
  const state = room.state;
  if (!isTimed(state.phase)) return;
  state.answers = {};
  if (hasNextQuestion(state)) {
    state.questionIndex++;
    openQuestion(room);
  } else if (hasNextRound(state)) {
    showRanking(room, "round_ranking");
  } else {
    finishMatch(room);
  }
}

function load(room: TRoom, text: string): void {
  const state = room.state;
  const result = parseQuiz(text);
  state.quiz = result.ok ? result.quiz : null;
  state.preview = result.ok ? buildPreview(result.quiz) : null;
  state.errors = result.ok ? [] : result.errors.slice(0, MAX_ERRORS_SHOWN);
  state.errorTotal = result.ok ? 0 : result.errors.length;
  emit(room, result.ok ? "quiz_loaded" : "quiz_rejected");
}

function clearQuiz(state: State): void {
  state.quiz = null;
  state.preview = null;
  state.errors = [];
  state.errorTotal = 0;
}

function newQuiz(room: TRoom): void {
  const state = room.state;
  clearQuiz(state);
  state.rounds = [];
  state.stats = {};
  state.answers = {};
  state.eligible = [];
  enter(room, "setup");
}

function close(room: TRoom): void {
  const state = room.state;
  state.ended = true;
  stopTimer(state);
  room.endGame(Object.fromEntries(room.players.map((p) => [p.id, state.roomPoints[p.id] ?? 0])));
}

function answer(room: TRoom, player: GamePlayer, input: AnswerInput): void {
  const state = room.state;
  if (state.phase !== "answering" || state.paused || input.step !== state.step) return;
  if (!state.eligible.includes(player.id) || player.id in state.answers) return;
  const now = room.now();
  if (now > state.deadline) return;
  const ms = Math.max(0, state.durationMs - (state.deadline - now));
  state.answers[player.id] = { option: input.option, ms };
  emit(room, "answered");
  revealIfAllAnswered(room);
}

/* ---------------------------------- Inputs ---------------------------------- */

const isStep = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0;

const isOption = (value: unknown): value is OptionIndex =>
  value === 0 || value === 1 || value === 2 || value === 3;

/** Só forma e tamanho: também roda para os celulares. O quiz é lido em `onHostInput`. */
export function parseInput(input: unknown): Input | null {
  if (typeof input !== "object" || input === null) return null;
  const { type, step, option, text, on } = input as Record<string, unknown>;
  switch (type) {
    case "answer":
      return isStep(step) && isOption(option) ? { type, step, option } : null;
    case "load":
      return typeof text === "string" && text.length <= QUIZ_MAX_BYTES ? { type, text } : null;
    case "advance":
    case "skip":
      return isStep(step) ? { type, step } : null;
    case "auto":
      return typeof on === "boolean" ? { type, on } : null;
    case "clear":
    case "start":
    case "pause":
    case "resume":
    case "finish":
    case "replay":
    case "new_quiz":
    case "close":
      return { type };
    default:
      return null;
  }
}

export default defineGame<State, Input, HostView, PlayerView>({
  id: "trivia",
  name: "Noite de Trívia",
  description: "Quiz ao vivo montado a partir de um arquivo de texto: acerte rápido para pontuar.",
  minPlayers: 1,
  maxPlayers: MAX_PLAYERS_PER_ROOM,
  category: "classic",
  acceptsLatePlayers: true,
  hasTutorial: true,

  createState: () => createInitialState(),
  parseInput,

  onStart() {
    // Espera em `setup` até a TV carregar um quiz e começar.
  },

  onPlayerJoin() {
    // Nada a fazer: quem entra no meio começa sem pontos e joga a partir da próxima pergunta.
  },

  onPlayerLeave(room, player, reason) {
    const state = room.state;
    if (state.ended) return;
    if (reason === "left") {
      state.answers = without(state.answers, player.id);
      state.stats = without(state.stats, player.id);
    }
    revealIfAllAnswered(room);
  },

  onHostConnection(room, connected) {
    const state = room.state;
    if (state.ended) return;
    state.hostAway = !connected;
    if (!connected) pause(room, "host_away");
    armAutoAdvance(room);
  },

  onInput(room, player, input) {
    if (!room.state.ended && input.type === "answer") answer(room, player, input);
  },

  onHostInput(room, input) {
    const state = room.state;
    if (state.ended) return;
    const { phase } = state;
    switch (input.type) {
      case "load":
        if (phase === "setup") load(room, input.text);
        break;
      case "clear":
        if (phase === "setup") clearQuiz(state);
        break;
      case "start":
        if (phase === "setup" && room.players.length > 0) startMatch(room);
        break;
      case "advance":
        if (input.step === state.step) advance(room);
        break;
      case "skip":
        if (input.step === state.step) skip(room);
        break;
      case "auto":
        if (input.on === state.auto) break;
        state.auto = input.on;
        armAutoAdvance(room);
        break;
      case "pause":
        pause(room, "host");
        break;
      case "resume":
        resume(room);
        break;
      case "finish":
        if (phase !== "setup" && phase !== "final") finishMatch(room);
        break;
      case "replay":
        if (phase === "final") startMatch(room);
        break;
      case "new_quiz":
        if (phase === "final") newQuiz(room);
        break;
      case "close":
        if (phase === "final") close(room);
        break;
    }
  },

  getHostView: buildHostView,
  getPlayerView: buildPlayerView,
});
