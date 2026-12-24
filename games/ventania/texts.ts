import { BELLOWS_PICKS, SEAL_TRADES } from "./constants";
import type { ActionKind, InventionKind, Phase, Resource } from "./types";

/** Names used on every screen (pt-BR). Screen-only sentences live in `host-texts.ts` and `controller-texts.ts`. */
export const RESOURCE_NAME: Record<Resource, string> = {
  cloth: "Tecido",
  copper: "Cobre",
  seeds: "Sementes",
  glass: "Vidro",
  amber: "Âmbar",
};
/** By sector index, clockwise from the north. */
export const SECTOR_NAME = [
  "Norte",
  "Nordeste",
  "Leste",
  "Sudeste",
  "Sul",
  "Sudoeste",
  "Oeste",
  "Noroeste",
] as const;
export const SECTOR_SHORT = ["N", "NE", "L", "SE", "S", "SO", "O", "NO"] as const;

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

export const ACTION_NAME: Record<ActionKind, string> = {
  bridge: "Ponte",
  workshop: "Oficina",
  atelier: "Ateliê",
  order: "Encomenda",
  invention: "Invento",
};
export const PHASE_NAME: Record<Phase, string> = {
  intro: "Como jogar",
  placement: "Preparação",
  wind: "Vento",
  fair: "Feira",
  planning: "Planejamento",
  resolution: "Mãos à obra",
  round_end: "Fim da rodada",
  storm_vote: "Votação da tempestade",
  storm_result: "Tempestade",
  final: "Fim de jogo",
};
export const INVENTION_TEXT: Record<InventionKind, { name: string; effect: string }> = {
  bellows: { name: "Fole de Bolso", effect: `Pegue ${BELLOWS_PICKS} recursos à sua escolha.` },
  rope: { name: "Corda Encantada", effect: "Sua próxima ponte desta rodada sai de graça." },
  seal: {
    name: "Selo do Bazar",
    effect: `Suas próximas ${SEAL_TRADES} trocas com o banco nesta rodada são 1 por 1.`,
  },
  vane: {
    name: "Cata-vento",
    effect: "Escolha um setor: suas oficinas ali produzem agora, como na brisa.",
  },
  voucher: {
    name: "Vale-Encomenda",
    effect: "Sua próxima encomenda desta rodada pede 1 unidade a menos do recurso mais pedido.",
  },
};
