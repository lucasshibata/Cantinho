import { artFrame } from "@party-games/ui";
import type { CSSProperties } from "react";
import type { ActionKind, Character, GameEvent, HostView } from "./types";

/*
 * Art of Porto Sino (`apps/web/public/porto-sino/`), cut out from the sheets the user generated.
 * Names and numbers never come from the art.
 */

const url = (name: string) => `/porto-sino/${name}.webp`;

export const ART = {
  scenery: url("cenario"),
  phoneScenery: url("cenario-celular"),
  table: url("mesa"),
  cardBack: url("cartas/verso"),
  selection: url("cartas/selecao"),
  deck: url("objetos/baralho"),
  coin: url("objetos/moeda"),
  coins: url("objetos/moedas"),
  heap: url("objetos/monte"),
  bell: url("objetos/sino"),
  bellRinging: url("objetos/sino-toca"),
  hourglass: url("objetos/ampulheta"),
  trophy: url("objetos/trofeu"),
  crown: url("objetos/coroa"),
  skull: url("objetos/caveira"),
  lost: url("objetos/x"),
  truth: url("objetos/selo-verdade"),
  bluff: url("objetos/mascara-quebrada"),
  burst: url("objetos/explosao"),
  fog: url("objetos/fumaca"),
  challenge: url("icones/contestar"),
  block: url("icones/bloquear"),
} as const;

const CHARACTER_FILE: Readonly<Record<Character, string>> = {
  treasurer: "tesoureiro",
  shadow: "sombra",
  smuggler: "contrabandista",
  spy: "espia",
  guardian: "guardia",
};
const FILES = Object.values(CHARACTER_FILE);

/** The card is two pictures: an empty front, with room for the name, and the character over it. */
export const cardFrontArt = (character: Character): string => url(`cartas/fundo-${CHARACTER_FILE[character]}`);
export const portraitArt = (character: Character): string => url(`personagens/${CHARACTER_FILE[character]}`);
export const emblemArt = (character: Character): string => url(`icones/${CHARACTER_FILE[character]}`);

export const ACTION_ART: Readonly<Record<ActionKind, string>> = {
  odd_job: url("icones/bico"),
  aid: url("icones/ajuda"),
  coup: url("icones/golpe"),
  tax: emblemArt("treasurer"),
  strike: emblemArt("shadow"),
  steal: emblemArt("smuggler"),
  swap: emblemArt("spy"),
};

/** `slice`: corner in pixels of the picture (`artFrame`); `color` until it arrives; `tile`: a rope cannot stretch. */
const FRAMES = {
  yellow: { file: "amarelo", slice: 44, color: "#f2b632", tile: false },
  purple: { file: "roxo", slice: 44, color: "#4b3f8f", tile: false },
  teal: { file: "verde", slice: 44, color: "#1f8a70", tile: false },
  raspberry: { file: "framboesa", slice: 44, color: "#c2417c", tile: false },
  blue: { file: "azul", slice: 44, color: "#2f78c4", tile: false },
  red: { file: "vermelho", slice: 44, color: "#c9283e", tile: false },
  orange: { file: "laranja", slice: 44, color: "#e8791e", tile: false },
  dark: { file: "escuro", slice: 44, color: "#1b3d5c", tile: true },
  off: { file: "apagado", slice: 30, color: "#77756f", tile: false },
  panel: { file: "painel", slice: 28, color: "#0d2236", tile: false },
  paper: { file: "pergaminho", slice: 30, color: "#f3e3bd", tile: false },
  plate: { file: "placa", slice: 26, color: "#123a55", tile: true },
  turn: { file: "placa-vez", slice: 26, color: "#123a55", tile: false },
  out: { file: "placa-eliminado", slice: 30, color: "#4f4f4f", tile: false },
  target: { file: "placa-alvo", slice: 26, color: "#123a55", tile: false },
  wood: { file: "madeira", slice: 38, color: "#5b3a24", tile: true },
} as const;
export type FrameId = keyof typeof FRAMES;

