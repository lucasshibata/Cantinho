import type { MatchOptions } from "./types";

/** What is on for this match, for the TV and for the phones that are waiting. */
export function optionLines(options: MatchOptions): { label: string; value: string }[] {
  const onOff = (on: boolean) => (on ? "ligado" : "desligado");
  return [
    {
      label: "Partida",
      value: options.mode === "quick" ? "rápida (1 rodada)" : `até ${options.target} pontos`,
    },
    { label: "Acumular compras", value: onOff(options.stack) },
    { label: "Comprar até conseguir jogar", value: onOff(options.drawUntil) },
  ];
}
