"use client";

import { Icon } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { LAST_PENALTY, LAST_WINDOW_MS, MAX_MISSED_TURNS, TURN_MS } from "./constants";
import { activeRules } from "./options-text";
import type { MatchOptions } from "./types";

/** Optional rules whose text above already changes with them. */
const COVERED: ReadonlySet<string> = new Set(["Acumular compras", "Comprar até conseguir jogar"]);

function rules(options: MatchOptions): string[] {
  return [
    "Jogue uma carta da mesma cor, do mesmo número ou da mesma ação da carta da mesa. O Coringa vale sempre.",
    "O Coringa +4 só vale se você não tiver nenhuma carta da cor ativa.",
    options.drawUntil
      ? "Ou compre até sair uma carta que serve. Só ela pode ser jogada, ou você passa."
      : "Ou compre 1 carta. Se ela servir, só ela pode ser jogada, ou você passa.",
    "Pular tira a vez do próximo. Inverter muda o sentido (com 2 jogadores, funciona como Pular).",
    options.stack
      ? "+2 e +4 acumulam: responda com uma carta igual ou compre tudo e perca a vez."
      : "+2 e +4: o próximo compra e perde a vez.",
    `Vai ficar com 1 carta? Toque em Last! na sua vez, com 2 cartas, ou até ${LAST_WINDOW_MS / 1000} segundos depois. Se alguém tocar em Esqueceu! antes, você compra ${LAST_PENALTY}.`,
    options.mode === "points"
      ? `Quem fica sem cartas soma os pontos das mãos dos outros. Vence quem chegar a ${options.target}.`
      : "Quem ficar sem cartas primeiro vence.",
    ...activeRules(options)
      .filter((r) => !COVERED.has(r.label))
      .map((r) => `${r.label}: ${r.hint}`),
    `Cada turno tem ${TURN_MS / 1000} segundos. Perder ${MAX_MISSED_TURNS} turnos seguidos pelo tempo tira você da partida.`,
  ];
}

export function RulesSheet({ options, onClose }: { options: MatchOptions; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/70" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Como jogar"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === "Escape" && onClose()}
        className="flex max-h-[85dvh] w-full touch-manipulation flex-col gap-3 overflow-y-auto rounded-t-3xl bg-ink-2 p-4 text-white outline-none ring-2 ring-white/30"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-black">Como jogar</h2>
          <button type="button" aria-label="Fechar" onClick={onClose} className="grid size-12 place-items-center rounded-full bg-ink-3 text-2xl">
            <Icon name="close" />
          </button>
        </div>
        <ul className="grid gap-2 text-lg leading-snug landscape:grid-cols-2">
          {rules(options).map((rule) => (
            <li key={rule} className="rounded-xl bg-ink-3 px-3 py-2">
              {rule}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
