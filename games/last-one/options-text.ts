import { RACE_MS, RACE_PENALTY } from "./constants";
import type { MatchOptions } from "./types";

type FlagKey = "stack" | "drawUntil" | "nines" | "cut" | "block" | "swapZero";

/** The optional rules that are only on or off. "Descarte em massa" also has a kind (`MASS_TEXT`). */
export const OPTIONAL_RULES: readonly { key: FlagKey; label: string; hint: string }[] = [
  {
    key: "nines",
    label: "Corrida do 9",
    hint: `Saiu um 9? Todos tocam no monte no centro da tela. O último compra ${RACE_PENALTY}, e quem não tocar em ${RACE_MS / 1000} segundos também.`,
  },
  {
    key: "cut",
    label: "Corte",
    hint: "Tem uma carta idêntica à da mesa (cor e número ou símbolo)? Jogue fora da vez, e o jogo segue a partir de você.",
  },
  {
    key: "block",
    label: "Bloquear +2 e +4",
    hint: "Recebeu +2 ou +4? Um Pular de qualquer cor cancela a compra.",
  },
  {
    key: "swapZero",
    label: "Troca de mãos no 0",
    hint: "Saiu um 0? Todos passam a mão para o próximo, no sentido do jogo.",
  },
  {
    key: "stack",
    label: "Acumular compras",
    hint: "Responda +2 com +2 e +4 com +4. A conta passa adiante.",
  },
  {
    key: "drawUntil",
    label: "Comprar até conseguir jogar",
    hint: "Quem compra só para quando sair uma carta que serve.",
  },
];

export const MASS_LABEL = "Descarte em massa";
export const MASS_TEXT = {
  off: "Baixe várias cartas de número na mesma jogada.",
  number: "Baixe juntas todas as cartas do mesmo número. A última escolhida fica por cima.",
  color: "Baixe juntas várias cartas de número da mesma cor. A última escolhida fica por cima.",
} as const;

export function modeText(options: MatchOptions): string {
  return options.mode === "quick" ? "Partida rápida (1 rodada)" : `Até ${options.target} pontos`;
}

/** The optional rules that are on, for the TV, the waiting phones and the rules sheet. */
export function activeRules(options: MatchOptions): { label: string; hint: string }[] {
  const { mass } = options;
  return [
    ...OPTIONAL_RULES.filter((r) => options[r.key]),
    ...(mass === "off"
      ? []
      : [{ label: `${MASS_LABEL} (${mass === "number" ? "mesmo número" : "mesma cor"})`, hint: MASS_TEXT[mass] }]),
  ];
}
