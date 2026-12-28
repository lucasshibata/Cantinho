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
      const verb = event.cut ? "cortou com" : "jogou";
      const what = event.count > 1 ? `${plural(event.count)}, ${cardName(event.card)} por cima` : cardName(event.card);
      return `${nameOf(event.playerId)} ${verb} ${what}${chosen}`;
    }
    case "blocked":
      return `${nameOf(event.playerId)} bloqueou o +${event.count}`;
    case "swapped":
      return "Um 0! As mãos trocaram de dono";
    case "race":
      return "Um 9! Toquem no monte!";
    case "skipped":
      return `${nameOf(event.playerId)} perdeu a vez`;
    case "drew":
      if (event.count === 0) return "Não havia cartas para comprar";
      if (event.reason === "nine") return `${nameOf(event.playerId)} demorou no 9 e comprou ${plural(event.count)}`;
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
