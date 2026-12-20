"use client";

import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { BALL_ART, MYSTERY_BALL } from "./art";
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
@keyframes bingo-chute {
  0% { transform: translate(-70%, -150%) scale(0.28) rotate(-240deg); opacity: 0; }
  12% { opacity: 1; }
  45% { transform: translate(-20%, -50%) scale(0.5) rotate(-120deg); }
  70% { transform: translate(0, 6%) scale(1.1) rotate(0deg); }
  85% { transform: translate(0, -3%) scale(0.97); }
  100% { transform: translate(0, 0) scale(1); }
}
@keyframes bingo-flash {
  0% { transform: scale(0.2) rotate(0deg); opacity: 0; }
  35% { opacity: 1; }
  100% { transform: scale(1) rotate(25deg); opacity: 0.85; }
}
@keyframes bingo-sway {
  0%, 100% { transform: rotate(-2.5deg); }
  50% { transform: rotate(2.5deg); }
}
@keyframes bingo-fall {
  0% { transform: translateY(-110%); }
  100% { transform: translateY(110%); }
}
@keyframes bingo-burst-in {
  0% { transform: scale(0.3) rotate(-12deg); opacity: 0; }
  60% { transform: scale(1.12) rotate(3deg); opacity: 1; }
  100% { transform: scale(1) rotate(0deg); opacity: 1; }
}
@keyframes bingo-rack-in {
  0% { transform: translateY(-160%) scale(0.5); opacity: 0; }
  100% { transform: translateY(0) scale(1); opacity: 1; }
}
.bingo-chute { animation: bingo-chute 0.95s ease-out both; }
.bingo-flash { animation: bingo-flash 1.1s ease-out both; }
.bingo-sway { animation: bingo-sway 2.4s ease-in-out infinite; transform-origin: 50% 90%; }
.bingo-burst-in { animation: bingo-burst-in 0.6s ease-out both; }
.bingo-rack-ball { animation: bingo-rack-in 0.5s ease-out both; }
.bingo-confetti { animation: bingo-fall linear infinite; }
.bingo-board-frame {
  --frame: 2.6rem;
  border-style: solid;
  border-color: transparent;
  border-width: var(--frame);
  border-image: url("/bingo/painel.webp") 55 fill / var(--frame) stretch;
}
.bingo-flags {
  background-image: url("/bingo/bandeirinhas.webp");
  background-repeat: repeat-x;
  background-size: auto 100%;
}
.bingo-shake { animation: bingo-shake 0.5s linear infinite; }
.bingo-drop { animation: bingo-drop 0.6s ease-out both; }
.bingo-pop { animation: bingo-pop 0.45s ease-out both; }
.bingo-pulse { animation: bingo-pulse 1.4s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .bingo-shake, .bingo-drop, .bingo-pop, .bingo-pulse, .bingo-chute, .bingo-flash, .bingo-sway,
  .bingo-burst-in, .bingo-rack-ball, .bingo-confetti { animation: none; }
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
 * Bolinha de bingo com arte: a imagem da letra (ou a cinza "sorteando") e a letra e o número
 * escritos pelo código no miolo creme. `n` null desenha a bolinha sem número. O tamanho vem de
 * `size` (qualquer CSS); o texto usa `em` sobre ele.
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
  const style: CSSProperties = { width: size, height: size, fontSize: size };
  return (
    <div
      className={cn("relative shrink-0 select-none", spinning && "bingo-shake", className)}
      style={style}
      aria-label={n === null ? "Sorteando" : `${getLetra(n)} ${n}`}
    >
      <img
        src={n === null ? MYSTERY_BALL : BALL_ART[getLetra(n)]}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full"
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none text-ink">
        {n === null ? (
          <span className="text-[0.3em] font-black text-slate-400">?</span>
        ) : (
          <>
            <span className="text-[0.15em] font-black" style={{ color: colorOf(n) }}>
              {getLetra(n)}
            </span>
            <span className="text-[0.26em] font-black tabular-nums">{n}</span>
          </>
        )}
      </div>
    </div>
  );
}
