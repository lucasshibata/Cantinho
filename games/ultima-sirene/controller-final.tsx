"use client";

import { Icon } from "@party-games/ui";
import { characterName, mySurvivor } from "./controller-logic";
import type { PanelProps } from "./controller-props";
import type { Result } from "./types";

const RESULTS: Readonly<Record<Result, { title: string; text: string }>> = {
  won: { title: "Vocês venceram!", text: "A missão foi cumprida." },
  all_down: { title: "Derrota", text: "Todos os sobreviventes caíram." },
  out_of_time: { title: "Derrota", text: "O tempo acabou antes da missão." },
};

export function Final({ view, me }: PanelProps) {
  const mine = mySurvivor(view, me.id);
  const result = view.result ? RESULTS[view.result] : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-1 text-center">
      <div className="flex flex-col gap-2 rounded-2xl bg-ink-2 p-2">
        <p className="text-6xl text-pop-yellow">
          <Icon name={view.result === "won" ? "trophy" : "skull"} />
        </p>
        <h2 className="text-3xl leading-tight text-pop-yellow">
          {result?.title ?? "Fim de partida"}
        </h2>
        {result && <p className="text-xl leading-tight">{result.text}</p>}
      </div>
      {mine && (
        <>
          <p className="rounded-xl bg-ink-2 px-2 py-1 text-lg text-white/80">
            Seus números com {characterName(mine)}
          </p>
          <dl className="grid grid-cols-2 gap-2">
            {[
              ["Zumbis eliminados", mine.stats.kills],
              ["Dano sofrido", mine.stats.damageTaken],
              ["Reanimações", mine.stats.revives],
              ["Barulho feito", mine.stats.noise],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex flex-col-reverse rounded-2xl bg-ink-2 p-2 ring-2 ring-white/20"
              >
                <dt className="text-base leading-tight">{label}</dt>
                <dd className="text-4xl tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}
