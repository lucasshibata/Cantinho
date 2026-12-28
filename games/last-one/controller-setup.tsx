import { BigButton, Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { TARGETS } from "./constants";
import { MASS_LABEL, MASS_TEXT, OPTIONAL_RULES, activeRules, modeText } from "./options-text";
import type { Input, MatchOptions, PlayerView } from "./types";

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "min-h-12 flex-1 touch-manipulation rounded-2xl px-2 py-1 text-xl font-black leading-tight ring-2",
        on ? "bg-pop-yellow text-ink ring-white" : "bg-ink-3 text-white ring-white/30",
      )}
    >
      {children}
    </button>
  );
}

function CheckRow({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className={cn(
        "flex w-full flex-1 touch-manipulation items-center gap-3 rounded-2xl px-3 py-2 text-left ring-2",
        on ? "bg-emerald-700 ring-white/60" : "bg-ink-3 ring-white/30",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg border-4 border-white text-2xl",
          on ? "bg-white text-emerald-700" : "bg-transparent",
        )}
      >
        {on && <Icon name="check" />}
      </span>
      <span className="min-w-0">
        <span className="block text-xl font-black leading-tight">{label}</span>
        <span className="block text-base leading-tight text-white/90">{hint}</span>
      </span>
    </button>
  );
}

/** Phones that wait see the same rules the TV shows, as the VIP changes them. */
function Waiting({ options }: { options: MatchOptions }) {
  const rules = activeRules(options);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-1 text-center">
      <p className="text-2xl font-black">O VIP está escolhendo as regras…</p>
      <p className="text-xl text-pop-yellow">{modeText(options)}</p>
      <ul className="grid gap-2 landscape:grid-cols-2">
        {rules.map((r) => (
          <li key={r.label} className="rounded-2xl bg-ink-3 px-3 py-2 text-left">
            <span className="block text-xl leading-tight text-pop-yellow">{r.label}</span>
            <span className="block text-base leading-tight">{r.hint}</span>
          </li>
        ))}
      </ul>
      {rules.length === 0 && <p className="text-lg">Nenhuma regra extra por enquanto.</p>}
    </div>
  );
}

/** Lying down: match and "Começar" on the left, the rules scroll on the right. */
export function Setup({
  view,
  sendInput,
  onHelp,
}: {
  view: PlayerView;
  sendInput: (input: Input) => void;
  onHelp: () => void;
}) {
  const { options } = view;
  if (!view.canConfigure) return <Waiting options={options} />;
  const set = (change: Partial<MatchOptions>) => sendInput({ type: "set_options", options: change });
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row landscape:gap-3">
      <div className="flex shrink-0 flex-col gap-2 p-1 landscape:w-[var(--lo-aside)] landscape:overflow-y-auto">
        <button
          type="button"
          onClick={onHelp}
          className="min-h-9 shrink-0 touch-manipulation rounded-full bg-ink-3 px-3 text-base font-black ring-2 ring-white/30"
        >
          <Icon name="question" /> Como jogar
        </button>
        <div className="flex gap-2">
          <Choice on={options.mode === "quick"} onClick={() => set({ mode: "quick" })}>
            Rápida
            <span className="block text-sm leading-none">1 rodada</span>
          </Choice>
          <Choice on={options.mode === "points"} onClick={() => set({ mode: "points" })}>
            Pontos
            <span className="block text-sm leading-none">várias rodadas</span>
          </Choice>
        </div>
        {options.mode === "points" && (
          <div className="flex gap-2" role="group" aria-label="Meta de pontos">
            {TARGETS.map((target) => (
              <Choice key={target} on={options.target === target} onClick={() => set({ target })}>
                {target}
              </Choice>
            ))}
          </div>
        )}
        {/* Bottom padding: room for the button's shadow. */}
        <div className="shrink-0 pb-2 landscape:mt-auto">
          <BigButton className="min-h-0! h-12 py-0!" onClick={() => sendInput({ type: "start" })}>
            Começar
          </BigButton>
        </div>
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto p-1">
        <h2 className="text-xl font-black leading-tight">Marque as regras que vão valer</h2>
        <ul className="grid gap-2 min-[700px]:landscape:grid-cols-2">
          {OPTIONAL_RULES.map((r) => (
            <li key={r.key} className="flex">
              <CheckRow label={r.label} hint={r.hint} on={options[r.key]} onChange={(on) => set({ [r.key]: on })} />
            </li>
          ))}
          <li className="flex flex-col gap-2 min-[700px]:landscape:col-span-2">
            <CheckRow
              label={MASS_LABEL}
              hint={MASS_TEXT[options.mass]}
              on={options.mass !== "off"}
              onChange={(on) => set({ mass: on ? "number" : "off" })}
            />
            {options.mass !== "off" && (
              <div className="flex gap-2" role="group" aria-label="O que pode ser jogado junto">
                <Choice on={options.mass === "number"} onClick={() => set({ mass: "number" })}>
                  Mesmo número
                </Choice>
                <Choice on={options.mass === "color"} onClick={() => set({ mass: "color" })}>
                  Mesma cor
                </Choice>
              </div>
            )}
          </li>
        </ul>
      </div>
    </div>
  );
}
