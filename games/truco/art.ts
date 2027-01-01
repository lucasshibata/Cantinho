import { artFrame, cardArt } from "@party-games/ui";
import type { CSSProperties } from "react";
import type { GameEvent, HostView, Team } from "./types";

/*
 * Art of Truco (`apps/web/public/truco/`), cut out from the sheets the user generated; what Poker also
 * uses is in `baralho/`. Names, points and calls never come from the art.
 */

const url = (name: string) => `/truco/${name}.webp`;

export const ART = {
  scenery: url("cenario"),
  phoneScenery: url("cenario-celular"),
  table: url("mesa"),
  deck: url("objetos/baralho"),
  seal: url("objetos/selo"),
  burst: url("objetos/explosao"),
  balloonTail: url("molduras/rabicho"),
  trophy: "/baralho/trofeu.webp",
  hourglass: "/baralho/ampulheta.webp",
  confetti: "/baralho/confete.webp",
} as const;

/** `slice`: corner in pixels of the picture (`artFrame`); `color` until it arrives. */
const FRAMES = {
  yellow: { file: "amarelo", slice: 32, color: "#dea529" },
  green: { file: "verde", slice: 32, color: "#2c7c4c" },
  red: { file: "vermelho", slice: 32, color: "#b0332e" },
  orange: { file: "laranja", slice: 32, color: "#e87022" },
  dark: { file: "escuro", slice: 32, color: "#6a4026" },
  off: { file: "apagado", slice: 32, color: "#77756f" },
  board: { file: "lousa", slice: 22, color: "#335a41" },
  team0: { file: "placa-azul", slice: 22, color: "#2563eb" },
  team1: { file: "placa-laranja", slice: 22, color: "#d9620a" },
  balloon: { file: "balao", slice: 18, color: "#fff4d8" },
} as const;
export type FrameId = keyof typeof FRAMES;

/** Frame of a button or panel. `yellow`, `orange` and `balloon` are light: dark text on them. */
export function frame(id: FrameId, corner = "14px"): CSSProperties {
  const { file, slice, color } = FRAMES[id];
  return artFrame(url(`molduras/${file}`), slice, corner, color);
}
export const teamFrame = (team: Team, corner?: string): CSSProperties => frame(team === 0 ? "team0" : "team1", corner);

/** A tento: one bean in the color of the team. */
export const beanArt = (team: Team): string => url(`objetos/tento-${team === 0 ? "azul" : "laranja"}`);

/** The rooster: every pose in the same 288x288 box, feet at the same height. */
export const POSES = ["acena", "grita", "bate", "blefa", "ri", "nervoso", "corre", "aceita", "triste", "dorme", "campeao"] as const;
export type Pose = (typeof POSES)[number];
export const mascotArt = (pose: Pose): string => url(`galo/${pose}`);

function eventPose(event: GameEvent): Pose | null {
  switch (event.type) {
    case "played":
      return event.manilha === null ? "blefa" : "bate";
    case "accepted":
    case "eleven_play":
      return "aceita";
    case "ran":
    case "eleven_run":
      return "corre";
    case "taunt":
      return "ri";
    case "hand_start":
      return "acena";
    default:
      return null;
  }
}

/** What the rooster does beside the table. Public information only. */
export function poseFor(view: Pick<HostView, "phase" | "paused" | "absent" | "pending" | "result" | "log">): Pose {
  if (view.paused || view.absent) return "dorme";
  if (view.phase === "final") return "campeao";
  if (view.pending) return "grita";
  if (view.phase === "decision") return "nervoso";
  if (view.phase === "hand_end" && view.result) {
    const { reason } = view.result;
    return reason === "run" || reason === "eleven_run" ? "corre" : reason === "all_tied" ? "nervoso" : "ri";
  }
  return view.log.map(({ event }) => eventPose(event)).findLast((pose) => pose !== null) ?? "acena";
}

/** On the phone, at the end. */
export const finalPose = (won: boolean | null): Pose => (won === false ? "triste" : "campeao");

export const ALL_ART: readonly string[] = [
  // The cards and the frames first: they are what one reads.
  ...cardArt("truco", false),
  ...Object.values(FRAMES).map(({ file }) => url(`molduras/${file}`)),
  ...Object.values(ART),
  ...([0, 1] as const).map(beanArt),
  ...POSES.map(mascotArt),
];
