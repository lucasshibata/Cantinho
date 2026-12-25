"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon, cn } from "@party-games/ui";
import { CardView, cardLabel } from "./card-view";
import type { Card } from "./types";

/** Moves the focus into the dialog; Escape closes it. */
function useDialog(onClose?: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    ref.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return ref;
}

function CloseButton({ onClose, className }: { onClose(): void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="Fechar"
      className={cn(
        "grid shrink-0 place-items-center bg-ink-3 text-2xl font-black text-white ring-2 ring-white/30 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
        className,
      )}
    >
      <Icon name="close" />
    </button>
  );
}

/** Space around a dialog: at least `0.75rem`, more where the phone has a notch or a home bar. */
const SIDES = "pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]";
const BOTTOM = "pb-[max(1rem,env(safe-area-inset-bottom))]";

export interface SheetProps {
  title: string;
  onClose?: () => void;
  children: ReactNode;
  /** Use for blocking prompts (e.g. help request). */
  alert?: boolean;
}

/** Bottom sheet dialog: the title stays in place and only the content scrolls. */
export function Sheet({ title, onClose, children, alert = false }: SheetProps) {
  const ref = useDialog(onClose);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70">
      <div
        ref={ref}
        tabIndex={-1}
        role={alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[90dvh] w-full max-w-lg touch-manipulation flex-col rounded-t-3xl bg-slate-900 outline-none ring-2 ring-white/20"
      >
        <div className={cn("flex shrink-0 items-center justify-between gap-3 pb-2 pt-4", SIDES)}>
          <h2 className="min-w-0 text-2xl font-black leading-tight">{title}</h2>
          {onClose && <CloseButton onClose={onClose} className="size-12 rounded-full" />}
        </div>
        {/* The padding keeps rings and button shadows inside the scroll area, which clips. */}
        <div className={cn("flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain pt-1", SIDES, BOTTOM)}>
          {children}
        </div>
      </div>
    </div>
  );
}

/**
 * One card opened on the phone. The buttons always fit: they take what they need at the bottom and
 * the card grows into the rest, limited by the height or the width, whichever is shorter.
 * No title: the name is on the card.
 */
export function CardSheet({ card, onClose, children }: { card: Card; onClose(): void; children?: ReactNode }) {
  const ref = useDialog(onClose);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={cardLabel(card)}
      className={cn(
        "fixed inset-0 z-40 flex touch-manipulation flex-col gap-3 bg-[#140a04]/95 pt-[max(0.75rem,env(safe-area-inset-top))] outline-none",
        SIDES,
        BOTTOM,
      )}
    >
      {/* Tapping around the card closes it, like the X. */}
      <div className="grid min-h-0 flex-1 place-items-center [container-type:size]" onClick={onClose}>
        <div className="w-[min(94cqw,68cqh,26rem)]" onClick={(event) => event.stopPropagation()}>
          <CardView card={card} size="fill" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-md shrink-0 items-end gap-3">
        <CloseButton onClose={onClose} className="mb-1.5 size-14 rounded-2xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-3 pb-1.5">{children}</div>
      </div>
    </div>
  );
}

/** Line for a card that has no action now, in the place of the buttons. */
export function CardSheetNote({ children }: { children: ReactNode }) {
  return <p className="flex min-h-14 items-center text-lg font-bold leading-tight text-white/85">{children}</p>;
}
