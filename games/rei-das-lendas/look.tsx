"use client";
/**
 * Frames of the game (9-slice, `molduras/`) and its backdrop. A frame is drawn by `::before`
 * behind the content, so it takes no room: give the element `relative` (or `absolute`) and a
 * padding. `--frame` is the thickness of the corners.
 */
import { cn } from "@party-games/ui";
import { ART, FRAME_URL } from "./art";

const frame = (name: keyof typeof FRAME_URL, slice: string, width: string) => `
.rdl-${name} { isolation: isolate; }
.rdl-${name}::before { content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; border: 1px solid transparent; border-image: url(${FRAME_URL[name]}) ${slice} fill / ${width} stretch; }`;

const F = "var(--frame, 1rem)";
const CSS = [
  frame("plate", "52", F),
  frame("plateTurn", "52", F),
  frame("tray", "52", F),
  // The rollers stick out above and below the paper.
  frame("scroll", "46 48", F),
  frame("cardNow", "46", F),
  frame("cardKeep", "46", F),
  frame("sign", "26", F),
  frame("strip", "22 50", `calc(${F} * 0.44) ${F}`),
].join("\n");

export function LookStyles() {
  return (
    <style href="rdl-look" precedence="default">
      {CSS}
    </style>
  );
}

/** Covers the forest behind the game. `tint`: flat film over the painting (phone). */
export function Backdrop({ tint }: { tint?: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 bg-ink-2 bg-cover bg-center"
      style={{ zIndex: -1, backgroundImage: `url(${ART.scenery})` }}
    >
      {tint && <div className={cn("absolute inset-0 transition-colors duration-500", tint)} />}
    </div>
  );
}
