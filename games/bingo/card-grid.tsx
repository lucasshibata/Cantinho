"use client";

import { cn } from "@party-games/ui";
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
  /** Tema claro para impressão. */
  print?: boolean;
  className?: string;
}

const LOOK_CLASS: Record<CellLook, string> = {
  plain: "bg-white text-ink",
  // Saiu mas não foi marcada: só um anel discreto, para quem quer marcar sozinho.
  drawn: "bg-white text-ink ring-[0.25em] ring-inset ring-amber-300",
  marked: "bg-amber-300 text-ink",
  win: "bg-emerald-400 text-ink",
};

export function CardGrid({ cells, lookOf, onCell, print = false, className }: CardGridProps) {
  return (
    <div
      className={cn(
        "grid grid-cols-5 gap-[0.15em] rounded-[0.4em] p-[0.2em]",
        print ? "border-2 border-black bg-white" : "bg-ink-2",
        className,
      )}
    >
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
        const content = free ? (
          <span className="text-[0.55em] font-black uppercase tracking-tight">Livre</span>
        ) : (
          <span className="tabular-nums">{n}</span>
        );
        const base = cn(
          "flex aspect-square items-center justify-center rounded-[0.25em] text-[1.15em] font-black",
          print ? "border border-black bg-white text-black" : LOOK_CLASS[look],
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
