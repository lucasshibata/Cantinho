"use client";

import { cn } from "@party-games/ui";
import { useEffect } from "react";
import { FRAME_ART, mascotArt, type MascotPose } from "./art";

/*
 * Molduras em 9-slice. O desenho da borda fica por baixo do respiro (padding). A placa tem altura
 * fixa: as pontas arredondadas ficam nas fatias dos lados e deformariam se ela crescesse.
 */
const CSS = `
.sm-table {
  border: 1px solid transparent;
  border-image: url("${FRAME_ART.table}") 68 fill / 4.25rem stretch;
  padding: 2.9rem 3.5rem 3.4rem;
}
.sm-table-phone {
  border: 1px solid transparent;
  border-image: url("${FRAME_ART.table}") 68 fill / 1.9rem stretch;
  padding: 1.15rem 1.4rem 1.4rem;
}
.sm-sign {
  border: 1px solid transparent;
  border-image: url("${FRAME_ART.sign}") 30 66 30 66 fill / 0.95rem 2.1rem stretch;
  height: 5.5rem;
  padding: 0 2.75rem;
}
@keyframes sm-burst {
  0% { transform: scale(0.2) rotate(-12deg); opacity: 0; }
  15% { transform: scale(1.12) rotate(3deg); opacity: 1; }
  25%, 80% { transform: none; opacity: 1; }
  100% { transform: scale(0.9); opacity: 0; }
}
.sm-burst { animation: sm-burst 1.9s ease-out both; }
`;

export function SymbolMatchStyles() {
  return (
    <style href="symbol-match-look" precedence="default">
      {CSS}
    </style>
  );
}

/** Carrega a arte ao abrir, para nenhum símbolo piscar na primeira vez que aparece. */
export function usePreloadArt(urls: readonly string[]): void {
  useEffect(() => {
    for (const src of urls) new Image().src = src;
  }, [urls]);
}

/** Desenho decorativo (o texto ao lado já diz tudo). */
export function Art({ src, className }: { src: string; className?: string }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={cn("inline-block select-none object-contain", className)}
    />
  );
}

export function Mascot({ pose, className }: { pose: MascotPose; className?: string }) {
  return <Art src={mascotArt(pose)} className={className} />;
}
