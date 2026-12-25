"use client";

import { cn } from "@party-games/ui";
import { useEffect, type ReactNode } from "react";
import { FRAME_ART, HURRY_MS, STAGE_ART, mascotArt, type MascotPose } from "./art";
import type { DeckId } from "./decks";
import { useCountdown } from "./use-countdown";

/*
 * Molduras em 9-slice. O letreiro usa `round`: o corte cai no meio entre duas lâmpadas e elas se
 * repetem inteiras. Linhas, faixa e tubo só esticam na largura: a altura vem de `--h` e as pontas
 * acompanham (medidas em fração da altura da arte).
 */
const CSS = `
.ml-billboard, .ml-card, .ml-classic, .ml-adult, .ml-row, .ml-gold-row, .ml-ribbon, .ml-tube {
  border: 0 solid transparent;
  border-image-repeat: stretch;
}
.ml-billboard {
  border-image: url("${FRAME_ART.billboard}") 40 fill / var(--f, 2.9rem) round;
  padding: calc(var(--f, 2.9rem) * 1.1) calc(var(--f, 2.9rem) * 1.24);
}
.ml-card {
  --f: 3rem;
  border-image: url("${FRAME_ART.card}") 52 fill / var(--f) stretch;
}
.ml-classic { border-image: url("${FRAME_ART.classic}") 84 108 fill / calc(var(--f) * 0.84) calc(var(--f) * 1.08) stretch; }
.ml-adult { border-image: url("${FRAME_ART.adult}") 80 62 fill / calc(var(--f) * 0.8) calc(var(--f) * 0.62) stretch; }
.ml-row { height: var(--h); border-image: url("${FRAME_ART.row}") 0 47 fill / 0 calc(var(--h) * 0.5) stretch; }
.ml-gold-row { height: var(--h); border-image: url("${FRAME_ART.goldRow}") 0 66 fill / 0 calc(var(--h) * 0.7) stretch; }
.ml-ribbon { height: var(--h); border-image: url("${FRAME_ART.ribbon}") 0 84 fill / 0 calc(var(--h) * 0.944) stretch; }
.ml-tube { height: var(--h); border-image: url("${FRAME_ART.tube}") 0 54 fill / 0 calc(var(--h) * 0.65) stretch; }
@keyframes ml-pop {
  0% { transform: scale(0.3) rotate(-10deg); opacity: 0; }
  60% { transform: scale(1.12) rotate(3deg); opacity: 1; }
  100% { transform: none; opacity: 1; }
}
.ml-pop { animation: ml-pop 0.45s ease-out both; }
@keyframes ml-stamp {
  0% { transform: scale(2.4) rotate(-30deg); opacity: 0; }
  100% { transform: rotate(-10deg); opacity: 1; }
}
.ml-stamp { transform: rotate(-10deg); animation: ml-stamp 0.25s ease-in both; }
@keyframes ml-bob { 50% { transform: translateY(-3%); } }
.ml-bob { animation: ml-bob 1.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .ml-pop, .ml-stamp, .ml-bob { animation: none; }
}
`;

export function MostLikelyStyles() {
  return (
    <style href="most-likely-look" precedence="default">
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

/** O palco cobre o bosque só neste jogo. */
export function StageBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-[1]">
      <img src={STAGE_ART} alt="" className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-ink/25" />
    </div>
  );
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

/** O Dedo-Duro. Balança de leve; ao trocar de pose, entra com um pulinho. */
export function Mascot({ pose, className }: { pose: MascotPose; className?: string }) {
  return (
    <span key={pose} className={cn("ml-pop inline-block shrink-0", className)}>
      <Art src={mascotArt(pose)} className="ml-bob h-full w-full" />
    </span>
  );
}

export function Ribbon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("ml-ribbon flex w-fit justify-center px-[calc(var(--h)*1.05)]", className)}>
      {/* O pano da frente ocupa os 77% de cima da arte. */}
      <span className="flex h-[77%] items-center whitespace-nowrap text-white">{children}</span>
    </div>
  );
}

export const DECK_FRAME: Readonly<Record<DeckId, string>> = {
  classic: "ml-classic",
  adult: "ml-adult",
};

/** Tempo da votação dentro do tubo dourado; `--h` define a altura. */
export function TimeTube({
  remainingMs,
  durationMs,
  resetKey,
  className,
}: {
  remainingMs: number;
  durationMs: number;
  resetKey: unknown;
  className?: string;
}) {
  const left = useCountdown(remainingMs, resetKey);
  const pct = durationMs > 0 ? Math.min(100, (left / durationMs) * 100) : 0;
  return (
    <div aria-hidden className={cn("ml-tube relative", className)}>
      <div className="absolute inset-x-[calc(var(--h)*0.56)] bottom-[25%] top-[23%] overflow-hidden rounded-[0.2rem]">
        <div
          className={cn(
            "h-full transition-[width] duration-100 ease-linear",
            left > HURRY_MS ? "bg-amber-300" : "bg-rose-500",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
