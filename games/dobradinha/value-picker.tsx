"use client";

import { Sheet } from "./rules-sheet";

/** Lets the player pick the value of a wild card (only the values the server allows). */
export function ValuePicker({
  values,
  onPick,
  onClose,
}: {
  values: number[];
  onPick: (value: number) => void;
  onClose: () => void;
}) {
  return (
    <Sheet title="Qual valor do Curinga?" onClose={onClose}>
      <div className="grid grid-cols-4 gap-3">
        {values.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => onPick(v)}
            aria-label={`Valor ${v}`}
            className="min-h-16 touch-manipulation rounded-2xl bg-violet-300 text-3xl font-black text-violet-950 active:scale-95 focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300"
          >
            {v}
          </button>
        ))}
      </div>
    </Sheet>
  );
}
