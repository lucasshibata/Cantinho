import { cardName } from "./card-view";
import { RAISE_LABEL, TAUNTS, VARIANT_RULES } from "./constants";
import type { CardRules, GameEvent, HandResult, Team, Variant } from "./types";

export function teamName(team: Team): string {
  return team === 0 ? "Time A" : "Time B";
}

/** Names joined in pt-BR: "Ana", "Ana e Beto", "Ana, Beto e Caio". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "Ninguém";
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1) ?? ""}`;
}

export function tentos(n: number): string {
  return `${n} ${n === 1 ? "tento" : "tentos"}`;
}

export function turnLimitText(turnMs: number | null): string {
  return turnMs === null ? "Sem limite por jogada" : `${turnMs / 1000} segundos por jogada`;
}

/** Which cards are in play. */
export function deckText({ variant, deck }: CardRules): string {
  if (deck === "full") return "Do 4 ao 3, 40 cartas";
  return variant === "mineiro" ? "Da Q ao 3 e as manilhas, 27 cartas" : "Da Q ao 3, 24 cartas";
}

export function tauntText(tauntId: string): string | null {
  return TAUNTS.find((t) => t.id === tauntId)?.text ?? null;
}

export interface SummaryLine {
  label: string;
  text: string;
}

/** What changes between the variants, for the setup screen. */
export function variantSummary(variant: Variant): SummaryLine[] {
  const rules = VARIANT_RULES[variant];
  const at = rules.specialAt;
  return [
    {
      label: "Manilhas",
      text:
        variant === "paulista"
          ? "Mudam a cada mão, pela vira"
          : "Fixas: 4 de paus, 7 de copas, ás de espadas e 7 de ouros",
    },
    {
      label: "Valores",
      text: `Mão vale ${rules.base} · ${rules.raises.map((r) => r.value).join(", ")}`,
    },
    {
      label: rules.specialLabel,
      text: `Joga valendo ${rules.specialValue} ou corre e entrega ${rules.specialRun}`,
    },
    {
      label: `${at} a ${at}`,
      text:
        variant === "paulista"
          ? "Cartas no escuro, leva a partida"
          : `Vale ${rules.specialValue}, sem truco`,
    },
  ];
}

export function handReasonText(result: HandResult, variant: Variant): string {
  switch (result.reason) {
    case "tricks":
      return result.winnerTeam === null ? "Deu empate nas vazas" : "Levou nas vazas";
    case "run":
      return "O outro time correu";
    case "eleven_run":
      return `Correram da ${VARIANT_RULES[variant].specialLabel.toLowerCase()}`;
    case "all_tied":
      return "Três vazas empatadas";
  }
}

/** One line of the table history, or null for events that need no text. */
export function describeEvent(event: GameEvent, nameOf: (id: string) => string): string | null {
  switch (event.type) {
    case "match_start":
      return "Partida nova na mesa";
    case "hand_start":
      return `Mão ${event.hand} dada`;
    case "played":
      return `${nameOf(event.playerId)} ${event.card ? `jogou ${cardName(event.card)}` : "escondeu uma carta"}`;
    case "trick_end":
      if (event.winnerTeam === null) return `${event.trick}ª vaza empatou`;
      return `${event.trick}ª vaza: ${teamName(event.winnerTeam)}`;
    case "raised":
      return `${nameOf(event.playerId)}: ${RAISE_LABEL[event.raise]}`;
    case "accepted":
      return `${nameOf(event.playerId)} aceitou (vale ${event.value})`;
    case "ran":
      return `${nameOf(event.playerId)} correu`;
    case "eleven_play":
      return `${nameOf(event.playerId)} decidiu jogar`;
    case "eleven_run":
      return `${nameOf(event.playerId)} preferiu correr`;
    case "hand_end": {
      const { winnerTeam, points } = event.result;
      return winnerTeam === null
        ? "Ninguém pontua"
        : `${teamName(winnerTeam)} leva ${tentos(points)}`;
    }
    case "timeout":
      return `${nameOf(event.playerId)} demorou demais`;
    case "game_over":
      return `${teamName(event.winnerTeam)} venceu a partida`;
    case "taunt":
    case "rejected":
      return null;
  }
}
