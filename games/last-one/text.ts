import { cardName } from "./card-name";
import { COLOR_THEME } from "./theme";
import type { GameEvent } from "./types";

const plural = (n: number) => `${n} ${n === 1 ? "carta" : "cartas"}`;

/** Names joined in pt-BR: "Ana", "Ana e Beto", "Ana, Beto e Caio". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "Ninguém";
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1) ?? ""}`;
}

/** One line of the table log, or null for events that need no text. */
export function describeEvent(event: GameEvent, nameOf: (id: string) => string): string | null {
  switch (event.type) {
    case "round_start":
      return `Rodada ${event.round} começou`;
    case "played": {
      const chosen = event.card.color ? "" : ` e escolheu ${COLOR_THEME[event.color].name}`;
      return `${nameOf(event.playerId)} jogou ${cardName(event.card)}${chosen}`;
    }
    case "skipped":
      return `${nameOf(event.playerId)} perdeu a vez`;
    case "drew":
      if (event.count === 0) return "Não havia cartas para comprar";
      return `${nameOf(event.playerId)} ${event.reason === "timeout" ? "demorou e comprou" : "comprou"} ${plural(event.count)}`;
    case "passed":
      return `${nameOf(event.playerId)} ${event.timeout ? "demorou e passou" : "passou"}`;
    case "called":
      return `${nameOf(event.playerId)}: Last!`;
    case "denounced":
      return `${nameOf(event.byId)} pegou ${nameOf(event.playerId)}: esqueceu o Last!`;
    case "removed":
      return `${nameOf(event.playerId)} saiu da partida`;
    default:
      return null;
  }
}
