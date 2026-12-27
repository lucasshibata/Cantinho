/*
 * Views da TV e do celular. Segredo: `correct` (opção) e a explicação só saem em `reveal`,
 * e as opções só a partir de `answering`.
 */
import type { GamePlayer, Room } from "@party-games/game-sdk";
import { LEADERBOARD_SIZE } from "./constants";
import { EMPTY_STATS, rankPlayers, type State } from "./rules";
import type {
  HostView,
  MatchInfo,
  MyStanding,
  PlayerView,
  QuestionInfo,
  QuizQuestion,
  QuizRound,
  RankingEntry,
} from "./types";

type TRoom = Room<State>;

export const currentRound = (state: State): QuizRound | undefined => state.rounds[state.roundIndex];

export const currentQuestion = (state: State): QuizQuestion | undefined =>
  currentRound(state)?.questions[state.questionIndex];

/** Para as telas de pergunta, onde ela sempre existe. */
function shownQuestion(state: State): QuizQuestion {
  const question = currentQuestion(state);
  if (!question) throw new Error("no current question");
  return question;
}

/** Quem pode responder a pergunta atual e ainda está na sala. */
export function eligiblePlayers(room: TRoom): GamePlayer[] {
  return room.players.filter((p) => room.state.eligible.includes(p.id));
}

export function ranking(room: TRoom): RankingEntry[] {
  return rankPlayers(
    room.players.map((p) => p.id),
    room.state.stats,
  );
}

function matchInfo(state: State): MatchInfo {
  return {
    step: state.step,
    quizTitle: state.quiz?.title ?? "",
    roundName: currentRound(state)?.name ?? "",
    round: state.roundIndex + 1,
    totalRounds: state.rounds.length,
  };
}

function questionInfo(state: State, question: QuizQuestion): QuestionInfo {
  return {
    questionInRound: state.questionIndex + 1,
    questionsInRound: currentRound(state)?.questions.length ?? 0,
    text: question.text,
    points: question.points,
  };
}

function timing(room: TRoom): { remainingMs: number; durationMs: number } {
  const state = room.state;
  const remaining = state.paused ? state.pausedRemainingMs : state.deadline - room.now();
  return { remainingMs: Math.max(0, remaining), durationMs: state.durationMs };
}

/** Só para as telas de espera, onde o único relógio possível é o do avanço automático. */
function autoAdvance(room: TRoom): { auto: boolean; autoInMs: number | null } {
  const { auto, cancelTimer, deadline } = room.state;
  return { auto, autoInMs: cancelTimer ? Math.max(0, deadline - room.now()) : null };
}

export function buildHostView(room: TRoom): HostView {
  const state = room.state;
  const { phase, auto } = state;
  if (phase === "setup") {
    return { phase, auto, quiz: state.preview, errors: state.errors, errorTotal: state.errorTotal };
  }
  if (phase === "final") {
    return {
      phase,
      quizTitle: state.quiz?.title ?? "",
      questionsPlayed: state.questionsPlayed,
      ranking: ranking(room),
    };
  }
  const match = matchInfo(state);
  if (phase === "round_intro") {
    return {
      phase,
      questionsInRound: currentRound(state)?.questions.length ?? 0,
      ...match,
      ...autoAdvance(room),
    };
  }
  if (phase === "leaderboard") {
    return {
      phase,
      ...match,
      ...autoAdvance(room),
      ranking: ranking(room).slice(0, LEADERBOARD_SIZE),
    };
  }
  if (phase === "round_ranking") {
    return { phase, ...match, ...autoAdvance(room), ranking: ranking(room) };
  }

  const question = shownQuestion(state);
  const info = { ...match, ...questionInfo(state, question) };
  if (phase === "reading") return { phase, auto, paused: state.paused, ...info, ...timing(room) };
  if (phase === "answering") {
    const players = eligiblePlayers(room);
    return {
      phase,
      auto,
      paused: state.paused,
      ...info,
      ...timing(room),
      options: question.options,
      answeredIds: players.filter((p) => p.id in state.answers).map((p) => p.id),
      expected: players.filter((p) => p.connected || p.id in state.answers).length,
    };
  }
  const counts: [number, number, number, number] = [0, 0, 0, 0];
  for (const answer of Object.values(state.answers)) counts[answer.option]++;
  return {
    phase,
    ...info,
    ...autoAdvance(room),
    options: question.options,
    correct: question.correct,
    counts,
    noAnswer: eligiblePlayers(room).filter((p) => !(p.id in state.answers)).length,
    explanation: question.explanation,
  };
}

function standing(room: TRoom, playerId: string): MyStanding | null {
  const mine = ranking(room).find((entry) => entry.playerId === playerId);
  if (!mine) return null;
  const { rank, points, correct } = mine;
  return { rank, points, correct, totalPlayers: room.players.length };
}

export function buildPlayerView(room: TRoom, player: GamePlayer): PlayerView {
  const state = room.state;
  const phase = state.phase;
  const me = standing(room, player.id);
  if (phase === "setup") return { phase, me, quizTitle: state.quiz?.title ?? null };
  if (phase === "final") return { phase, me, quizTitle: state.quiz?.title ?? "" };
  const match = matchInfo(state);
  if (phase === "round_intro" || phase === "leaderboard" || phase === "round_ranking") {
    return { phase, me, ...match };
  }
  const question = shownQuestion(state);
  const canPlay = me !== null && state.eligible.includes(player.id);
  const myAnswer = state.answers[player.id]?.option ?? null;
  if (phase === "reading") {
    return { phase, me, ...match, paused: state.paused, canPlay, ...timing(room) };
  }
  if (phase === "answering") {
    return {
      phase,
      me,
      ...match,
      paused: state.paused,
      canPlay,
      options: question.options,
      myAnswer,
      ...timing(room),
    };
  }
  return {
    phase,
    me,
    ...match,
    canPlay,
    options: question.options,
    correct: question.correct,
    myAnswer,
    gained: (state.stats[player.id] ?? EMPTY_STATS).gained,
  };
}
