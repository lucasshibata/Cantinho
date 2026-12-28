"use client";

import { Icon } from "@party-games/ui";
import { OBJECT_ART } from "./art";
import { SILENT_PHASES, TIMER_WARNING_MS } from "./constants";
import { PlayerTag, type WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { Art, Paper, SKY } from "./look";
import { PHASE_NAME } from "./texts";
import type { HostView } from "./types";
import { useCountdown } from "./use-countdown";

function Timer({ view }: { view: HostView }) {
  const left = useCountdown(view.remainingMs, view.phaseSeq, view.paused);
  if (view.paused) return <span className="text-[2.5em] font-black">{HOST.paused}</span>;
  if (left === null || SILENT_PHASES.includes(view.phase)) return null;
  const secs = Math.ceil(left / 1000);
  return (
    <span
      role="timer"
      className="flex items-center justify-center gap-[0.3em] rounded-2xl text-[3em] font-black leading-[1.15] tabular-nums"
      style={{ background: left <= TIMER_WARNING_MS ? "#b3261e" : SKY.night, color: SKY.cream }}
    >
      <Art src={OBJECT_ART.clock} className="h-[0.9em] w-[0.9em]" />
      {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
    </span>
  );
}

/** Round, whose turn, phase and clock: the top of the left column. */
export function Status({
  view,
  who,
  onRules,
}: {
  view: HostView;
  who: WhoFn;
  onRules: () => void;
}) {
  const active = view.activeId === null ? null : who(view.activeId);
  return (
    <Paper className="flex shrink-0 flex-col gap-[0.3em] px-[1.1em] py-[0.9em] text-center">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[1.15em] font-bold">
          {view.round === 0 ? HOST.before : HOST.round(view.round)}
        </span>
        <button
          type="button"
          onClick={onRules}
          className="flex items-center gap-1 rounded-full px-[0.8em] py-[0.1em] text-[1.05em] focus-visible:outline-4 focus-visible:outline-amber-500"
          style={{ background: SKY.night, color: SKY.cream }}
        >
          <Icon name="question" /> {HOST.howToPlay}
        </button>
      </div>
      {active && (
        <div
          className="rounded-xl border-[0.35em] px-[0.6em] py-[0.15em]"
          style={{ borderColor: active.color, background: SKY.night, color: SKY.cream }}
        >
          <p className="text-[1.1em] font-bold leading-tight">{HOST.turnOf}</p>
          <PlayerTag who={active} className="justify-center text-[2.1em] leading-tight" />
        </div>
      )}
      <h2 className="truncate text-[1.8em] font-black leading-tight">{PHASE_NAME[view.phase]}</h2>
      <Timer view={view} />
    </Paper>
  );
}
