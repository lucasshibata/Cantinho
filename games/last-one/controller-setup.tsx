import { BigButton, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { TARGETS } from "./constants";
import { optionLines } from "./options-text";
import type { Input, MatchOptions, PlayerView } from "./types";

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "min-h-14 flex-1 touch-manipulation rounded-2xl px-3 py-2 text-xl font-black leading-tight ring-2",
        on ? "bg-pop-yellow text-ink ring-white" : "bg-ink-3 text-white ring-white/30",
      )}
    >
      {children}
    </button>
  );
}

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn(
        "flex w-full touch-manipulation items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left ring-2",
        on ? "bg-emerald-700 ring-white/60" : "bg-ink-3 ring-white/30",
      )}
    >
      <span>
        <span className="block text-xl font-black leading-tight">{label}</span>
        <span className="block text-base leading-tight text-white/90">{hint}</span>
      </span>
      <span className="text-lg font-black">{on ? "SIM" : "NÃO"}</span>
    </button>
  );
}

export function Setup({ view, sendInput }: { view: PlayerView; sendInput: (input: Input) => void }) {
  const { options } = view;
  if (!view.canConfigure) {
    return (
      <div className="flex flex-col gap-3 py-6 text-center">
        <p className="text-2xl font-black">O VIP está escolhendo as opções…</p>
        {optionLines(options).map((o) => (
          <p key={o.label} className="rounded-2xl bg-ink-3 px-4 py-3 text-lg">
            {o.label}: <span className="text-pop-yellow">{o.value}</span>
          </p>
        ))}
      </div>
    );
  }
  const set = (change: Partial<MatchOptions>) => sendInput({ type: "set_options", options: change });
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1">
      <h2 className="text-2xl font-black">Como vai ser a partida?</h2>
      <div className="flex gap-2">
        <Choice on={options.mode === "quick"} onClick={() => set({ mode: "quick" })}>
          Rápida
          <span className="block text-base">1 rodada</span>
        </Choice>
        <Choice on={options.mode === "points"} onClick={() => set({ mode: "points" })}>
          Por pontos
          <span className="block text-base">várias rodadas</span>
        </Choice>
      </div>
      {options.mode === "points" && (
        <div>
          <p className="mb-1 text-lg font-black">Meta de pontos</p>
          <div className="flex gap-2">
            {TARGETS.map((target) => (
              <Choice key={target} on={options.target === target} onClick={() => set({ target })}>
                {target}
              </Choice>
            ))}
          </div>
        </div>
      )}
      <Toggle
        label="Acumular compras"
        hint="Responda +2 com +2 e +4 com +4. A conta passa adiante."
        on={options.stack}
        onChange={(stack) => set({ stack })}
      />
      <Toggle
        label="Comprar até conseguir jogar"
        hint="Quem compra só para quando sair uma carta que serve."
        on={options.drawUntil}
        onChange={(drawUntil) => set({ drawUntil })}
      />
      <BigButton onClick={() => sendInput({ type: "start" })} className="shrink-0">
        Começar
      </BigButton>
    </div>
  );
}
