import { dishInfo, encounterInfo, souvenirInfo } from "./config";
import { SPACE_NAMES, plural } from "./text";
import type { Outcome } from "./types";

/** What happened at a stop, told to me or about somebody else. */
export function outcomeLines(outcome: Outcome, mine: boolean, name: string): string[] {
  const who = mine ? "Você" : name;
  const lines: string[] = [];
  const encounter = outcome.encounterId ? encounterInfo(outcome.encounterId) : undefined;
  if (encounter) lines.push(mine ? `${encounter.name}: ${encounter.line}` : `${who} encontrou: ${encounter.name}.`);
  const items = outcome.itemIds.flatMap((id) => souvenirInfo(id)?.name ?? []);
  if (items.length > 0) lines.push(`${who} levou: ${items.join(", ")}.`);
  else if (outcome.kind === "market") lines.push(`${who} saiu sem comprar.`);
  if (outcome.dishId) lines.push(`${who} comeu ${dishInfo(outcome.dishId)?.name ?? "um prato"}.`);
  else if (outcome.kind === "inn") lines.push(`${who} descansou sem comer.`);
  if (outcome.offered > 0) lines.push(`Oferenda de ${plural(outcome.offered, "moeda", "moedas")}.`);
  if (outcome.part) {
    lines.push(`${SPACE_NAMES[outcome.part.view]}: parte ${outcome.part.part} da pintura.`);
    if (outcome.firstToFinish) lines.push(mine ? "Você completou essa pintura antes de todos!" : `${who} completou essa pintura antes de todos!`);
  }
  if (outcome.coins !== 0) {
    lines.push(`${outcome.coins > 0 ? "+" : "-"}${plural(Math.abs(outcome.coins), "moeda", "moedas")}`);
  }
  if (outcome.points !== 0) lines.push(`+${plural(outcome.points, "ponto", "pontos")}`);
  if (outcome.ability) lines.push(mine ? "Sua habilidade ajudou." : "A habilidade ajudou.");
  return lines;
}
