"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { BONUS_COLOR, BONUS_COLUMN, BONUS_ROW } from "./constants";
import type { HostView } from "./types";

/** Final ranking with the bonus breakdown. */
export function Final({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  return (
    <div className="flex w-full max-w-5xl flex-col items-center gap-4">
      <h2 className="text-6xl font-black text-amber-300">
        <Icon name="trophy" /> Fim de jogo!
      </h2>
      <table className="w-full border-separate border-spacing-y-2 text-2xl font-bold text-white">
        <thead>
          <tr className="text-lg uppercase tracking-wider text-white/85">
            <th className="px-3 text-left">#</th>
            <th className="px-3 text-left">Jogador</th>
            <th className="px-3 text-right">Linhas +{BONUS_ROW}</th>
            <th className="px-3 text-right">Colunas +{BONUS_COLUMN}</th>
            <th className="px-3 text-right">Cores +{BONUS_COLOR}</th>
            <th className="px-3 text-right">Bônus</th>
            <th className="px-3 text-right">Total</th>
          </tr>
        </thead>
        <tbody>
          {view.endBonuses.map((b) => {
            const p = byId.get(b.playerId);
            const winner = view.winnerIds.includes(b.playerId);
            return (
              <tr key={b.playerId} className={cn(winner ? "bg-amber-300 text-ink" : "bg-ink-2/85")}>
                <td className="rounded-l-2xl px-3 py-3 text-3xl font-black tabular-nums">{b.position}º</td>
                <td className="px-3 py-3 text-3xl font-black">
                  {p && <InlineAvatar player={p} />} {p?.name ?? "Jogador"}
                  {winner && <Icon name="crown" className="ml-2 inline" />}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{b.rows}</td>
                <td className="px-3 py-3 text-right tabular-nums">{b.columns}</td>
                <td className="px-3 py-3 text-right tabular-nums">{b.colors}</td>
                <td className="px-3 py-3 text-right tabular-nums">+{b.bonus}</td>
                <td className="rounded-r-2xl px-3 py-3 text-right text-4xl font-black tabular-nums">
                  {b.finalScore}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
