"use client";

import { Icon, cn } from "@party-games/ui";
import type { PublicPlayer } from "@party-games/protocol";
import { SILENT_PHASES, TARGET_PRESTIGE, TIMER_WARNING_MS } from "./constants";
import { OBJECT_ART } from "./art";
import { useClock } from "./controller-clock";
import { nameOf } from "./controller-props";
import { T } from "./controller-texts";
import { Art, GuildEmblem, Paper, ResourceIcon } from "./look";
import { GUILDS, PHASE_NAME, RESOURCE_NAME } from "./texts";
import { RESOURCES, type PlayerView } from "./types";

interface Props {
  view: PlayerView;
  me: PublicPlayer;
  players: readonly PublicPlayer[];
  onRules(): void;
}

/** Always on screen: phase, turn and clock, my guild and prestige, my resources. */
export function Header({ view, me, players, onRules }: Props) {
  const seat = view.seats.find((s) => s.playerId === me.id);
  const left = useClock(view.remainingMs, view);
  const seconds = left === null ? null : Math.ceil(left / 1000);
  const mine = view.mine;
  const turn =
    view.activeId === null
      ? null
      : view.activeId === me.id
        ? T.yourTurn
        : T.turnOf(nameOf(players, view.activeId));

  return (
    <header className="flex shrink-0 flex-col gap-1.5 px-1">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-black leading-tight">{PHASE_NAME[view.phase]}</h1>
          <p className="truncate text-sm font-bold text-white/85">
            {[view.round > 0 ? T.round(view.round) : null, turn].filter(Boolean).join(" · ")}
          </p>
        </div>
        {seconds !== null && !SILENT_PHASES.includes(view.phase) && (
          <span
            role="timer"
            className={cn(
              "rounded-full px-3 py-1 text-lg font-black tabular-nums ring-2",
              left !== null && left <= TIMER_WARNING_MS
                ? "bg-rose-700 ring-white"
                : "bg-[#5b3a78] ring-[#fff3dc]/50",
            )}
          >
            <Art src={OBJECT_ART.clock} className="h-[1.2em] w-[1.2em] align-[-0.2em]" /> {seconds}
          </span>
        )}
        <button
          type="button"
          aria-label={T.rules}
          onClick={onRules}
          className="flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-full bg-[#5b3a78] text-2xl ring-2 ring-[#fff3dc]/50"
        >
          <Icon name="question" />
        </button>
      </div>

      {mine && seat ? (
        <Paper className="flex flex-col gap-1 px-3 py-2">
          <div className="flex items-center gap-2 text-sm font-black">
            <GuildEmblem guild={seat.guild} color={me.color} />
            <span className="min-w-0 flex-1 truncate">{GUILDS[seat.guild]?.name}</span>
            <span className="flex items-center gap-1 whitespace-nowrap">
              <Art src={OBJECT_ART.prestige} className="h-[1.3em] w-[1.3em]" />
              <span className="text-lg tabular-nums">{seat.prestige}</span>/{TARGET_PRESTIGE}{" "}
              {T.prestige}
            </span>
          </div>
          <ul className="grid grid-cols-5 gap-1">
            {RESOURCES.map((r) => (
              <li key={r} className="flex flex-col items-center rounded-lg bg-[#2a1b3d]/8 py-0.5">
                <span className="flex items-center gap-1 text-xl font-black leading-tight tabular-nums">
                  <ResourceIcon resource={r} label={RESOURCE_NAME[r]} />
                  {mine.resources[r]}
                </span>
                <span className="max-w-full truncate text-[0.65rem] font-bold leading-tight">
                  {RESOURCE_NAME[r]}
                </span>
              </li>
            ))}
          </ul>
        </Paper>
      ) : (
        <p className="rounded-xl bg-[#5b3a78] px-3 py-2 text-center text-sm font-black">
          <Icon name="eye" /> {T.spectator}
        </p>
      )}
      {view.absent && (
        <p
          role="status"
          className="truncate rounded-xl bg-rose-700 px-3 py-1 text-center text-sm font-black"
        >
          {T.waitingBack(view.absent.name)}
        </p>
      )}
      {view.paused && (
        <p
          role="status"
          className="rounded-xl bg-rose-700 px-3 py-1 text-center text-sm font-black"
        >
          {T.paused}
        </p>
      )}
    </header>
  );
}
