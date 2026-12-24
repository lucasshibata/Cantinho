"use client";

import { Icon } from "@party-games/ui";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Hint, Screen, Title, WARN } from "./controller-ui";
import { GuildEmblem, Paper } from "./look";
import { ACTION_NAME } from "./texts";

export function Resolution({ view, me }: PhaseProps) {
  const own = view.resolved.filter((a) => a.playerId === me.id);
  return (
    <Screen>
      <Title>
        <Icon name="eye" /> {T.lookAtTv}
      </Title>
      {view.mine && (
        <>
          <Hint>{T.yourResults}</Hint>
          {own.length === 0 && (
            <Hint className="text-white/85">
              {view.phase === "round_end" ? T.noActions : T.resultsSoon}
            </Hint>
          )}
          {own.map((a) => (
            <Paper key={a.slot} className="vt-in flex items-center gap-3 p-3">
              <span className="text-3xl" style={{ color: a.ok ? "#14603f" : WARN }}>
                <Icon name={a.ok ? "checkCircle" : "cross"} />
              </span>
              <span className="min-w-0 flex-1 font-black leading-tight">
                {ACTION_NAME[a.action.kind]}
                {a.order && `: ${a.order.name}`}
                <span className="block text-sm font-bold">
                  {a.ok ? T.done : (a.reason ?? T.failed)}
                </span>
              </span>
              {a.prestigeGained > 0 && (
                <span className="font-black">{T.prestigeValue(a.prestigeGained)}</span>
              )}
            </Paper>
          ))}
        </>
      )}
    </Screen>
  );
}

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
                <span className="block truncate">
                  {players.find((p) => p.id === row.playerId)?.name}
                </span>
                <span className="block text-xs font-bold">
                  {T.orderCount(row.ordersDelivered)} · {T.resourceCount(row.resourceCount)}
                </span>
              </span>
              <span className="text-lg font-black whitespace-nowrap">
                <Icon name="star" /> {row.prestige}
              </span>
            </Paper>
          </li>
        ))}
      </ol>
    </Screen>
  );
}
