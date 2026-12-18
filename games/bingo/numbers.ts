import { MAX_NUMBER, NUMBERS_PER_LETTER } from "./constants";
import type { Letter } from "./types";

/** As 5 colunas, na ordem da cartela. */
export const LETTERS: readonly Letter[] = ["B", "I", "N", "G", "O"];

/** Primeiro e último número de cada letra (B 1-15, I 16-30, N 31-45, G 46-60, O 61-75). */
export function letterRange(letter: Letter): { min: number; max: number } {
  const index = LETTERS.indexOf(letter);
  const min = index * NUMBERS_PER_LETTER + 1;
  return { min, max: min + NUMBERS_PER_LETTER - 1 };
}

/** O número é uma bolinha válida (inteiro de 1 a 75)? */
export function isBall(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= MAX_NUMBER;
}

/** Letra da bolinha pela faixa do número (7 -> B, 38 -> N, 72 -> O). */
export function getLetra(numero: number): Letter {
  if (!isBall(numero)) throw new RangeError(`Bolinha fora de 1 a ${MAX_NUMBER}: ${numero}`);
  const letter = LETTERS[Math.floor((numero - 1) / NUMBERS_PER_LETTER)];
  if (!letter) throw new RangeError(`Sem letra para ${numero}`);
  return letter;
}

/** Rótulo da bolinha, ex.: "G-52". */
export function ballLabel(n: number): string {
  return `${getLetra(n)}-${n}`;
}

/** Todos os números do globo, de 1 a 75. */
export function allBalls(): number[] {
  return Array.from({ length: MAX_NUMBER }, (_, i) => i + 1);
}
