"use client";

import { Icon } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { frame } from "./art";
import { TAUNTS } from "./constants";
import { useCountdown } from "./controller-hooks";
import type { Input, PlayerView } from "./types";

/** Bottom sheet with the ready-made taunts (shown on the TV). */
export function TauntSheet({ view, sendInput, onClose }: { view: PlayerView; sendInput: (input: Input) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const left = useCountdown(view.tauntWaitMs, view);
  const wait = left === null ? 0 : Math.ceil(left / 1000);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/70" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Provocar"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="mx-auto flex max-h-[90dvh] w-full max-w-md touch-manipulation flex-col gap-2 overflow-y-auto rounded-t-3xl bg-ink-2 p-3 text-white outline-none ring-2 ring-white/30"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-2xl leading-tight">{wait > 0 ? `Respira… ${wait}s` : "Provoque na TV"}</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-11 place-items-center text-2xl" style={frame("dark", "12px")}>
            <Icon name="close" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {TAUNTS.map((t) => (
            <button
              key={t.id}
              type="button"
              disabled={wait > 0}
              onClick={() => {
                sendInput({ type: "taunt", tauntId: t.id });
                onClose();
              }}
              className="min-h-14 px-3 text-xl leading-tight text-ink disabled:opacity-50"
              style={frame("balloon", "12px")}
            >
              {t.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
