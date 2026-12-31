import { chips } from "./format";
import type { GameEvent, LastAction, Street } from "./types";

/* Public texts of the game, in pt-BR, used by the TV and the phone. */

const STREET_NAME: Record<Street, string> = {
  preflop: "Pré-flop",
  flop: "Flop",
  turn: "Turn",
  river: "River",
};

export function streetName(street: Street): string {
  return STREET_NAME[street];
}

/** "Ana", "Ana e Bia", "Ana, Bia e Caio". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}

/** Short label of what a seat did last. A raise carries no number: the chips in front show the total. */
export function actionLabel(last: LastAction): string {
  switch (last.type) {
    case "fold":
      return "Desistiu";
    case "check":
      return "Passou";
    case "call":
      return `Pagou ${chips(last.amount)}`;
    case "bet":
      return `Apostou ${chips(last.amount)}`;
    case "raise":
      return "Aumentou";
    case "all_in":
      return "All-in!";
    case "small_blind":
      return "Small blind";
    case "big_blind":
      return "Big blind";
    case "post":
      return `Postou ${chips(last.amount)}`;
  }
}

function describeAction(event: Extract<GameEvent, { type: "action" }>, name: string): string {
  const amount = chips(event.amount);
  const to = chips(event.to);
  const text = ((): string => {
    switch (event.action) {
      case "fold":
        return `${name} desistiu`;
      case "check":
        return `${name} passou`;
      case "call":
        return `${name} pagou ${amount}`;
      case "bet":
        return `${name} apostou ${to}`;
      case "raise":
        return `${name} aumentou para ${to}`;
      case "all_in":
        return `${name} foi de all-in: ${to}`;
      case "small_blind":
        return `${name} pagou o small blind (${amount})`;
      case "big_blind":
        return `${name} pagou o big blind (${amount})`;
      case "post":
        return `${name} postou ${amount}`;
    }
  })();
  return event.timeout ? `${text} (tempo esgotado)` : text;
}

/** One line for a public event; null when there is nothing worth saying. */
export function describeEvent(
  event: GameEvent,
  nameOf: (playerId: string) => string,
): string | null {
  switch (event.type) {
    case "hand_start":
      return `Mão ${event.handNo}`;
    case "blinds":
      return event.smallId
        ? `Blinds: ${nameOf(event.smallId)} e ${nameOf(event.bigId)}`
        : `Big blind: ${nameOf(event.bigId)}`;
    case "action":
      return describeAction(event, nameOf(event.playerId));
    case "refund":
      return `${chips(event.amount)} de volta para ${nameOf(event.playerId)}`;
    case "street":
      return `${streetName(event.street)} na mesa`;
    case "runout":
      return "All-in! Virando as cartas";
    case "showdown":
      return "Showdown: hora de mostrar";
    case "won": {
      const verb = event.playerIds.length > 1 ? "dividem" : "leva";
      const hand = event.handName ? ` com ${event.handName}` : "";
      return `${joinNames(event.playerIds.map(nameOf))} ${verb} ${chips(event.amount)}${hand}`;
    }
    case "shown":
      return `${nameOf(event.playerId)} mostrou as cartas`;
    case "level_up": {
      const { small, big, ante } = event.blinds;
      return `Nível ${event.level}: blinds ${chips(small)}/${chips(big)}${ante ? `, ante ${chips(ante)}` : ""}`;
    }
    case "eliminated":
      return `${nameOf(event.playerId)} saiu do torneio (${event.place}º lugar)`;
    case "joined":
      return `${nameOf(event.playerId)} entrou`;
    case "left":
      return `${nameOf(event.playerId)} saiu`;
    case "rebuy":
      return `${nameOf(event.playerId)} recomprou ${chips(event.amount)}`;
    case "paused":
      return "Partida pausada";
    case "resumed":
      return "Partida retomada";
    case "game_over":
      return "Fim da partida";
    case "rejected":
      return event.message;
  }
}
