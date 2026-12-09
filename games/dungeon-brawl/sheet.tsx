"use client";

import { useEffect, useRef } from "react";
import { Icon, cn } from "@party-games/ui";

export interface SheetProps {
  title: string;
  onClose?: () => void;
  children: React.ReactNode;
  /** Use for blocking prompts (e.g. help request). */
  alert?: boolean;
  className?: string;
}

/** Bottom sheet dialog; focus moves into it and Escape closes it. */
export function Sheet({ title, onClose, children, alert = false, className }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    if (!onClose) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/70">
      <div
        ref={ref}
        tabIndex={-1}
        role={alert ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-label={title}
        className={cn(
          "touch-manipulation safe-area flex max-h-[90dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-3xl bg-slate-900 p-4 outline-none ring-2 ring-white/20",
          className,
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-black">{title}</h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="min-h-12 min-w-12 rounded-full bg-white/10 text-2xl font-black focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
            >
              <Icon name="close" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}
