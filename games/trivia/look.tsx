"use client";

import { cn } from "@party-games/ui";
import { useEffect } from "react";
import { FRAME_ART, LIBRARY_ART, SHAPE_ART, mascotArt, type MascotPose } from "./art";
import { OPTION_LETTERS } from "./constants";
import type { OptionIndex } from "./types";

/*
 * Identidade das opções: letra, forma e cor são da posição (A a D). `frame` é a
 * classe da placa (a cor vem da arte) e `text`, a cor do texto por cima.
 */
export const OPTION_LOOK = [
  { frame: "nt-a", text: "#0b0618" },
  { frame: "nt-b", text: "#0b0618" },
  { frame: "nt-c", text: "#ffffff" },
  { frame: "nt-d", text: "#0b0618" },
] as const;

export const OPTION_INDEXES: readonly OptionIndex[] = [0, 1, 2, 3];

/*
 * Molduras em 9-slice; `--f` é a largura da borda. Linhas e tubo só esticam na largura: a altura
 * vem de `--h` e as pontas acompanham. `--p` é a escala das molduras do pódio (o tutorial usa cqw).
 */
const CSS = `
.nt-board, .nt-panel, .nt-tube, .nt-a, .nt-b, .nt-c, .nt-d, .nt-row, .nt-gold-row,
.nt-gold, .nt-silver, .nt-bronze { border: 0 solid transparent; }
.nt-board { border-image: url("${FRAME_ART.board}") 40 fill / var(--f, 2.6rem) stretch; }
.nt-panel { border-image: url("${FRAME_ART.panel}") 24 fill / var(--f, 1.4rem) stretch; }
.nt-a { border-image: url("${FRAME_ART.optionA}") 28 fill / var(--f, 1.6rem) stretch; }
.nt-b { border-image: url("${FRAME_ART.optionB}") 28 fill / var(--f, 1.6rem) stretch; }
.nt-c { border-image: url("${FRAME_ART.optionC}") 28 fill / var(--f, 1.6rem) stretch; }
.nt-d { border-image: url("${FRAME_ART.optionD}") 28 fill / var(--f, 1.6rem) stretch; }
.nt-tube { height: var(--h); border-image: url("${FRAME_ART.tube}") 0 46 fill / 0 calc(var(--h) * 0.64) stretch; }
.nt-row { height: var(--h); border-image: url("${FRAME_ART.row}") 0 24 fill / 0 calc(var(--h) * 0.33) stretch; }
.nt-gold-row { height: var(--h); border-image: url("${FRAME_ART.goldRow}") 0 32 fill / 0 calc(var(--h) * 0.48) stretch; }
.nt-gold { border-image: url("${FRAME_ART.gold}") 62 46 32 fill / calc(var(--p, 1rem) * 3.4) calc(var(--p, 1rem) * 2.5) calc(var(--p, 1rem) * 1.8) stretch; }
.nt-silver { border-image: url("${FRAME_ART.silver}") 62 46 32 fill / calc(var(--p, 1rem) * 3.4) calc(var(--p, 1rem) * 2.5) calc(var(--p, 1rem) * 1.8) stretch; }
.nt-bronze { border-image: url("${FRAME_ART.bronze}") 62 46 32 fill / calc(var(--p, 1rem) * 3.4) calc(var(--p, 1rem) * 2.5) calc(var(--p, 1rem) * 1.8) stretch; }
@keyframes nt-pop {
  0% { transform: scale(0.3) rotate(-10deg); opacity: 0; }
  60% { transform: scale(1.12) rotate(3deg); opacity: 1; }
  100% { transform: none; opacity: 1; }
}
.nt-pop { animation: nt-pop 0.45s ease-out both; }
@keyframes nt-hover { 50% { transform: translateY(-4%); } }
.nt-hover { animation: nt-hover 2.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .nt-pop, .nt-hover { animation: none; }
}
`;

export function TriviaStyles() {
  return (
    <style href="trivia-look" precedence="default">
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

/** A biblioteca cobre o bosque só neste jogo. */
export function LibraryBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-[1]">
      <img src={LIBRARY_ART} alt="" className="h-full w-full object-cover" />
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
      className={cn("inline-block shrink-0 select-none object-contain", className)}
    />
  );
}

/** O vaga-lume. Flutua de leve; ao trocar de pose, entra com um pulinho. */
export function Mascot({ pose, className }: { pose: MascotPose; className?: string }) {
  return (
    <span key={pose} className={cn("nt-pop inline-block shrink-0", className)}>
      <Art src={mascotArt(pose)} className="nt-hover h-full w-full" />
    </span>
  );
}

/** Onde a letra cai em cada medalhão. A lua é fina: a letra fica no vão dela, sobre a placa. */
const LETTER_AT: Readonly<Record<OptionIndex, { x: number; y: number; color: string }>> = {
  0: { x: 50, y: 51, color: "#0b0618" },
  1: { x: 50, y: 56, color: "#0b0618" },
  2: { x: 65, y: 47, color: "#ffffff" },
  3: { x: 50, y: 64, color: "#0b0618" },
};

/** Medalhão da opção com a letra dentro. */
export function OptionShape({ option, className }: { option: OptionIndex; className?: string }) {
  const { x, y, color } = LETTER_AT[option];
  return (
    <svg viewBox="0 0 100 100" className={cn("shrink-0", className)} aria-hidden="true">
      <image href={SHAPE_ART[option]} width={100} height={100} />
      <text
        x={x}
        y={y}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={52}
        fill={color}
      >
        {OPTION_LETTERS[option]}
      </text>
    </svg>
  );
}

/** Tempo dentro do tubo de vidro; `--h` define a altura. */
export function TimeTube({
  pct,
  urgent,
  fillMs = 100,
  className,
}: {
  pct: number;
  urgent: boolean;
  /** Quanto o tempo leva para escorrer até o novo `pct`. */
  fillMs?: number;
  className?: string;
}) {
  return (
    <div aria-hidden className={cn("nt-tube relative min-w-0", className)}>
      <div className="absolute inset-x-[calc(var(--h)*0.6)] bottom-[22%] top-[22%] overflow-hidden">
        <div
          className={cn(
            "h-full transition-[width] ease-linear",
            urgent ? "bg-rose-500" : "bg-amber-300",
          )}
          style={{ width: `${pct}%`, transitionDuration: `${fillMs}ms` }}
        />
      </div>
    </div>
  );
}

export const SURFACE = "nt-panel";
