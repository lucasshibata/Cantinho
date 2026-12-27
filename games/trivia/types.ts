/*
 * Contrato do jogo (servidor, TV e celular). Veja PLAN.md.
 * Segredo: a opção correta só aparece nas views da fase `reveal`; nunca em eventos.
 */

/* ------------------------------ Quiz (parser) ------------------------------ */

/** Índice da opção (0 = A ... 3 = D). */
export type OptionIndex = 0 | 1 | 2 | 3;
export type OptionTexts = readonly [string, string, string, string];

export interface QuizQuestion {
  text: string;
  options: OptionTexts;
  correct: OptionIndex;
  explanation: string | null;
  /** Já resolvidos pelo escopo: pergunta > rodada > quiz > padrão. */
  seconds: number;
  points: number;
}

export interface QuizRound {
  name: string;
  questions: readonly QuizQuestion[];
}

export interface Quiz {
  title: string;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  rounds: readonly QuizRound[];
}

/** `message` não inclui o número da linha; a TV escreve "Linha N: mensagem". */
export interface QuizError {
  /** 1-based. */
  line: number;
  message: string;
}

export type QuizParseResult = { ok: true; quiz: Quiz } | { ok: false; errors: QuizError[] };

/** O que a TV mostra do quiz antes de começar: nenhuma pergunta nem resposta. */
export interface QuizPreview {
  title: string;
  rounds: readonly { name: string; questions: number }[];
  questionCount: number;
  estimatedMs: number;
}

/* ---------------------------------- Inputs ---------------------------------- */

/** Só o celular envia. `step` é o da view; resposta de um passo antigo é ignorada. */
export interface AnswerInput {
  type: "answer";
  step: number;
  option: OptionIndex;
}

/** Só a TV envia (`onHostInput`). */
export type HostInput =
  | { type: "load"; text: string }
  /** Descarta o quiz carregado (ou os erros), ainda no setup. */
  | { type: "clear" }
  | { type: "start" }
  /** Próxima tela. `step` evita que um toque duplo pule duas. */
  | { type: "advance"; step: number }
  /** Pula a pergunta atual sem pontuar. */
  | { type: "skip"; step: number }
  /** Liga ou desliga o avanço automático entre as telas. Vale em qualquer fase. */
  | { type: "auto"; on: boolean }
  | { type: "pause" }
  | { type: "resume" }
  /** Encerra a partida agora e vai para o pódio com os pontos atuais. */
  | { type: "finish" }
  /** Do pódio: mesmo quiz e mesmos jogadores, pontos do zero. */
  | { type: "replay" }
  /** Do pódio: volta ao setup sem quiz. */
  | { type: "new_quiz" }
  /** Do pódio: vai para o placar geral da sala. */
  | { type: "close" };

export type Input = AnswerInput | HostInput;

/* ---------------------------------- Views ---------------------------------- */

/** Empates dividem a posição (1, 1, 3). */
export interface RankingEntry {
  playerId: string;
  rank: number;
  points: number;
  correct: number;
  /** Pontos ganhos na última pergunta. */
  gained: number;
}

/** Durações, nunca horários: os relógios não batem. */
interface Timing {
  /** Congelado enquanto `paused`. */
  remainingMs: number;
  durationMs: number;
}

/** `host`: alguém pausou. `host_away`: a TV caiu (continua pausado até "Continuar"). */
export type PauseReason = "host" | "host_away";

export interface MatchInfo {
  /** Sobe a cada troca de tela; vai junto em `advance`, `skip` e `answer`. */
  step: number;
  quizTitle: string;
  roundName: string;
  /** 1-based. */
  round: number;
  totalRounds: number;
}

export interface QuestionInfo {
  /** 1-based, dentro da rodada. */
  questionInRound: number;
  questionsInRound: number;
  text: string;
  points: number;
}

/** Avanço automático ligado? (só a TV precisa saber) */
interface AutoSetting {
  auto: boolean;
}

/** Telas de espera: em quanto tempo avançam sozinhas; null = esperam o "Continuar". */
interface AutoAdvance extends AutoSetting {
  autoInMs: number | null;
}

export type HostView =
  | ({
      phase: "setup";
      quiz: QuizPreview | null;
      /** No máximo MAX_ERRORS_SHOWN; vazio quando o quiz é válido ou nada foi enviado. */
      errors: readonly QuizError[];
      errorTotal: number;
    } & AutoSetting)
  | ({ phase: "round_intro"; questionsInRound: number } & MatchInfo & AutoAdvance)
  | ({ phase: "reading"; paused: PauseReason | null } & MatchInfo &
      QuestionInfo &
      Timing &
      AutoSetting)
  | ({
      phase: "answering";
      paused: PauseReason | null;
      options: OptionTexts;
      /** Quem já respondeu, nunca o quê. */
      answeredIds: readonly string[];
      /** Quantos podem responder (conectados, ou que já responderam). */
      expected: number;
    } & MatchInfo &
      QuestionInfo &
      Timing &
      AutoSetting)
  | ({
      phase: "reveal";
      options: OptionTexts;
      correct: OptionIndex;
      /** Votos por opção. */
      counts: readonly [number, number, number, number];
      /** Podiam responder e não responderam. */
      noAnswer: number;
      explanation: string | null;
    } & MatchInfo &
      QuestionInfo &
      AutoAdvance)
  /** Top LEADERBOARD_SIZE, entre duas perguntas da mesma rodada. */
  | ({ phase: "leaderboard"; ranking: readonly RankingEntry[] } & MatchInfo & AutoAdvance)
  /** Classificação completa, no fim de uma rodada que não é a última. */
  | ({ phase: "round_ranking"; ranking: readonly RankingEntry[] } & MatchInfo & AutoAdvance)
  | {
      phase: "final";
      quizTitle: string;
      questionsPlayed: number;
      ranking: readonly RankingEntry[];
    };

/** Situação do dono do celular. */
export interface MyStanding {
  rank: number;
  points: number;
  correct: number;
  totalPlayers: number;
}

interface PlayerBase {
  /** null para quem só assiste. */
  me: MyStanding | null;
}

export type PlayerView = PlayerBase &
  (
    | { phase: "setup"; quizTitle: string | null }
    | ({ phase: "round_intro" } & MatchInfo)
    | ({
        phase: "reading";
        paused: PauseReason | null;
        /** false: entrou no meio desta pergunta (joga a próxima) ou só assiste. */
        canPlay: boolean;
      } & MatchInfo &
        Timing)
    | ({
        phase: "answering";
        paused: PauseReason | null;
        canPlay: boolean;
        options: OptionTexts;
        myAnswer: OptionIndex | null;
      } & MatchInfo &
        Timing)
    | ({
        phase: "reveal";
        canPlay: boolean;
        options: OptionTexts;
        correct: OptionIndex;
        myAnswer: OptionIndex | null;
        gained: number;
      } & MatchInfo)
    | ({ phase: "leaderboard" | "round_ranking" } & MatchInfo)
    | { phase: "final"; quizTitle: string }
  );

/* ---------------------------------- Eventos ---------------------------------- */

/** Vão para a TV e todos os celulares: só para sons e animações, sem dados. */
export interface GameEvent {
  type:
    | "quiz_loaded"
    | "quiz_rejected"
    | "round_intro"
    | "question"
    | "options"
    | "answered"
    | "reveal"
    | "ranking"
    | "paused"
    | "resumed"
    | "final";
}
