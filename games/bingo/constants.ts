/*
 * Bingo: todos os números ajustáveis do jogo ficam aqui.
 */

/** Maior número do globo (bingo americano de 75 bolinhas, 5 colunas de 15). */
export const MAX_NUMBER = 75;
/** Quantos números cada coluna (letra) tem. */
export const NUMBERS_PER_LETTER = 15;
/** Lado da cartela (5x5). */
export const CARD_SIZE = 5;
/** Índice da casa LIVRE (centro da cartela, coluna N). */
export const FREE_CELL = 12;

/** Intervalo do sorteio automático, em segundos. */
export const AUTO_INTERVAL_MIN_S = 5;
export const AUTO_INTERVAL_MAX_S = 20;
export const AUTO_INTERVAL_DEFAULT_S = 10;

/**
 * Tempo mínimo entre duas bolinhas: a TV gira a bolinha por `BALL_SPIN_MS` antes de mostrar o
 * número, então um segundo clique logo depois (duplo toque) é ignorado.
 */
export const MIN_DRAW_GAP_MS = 2_500;
/** Quanto tempo a TV "gira" a bolinha antes de revelar (só apresentação). */
export const BALL_SPIN_MS = 1_600;

/** Por quanto tempo um "Ainda não!" (bingo falso ou cartela de papel incompleta) fica na TV. */
export const CHECK_SHOW_MS = 6_000;
/** Depois de um bingo falso, quanto o jogador espera para gritar de novo. */
export const FALSE_CLAIM_COOLDOWN_MS = 8_000;
/** Mais conferências na tela ao mesmo tempo (as mais antigas saem). */
export const MAX_CHECKS_SHOWN = 3;

/** Pontos no placar da sala por colocação (1º, 2º, 3º...); depois disso vale o último. */
export const PLACE_POINTS: readonly number[] = [3, 2, 1];

/** Tela final antes do placar geral. */
export const FINAL_MS = 10_000;

/** Últimas bolinhas mostradas em destaque. */
export const RECENT_BALLS = 5;
