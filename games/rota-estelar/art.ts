import { useEffect, type CSSProperties } from "react";
import { PLANET, PORTAL, POSITIONS, type Position } from "./board";
import type { HostView, Outcome } from "./types";

/*
 * Art of Rota Estelar (`apps/web/public/rota-estelar/`), cut out from the sheets the user generated.
 * The ships are NOT here: they are drawn in code (`ship.tsx`) and the user wants them that way.
 * Numbers and words never come from the art.
 */

const url = (name: string) => `/rota-estelar/${name}.webp`;

const COLOR: Readonly<Record<Position, string>> = { 0: "vermelho", 1: "azul", 2: "verde", 3: "roxo" };

/** 256 px box, the planet in the middle with a radius of 95 (rings and crystals go further). */
export const planetArt = (position: Position) => url(`planeta-${COLOR[position]}`);
export const padArt = (position: Position) => url(`plataforma-${COLOR[position]}`);
export const tunnelArt = (position: Position) => url(`tunel-${COLOR[position]}`);
/** The blank face of the sheet with the pips drawn by the cutting script. */
export const dieArt = (value: number) => url(`dado-${value}`);
export const medalArt = (place: number) => url(`medalha-${place}`);

export const ART = {
  square: url("casa"),
  station: url("estacao"),
  portal: url("portal"),
  smoke: url("fumaca"),
  explosion: url("explosao"),
  flash: url("clarao"),
  shield: url("escudo"),
  sparkles: url("brilhos"),
  trophy: url("trofeu"),
  crown: url("coroa"),
  hourglass: url("ampulheta"),
  panel: url("painel"),
  button: url("botao"),
  badge: url("ficha"),
  asteroid: url("asteroide"),
  space: url("espaco"),
} as const;

/** The otter: ten poses in the same box (204x186), so changing the `src` never makes it jump. */
export const MASCOT_POSES = ["acena", "aponta", "comemora", "susto", "triste", "dado", "joinha", "tonta", "dorme", "campea"] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];
export const mascotArt = (pose: MascotPose) => url(`lontra-${pose}`);

export const ALL_ART: readonly string[] = [
  ...POSITIONS.flatMap((p) => [planetArt(p), padArt(p), tunnelArt(p)]),
  ...[1, 2, 3, 4, 5, 6].map(dieArt),
  ...[1, 2, 3].map(medalArt),
  ...Object.values(ART),
  ...MASCOT_POSES.map(mascotArt),
];

/** Kept alive for the whole visit: the browser reuses them without asking the network again. */
const kept = new Map<string, HTMLImageElement>();

/** Loads everything when the game opens, so no effect waits for the network later. */
export function usePreloadArt(): void {
  useEffect(() => {
    for (const src of ALL_ART) {
      if (kept.has(src)) continue;
      const image = new Image();
      // A failed one is dropped, and the next screen that mounts this asks again.
      image.onerror = () => kept.delete(src);
      image.src = src;
      kept.set(src, image);
    }
  }, []);
}

/** 9-slice frame: the corners keep their shape, the middle stretches. `size` is the drawn border. */
function frame(src: string, slice: number, size: string): CSSProperties {
  return { borderStyle: "solid", borderColor: "transparent", borderWidth: size, borderImage: `url(${src}) ${slice} fill / ${size} stretch` };
}
export const panelFrame = (size: string) => frame(ART.panel, 36, size);
export const buttonFrame = (size: string) => frame(ART.button, 24, size);

function outcomePose(outcome: Outcome): MascotPose {
  const { move } = outcome;
  if (outcome.kind === "third_six") return "tonta";
  if (!move) return "triste";
  if (outcome.finished) return "campea";
  if (move.captured.length > 0) return "susto";
  if (move.to === PORTAL || move.from === PLANET) return "comemora";
  return outcome.extra ? "joinha" : "acena";
}

/** What the otter does beside the board. `landed`: the outcome is already visible. */
export function poseFor(view: Pick<HostView, "phase" | "outcome">, landed: boolean, absent: boolean): MascotPose {
  if (view.phase === "setup") return "acena";
  if (view.phase === "final") return "campea";
  if (view.phase === "show") return landed && view.outcome ? outcomePose(view.outcome) : "dado";
  if (absent) return "dorme";
  return view.phase === "choose" ? "aponta" : "dado";
}

/** Burst over the board when a ship lands. */
export function burstFor(outcome: Outcome): string | null {
  const { move } = outcome;
  if (!move) return null;
  if (move.captured.length > 0) return ART.explosion;
  if (move.to === PORTAL) return ART.flash;
  return move.from === PLANET ? ART.smoke : null;
}
