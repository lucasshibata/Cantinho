"use client";

import { Icon, InlineAvatar } from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import { Goblin } from "./tv-look";
import type { HostView } from "./types";

export function FinalPanel({ view, byId }: { view: HostView; byId: Map<string, PublicPlayer> }) {
  const winner = view.ranking.find((r) => r.playerId === view.winnerId) ?? view.ranking[0];
  const winnerHuman = winner ? byId.get(winner.playerId) : undefined;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-[1rem]">
      <div className="db-pop flex items-center gap-[1rem] text-[3.5rem] font-black text-pop-yellow">
        <Goblin pose="cheering" className="h-[9rem]" /> {winnerHuman && <InlineAvatar player={winnerHuman} />}
        {winner ? `${winner.name} escapou da masmorra!` : "Fim de jogo"}
      </div>
      <table className="w-full max-w-[60rem] border-separate border-spacing-y-[0.35rem] text-[1.4rem]">
        <thead>
          <tr className="text-left text-[1.1rem] text-white/80">
            <th scope="col" className="px-[0.75rem]">#</th>
            <th scope="col">Jogador</th>
            <th scope="col">Nível</th>
            <th scope="col"><Icon name="monster" /> Monstros</th>
            <th scope="col"><Icon name="skull" /> Maldições</th>
            <th scope="col"><Icon name="coins" /> Vendidos</th>
            <th scope="col"><Icon name="deadly" /> Mortes</th>
            <th scope="col"><Icon name="handshake" /> Ajudas</th>
          </tr>
        </thead>
        <tbody>
          {view.ranking.map((r) => {
            const human = byId.get(r.playerId);
            return (
              <tr key={r.playerId} className={r.rank === 1 ? "bg-pop-yellow/30 font-black" : "bg-ink-2/85 font-bold"}>
                <td className="rounded-l-[0.75rem] px-[0.75rem] text-[1.8rem]">{r.rank}º</td>
                <td>
                  <span className="inline-flex items-center gap-[0.5rem]">
                    {human ? <InlineAvatar player={human} /> : <Icon name="bot" />}
                    {r.name}
                  </span>
                </td>
                <td className="text-[1.8rem]">{r.level}</td>
                <td>{r.stats.monstersKilled}</td>
                <td>{r.stats.cursesCast}</td>
                <td>{r.stats.itemsSold}</td>
                <td>{r.stats.deaths}</td>
                <td className="rounded-r-[0.75rem]">{r.stats.timesHelped}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
