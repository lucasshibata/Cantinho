import { BELLOWS_PICKS, SEAL_TRADES } from "./constants";
import type { BuildKind, InventionKind, Phase, Resource, TurnSeconds } from "./types";

/** Names used on every screen (pt-BR). Screen-only sentences live in `host-texts.ts` and `controller-texts.ts`. */
export const RESOURCE_NAME: Record<Resource, string> = {
  cloth: "Tecido",
  copper: "Cobre",
  seeds: "Sementes",
  glass: "Vidro",
  amber: "Âmbar",
};
export const LAIR_NAME = "Caverna do Guardião";
export const GUARDIAN_NAME = "Guardião dos Céus";

/** By seat index. `emblem` is drawn by `GuildEmblem` (look.tsx). */
export const GUILDS = [
  { name: "Guilda da Pipa", emblem: "kite" },
  { name: "Guilda do Sino", emblem: "bell" },
  { name: "Guilda da Lua", emblem: "moon" },
  { name: "Guilda da Folha", emblem: "leaf" },
  { name: "Guilda da Chave", emblem: "key" },
  { name: "Guilda da Estrela", emblem: "star" },
] as const;
export type Emblem = (typeof GUILDS)[number]["emblem"];

export const BUILD_NAME: Record<BuildKind, string> = {
  bridge: "Ponte de nuvem",
  outpost: "Posto",
  village: "Vila",
  citadel: "Cidadela",
  order: "Encomenda",
  invention: "Invento",
};
/** "Sem limite", "90 s" or "2 min". */
export function timeLabel(seconds: TurnSeconds): string {
  if (seconds === null) return "Sem limite";
  return seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;
}
export const PHASE_NAME: Record<Phase, string> = {
  setup: "Tempo das jogadas",
  placement: "Preparação",
  roll: "Hora dos dados",
  dice: "Dados",
  tribute: "Tributo",
  guardian: GUARDIAN_NAME,
  turn: "Trocar e construir",
  final: "Fim de jogo",
};
export const INVENTION_TEXT: Record<InventionKind, { name: string; effect: string }> = {
  bellows: { name: "Fole de Bolso", effect: `Pegue ${BELLOWS_PICKS} recursos à sua escolha.` },
  rope: { name: "Novelo de Nuvem", effect: "Sua próxima ponte deste turno sai de graça." },
  seal: {
    name: "Selo do Mercador",
    effect: `Suas próximas ${SEAL_TRADES} trocas com o banco neste turno são 1 por 1.`,
  },
  flute: {
    name: "Flauta do Guardião",
    effect: "Mova o Guardião dos Céus e roube 1 recurso de um vizinho da ilha.",
  },
  voucher: {
    name: "Vale-Encomenda",
    effect: "Sua próxima encomenda deste turno pede 1 unidade a menos do recurso mais pedido.",
  },
};
