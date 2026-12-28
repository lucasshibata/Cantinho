import { COLOR_THEME } from "./theme";
import type { Card } from "./types";

const NAMES = { skip: "Pular", reverse: "Inverter", draw2: "+2", wild: "Coringa", wild4: "Coringa +4" } as const;

export function cardName(card: Card): string {
  const base = card.kind === "number" ? String(card.value) : NAMES[card.kind];
  return card.color ? `${base} ${COLOR_THEME[card.color].name}` : base;
}
