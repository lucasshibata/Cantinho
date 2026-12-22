import { SYMBOLS } from "./deck";
import type { HostView, PlayerStatus } from "./types";

/*
 * Arte do Par Perfeito (`apps/web/public/par-perfeito/`), recortada das folhas geradas pelo usuário.
 * Números e textos nunca vêm da arte: o código escreve por cima.
 */

const url = (name: string) => `/par-perfeito/${name}.webp`;

/** Desenho de um símbolo (`SYMBOLS[i].art`), numa caixa quadrada de 192 px. */
export const symbolArt = (art: string) => url(`simbolos/${art}`);

export const CARD_ART = url("carta");
export const CARD_BACK_ART = url("verso");

export const ART = {
  matchBurst: url("explosao-amarela"),
  wrongBurst: url("explosao-vermelha"),
  crown: url("coroa"),
  trophy: url("trofeu"),
  magnifier: url("lupa"),
  wrong: url("errou"),
  right: url("acertou"),
  hourglass: url("ampulheta"),
} as const;

/** Molduras em 9-slice (veja `look.tsx`). */
export const FRAME_ART = { table: url("mesa"), sign: url("placa") } as const;

/** A dupla de meias: oito poses na mesma caixa (228x203), trocar o `src` não faz pular. */
export const MASCOT_POSES = [
  "acena",
  "procura",
  "achou",
  "comemora",
  "tonta",
  "tensa",
  "campea",
  "dorme",
] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];
export const mascotArt = (pose: MascotPose) => url(`meias-${pose}`);

/** Pose da TV. `justMatched`: alguém acabou de achar o par. */
export function hostPose(
  view: Pick<HostView, "phase" | "players" | "lastMatch">,
  justMatched: boolean,
): MascotPose {
  if (view.phase === "final") return "campea";
  if (view.phase === "ready") return "acena";
  if (view.players.some((p) => p.lockedOut)) return "tonta";
  if (justMatched) return (view.lastMatch?.seq ?? 0) % 2 === 0 ? "comemora" : "achou";
  return view.players.some((p) => p.cardsLeft === 1) ? "tensa" : "procura";
}

/** Pose no lugar da carta do celular quando não há mais carta para jogar; `null` durante a partida. */
export function restingPose(status: PlayerStatus): MascotPose | null {
  switch (status) {
    case "won":
      return "campea";
    case "lost":
      return "tonta";
    case "spectator":
      return "dorme";
    default:
      return null;
  }
}

/** Quem está sozinho na frente (menos cartas na pilha); empate não coroa ninguém. */
export function leaderId(players: HostView["players"]): string | null {
  const least = Math.min(...players.map((p) => p.cardsLeft));
  const leaders = players.filter((p) => p.cardsLeft === least);
  return leaders.length === 1 ? (leaders[0]?.playerId ?? null) : null;
}

const CARDS = [CARD_ART, CARD_BACK_ART, ...SYMBOLS.map((s) => symbolArt(s.art))];

export const CONTROLLER_ART: readonly string[] = [
  ...CARDS,
  FRAME_ART.table,
  ART.wrong,
  ART.right,
  mascotArt("campea"),
  mascotArt("tonta"),
];
export const HOST_ART: readonly string[] = [
  ...CARDS,
  ...Object.values(FRAME_ART),
  ...Object.values(ART),
  ...MASCOT_POSES.map(mascotArt),
];
