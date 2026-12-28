"use client";

import { OBJECT_ART } from "./art";
import { PlayerTag, type WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { Art, Paper, SKY } from "./look";
import type { FinalRow } from "./types";

export function Final({ ranking, who }: { ranking: readonly FinalRow[]; who: WhoFn }) {
  const winners = ranking.filter((r) => r.winner);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1em]">
      <h2 className="flex items-center gap-3 text-[3.5em] font-black leading-tight text-white">
        <Art src={OBJECT_ART.trophy} className="h-[2em] w-[2em]" />{" "}
        {winners.length > 1 ? HOST.sharedWinner : HOST.winner}
      </h2>
      <ul className="flex max-w-full flex-wrap justify-center gap-[0.7em]">
        {winners.map((w) => (
          <li key={w.playerId}>
            <Paper className="vt-card max-w-[16em] px-[0.7em] py-[0.35em] text-[2.25em]">
              <PlayerTag who={who(w.playerId)} />
            </Paper>
          </li>
        ))}
      </ul>
      <Paper className="w-full max-w-[60em] px-[1.5em] py-[0.7em]">
        <table className="w-full table-fixed text-left text-[1.4em]">
          <thead className="text-[0.85em]">
            <tr>
              <th className="w-[6em]">{HOST.place}</th>
              <th>{HOST.guild}</th>
              <th className="w-[9em] text-center">{HOST.prestige}</th>
              <th className="w-[10em] text-center">{HOST.ordersColumn}</th>
              <th className="w-[9em] text-center">{HOST.resourcesColumn}</th>
            </tr>
          </thead>
          <tbody>
            {ranking.map((row) => (
              <tr
                key={row.playerId}
                className="border-t-2"
                style={{ borderColor: SKY.ink, background: row.winner ? "#ffe39a" : undefined }}
              >
                <td className="py-1 text-[1.25em] font-black">{row.place}º</td>
                <td>
                  <PlayerTag who={who(row.playerId)} />
                </td>
                <td className="text-center text-[1.4em] font-black tabular-nums">{row.prestige}</td>
                <td className="text-center tabular-nums">{row.ordersDelivered}</td>
                <td className="text-center tabular-nums">{row.resourceCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Paper>
      <p className="text-[1.2em] text-white">{HOST.tieBreak}</p>
    </div>
  );
}
