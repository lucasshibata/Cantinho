"use client";

import { Icon, cn } from "@party-games/ui";
import { OBJECT_ART } from "./art";
import { TURN_CHOICES } from "./constants";
import { PlayerTag, type WhoFn } from "./host-players";
import { HOST } from "./host-texts";
import { Art, Paper, SKY } from "./look";
import { timeLabel } from "./texts";
import type { HostView } from "./types";

/** Before the match: which time was chosen, who is playing and who has to press "Começar". */
export function Setup({ view, who, onRules }: { view: HostView; who: WhoFn; onRules: () => void }) {
  const seats = view.seats.filter((s) => !s.removed);
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[1.6em]">
      <h2 className="text-[4em] font-black leading-none text-white">{HOST.title}</h2>
      <Paper className="flex flex-col items-center gap-[1em] px-[4em] py-[2.4em] text-center">
        <Art src={OBJECT_ART.clock} className="h-[7em] w-[7em]" />
        <h3 className="text-[2.75em] font-black leading-tight">{HOST.timeTitle}</h3>
        <ul className="flex gap-[0.8em]">
          {TURN_CHOICES.map((seconds) => {
            const selected = view.turnSeconds === seconds;
            return (
              <li
                key={String(seconds)}
                aria-current={selected ? "true" : undefined}
                className={cn(
                  "rounded-xl px-[0.8em] py-[0.35em] text-[2em] font-black leading-tight",
                  !selected && "opacity-60",
                )}
                style={
                  selected
                    ? { background: SKY.night, color: "#ffc93c" }
                    : { background: SKY.cream, color: SKY.ink }
                }
              >
                {timeLabel(seconds)}
              </li>
            );
          })}
        </ul>
        {/* Keeps its line when there is a limit, so the card does not jump. */}
        <p className="min-h-[1.4em] text-[1.6em] leading-snug">
          {view.turnSeconds === null && HOST.noLimitHint}
        </p>
      </Paper>
      <p className="text-[2em] font-black text-white">
        {view.leaderId === null ? HOST.pausedBanner : HOST.waitingStart(who(view.leaderId).name)}
      </p>
      <ul className="flex max-w-full flex-wrap items-center justify-center gap-[0.5em]">
        {seats.map((seat) => (
          <li key={seat.playerId} className="max-w-[24em]">
            <span
              className="flex items-center gap-2 rounded-full px-[0.8em] py-[0.15em] text-[1.4em]"
              style={{ background: SKY.cream, color: SKY.ink }}
            >
              <PlayerTag who={who(seat.playerId)} />
            </span>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={onRules}
            className="flex items-center gap-1 rounded-full px-[0.8em] py-[0.3em] text-[1.4em] font-bold ring-2 focus-visible:outline-4 focus-visible:outline-amber-300"
            style={{ background: SKY.night, color: SKY.cream }}
          >
            <Icon name="question" /> {HOST.howToPlay}
          </button>
        </li>
      </ul>
    </div>
  );
}
