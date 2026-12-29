"use client";

import { cn } from "@party-games/ui";
import { ICON, rowFrame } from "./art";
import type { PanelProps } from "./controller-props";
import { Action, chip } from "./controller-ui";
import { Sign } from "./look";
import { CASH_CHOICES, MINUTES_CHOICES } from "./constants";
import { money, optionLines } from "./text";
import type { MatchOptions } from "./types";

const SWITCH = [
  { value: true, label: "Ligado" },
  { value: false, label: "Desligado" },
];

/** One list of choices per line of `optionLines`, in the same order. */
function choices(): { key: keyof MatchOptions; items: { value: number | boolean | null; label: string }[] }[] {
  return [
    { key: "minutes", items: MINUTES_CHOICES.map((m) => ({ value: m, label: m === null ? "Clássico" : `${m} min` })) },
    { key: "startCash", items: CASH_CHOICES.map((c) => ({ value: c, label: money(c) })) },
    { key: "auction", items: SWITCH },
    { key: "pot", items: SWITCH },
    { key: "shuffle", items: SWITCH },
    { key: "clock", items: [{ value: true, label: "Normal" }, { value: false, label: "Desligado" }] },
  ];
}

export function Setup({ view, players, send, locked }: PanelProps) {
  const vip = players.find((p) => p.isVip);
  const lines = optionLines(view.options);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <h2 className="shrink-0 text-center text-2xl leading-tight">
        {view.canConfigure ? "Escolha as regras" : `Esperando ${vip?.name ?? "o VIP"} escolher as regras…`}
      </h2>
      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
        {choices().map(({ key, items }, i) => {
          const line = lines[i];
          if (!line) return null;
          return (
            <li key={key} className="p-1" style={rowFrame()}>
              <p className="flex justify-between gap-2 text-xl leading-tight">
                <span>{line.label}</span>
                {!view.canConfigure && <span className="text-right text-pop-yellow">{line.value}</span>}
              </p>
              <p className="text-base leading-tight text-white/75">{line.hint}</p>
              {view.canConfigure && (
                <div role="radiogroup" aria-label={line.label} className="mt-1 flex flex-wrap gap-1">
                  {items.map((item) => {
                    const on = view.options[key] === item.value;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => !on && send({ type: "set_options", options: { [key]: item.value } })}
                        className={cn(
                          "min-h-11 min-w-[4.5rem] flex-1 touch-manipulation px-1 text-lg",
                          chip().className,
                        )}
                        style={chip(on).style}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {view.canConfigure && (
        <Action tone="main" locked={locked} onClick={() => send({ type: "start" })}>
          <Sign src={ICON.yes} /> Começar
        </Action>
      )}
    </div>
  );
}
