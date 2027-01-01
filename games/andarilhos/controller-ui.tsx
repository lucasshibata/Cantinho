"use client";

import { Icon, InlineAvatar, cn } from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { frame, type FrameId } from "./art";
import { CoinIcon, INK, PAPER, PointIcon, SPACE_COLORS } from "./look";

export const CARD = "#fffaf0";
export const ACCENT = SPACE_COLORS.inn;

export type Players = readonly PublicPlayer[];
export const nameIn = (players: Players) => (id: string) => players.find((p) => p.id === id)?.name ?? "alguém";

export function PaperButton({ quiet = false, tone = quiet ? "cream" : "red", className, style, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { quiet?: boolean; tone?: FrameId }) {
  return (
    <button
      type="button"
      className={cn(
        "min-h-14 w-full shrink-0 touch-manipulation select-none px-3 py-2 text-2xl leading-tight",
        "active:translate-y-0.5 disabled:opacity-45",
        className,
      )}
      style={{ ...frame(tone, "16px"), color: tone === "cream" ? INK : "#fff", ...style }}
      {...props}
    />
  );
}

/** A choice that can be selected: golden frame when it is. */
export function Choice({ selected, className, children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      className={cn("w-full shrink-0 touch-manipulation select-none px-4 py-3 text-left disabled:opacity-55", className)}
      style={frame(disabled ? "gray" : selected ? "gold" : "paper", "18px")}
      {...props}
    >
      {children}
    </button>
  );
}

/** Scrolls what is above and keeps the footer in place. */
export function Screen({ footer, children }: { footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain">{children}</div>
      {footer}
    </div>
  );
}

export function Coins({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap tabular-nums", className)}>
      <CoinIcon />
      {n}
      <span className="sr-only">moedas</span>
    </span>
  );
}

export function Points({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap tabular-nums", className)}>
      <PointIcon />
      {n}
      <span className="sr-only">pontos</span>
    </span>
  );
}

export function Person({ players, id, meId }: { players: Players; id: string; meId?: string }) {
  const player = players.find((p) => p.id === id);
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1">
      {player && <InlineAvatar player={player} />}
      <span className="truncate">{id === meId ? "Você" : (player?.name ?? "alguém")}</span>
    </span>
  );
}

/** Full screen sheet over the play. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className="fixed inset-0 z-40 flex flex-col gap-2 p-3" style={{ background: PAPER, color: INK }}>
      <div className="flex shrink-0 items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-3xl leading-tight">{title}</h2>
        <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-12 shrink-0 touch-manipulation place-items-center rounded-2xl border-[3px] text-2xl leading-tight" style={{ borderColor: INK }}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </div>
  );
}
