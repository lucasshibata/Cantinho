"use client";

import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { getLetra } from "./numbers";
import type { Letter } from "./types";

/* Aparência comum (TV, celular e impressão): cores chapadas por letra, bolinha e animações. */

export const LETTER_COLOR: Record<Letter, string> = {
  B: "#0ea5e9",
  I: "#f43f5e",
  N: "#8b5cf6",
  G: "#10b981",
  O: "#f59e0b",
};

export const colorOf = (n: number): string => LETTER_COLOR[getLetra(n)];

const STYLE_HREF = "bingo-styles";

/** Keyframes do globo: a bolinha chacoalha girando e depois cai no lugar. */
const BINGO_CSS = `
@keyframes bingo-shake {
  0% { transform: translate(0, 0) rotate(0deg); }
  20% { transform: translate(-6%, 4%) rotate(-140deg); }
  40% { transform: translate(5%, -5%) rotate(-300deg); }
  60% { transform: translate(-4%, -3%) rotate(-470deg); }
  80% { transform: translate(5%, 4%) rotate(-620deg); }
  100% { transform: translate(0, 0) rotate(-720deg); }
}
@keyframes bingo-drop {
  0% { transform: translateY(-40%) scale(0.6); opacity: 0; }
  60% { transform: translateY(6%) scale(1.06); opacity: 1; }
  80% { transform: translateY(-2%) scale(0.98); }
  100% { transform: translateY(0) scale(1); }
}
@keyframes bingo-pop {
  0% { transform: scale(0.6); }
  70% { transform: scale(1.15); }
  100% { transform: scale(1); }
}
@keyframes bingo-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(253, 224, 71, 0.9); }
  50% { box-shadow: 0 0 0 0.5rem rgba(253, 224, 71, 0); }
}
.bingo-shake { animation: bingo-shake 0.5s linear infinite; }
.bingo-drop { animation: bingo-drop 0.6s ease-out both; }
.bingo-pop { animation: bingo-pop 0.45s ease-out both; }
.bingo-pulse { animation: bingo-pulse 1.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .bingo-shake, .bingo-drop, .bingo-pop, .bingo-pulse { animation: none; }
}
`;

/** Injeta os keyframes uma vez por página (o React deduplica pelo `href`). */
export function BingoStyles() {
  return (
    <style href={STYLE_HREF} precedence="default">
      {BINGO_CSS}
    </style>
  );
}

/**
 * Bolinha de bingo: disco da cor da letra com o miolo branco (letra em cima, número embaixo).
 * `n` null desenha a bolinha "girando" (sem número). O tamanho vem de `size` (qualquer CSS).
 */
export function Ball({
  n,
  size,
  className,
  spinning = false,
}: {
  n: number | null;
  size: string;
  className?: string;
  spinning?: boolean;
}) {
  const color = n === null ? "#64748b" : colorOf(n);
  const style: CSSProperties = { width: size, height: size, backgroundColor: color, fontSize: size };
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full ring-[0.03em] ring-black/30",
        spinning && "bingo-shake",
        className,
      )}
      style={style}
      aria-label={n === null ? "Sorteando" : `${getLetra(n)} ${n}`}
    >
      <div className="flex aspect-square w-[66%] flex-col items-center justify-center rounded-full bg-white leading-none text-ink">
        {n === null ? (
          <span className="text-[0.3em] font-black text-slate-400">?</span>
        ) : (
          <>
            <span className="text-[0.15em] font-black" style={{ color }}>
              {getLetra(n)}
            </span>
            <span className="text-[0.28em] font-black tabular-nums">{n}</span>
          </>
        )}
      </div>
    </div>
  );
}
