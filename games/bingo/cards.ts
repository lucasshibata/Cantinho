import { CARD_SIZE, FREE_CELL, NUMBERS_PER_LETTER } from "./constants";
import { LETTERS, letterRange } from "./numbers";
import type { Card, WinMode } from "./types";

/*
 * Cartelas. O ID gera a cartela de forma determinística (hash do ID -> gerador pseudoaleatório),
 * então a cartela impressa e a conferida pelo servidor são sempre iguais, sem guardar nada.
 */

/** Letras e dígitos sem os que se confundem ao ler em voz alta ou digitar (I, L, O, 0, 1). */
export const CARD_ID_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CARD_ID_LENGTH = 5;

/** Limpa o que a pessoa digitou: maiúsculas, sem espaço, "#" ou "-". */
export function normalizeCardId(raw: string): string {
  return raw.toUpperCase().replace(/[\s#-]/g, "");
}

export function isValidCardId(id: string): boolean {
  if (id.length !== CARD_ID_LENGTH) return false;
  for (const char of id) if (!CARD_ID_ALPHABET.includes(char)) return false;
  return true;
}

/** Sorteia um ID novo com o gerador dado (no servidor, `room.random`; na impressão, crypto). */
export function randomCardId(random: () => number): string {
  let id = "";
  for (let i = 0; i < CARD_ID_LENGTH; i++) {
    id += CARD_ID_ALPHABET[Math.floor(random() * CARD_ID_ALPHABET.length)] ?? "A";
  }
  return id;
}

/** Hash FNV-1a de 32 bits: a semente da cartela. */
function hashId(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/** Gerador pseudoaleatório (mulberry32) para montar a cartela a partir do hash. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Escolhe `count` números diferentes de min..max (Fisher-Yates parcial), em ordem crescente. */
function pickColumn(min: number, count: number, random: () => number): number[] {
  const pool = Array.from({ length: NUMBERS_PER_LETTER }, (_, i) => min + i);
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j] ?? 0, pool[i] ?? 0];
  }
  return pool.slice(0, count).sort((a, b) => a - b);
}

/**
 * Monta a cartela do ID: cada coluna tem 5 números da sua letra, sem repetição, e o centro
 * (coluna N) é a casa LIVRE (0). Sempre a mesma cartela para o mesmo ID.
 */
export function cardFromId(id: string): Card {
  const random = mulberry32(hashId(id));
  const cells = new Array<number>(CARD_SIZE * CARD_SIZE).fill(0);
  LETTERS.forEach((letter, col) => {
    const column = pickColumn(letterRange(letter).min, CARD_SIZE, random);
    column.forEach((n, row) => {
      cells[row * CARD_SIZE + col] = n;
    });
  });
  cells[FREE_CELL] = 0;
  return { id, cells };
}

/* ------------------------------------------------------------------ */
/* Padrões de vitória                                                  */
/* ------------------------------------------------------------------ */

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const ROWS = range(CARD_SIZE).map((r) => range(CARD_SIZE).map((c) => r * CARD_SIZE + c));
const COLUMNS = range(CARD_SIZE).map((c) => range(CARD_SIZE).map((r) => r * CARD_SIZE + c));
const DIAGONALS = [
  range(CARD_SIZE).map((i) => i * CARD_SIZE + i),
  range(CARD_SIZE).map((i) => i * CARD_SIZE + (CARD_SIZE - 1 - i)),
];
const FULL = [range(CARD_SIZE * CARD_SIZE)];
const LAST = CARD_SIZE - 1;
const union = (...groups: number[][]): number[] =>
  [...new Set(groups.flat())].sort((a, b) => a - b);
const CORNERS = [[0, LAST, LAST * CARD_SIZE, LAST * CARD_SIZE + LAST]];
const X_SHAPE = [union(...DIAGONALS)];
const FRAME = [union(ROWS[0] ?? [], ROWS[LAST] ?? [], COLUMNS[0] ?? [], COLUMNS[LAST] ?? [])];
const LETTER_T = [union(ROWS[0] ?? [], COLUMNS[2] ?? [])];
const LETTER_L = [union(COLUMNS[0] ?? [], ROWS[LAST] ?? [])];

/** Grupos de casas que, completos, dão bingo no modo escolhido. */
export function winPatterns(mode: WinMode): number[][] {
  switch (mode) {
    case "row":
      return ROWS;
    case "column":
      return COLUMNS;
    case "diagonal":
      return DIAGONALS;
    case "full":
      return FULL;
    case "corners":
      return CORNERS;
    case "x":
      return X_SHAPE;
    case "frame":
      return FRAME;
    case "letter_t":
      return LETTER_T;
    case "letter_l":
      return LETTER_L;
    case "line":
      return [...ROWS, ...COLUMNS, ...DIAGONALS];
  }
}

export interface CardEvaluation {
  won: boolean;
  /** Casas do primeiro padrão completo (vazio se não ganhou). */
  winCells: number[];
  /** Números que faltam no padrão mais perto de completar (0 quando ganhou). */
  missing: number;
}

/** Confere a cartela contra os números sorteados. A casa LIVRE conta como marcada. */
export function evaluateCard(
  cells: readonly number[],
  drawn: ReadonlySet<number>,
  mode: WinMode,
): CardEvaluation {
  const covered = (index: number) => {
    const n = cells[index] ?? 0;
    return n === 0 || drawn.has(n);
  };
  let missing = Number.POSITIVE_INFINITY;
  for (const pattern of winPatterns(mode)) {
    const lacking = pattern.filter((i) => !covered(i)).length;
    if (lacking === 0) return { won: true, winCells: pattern, missing: 0 };
    missing = Math.min(missing, lacking);
  }
  return { won: false, winCells: [], missing };
}
