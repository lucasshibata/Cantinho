import { getLetra } from "./numbers";
import { TRADITIONAL_PHRASES } from "./phrases";
import type { Letter } from "./types";

/*
 * Texto que a TV fala em cada bolinha (puro, testável). A voz em si fica em `voice.ts`.
 */

/** Como cada letra soa em pt-BR (a voz lê "N" sozinho de jeitos diferentes). */
const LETTER_SPOKEN: Record<Letter, string> = { B: "Bê", I: "I", N: "Ene", G: "Gê", O: "Ó" };

const UNITS = ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"];
const TEENS = [
  "dez",
  "onze",
  "doze",
  "treze",
  "quatorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
];
const TENS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];

/** Número por extenso em pt-BR, de 0 a 99 (ex.: 52 -> "cinquenta e dois"). */
export function numberToWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 99) throw new RangeError(`Fora de 0 a 99: ${n}`);
  if (n < 10) return UNITS[n] ?? "";
  if (n < 20) return TEENS[n - 10] ?? "";
  const tens = TENS[Math.floor(n / 10)] ?? "";
  const unit = n % 10;
  return unit === 0 ? tens : `${tens} e ${UNITS[unit] ?? ""}`;
}

/** Dígitos separados, ex.: 52 -> "cinco, dois". */
export function digitsToWords(n: number): string {
  return String(n)
    .split("")
    .map((d) => UNITS[Number(d)] ?? d)
    .join(", ");
}

export interface AnnounceOptions {
  /** Repete em dígitos depois do número (só de 10 em diante). */
  repeatDigits: boolean;
  /** Acrescenta a frase tradicional, quando o número tem uma. */
  traditional: boolean;
  /** Frases a usar (padrão: `TRADITIONAL_PHRASES`). */
  phrases?: Readonly<Record<number, string>>;
}

/** Frase tradicional do número, se o modo está ligado e o número tem uma. */
export function phraseFor(n: number, options: AnnounceOptions): string | null {
  if (!options.traditional) return null;
  return (options.phrases ?? TRADITIONAL_PHRASES)[n] ?? null;
}

/**
 * O que a TV fala, ex.: "Gê... cinquenta e dois... cinco, dois. Meio século!".
 * As reticências viram pausas na voz.
 */
export function announcementText(n: number, options: AnnounceOptions): string {
  const parts = [`${LETTER_SPOKEN[getLetra(n)]}... ${numberToWords(n)}`];
  if (options.repeatDigits && n >= 10) parts.push(`... ${digitsToWords(n)}`);
  let text = `${parts.join("")}.`;
  const phrase = phraseFor(n, options);
  if (phrase) text += ` ${phrase.charAt(0).toUpperCase()}${phrase.slice(1)}!`;
  return text;
}
