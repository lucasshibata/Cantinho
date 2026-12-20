import type { Letter } from "./types";

/*
 * Arte do Bingo (`apps/web/public/bingo/`), recortada das folhas geradas pelo usuário.
 * Números, letras e textos nunca vêm da arte: o código escreve por cima.
 */

const BASE = "/bingo";
const url = (name: string) => `${BASE}/${name}.webp`;

/** Bolinha vazia por letra (miolo creme vazio, ~216 px). */
export const BALL_ART: Record<Letter, string> = {
  B: url("bola-b"),
  I: url("bola-i"),
  N: url("bola-n"),
  G: url("bola-g"),
  O: url("bola-o"),
};
/** Bolinha cinza "sorteando". */
export const MYSTERY_BALL = url("bola-misterio");

/** Globo: três poses na mesma caixa (251x219), para animar trocando de pose. */
export const GLOBE_FRAMES = [url("globo-a"), url("globo-b"), url("globo-c")] as const;

export type ParrotPose =
  | "parado"
  | "anuncia"
  | "manivela"
  | "bingo"
  | "ainda-nao"
  | "suspense"
  | "dormindo"
  | "trofeu";
export const PARROT_POSES: readonly ParrotPose[] = [
  "parado",
  "anuncia",
  "manivela",
  "bingo",
  "ainda-nao",
  "suspense",
  "dormindo",
  "trofeu",
];
/** Papagaio Locutor: oito poses na mesma caixa (231x251), trocar o `src` não faz pular. */
export const parrotArt = (pose: ParrotPose) => url(`papagaio-${pose}`);

export const ART = {
  /** Calha de madeira (217x155), a bolinha desce por ela. */
  chute: url("calha"),
  /** Explosão de luz atrás da bolinha revelada (228x227). */
  flash: url("brilho"),
  /** Suporte de madeira com 5 buracos para as anteriores (236x78). */
  rack: url("suporte"),
  /**
   * Moldura do painel do salão (1272x273, miolo azul-marinho vazio). 9-slice: as bordas de
   * madeira com lâmpadas têm ~55 px em cima/embaixo e ~55 px nas laterais.
   */
  board: url("painel"),
  /** Moldura de cartela em papelão (151x176, miolo creme vazio). */
  cardFrame: url("cartela"),
  stampAmber: url("carimbo-ambar"),
  stampGreen: url("carimbo-verde"),
  bean: url("feijao"),
  corn: url("milho"),
  freeStar: url("estrela-livre"),
  bulbOn: url("lampada-acesa"),
  bulbOff: url("lampada-apagada"),
  bell: url("sino"),
  button: url("botao-bingo"),
  pointer: url("ponteiro"),
  ticket: url("bilhete"),
  /** Explosão em quadrinhos com o miolo creme vazio (242x239), atrás do "BINGO!". */
  burst: url("explosao"),
  confetti: url("confete"),
  /** Bandeirinhas (254x69): repetir na horizontal. */
  flags: url("bandeirinhas"),
  podium: url("podio"),
  hubIcon: url("hub-icon"),
} as const;

/** Tudo, para a TV pré-carregar ao abrir o jogo. */
export function allArtUrls(): string[] {
  return [
    ...Object.values(BALL_ART),
    MYSTERY_BALL,
    ...GLOBE_FRAMES,
    ...PARROT_POSES.map(parrotArt),
    ...Object.values(ART),
  ];
}
