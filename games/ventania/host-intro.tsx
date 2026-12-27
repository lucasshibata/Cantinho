"use client";

import { Icon, cn } from "@party-games/ui";
import { BuildArt, CloudArt, DiceArt, GuardianArt, IslesArt, TradeArt } from "./host-intro-art";
import { introStep } from "./host-logic";
import { PlayerTag, type WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { Paper, SKY } from "./look";
import type { HostView } from "./types";
import { useCountdown } from "./use-countdown";

const ART = [IslesArt, CloudArt, DiceArt, BuildArt, TradeArt, GuardianArt];

/** Short illustrated tutorial that advances by itself with the clock of the phase. */
export function Intro({ view, who, onRules }: { view: HostView; who: WhoFn; onRules: () => void }) {
  const left = useCountdown(view.remainingMs, view.phaseSeq, view.paused);
  const step = introStep(view.phaseMs, left, HOST.introSteps.length);
  const current = HOST.introSteps[step] ?? HOST.introSteps[0];
  const Art = ART[step] ?? IslesArt;
  const seats = view.seats.filter((s) => !s.removed);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-[0.6em]">
      <h2 className="text-[3em] font-black leading-none text-white">{HOST.title}</h2>
      <Paper
        key={step}
        className="vt-card flex min-h-0 w-full max-w-[72em] flex-1 flex-col items-center justify-center gap-[0.8em] overflow-hidden px-[2em] py-[0.8em] text-center"
      >
        <Art />
        <h3 className="text-[2.75em] font-black leading-tight">{current?.title}</h3>
        <p className="max-w-[34em] text-[1.75em] leading-snug">{current?.text}</p>
      </Paper>
      <div className="flex items-center gap-2" aria-hidden>
        {HOST.introSteps.map((s, i) => (
          <span
            key={s.title}
            className={cn("h-[0.7em] rounded-full", i === step ? "w-[2.5em]" : "w-[0.7em]")}
            style={{ background: i <= step ? SKY.peach : SKY.cream }}
          />
        ))}
      </div>
      <p className="text-[1.5em] font-black text-white">
        {view.paused
          ? HOST.pausedBanner
          : HOST.introReady(seats.filter((s) => s.ready).length, seats.length)}
      </p>
      <ul className="flex max-w-full flex-wrap items-center justify-center gap-[0.5em]">
        {seats.map((seat) => (
          <li key={seat.playerId} className="max-w-[24em]">
            <span
              className="flex items-center gap-2 rounded-full px-[0.8em] py-[0.15em] text-[1.25em]"
              style={
                seat.ready
                  ? { background: "#1f6b3a", color: SKY.cream }
                  : { background: SKY.cream, color: SKY.ink }
              }
            >
              <PlayerTag who={who(seat.playerId)} />
              {seat.ready && <Icon name="check" label={HOST.ready} />}
            </span>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onRules}
            className="flex items-center gap-1 rounded-full px-[0.8em] py-[0.3em] text-[1.25em] font-bold ring-2 focus-visible:outline-4 focus-visible:outline-amber-300"
            style={{ background: SKY.night, color: SKY.cream }}
          >
            <Icon name="question" /> {HOST.howToPlay}
          </button>
        </li>
      </ul>
    </div>
  );
}
