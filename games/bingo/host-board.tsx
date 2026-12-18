"use client";

import { cn } from "@party-games/ui";
import { LETTER_COLOR } from "./look";
import { LETTERS, letterRange } from "./numbers";

/**
 * Painel de salão: uma fileira por letra com os 15 números dela; os que já saíram acendem na
 * cor da letra e a última bolinha pulsa.
 */
export function Board({ drawn, last }: { drawn: ReadonlySet<number>; last: number | null }) {
  return (
    <div className="grid h-full grid-cols-[auto_repeat(15,minmax(0,1fr))] grid-rows-5 gap-[0.35rem] rounded-3xl bg-ink-2/85 p-3">
      {LETTERS.map((letter) => {
        const { min } = letterRange(letter);
        const color = LETTER_COLOR[letter];
        return [
          <div
            key={letter}
            className="flex aspect-square h-full items-center justify-center rounded-2xl text-[3rem] font-black text-white"
            style={{ backgroundColor: color }}
          >
            {letter}
          </div>,
          ...Array.from({ length: 15 }, (_, i) => {
            const n = min + i;
            const out = drawn.has(n);
            return (
              <div
                key={n}
                className={cn(
                  "flex min-h-0 items-center justify-center rounded-xl text-[1.9rem] font-black tabular-nums transition-colors duration-500",
                  out ? "text-white" : "bg-black/35 text-white/30",
                  n === last && "bingo-pulse ring-4 ring-yellow-300",
                )}
                style={out ? { backgroundColor: color } : undefined}
              >
                {n}
              </div>
            );
          }),
        ];
      })}
    </div>
  );
}
