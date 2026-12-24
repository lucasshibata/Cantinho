"use client";

import { Icon, cn } from "@party-games/ui";
import { SILENT_PHASES, TIMER_WARNING_MS } from "./constants";
import { HOST } from "./host-texts";
import { Paper, SKY } from "./look";
import { PHASE_NAME, SECTOR_NAME } from "./texts";
import type { HostView } from "./types";
import { useCountdown } from "./use-countdown";

function Timer({ view }: { view: HostView }) {
  const left = useCountdown(view.remainingMs, view.phaseSeq, view.paused);
  if (view.paused) return <span className="text-[2.5rem] font-black">{HOST.paused}</span>;
  const idleWind = view.phase === "wind" && view.choosingIds.length === 0;
  if (left === null || idleWind || SILENT_PHASES.includes(view.phase)) return null;
  const urgent = left <= TIMER_WARNING_MS;
  return (
    <span
      role="timer"
      className="flex items-center justify-center gap-[0.3em] rounded-2xl text-[3.5rem] font-black leading-[1.15] tabular-nums"
      style={
        urgent
          ? { background: "#b3261e", color: SKY.cream }
          : { background: SKY.night, color: SKY.cream }
      }
    >
      <Icon name="timer" className="text-[0.7em]" />
      {Math.floor(Math.ceil(left / 1000) / 60)}:
      {String(Math.ceil(left / 1000) % 60).padStart(2, "0")}
    </span>
  );
}

function WindChips({ view }: { view: HostView }) {
  if (!view.wind || view.phase === "wind") return null;
  return (
    <div className="grid grid-cols-2 gap-2 text-center text-[1.1rem] font-bold leading-tight text-white">
      <span className="rounded-xl px-2 py-1" style={{ background: "#2c6590" }}>
        {HOST.strong}
        <b className="block text-[1.35rem]">{SECTOR_NAME[view.wind.strong]}</b>
      </span>
      <span className="rounded-xl px-2 py-1" style={{ background: "#5b4d99" }}>
        {HOST.breeze}
        <b className="block text-[1.35rem]">{SECTOR_NAME[view.wind.breeze]}</b>
      </span>
    </div>
  );
}

/** Phase, clock, round, wind and storm: the top of the left column. */
export function Status({ view, onRules }: { view: HostView; onRules: () => void }) {
  return (
    <div className="flex shrink-0 flex-col gap-2">
      <Paper className="flex flex-col gap-1 px-4 py-2 text-center">
        <div className="flex items-center justify-between gap-2 text-[1.15rem] font-bold">
          <span>{view.round === 0 ? HOST.before : HOST.round(view.round)}</span>
          <button
            type="button"
            onClick={onRules}
            className="flex items-center gap-1 rounded-full px-3 py-[0.15rem] text-[1.1rem] focus-visible:outline-4 focus-visible:outline-amber-500"
            style={{ background: SKY.night, color: SKY.cream }}
          >
            <Icon name="question" /> {HOST.howToPlay}
          </button>
        </div>
        <h2
          className={cn(
            "truncate font-black leading-tight",
            view.phase === "storm_vote" ? "text-[1.7rem]" : "text-[2.25rem]",
          )}
        >
          {PHASE_NAME[view.phase]}
        </h2>
        <Timer view={view} />
      </Paper>
      <WindChips view={view} />
      {view.storm && view.phase !== "storm_result" && (
        <p
          className="rounded-xl px-3 py-1 text-center text-[1.15rem] font-black"
          style={{ background: "#1c1633", color: "#ffc93c" }}
        >
          <Icon name="zap" /> {HOST.stormLeft(view.storm.sector, view.storm.roundsLeft)}
        </p>
      )}
    </div>
  );
}
