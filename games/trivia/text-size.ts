/*
 * Tamanho da fonte pelo comprimento do texto, para o pior caso (pergunta de 200 caracteres com
 * opções de 80) caber na TV (rem escala com a tela) e num celular de 320 px.
 */

type Steps = readonly [limit: number, className: string][];

function pick(length: number, steps: Steps, smallest: string): string {
  return steps.find(([limit]) => length <= limit)?.[1] ?? smallest;
}

const longest = (texts: readonly string[]): number => Math.max(0, ...texts.map((t) => t.length));

/** TV, só a pergunta na tela. */
export function readingQuestionSize(text: string): string {
  return pick(
    text.length,
    [
      [60, "text-[6.5rem]"],
      [110, "text-[5.5rem]"],
      [160, "text-[4.6rem]"],
    ],
    "text-[3.8rem]",
  );
}

/** TV, pergunta com as 4 opções embaixo. */
export function answeringQuestionSize(text: string): string {
  return pick(
    text.length,
    [
      [60, "text-[4.5rem]"],
      [110, "text-[3.8rem]"],
      [160, "text-[3.2rem]"],
    ],
    "text-[2.8rem]",
  );
}

/** TV, resultado (sobra espaço para votos e explicação). */
export function revealQuestionSize(text: string): string {
  return pick(
    text.length,
    [
      [60, "text-[3rem]"],
      [130, "text-[2.5rem]"],
    ],
    "text-[2rem]",
  );
}

/** As 4 opções usam o mesmo tamanho: o da mais comprida. */
export function tvOptionSize(options: readonly string[]): string {
  return pick(
    longest(options),
    [
      [20, "text-[3.2rem]"],
      [45, "text-[2.5rem]"],
    ],
    "text-[2rem]",
  );
}

export function revealOptionSize(options: readonly string[]): string {
  return pick(
    longest(options),
    [
      [25, "text-[2.6rem]"],
      [50, "text-[2.1rem]"],
    ],
    "text-[1.7rem]",
  );
}

export function phoneOptionSize(options: readonly string[]): string {
  return pick(
    longest(options),
    [
      [18, "text-2xl"],
      [40, "text-xl"],
      [60, "text-lg"],
    ],
    "text-base",
  );
}
