/*
 * Noite de Trívia: todos os números ajustáveis do jogo ficam aqui.
 */

/** Maior arquivo de quiz aceito (1 MB, em bytes UTF-8). */
export const QUIZ_MAX_BYTES = 1024 * 1024;

export const QUESTION_MAX_LENGTH = 200;
export const OPTION_MAX_LENGTH = 80;
/** Letras das opções, na ordem em que aparecem na tela. */
export const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export const DEFAULT_SECONDS = 20;
export const MIN_SECONDS = 5;
export const MAX_SECONDS = 120;
export const DEFAULT_POINTS = 1000;
export const MIN_POINTS = 0;
export const MAX_POINTS = 10_000;
/** Nome da rodada quando o arquivo tem perguntas sem nenhuma `RODADA:` antes. */
export const DEFAULT_ROUND_NAME = "Rodada 1";

/** Mais erros enviados à TV de uma vez (o total sempre aparece). */
export const MAX_ERRORS_SHOWN = 200;

/** Só a pergunta na tela, antes das opções. */
export const READING_MS = 3_000;
/*
 * Modo automático: quanto cada tela de espera fica antes de avançar sozinha.
 */
export const AUTO_ROUND_INTRO_MS = 4_000;
export const AUTO_REVEAL_MS = 6_000;
/** A mais no resultado por letra da explicação, até o limite. */
export const AUTO_EXPLANATION_CHAR_MS = 50;
export const AUTO_EXPLANATION_MAX_MS = 10_000;
export const AUTO_LEADERBOARD_MS = 5_000;
export const AUTO_ROUND_RANKING_MS = 8_000;

/** Quanto o host costuma gastar no resultado e no placar de cada pergunta (só para a estimativa). */
export const ESTIMATED_BREAK_MS = 10_000;
/** Abertura de cada rodada (só para a estimativa). */
export const ESTIMATED_ROUND_INTRO_MS = 5_000;

/** Quantos aparecem no placar depois de cada pergunta. */
export const LEADERBOARD_SIZE = 5;

/** Pontos no placar geral da sala por colocação; depois disso vale o último. Sem acertos: 0. */
export const PLACE_POINTS: readonly number[] = [10, 7, 5, 3, 2, 1];
