"use client";

import type { HostViewProps } from "@party-games/game-sdk";
import { PlayerAvatar, cn } from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import type { HostView } from "./types";

const MEDALS = ["🥇", "🥈", "🥉"];

function Header({ view }: { view: HostView }) {
  return (
    <div className="text-2xl font-black uppercase tracking-widest text-white/70">
      Rodada {view.round} de {view.totalRounds}
    </div>
  );
}

function Row({
  player,
  left,
  right,
  className,
}: {
  player: PublicPlayer;
  left: string;
  right: string;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "flex items-center gap-4 rounded-2xl bg-white/10 px-5 py-3 text-white",
        className,
      )}
    >
      <span className="w-12 text-center text-3xl font-black">{left}</span>
      <PlayerAvatar player={player} size="sm" />
      <span className="flex-1 truncate text-2xl font-bold">{player.name}</span>
      <span className="text-2xl font-black tabular-nums">{right}</span>
    </li>
  );
}

function LockedBadges({ ids, byId }: { ids: string[]; byId: Map<string, PublicPlayer> }) {
  if (ids.length === 0) return null;
  return (
    <ul className="flex flex-wrap justify-center gap-3">
      {ids.map((id) => {
        const p = byId.get(id);
        return p ? (
          <li
            key={id}
            className="flex animate-pulse items-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-lg font-black text-white"
          >
            {p.avatar} {p.name} queimou a largada!
          </li>
        ) : null;
      })}
    </ul>
  );
}

export default function BuzzerHost({ view, players, lastEvent }: HostViewProps<HostView>) {
  const byId = new Map(players.map((p) => [p.id, p]));

  if (view.phase === "get_ready") {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-10 bg-slate-900 p-8">
        <Header view={view} />
        <div className="animate-pulse text-8xl font-black text-amber-300">Prepare-se…</div>
        <div className="text-2xl font-bold text-white/60">Não aperte antes do sinal!</div>
        <LockedBadges ids={view.lockedOut} byId={byId} />
      </div>
    );
  }

  if (view.phase === "go") {
    const pressed = view.presses;
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center gap-8 overflow-hidden bg-emerald-500 p-8">
        <div
          key={lastEvent?.key}
          className="pointer-events-none absolute inset-0 animate-ping bg-white/60 [animation-iteration-count:1]"
        />
        <Header view={view} />
        <div className="animate-bounce text-[10rem] font-black leading-none text-white drop-shadow-lg">
          AGORA!
        </div>
        <ul className="flex flex-wrap justify-center gap-4">
          {pressed.map((p) => {
            const player = byId.get(p.playerId);
            return player ? (
              <li
                key={p.playerId}
                className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xl font-black text-emerald-900"
              >
                {MEDALS[p.position - 1] ?? `${p.position}º`} {player.avatar} {player.name}
              </li>
            ) : null;
          })}
        </ul>
        <LockedBadges ids={view.lockedOut} byId={byId} />
      </div>
    );
  }

  if (view.phase === "round_result") {
    const locked = view.lockedOut;
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-6 bg-slate-900 p-8">
        <Header view={view} />
        {view.nobodyPressed ? (
          <div className="text-7xl font-black text-white">Ninguém apertou!</div>
        ) : (
          <ul className="flex w-full max-w-3xl flex-col gap-3">
            {view.presses.map((p) => {
              const player = byId.get(p.playerId);
              return player ? (
                <Row
                  key={p.playerId}
                  player={player}
                  left={MEDALS[p.position - 1] ?? `${p.position}º`}
                  right={`${p.reactionMs} ms · +${p.points}`}
                  className={cn(
                    p.position === 1 && "bg-amber-400 text-slate-900 ring-4 ring-amber-200",
                  )}
                />
              ) : null;
            })}
          </ul>
        )}
        <LockedBadges ids={locked} byId={byId} />
      </div>
    );
  }

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-6 bg-slate-900 p-8">
      <div className="text-6xl font-black text-amber-300">Resultado final</div>
      <ul className="flex w-full max-w-3xl flex-col gap-3">
        {view.ranking.map((r) => {
          const player = byId.get(r.playerId);
          return player ? (
            <Row
              key={r.playerId}
              player={player}
              left={MEDALS[r.rank - 1] ?? `${r.rank}º`}
              right={`${r.total} pts`}
              className={cn(r.rank === 1 && "bg-amber-400 text-slate-900")}
            />
          ) : null;
        })}
      </ul>
    </div>
  );
}
