"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, PlayerAvatar, cn } from "@party-games/ui";
import { useId, useState } from "react";
import { buildStandings, type Standing } from "@/lib/standings";
import { strings } from "@/lib/strings";

const MEDALS = ["text-yellow-300", "text-slate-200", "text-amber-600"];

function summary(rows: readonly Standing[]): string {
  const top = rows[0]?.player;
  if (!top || top.score === 0) return "";
  const tied = rows.filter((r) => r.rank === 1).length > 1;
  return tied ? strings.host.tiedLeaders(top.score) : strings.host.leader(top.name, top.score);
}

/** Room ranking in the lobby. Starts collapsed, showing only who is ahead. */
export function Standings({
  players,
  highlightId,
  tv = false,
}: {
  players: readonly PublicPlayer[];
  highlightId?: string;
  tv?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rows = buildStandings(players);
  if (rows.length === 0) return null;
  const started = rows.some((r) => r.player.score > 0);

  return (
    <section className={cn("bg-ink-2/85", tv ? "rounded-[1.5rem]" : "rounded-3xl")}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
          className={cn(
            "flex w-full touch-manipulation items-center text-left font-black focus-visible:outline focus-visible:outline-4 focus-visible:outline-amber-300",
            tv
              ? "gap-[1rem] rounded-[1.5rem] px-[1.5rem] py-[1rem] text-[1.6rem]"
              : "min-h-14 gap-3 rounded-3xl px-4 py-3 text-xl",
          )}
        >
          <Icon name="trophy" className="shrink-0 text-pop-yellow" />
          <span className="min-w-0 flex-1">
            {strings.host.standings}
            {!open && started && (
              <span
                className={cn(
                  "font-bold text-white/85",
                  tv ? "ml-[1rem] text-[1.3rem]" : "block truncate text-sm",
                )}
              >
                {summary(rows)}
              </span>
            )}
          </span>
          <span
            aria-hidden
            className={cn(
              "h-3 w-3 shrink-0 border-b-4 border-r-4 border-white/85 transition-transform",
              open ? "translate-y-1 -rotate-135" : "rotate-45",
            )}
          />
        </button>
      </h2>
      <div id={panelId} hidden={!open} className={tv ? "px-[1.5rem] pb-[1.5rem]" : "px-4 pb-4"}>
        {started ? (
          <>
            <ol className={cn("grid", tv ? "grid-cols-2 gap-[0.75rem]" : "gap-2")}>
              {rows.map(({ player, rank }) => (
                <li
                  key={player.id}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-3 py-2 font-extrabold",
                    player.id === highlightId ? "bg-pop-violet/60" : "bg-ink-3/90",
                    tv ? "text-[1.5rem]" : "text-lg",
                  )}
                >
                  <span className="flex w-14 shrink-0 items-center gap-1 tabular-nums">
                    {rank}º
                    {MEDALS[rank - 1] && <Icon name="medal" className={MEDALS[rank - 1]} />}
                  </span>
                  <PlayerAvatar player={player} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{player.name}</span>
                  <span className="shrink-0 tabular-nums">
                    {player.score} {strings.host.points}
                  </span>
                </li>
              ))}
            </ol>
            <p className={cn("mt-3 text-white/85", tv ? "text-[1.2rem]" : "text-sm")}>
              {strings.host.standingsHint}
            </p>
          </>
        ) : (
          <p className={cn("text-white/85", tv ? "text-[1.3rem]" : "text-base")}>
            {strings.host.standingsEmpty}
          </p>
        )}
      </div>
    </section>
  );
}
