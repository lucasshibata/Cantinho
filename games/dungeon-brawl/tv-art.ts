import type { CSSProperties } from "react";
import type { CombatOutcome, HostView } from "./types";

/*
 * Arte da TV (`apps/web/public/dungeon-brawl/tv/`). Placas, faixas e molduras vêm vazias: textos e
 * números são sempre escritos pelo código.
 */

const url = (name: string) => `/dungeon-brawl/tv/${name}.webp`;

export const TV_ART = {
  table: url("mesa"),
  panel: url("painel"),
  heroShield: url("escudo-herois"),
  monsterShield: url("escudo-monstros"),
  swords: url("espadas"),
  winningRibbon: url("faixa-ganhando"),
  losingRibbon: url("faixa-perdendo"),
  seal: url("selo"),
  chest: url("bau"),
  parchment: url("pergaminho"),
  sign: url("placa"),
  dungeonDeck: url("baralho-masmorra"),
  treasureDeck: url("baralho-tesouro"),
  medal: url("medalhao"),
  crown: url("coroa"),
  door: url("porta"),
  arch: url("arco"),
  flyingDoor: url("porta-voando"),
  boot: url("bota"),
  burst: url("explosao"),
  dust: url("poeira"),
} as const;

/** O goblin do mapa, na coluna da esquerda. Todas as poses têm a mesma caixa (344x366). */
export const GOBLIN = {
  waiting: url("goblin-espera"),
  cheering: url("goblin-comemora"),
  sneaking: url("goblin-foge-pocao"),
  running: url("goblin-corre"),
  beaten: url("goblin-derrotado"),
  overloaded: url("goblin-cheio"),
} as const;

export type GoblinPose = keyof typeof GOBLIN;

const OUTCOME_POSE: Record<CombatOutcome, GoblinPose> = {
  won: "cheering",
  escaped: "sneaking",
  fled: "running",
  caught: "beaten",
};

/** Pose do goblin fora da briga: caridade, depois o fim da última briga, senão esperando. */
export function goblinPose(phase: HostView["phase"], outcome: CombatOutcome | null): GoblinPose {
  if (phase === "charity") return "overloaded";
  return outcome ? OUTCOME_POSE[outcome] : "waiting";
}

/** Molduras dos cartões dos jogadores, todas na mesma caixa (549x340). */
export const SEAT_FRAME = {
  normal: url("cartao-normal"),
  active: url("cartao-vez"),
  fighting: url("cartao-lutando"),
  helping: url("cartao-ajudando"),
} as const;

export function seatFrame(seat: { active: boolean; fighting: boolean; helping: boolean }): string {
  if (seat.fighting) return SEAT_FRAME.fighting;
  if (seat.helping) return SEAT_FRAME.helping;
  return seat.active ? SEAT_FRAME.active : SEAT_FRAME.normal;
}

export const TV_ART_URLS: readonly string[] = [
  ...Object.values(TV_ART),
  ...Object.values(GOBLIN),
  ...Object.values(SEAT_FRAME),
];

/**
 * Moldura do cartão em 9-slice. Corte de 86 px: 18 px de folga transparente (as pontas de ferro do
 * "lutando" saem da moldura) e o canto. A folga fica para fora da caixa (`outset`).
 */
export const seatFrameStyle = (src: string): CSSProperties => ({
  borderImage: `url(${src}) 86 fill / 2.6rem / 0.54rem stretch`,
});

/** Placa e pergaminho: as pontas mantêm a proporção e só o meio estica. */
export const signStyle: CSSProperties = {
  borderImage: `url(${TV_ART.sign}) 0 92 fill / 0 1.35rem stretch`,
};
export const parchmentStyle: CSSProperties = {
  borderImage: `url(${TV_ART.parchment}) 40 46 30 fill / 1.3rem 1.5rem 1rem stretch`,
};