/** Frame of a button or panel. The light ones (`isLight`) ask for dark text. */
export function frame(id: FrameId, corner = "14px"): CSSProperties {
  const { file, slice, color, tile } = FRAMES[id];
  const src = url(`molduras/${file}`);
  const style = artFrame(src, slice, corner, color);
  return tile ? { ...style, borderImage: `url("${src}") ${slice} fill / ${corner} round` } : style;
}

export const isLight = (id: FrameId): boolean => id === "yellow" || id === "orange" || id === "paper";

/** Medals of the final ranking; only the first two have one. */
export const medalArt = (place: number | null): string | null =>
  place === 1 || place === 2 ? url(`objetos/medalha-${place}`) : null;

/** The crab: every pose in the same 300x272 box, feet at the same height. */
export const POSES = ["acena", "toca-sino", "desconfia", "acusa", "nervoso", "susto", "ri", "moedas", "triste", "campeao"] as const;
export type Pose = (typeof POSES)[number];
export const mascotArt = (pose: Pose): string => url(`caranguejo/${pose}`);

/** Picture of something that just happened, or null when it is told by words alone. */
export function eventArt(event: GameEvent): string | null {
  switch (event.type) {
    case "match_start":
      return ART.bellRinging;
    case "declared":
      return ACTION_ART[event.kind];
    case "block":
    case "blocked":
      return ART.block;
    case "challenge":
      return ART.challenge;
    case "revealed":
      return event.honest ? ART.truth : ART.bluff;
    case "lost":
      return ART.lost;
    case "eliminated":
      return ART.skull;
    case "gained":
      return event.coins > 2 ? ART.heap : event.coins > 1 ? ART.coins : ART.coin;
    case "stole":
    case "refunded":
      return ART.coins;
    case "exchanged":
      return ART.deck;
    case "fizzled":
      return ART.fog;
    case "game_over":
      return ART.trophy;
    default:
      return null;
  }
}

function eventPose(event: GameEvent): Pose | null {
  switch (event.type) {
    case "gained":
    case "stole":
    case "refunded":
      return "moedas";
    case "lost":
      return "susto";
    case "eliminated":
    case "left":
    case "fizzled":
      return "triste";
    case "blocked":
      return "acusa";
    default:
      return null;
  }
}

/** What the crab does beside the table. Public information only. */
export function poseFor(view: Pick<HostView, "phase" | "paused" | "reveal" | "action" | "window" | "log">): Pose {
  if (view.paused) return "triste";
  switch (view.phase) {
    case "setup":
      return "acena";
    case "turn":
      return "toca-sino";
    case "react":
      if (view.window?.stage === "challenge_block") return "nervoso";
      return view.action?.kind === "strike" ? "susto" : "desconfia";
    case "reveal":
      if (!view.reveal || view.reveal.honest === null) return "acusa";
      return view.reveal.honest ? "susto" : "ri";
    case "lose":
      return "nervoso";
    case "exchange":
      return "desconfia";
    case "show":
      return view.log.map(({ event }) => eventPose(event)).findLast((pose) => pose !== null) ?? "desconfia";
    case "final":
      return "campeao";
  }
}

export const ALL_ART: readonly string[] = [
  // The cards and the frames first: they are what one reads.
  ART.cardBack,
  ...FILES.flatMap((file) => [url(`cartas/fundo-${file}`), url(`personagens/${file}`), url(`icones/${file}`)]),
  ...Object.values(FRAMES).map(({ file }) => url(`molduras/${file}`)),
  ...Object.values(ART).filter((src) => src !== ART.cardBack),
  ACTION_ART.odd_job,
  ACTION_ART.aid,
  ACTION_ART.coup,
  ...[1, 2].flatMap((place) => medalArt(place) ?? []),
  ...POSES.map(mascotArt),
];
