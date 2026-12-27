/*
 * Noite de Trívia: estado e funções puras. O fluxo da partida fica em server.ts.
 */
import type { Cancel } from "@party-games/game-sdk";
import { PLACE_POINTS } from "./constants";
import type {
  HostView,
  OptionIndex,
  OptionTexts,
  PauseReason,
  Quiz,
  QuizError,
  QuizPreview,
  QuizQuestion,
  QuizRound,
  RankingEntry,
} from "./types";

export type Phase = HostView["phase"];

export interface PlayerStats {
  points: number;
  correct: number;
  /** Tempo somado das respostas certas (desempate). */
  correctMs: number;
  /** Pontos ganhos na última pergunta. */
  gained: number;
}

export interface Answer {
  option: OptionIndex;
  /** Tempo de resposta, sem contar pausas. */
  ms: number;
}

export interface State {
  phase: Phase;
  /** Sobe a cada troca de tela e nunca volta. */
  step: number;
  quiz: Quiz | null;
  preview: QuizPreview | null;
  errors: QuizError[];
  errorTotal: number;
  /** Rodadas da partida atual, já embaralhadas. */
  rounds: readonly QuizRound[];
  roundIndex: number;
  questionIndex: number;
  questionsPlayed: number;
  paused: PauseReason | null;
  durationMs: number;
  /** Horário da sala em que o tempo acaba (sem pausa). */
  deadline: number;
  /** Tempo que faltava quando pausou. */
  pausedRemainingMs: number;
  cancelTimer: Cancel | null;
  /** Telas de espera avançam sozinhas. Escolha da TV: vale até o fim, inclusive nas revanches. */
  auto: boolean;
  /** A TV caiu: nada avança sozinho. */
  hostAway: boolean;
  /** Quem pode responder a pergunta atual. */
  eligible: string[];
  answers: Record<string, Answer>;
  stats: Record<string, PlayerStats>;
  /** Pontos para o placar da sala, somados a cada pódio. */
  roomPoints: Record<string, number>;
  ended: boolean;
}

export function createInitialState(): State {
  return {
    phase: "setup",
    step: 0,
    quiz: null,
    preview: null,
    errors: [],
    errorTotal: 0,
    rounds: [],
    roundIndex: 0,
    questionIndex: 0,
    questionsPlayed: 0,
    paused: null,
    durationMs: 0,
    deadline: 0,
    pausedRemainingMs: 0,
    cancelTimer: null,
    auto: true,
    hostAway: false,
    eligible: [],
    answers: {},
    stats: {},
    roomPoints: {},
    ended: false,
  };
}

/** Fisher-Yates sobre uma cópia. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j] as T, result[i] as T];
  }
  return result;
}

/** Embaralha as opções mantendo a correta. */
export function shuffleOptions(question: QuizQuestion, random: () => number): QuizQuestion {
  const order = shuffle<OptionIndex>([0, 1, 2, 3], random);
  const at = (position: number): string => question.options[order[position] as OptionIndex];
  const options: OptionTexts = [at(0), at(1), at(2), at(3)];
  return { ...question, options, correct: order.indexOf(question.correct) as OptionIndex };
}

/** As rodadas de uma partida: embaralha o que o arquivo pediu. */
export function prepareRounds(quiz: Quiz, random: () => number): QuizRound[] {
  return quiz.rounds.map((round) => {
    const questions = quiz.shuffleQuestions ? shuffle(round.questions, random) : round.questions;
    return {
      name: round.name,
      questions: quiz.shuffleOptions
        ? questions.map((question) => shuffleOptions(question, random))
        : questions,
    };
  });
}

/** De 100% dos pontos (resposta imediata) a 50% (último instante). */
export function answerPoints(points: number, elapsedMs: number, totalMs: number): number {
  const ratio = totalMs > 0 ? Math.min(1, Math.max(0, elapsedMs / totalMs)) : 0;
  return Math.round(points * (1 - ratio / 2));
}

export const EMPTY_STATS: Readonly<PlayerStats> = {
  points: 0,
  correct: 0,
  correctMs: 0,
  gained: 0,
};

/** Pontos, depois acertos, depois menor tempo nas certas. Empate total divide a posição. */
export function rankPlayers(
  playerIds: readonly string[],
  stats: Readonly<Record<string, PlayerStats>>,
): RankingEntry[] {
  const compare = (a: PlayerStats, b: PlayerStats): number =>
    b.points - a.points || b.correct - a.correct || a.correctMs - b.correctMs;
  const sorted = playerIds
    .map((playerId) => ({ playerId, stats: stats[playerId] ?? EMPTY_STATS }))
    .sort((a, b) => compare(a.stats, b.stats));
  let rank = 0;
  return sorted.map((entry, index) => {
    const previous = sorted[index - 1];
    if (!previous || compare(previous.stats, entry.stats) !== 0) rank = index + 1;
    const { points, correct, gained } = entry.stats;
    return { playerId: entry.playerId, rank, points, correct, gained };
  });
}

/** Pontos no placar geral da sala; quem não acertou nenhuma não leva nada. */
export function placePoints(rank: number, correct: number): number {
  if (correct <= 0) return 0;
  return PLACE_POINTS[rank - 1] ?? PLACE_POINTS.at(-1) ?? 0;
}
