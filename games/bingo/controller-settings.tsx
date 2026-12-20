"use client";

import { cn } from "@party-games/ui";
import { ART } from "./art";
import type { Marker } from "./card-grid";
import type { BingoPrefs } from "./controller-prefs";

/* Painelzinho "Ajustes da cartela" (marcador, marcar sozinho, cartela grande). */

const MARKERS: { id: Marker; label: string; src: string }[] = [
  { id: "stamp", label: "Carimbo", src: ART.stampAmber },
  { id: "bean", label: "Feijão", src: ART.bean },
  { id: "corn", label: "Milho", src: ART.corn },
];

function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex min-h-14 touch-manipulation items-center justify-between gap-3 rounded-2xl bg-ink/60 p-3 text-left"
    >
      <span className="flex flex-col">
        <span className="text-lg font-black text-white">{label}</span>
        <span className="text-sm text-white/80">{hint}</span>
      </span>
      <span
        className={cn(
          "flex h-8 w-14 shrink-0 items-center rounded-full p-1 ring-2 ring-white/30",
          on ? "justify-end bg-emerald-500" : "justify-start bg-ink-3",
        )}
      >
        <span className="h-6 w-6 rounded-full bg-white" />
      </span>
    </button>
  );
}

export function CardSettings({
  prefs,
  onChange,
}: {
  prefs: BingoPrefs;
  onChange: (patch: Partial<BingoPrefs>) => void;
}) {
  return (
    <details className="rounded-2xl bg-ink-2/85 p-3 ring-1 ring-white/20">
      <summary className="cursor-pointer select-none text-lg font-black text-white">Ajustes da cartela</summary>
      <div className="mt-3 flex flex-col gap-2">
        <span className="text-sm font-bold uppercase tracking-wide text-white/85">Marcador</span>
        <div className="grid grid-cols-3 gap-2">
          {MARKERS.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={prefs.marker === m.id}
              onClick={() => onChange({ marker: m.id })}
              className={cn(
                "flex min-h-20 touch-manipulation flex-col items-center justify-center gap-1 rounded-2xl p-2 ring-2",
                prefs.marker === m.id ? "bg-amber-300 text-ink ring-amber-200" : "bg-ink/60 text-white ring-white/30",
              )}
            >
              <img src={m.src} alt="" aria-hidden draggable={false} className="h-10 w-10 object-contain" />
              <span className="text-sm font-black">{m.label}</span>
            </button>
          ))}
        </div>
        <Toggle
          label="Marcar sozinho"
          hint="O celular marca os números que saem"
          on={prefs.autoMark}
          onChange={(autoMark) => onChange({ autoMark })}
        />
        <Toggle
          label="Cartela grande"
          hint="Números maiores, uma cartela por vez"
          on={prefs.bigCard}
          onChange={(bigCard) => onChange({ bigCard })}
        />
      </div>
    </details>
  );
}
