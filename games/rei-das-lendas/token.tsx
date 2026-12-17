"use client";
/** Life, fame and energy tokens (art) used in place of icons. Decorative: the text says the value. */
import { cn } from "@party-games/ui";
import { TOKEN_URL } from "./art";
import type { TokenKind } from "./art";

export function Token({ kind, className }: { kind: TokenKind; className?: string }) {
  return (
    <img
      src={TOKEN_URL[kind]}
      alt=""
      aria-hidden
      draggable={false}
      className={cn("inline-block h-[1.4em] w-[1.4em] shrink-0 align-[-0.35em]", className)}
    />
  );
}
