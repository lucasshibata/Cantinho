"use client";

import { Icon, cn } from "@party-games/ui";
import { BankArt, BuildArt, GuildsArt, PlanArt, StormArt, WindArt } from "./host-intro-art";
import { introStep } from "./host-logic";
import { PlayerTag, type WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { Paper, SKY } from "./look";
import type { HostView } from "./types";
import { useCountdown } from "./use-countdown";

const ART = [GuildsArt, WindArt, BankArt, PlanArt, BuildArt, StormArt];

/** Short illustrated tutorial that advances by itself with the clock of the phase. */
export function Intro({ view, who, onRules }: { view: HostView; who: WhoFn; onRules: () => void }) {
  const left = useCountdown(view.remainingMs, view.phaseSeq, view.paused);
  const step = introStep(view.phaseMs, left, HOST.introSteps.length);
  const current = HOST.introSteps[step] ?? HOST.introSteps[0];
  const Art = ART[step] ?? GuildsArt;
  const seats = view.seats.filter((s) => !s.removed);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-3">
      <h2 className="text-[3rem] font-black leading-none text-white">{HOST.title}</h2>
      <Paper
        key={step}
        className="vt-card flex min-h-0 w-full max-w-[70rem] flex-1 flex-col items-center justify-center gap-4 px-8 py-4 text-center"
      >
        <Art />
        <h3 className="text-[2.75rem] font-black leading-tight">{current?.title}</h3>
        <p className="max-w-[52rem] text-[1.75rem] leading-snug">{current?.text}</p>
      </Paper>
      <div className="flex items-center gap-2" aria-hidden>
        {HOST.introSteps.map((s, i) => (
          <span
            key={s.title}
            className={cn("h-3 rounded-full", i === step ? "w-10" : "w-3")}
            style={{ background: i <= step ? SKY.peach : SKY.cream }}
          />
        ))}
      </div>
      <p className="text-[1.5rem] font-black text-white">
        {view.paused
          ? HOST.pausedBanner
          : HOST.introReady(seats.filter((s) => s.ready).length, seats.length)}
      </p>
      <ul className="flex max-w-full flex-wrap justify-center gap-2">
        {seats.map((seat) => (
          <li
            key={seat.playerId}
            className="flex max-w-[18rem] items-center gap-2 rounded-full px-3 py-1 text-[1.25rem]"
            style={
              seat.ready
                ? { background: "#1f6b3a", color: SKY.cream }
                : { background: SKY.cream, color: SKY.ink }
            }
          >
            <PlayerTag who={who(seat.playerId)} />
            {seat.ready && <Icon name="check" label={HOST.ready} />}
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onRules}
            className="flex items-center gap-1 rounded-full px-4 py-2 text-[1.25rem] font-bold ring-2 focus-visible:outline-4 focus-visible:outline-amber-300"
            style={{ background: SKY.night, color: SKY.cream }}
          >
            <Icon name="question" /> {HOST.howToPlay}
          </button>
        </li>
      </ul>
    </div>
  );
}
