"use client";

import { Icon } from "@party-games/ui";
import { nameOf, type PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Screen, Title } from "./controller-ui";
import { OBJECT_ART } from "./art";
import { Art, GuildEmblem, Paper } from "./look";

export function Final({ view, me, players, colors }: PhaseProps) {
  const ranking = view.ranking ?? [];
  const own = ranking.find((r) => r.playerId === me.id);
  return (
    <Screen>
      <Title>{own ? (own.winner ? T.youWon : T.yourPlace(own.place)) : T.gameOver}</Title>
      {own?.winner && (
        <p className="vt-in text-center text-6xl text-amber-300">
          <Icon name="trophy" />
        </p>
      )}
      <ol className="flex flex-col gap-1.5">
        {ranking.map((row) => (
          <li key={row.playerId}>
            <Paper
              className={`flex items-center gap-2 px-3 py-2 ${row.playerId === me.id ? "bg-amber-200!" : ""}`}
            >
              <span className="w-7 text-lg font-black">{row.place}º</span>
              <GuildEmblem
                guild={view.seats.find((s) => s.playerId === row.playerId)?.guild ?? 0}
                color={colors[row.playerId] ?? "#94a3b8"}
              />
              <span className="min-w-0 flex-1 font-black leading-tight">
                <span className="block truncate">{nameOf(players, row.playerId)}</span>
                <span className="block text-xs font-bold">
                  {T.orderCount(row.ordersDelivered)} · {T.resourceCount(row.resourceCount)}
                </span>
              </span>
              <span className="text-lg font-black whitespace-nowrap">
                <Art src={OBJECT_ART.prestige} className="h-[1.3em] w-[1.3em]" /> {row.prestige}
              </span>
            </Paper>
          </li>
        ))}
      </ol>
    </Screen>
  );
}
