/** Names of hands in pt-BR. Rank values go from 2 to 14 (ace). */

const SINGULAR = [
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
  "dez",
  "valete",
  "dama",
  "rei",
  "ás",
];
const PLURAL = [
  "dois",
  "três",
  "quatros",
  "cincos",
  "seis",
  "setes",
  "oitos",
  "noves",
  "dez",
  "valetes",
  "damas",
  "reis",
  "ases",
];
const SHORT = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "valete", "dama", "rei", "ás"];

const at = (list: readonly string[], value: number): string => list[value - 2] ?? "";

export const singular = (value: number): string => at(SINGULAR, value);
export const plural = (value: number): string => at(PLURAL, value);
/** "o 9", "o rei", "a dama": used after "até". */
const withArticle = (value: number): string => `${value === 12 ? "a" : "o"} ${at(SHORT, value)}`;

export const CATEGORY = {
  high: 0,
  pair: 1,
  twoPair: 2,
  trips: 3,
  straight: 4,
  flush: 5,
  fullHouse: 6,
  quads: 7,
  straightFlush: 8,
} as const;

/** `ranks` = the tie-break values of the hand, most important first. */
export function handName(category: number, ranks: readonly number[]): string {
  const [first = 2, second = 2] = ranks;
  switch (category) {
    case CATEGORY.straightFlush:
      return first === 14 ? "Royal flush" : `Straight flush até ${withArticle(first)}`;
    case CATEGORY.quads:
      return `Quadra de ${plural(first)}`;
    case CATEGORY.fullHouse:
      return `Full house, ${plural(first)} com ${plural(second)}`;
    case CATEGORY.flush:
      return `Flush, ${at(SHORT, first)} maior`;
    case CATEGORY.straight:
      return `Sequência até ${withArticle(first)}`;
    case CATEGORY.trips:
      return `Trinca de ${plural(first)}`;
    case CATEGORY.twoPair:
      return `Dois pares, ${plural(first)} e ${plural(second)}`;
    case CATEGORY.pair:
      return `Par de ${plural(first)}`;
    default:
      return `Carta alta, ${singular(first)}`;
  }
}
