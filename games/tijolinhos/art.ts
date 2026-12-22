import type { Color, HostView, PlayerView } from "./types";

/*
 * Arte do Tijolinhos (`apps/web/public/tijolinhos/`), recortada das folhas geradas pelo usuário.
 * Números e textos nunca vêm da arte: o código escreve por cima.
 */

const url = (name: string) => `/tijolinhos/${name}.webp`;

/** Peça vazia por cor, com o símbolo embaixo. Todas as peças usam a mesma caixa (176x239, 1:1,36). */
export const TILE_ART: Record<Color, string> = {
  red: url("peca-vermelha"),
  blue: url("peca-azul"),
  yellow: url("peca-amarela"),
  black: url("peca-preta"),
};
export const JOKER_ART = url("curinga");
export const TILE_BACK_ART = url("verso");

export const POOL_ART = url("monte");
export const POOL_EMPTY_ART = url("monte-vazio");
export const CROWN_ART = url("coroa");
export const HOURGLASS_ART = url("ampulheta");
export const BURST_ART = url("explosao");
export const OPENED_ART = url("selo-abriu");

/** Molduras em 9-slice (veja `look.tsx`). */
export const FRAME_ART = {
  table: url("mesa"),
  rack: url("suporte"),
  sign: url("placa"),
  board: url("quadro"),
} as const;

/** João-de-barro pedreiro: nove poses na mesma caixa (298x292), trocar o `src` não faz pular. */
export const MASCOT_POSES = [
  "acena",
  "constroi",
  "pensa",
  "comemora",
  "pressa",
  "pilha",
  "passa",
  "dorme",
  "campeao",
] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];
export const mascotArt = (pose: MascotPose) => url(`joao-${pose}`);

/** Pose da TV durante a rodada. `urgent`: o tempo da vez está acabando. */
export function playingPose(view: Pick<HostView, "absent" | "turn" | "lastAction">, urgent: boolean): MascotPose {
  if (view.absent) return "dorme";
  if (urgent) return "pressa";
  if (view.turn && view.turn.placedTileIds.length + view.turn.movedTileIds.length > 0) return "constroi";
  switch (view.lastAction?.type) {
    case "played":
      return view.lastAction.opened ? "comemora" : "pensa";
    case "penalty":
      return "pilha";
    case "passed":
      return "passa";
    case "drew":
      return "pensa";
    default:
      return "acena";
  }
}

export function roundEndPose(result: PlayerView["lastRound"]): MascotPose {
  return result?.reason === "emptied" ? "comemora" : "passa";
}

const TILES = [...Object.values(TILE_ART), JOKER_ART, TILE_BACK_ART];

export const CONTROLLER_ART: readonly string[] = [...TILES, FRAME_ART.rack, POOL_ART];
export const HOST_ART: readonly string[] = [
  ...TILES,
  POOL_ART,
  POOL_EMPTY_ART,
  CROWN_ART,
  HOURGLASS_ART,
  BURST_ART,
  OPENED_ART,
  ...Object.values(FRAME_ART),
  ...MASCOT_POSES.map(mascotArt),
];
