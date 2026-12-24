"use client";

import { Icon } from "@party-games/ui";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Hint } from "./controller-ui";

/** "Pronto" of intro, fair and planning. */
export function ReadyFooter({ view, sender }: PhaseProps) {
  const mine = view.mine;
  if (!mine) return null;
  const active = view.seats.filter((s) => !s.removed);
  return (
    <div className="flex flex-col gap-1">
      <Hint className="text-xs! text-white/85">
        {T.readyCount(active.filter((s) => s.ready).length, active.length)}
      </Hint>
      <Action
        tone={mine.ready ? "good" : "main"}
        disabled={sender.locked || (!mine.ready && !mine.canReady)}
        onClick={() => sender.send({ type: "ready", value: !mine.ready })}
      >
        {mine.ready && <Icon name="check" />} {mine.ready ? T.readyDone : T.ready}
      </Action>
    </div>
  );
}
