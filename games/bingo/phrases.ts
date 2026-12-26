/*
 * Frases do "bingo tradicional": ditas depois do número quando o modo está ligado na TV.
 * Edite à vontade: chave = número da bolinha (1 a 75), valor = frase falada (e mostrada).
 */
export const TRADITIONAL_PHRASES: Readonly<Record<number, string>> = {
  1: "o primeiro da fila",
  2: "par perfeito",
  3: "três é demais",
  5: "aperte o cinto",
  9: "pingo no pé",
  10: "craque de bola",
  11: "um atrás do outro",
  12: "uma dúzia",
  13: "deu azar",
  18: "maior de idade",
  22: "dois patinhos na lagoa",
  25: "dia de Natal",
  31: "preparem os fogos",
  33: "idade de Cristo",
  38: "justiça de Goiás",
  40: "a vida começa aos quarenta",
  45: "fim do primeiro tempo",
  50: "meio século",
  51: "uma boa ideia",
  66: "um tapa atrás da orelha",
  69: "um pra cima e outro pra baixo",
  75: "o último da turma",
};

/** Frase tradicional do número, se o modo está ligado e o número tem uma. */
export function phraseFor(n: number, options: { traditional: boolean }): string | null {
  return options.traditional ? (TRADITIONAL_PHRASES[n] ?? null) : null;
}
