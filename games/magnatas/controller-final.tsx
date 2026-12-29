"use client";

import { InlineAvatar, cn } from "@party-games/ui";
import { finalPose, medalArt, rowFrame } from "./art";
import type { PanelProps } from "./controller-props";
import { Mark, Mascot } from "./look";
import { money } from "./text";

export function Final({ view, me, players, nameOf }: PanelProps) {
  const mine = view.standings.find((s) => s.playerId === me.id);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
      <Mascot pose={finalPose(mine?.place, mine?.out ?? null)} className="h-32 self-center" />
      <h2 className="shrink-0 text-center text-3xl leading-tight text-pop-yellow">
        {!mine
          ? "Fim de partida"
          : mine.place === null
            ? "Você desistiu"
            : mine.place === 1
              ? "Você venceu!"
              : `Você ficou em ${mine.place}º`}
      </h2>
      <ol className="flex flex-col gap-1">
        {view.standings.map((row) => {
          const player = players.find((p) => p.id === row.playerId);
          return (
            <li
              key={row.playerId}
              className={cn("flex items-center gap-2 px-1", row.playerId === me.id && "text-pop-yellow")}
              style={rowFrame()}
            >
              <span className="w-8 shrink-0 text-center text-xl">
                {medalArt(row.place) ? <Mark src={medalArt(row.place) ?? ""} label={`${row.place}º`} /> : row.place === null ? "-" : `${row.place}º`}
              </span>
              {player && <InlineAvatar player={player} className="text-2xl" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xl leading-tight">{nameOf(row.playerId)}</span>
                <span className="block text-base leading-tight text-white/70">
                  {row.out === "bankrupt" ? "faliu" : row.out === "quit" ? "desistiu" : `${row.properties} prop.`}
                </span>
              </span>
              <span className="shrink-0 text-xl text-pop-yellow tabular-nums">{money(row.worth)}</span>
            </li>
          );
        })}
      </ol>
      {mine && (
        <p className="text-center text-base leading-tight text-white/80">
          Seu patrimônio: {money(mine.cash)} em dinheiro, {money(mine.land)} em propriedades e {money(mine.buildings)} em
          construções.
        </p>
      )}
    </div>
  );
}
