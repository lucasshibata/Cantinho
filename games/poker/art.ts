import { artFrame, cardArt } from "@party-games/ui";
import type { CSSProperties } from "react";
import type { GameEvent, HostView } from "./types";

/*
 * Art of Poker (`apps/web/public/poker/`), cut out from the sheets the user generated; what Truco also
 * uses is in `baralho/`. Names, values and chips never come from the art.
 */

const url = (name: string) => `/poker/${name}.webp`;

export const ART = {
  scenery: url("cenario"),
  phoneScenery: url("cenario-celular"),
  table: url("mesa"),
  dealer: url("fichas/botao"),
  small: url("fichas/small"),
  big: url("fichas/big"),
  crown: url("objetos/coroa"),
  burst: url("objetos/explosao"),
  trophy: "/baralho/trofeu.webp",
  hourglass: "/baralho/ampulheta.webp",
  confetti: "/baralho/confete.webp",
} as const;

/** `slice`: corner in pixels of the picture (`artFrame`); `color` until it arrives. */
const FRAMES = {
  green: { file: "verde", slice: 38, color: "#1d8a4e" },
  blue: { file: "azul", slice: 38, color: "#2257b0" },
  red: { file: "vermelho", slice: 38, color: "#a01d22" },
  gold: { file: "ouro", slice: 30, color: "#e5b43c" },
  dark: { file: "escuro", slice: 38, color: "#1e2b47" },
  off: { file: "apagado", slice: 30, color: "#77756f" },
  panel: { file: "painel", slice: 38, color: "#141a33" },
  plate: { file: "placa", slice: 32, color: "#1e2b47" },
  turn: { file: "placa-vez", slice: 24, color: "#f9c928" },
  title: { file: "titulo", slice: 40, color: "#8c1a1f" },
} as const;
export type FrameId = keyof typeof FRAMES;

/** Frame of a button or panel. `gold` and `turn` are light: dark text on them. */
export function frame(id: FrameId, corner = "14px"): CSSProperties {
  const { file, slice, color } = FRAMES[id];
  return artFrame(url(`molduras/${file}`), slice, corner, color);
}

/** Smallest amount, in big blinds, of each color of chip. */
const CHIPS = [
  { from: 100, file: "preta" },
  { from: 30, file: "verde" },
  { from: 10, file: "azul" },
  { from: 2, file: "vermelha" },
  { from: 0, file: "branca" },
] as const;
export function chipArt(amount: number, bigBlind: number): string {
  const size = amount / Math.max(1, bigBlind);
  return url(`fichas/${CHIPS.find((c) => size >= c.from)?.file ?? "branca"}`);
}

/** The pot grows from a stack to a heap. */
const POTS = [
  { from: 40, file: "monte" },
  { from: 10, file: "pilhas" },
  { from: 0, file: "pilha" },
] as const;
export function potArt(amount: number, bigBlind: number): string {
  const size = amount / Math.max(1, bigBlind);
  return url(`fichas/${POTS.find((p) => size >= p.from)?.file ?? "pilha"}`);
}

export const medalArt = (place: number): string | null => (place >= 1 && place <= 3 ? url(`objetos/medalha-${place}`) : null);

/** The owl: every pose in the same 288x288 box, feet at the same height. */
export const POSES = ["acena", "distribui", "blefe", "pensa", "susto", "all-in", "comemora", "desiste", "quebrada", "dorme", "campea"] as const;
export type Pose = (typeof POSES)[number];
export const mascotArt = (pose: Pose): string => url(`coruja/${pose}`);

function eventPose(event: GameEvent): Pose | null {
  switch (event.type) {
    case "hand_start":
    case "blinds":
    case "street":
      return "distribui";
    case "action":
      if (event.action === "all_in") return "all-in";
      if (event.action === "fold") return "desiste";
      return event.action === "bet" || event.action === "raise" ? "blefe" : "pensa";
    case "eliminated":
      return "quebrada";
    case "joined":
    case "rebuy":
      return "acena";
    default:
      return null;
  }
}

/** What the owl does beside the table. Public information only. */
export function poseFor(view: Pick<HostView, "phase" | "paused" | "runout" | "result" | "log">): Pose {
  if (view.paused) return "dorme";
  if (view.phase === "setup") return "acena";
  if (view.phase === "waiting") return "dorme";
  if (view.phase === "final") return "campea";
  if (view.phase === "result") return view.result && view.result.eliminated.length > 0 ? "quebrada" : "comemora";
  if (view.runout) return "susto";
  return view.log.map(({ event }) => eventPose(event)).findLast((pose) => pose !== null) ?? "pensa";
}

export const ALL_ART: readonly string[] = [
  // The cards and the frames first: they are what one reads.
  ...cardArt("poker", true),
  ...Object.values(FRAMES).map(({ file }) => url(`molduras/${file}`)),
  ...Object.values(ART),
  ...[...CHIPS, ...POTS].map(({ file }) => url(`fichas/${file}`)),
  ...[1, 2, 3].flatMap((place) => medalArt(place) ?? []),
  ...POSES.map(mascotArt),
];

/** Beside the chips somebody has: small, where the coins icon turned into noise. */
export const STACK_CHIP = "/poker/fichas/vermelha.webp";
