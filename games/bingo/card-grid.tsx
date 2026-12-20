"use client";

import { cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { ART } from "./art";
import { FREE_CELL } from "./constants";
import { LETTER_COLOR } from "./look";
import { LETTERS } from "./numbers";

/*
 * Cartela 5x5 (celular, conferência na TV e impressão). Só desenha: quem decide o que está
 * marcado ou vencendo é quem chama.
 */

export type CellLook = "plain" | "marked" | "drawn" | "win";

export interface CardGridProps {
  cells: readonly number[];
  /** Aparência de cada casa (padrão "plain"). */
  lookOf?: (n: number, index: number) => CellLook;
  /** Torna as casas tocáveis (celular). */
  onCell?: (n: number, index: number) => void;
  /** Como a casa marcada aparece (sem isso: casa cheia de âmbar, como antes). */
  marker?: Marker;
  /** Casas "win" recebem o carimbo verde uma depois da outra, como riscando a linha. */
  winAnimation?: boolean;
  /** Tema claro para impressão. */
  print?: boolean;
  className?: string;
}

export type Marker = "stamp" | "bean" | "corn";

const MARKER_ART: Record<Marker, string> = {
  stamp: ART.stampAmber,
  bean: ART.bean,
  corn: ART.corn,
};

/** Tempo entre uma casa e a próxima ao riscar a linha vencedora. */
const WIN_STEP_MS = 120;

const CARD_CSS = `
@keyframes bingo-stamp {
  0% { transform: scale(1.8) rotate(-12deg); opacity: 0; }
  70% { transform: scale(0.95) rotate(2deg); opacity: 1; }
  100% { transform: scale(1) rotate(0deg); opacity: 1; }
}
.bingo-stamp { animation: bingo-stamp 0.35s ease-out both; }
@media (prefers-reduced-motion: reduce) { .bingo-stamp { animation: none; } }
`;

const LOOK_CLASS: Record<CellLook, string> = {
  plain: "bg-white text-ink",
  // Saiu mas não foi marcada: só um anel discreto, para quem quer marcar sozinho.
  drawn: "bg-white text-ink ring-[0.25em] ring-inset ring-amber-300",
  marked: "bg-amber-300 text-ink",
  win: "bg-emerald-400 text-ink",
};

export function CardGrid({ cells, lookOf, onCell, marker, winAnimation = false, print = false, className }: CardGridProps) {
  const winOrder = new Map<number, number>();
  if (winAnimation) {
    cells.forEach((n, index) => {
      const free = index === FREE_CELL || n === 0;
      if (lookOf?.(free ? 0 : n, index) === "win") winOrder.set(index, winOrder.size);
    });
  }
  return (
    <div
      className={cn(
        "grid grid-cols-5 gap-[0.15em] rounded-[0.4em] p-[0.2em]",
        print ? "border-2 border-black bg-white" : "bg-ink-2",
        className,
      )}
    >
      {!print && (
        <style href="bingo-card-styles" precedence="default">
          {CARD_CSS}
        </style>
      )}
      {LETTERS.map((letter) => (
        <div
          key={letter}
          className="flex items-center justify-center rounded-[0.25em] py-[0.1em] text-[1.1em] font-black text-white"
          style={{ backgroundColor: print ? "#111" : LETTER_COLOR[letter] }}
        >
          {letter}
        </div>
      ))}
      {cells.map((n, index) => {
        const free = index === FREE_CELL || n === 0;
        const look = free ? (lookOf?.(0, index) ?? "marked") : (lookOf?.(n, index) ?? "plain");
        const marked = look === "marked" || look === "win";
        const useArt = !print && !!marker;
        const stampSrc =
          !useArt || !marked || (free && look !== "win") ? null : look === "win" ? ART.stampGreen : MARKER_ART[marker];
        const winDelay = winOrder.get(index);
        const stampStyle: CSSProperties | undefined =
          look === "win" && winDelay !== undefined ? { animationDelay: `${winDelay * WIN_STEP_MS}ms` } : undefined;
        const content = (
          <>
            {stampSrc && (
              <img
                src={stampSrc}
                alt=""
                aria-hidden
                draggable={false}
                style={stampStyle}
                className={cn(
                  "pointer-events-none absolute inset-[-8%] h-[116%] w-[116%] object-contain opacity-85",
                  winAnimation && look === "win" && "bingo-stamp",
                )}
              />
            )}
            {free && useArt ? (
              <span className="relative z-10 flex flex-col items-center leading-none">
                <img src={ART.freeStar} alt="" aria-hidden draggable={false} className="h-[1.1em] w-[1.1em] object-contain" />
                <span className="text-[0.4em] font-black uppercase">Livre</span>
              </span>
            ) : free ? (
              <span className="text-[0.55em] font-black uppercase tracking-tight">Livre</span>
            ) : (
              <span className="relative z-10 tabular-nums">{n}</span>
            )}
          </>
        );
        const lookClass = useArt
          ? look === "drawn"
            ? "bg-white text-ink ring-[0.25em] ring-inset ring-amber-300"
            : "bg-white text-ink"
          : LOOK_CLASS[look];
        const base = cn(
          "relative flex aspect-square items-center justify-center rounded-[0.25em] text-[1.15em] font-black",
          print ? "border border-black bg-white text-black" : lookClass,
        );
        if (onCell && !free) {
          return (
            <button
              key={index}
              type="button"
              aria-pressed={look === "marked" || look === "win"}
              onClick={() => onCell(n, index)}
              className={cn(base, "touch-manipulation select-none transition-transform active:scale-90")}
            >
              {content}
            </button>
          );
        }
        return (
          <div key={index} className={base}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
