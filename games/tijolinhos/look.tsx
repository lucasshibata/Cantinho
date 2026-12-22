"use client";

import { cn } from "@party-games/ui";
import { useEffect } from "react";
import { FRAME_ART, mascotArt, type MascotPose } from "./art";

/*
 * Molduras em 9-slice. Na mesa, o corte passa no meio do primeiro tijolo de cada lado, para a
 * fileira se repetir (`round`) sem emenda; o desenho da borda fica por baixo do respiro (padding).
 */
const CSS = `
.tj-table {
  border: 1px solid transparent;
  border-image: url("${FRAME_ART.table}") 84 96 86 96 fill / 3.15rem 3.6rem 3.25rem 3.6rem round;
  padding: 1.75rem;
}
.tj-rack {
  border-style: solid;
  border-color: transparent;
  border-width: 0.7rem 0.8rem 0.85rem;
  border-image: url("${FRAME_ART.rack}") 40 50 48 50 fill / 0.7rem 0.8rem 0.85rem stretch;
}
/* Celular bem baixo (568x320): moldura fina, para as duas fileiras de peças caberem. */
@media (max-height: 345px) {
  .tj-rack {
    border-width: 0.35rem 0.5rem 0.45rem;
    border-image-width: 0.35rem 0.5rem 0.45rem;
  }
}
.tj-sign {
  border: 1px solid transparent;
  border-image: url("${FRAME_ART.sign}") 48 fill / 1.1rem stretch;
  padding: 0.6rem 1.6rem;
}
.tj-board {
  border: 1px solid transparent;
  border-image: url("${FRAME_ART.board}") 66 fill / 2.4rem stretch;
  padding: 1.75rem;
}
@keyframes tj-burst {
  0% { transform: scale(0.2) rotate(-12deg); opacity: 0; }
  15% { transform: scale(1.12) rotate(3deg); opacity: 1; }
  25%, 80% { transform: scale(1) rotate(0deg); opacity: 1; }
  100% { transform: scale(0.9); opacity: 0; }
}
.tj-burst { animation: tj-burst 1.9s ease-out both; }
@media (prefers-reduced-motion: reduce) { .tj-burst { animation: none; } }
`;

export function TijolinhosStyles() {
  return (
    <style href="tijolinhos-look" precedence="default">
      {CSS}
    </style>
  );
}

/** Carrega a arte ao abrir, para nada piscar na primeira vez que aparece. */
export function usePreloadArt(urls: readonly string[]): void {
  useEffect(() => {
    for (const src of urls) new Image().src = src;
  }, [urls]);
}

/** Desenho decorativo (o texto ao lado já diz tudo). */
export function Art({ src, className }: { src: string; className?: string }) {
  return <img src={src} alt="" draggable={false} className={cn("inline-block select-none object-contain", className)} />;
}

export function Mascot({ pose, className }: { pose: MascotPose; className?: string }) {
  return <Art src={mascotArt(pose)} className={cn("shrink-0", className)} />;
}
