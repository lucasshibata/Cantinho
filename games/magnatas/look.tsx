"use client";

import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { ART, mascotArt, tokenArt, type Pose } from "./art";
import { useArt } from "./use-art";

/** A piece of the art; without `label` it is decorative (the text next to it says it all). */
export function Art({ src, label = "", className, style }: { src: string; label?: string; className?: string; style?: CSSProperties }) {
  const { url, onError } = useArt(src);
  return (
    <img
      src={url}
      onError={onError}
      alt={label}
      draggable={false}
      className={cn("inline-block shrink-0 select-none object-contain", className)}
      style={style}
    />
  );
}

/** The size of the text around it. */
export const Mark = ({ src, label, className }: { src: string; label?: string; className?: string }) => (
  <Art src={src} label={label} className={cn("size-[1.3em] align-[-0.3em]", className)} />
);

const OUTLINE = ["1px 0", "-1px 0", "0 1px", "0 -1px"].map((at) => `drop-shadow(${at} 0 #fff6dc)`).join(" ");

/** Pedestal of a piece nobody took yet. */
const UNOWNED = "#aab3bf";

/** A piece of the board with its pedestal in the color of the player. `className` sets the height. */
export function Token({ token, color = UNOWNED, className, style }: { token: number; color?: string; className?: string; style?: CSSProperties }) {
  const { piece, base } = tokenArt(token);
  const mask = `url(${base}) center / contain no-repeat`;
  return (
    <span className={cn("relative isolate inline-block aspect-[244/260] shrink-0", className)} style={style}>
      <Art src={piece} className="size-full" />
      <span className="absolute inset-0 mix-blend-multiply" style={{ background: color, mask, WebkitMask: mask }} />
    </span>
  );
}

/** Picture of a button: the light outline keeps a red paw visible on a red button. */
export const Sign = ({ src }: { src: string }) => <Art src={src} className="size-[1.6em]" style={{ filter: OUTLINE }} />;

export const Mascot = ({ pose, className }: { pose: Pose; className?: string }) => (
  <Art key={pose} src={mascotArt(pose)} className={cn("animate-pop-in", className)} />
);

/** The city over the background of the site, with a flat veil that keeps the texts readable. */
export function Scenery({ veil, src = ART.scenery }: { veil: number; src?: string }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 bg-ink" style={{ zIndex: -1 }}>
      <img src={src} alt="" className="size-full object-cover object-bottom" />
      <div className="absolute inset-0 bg-ink" style={{ opacity: veil }} />
    </div>
  );
}
