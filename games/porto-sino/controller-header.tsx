"use client";

import { Icon, cn } from "@party-games/ui";
import { statusText } from "./controller-logic";
import { useCountdown } from "./turn-clock";
import type { PlayerView } from "./types";

const SQUARE = "grid size-11 shrink-0 place-items-center rounded-xl bg-ink-3 text-2xl";

export function Header({
  view,
  meId,
  onHelp,
  onMenu,
}: {
  view: PlayerView;
  meId: string;
  onHelp: () => void;
  /** Leader only. */
  onMenu: (() => void) | null;
}) {
  const left = useCountdown(view.clock?.remainingMs ?? null, view.clock?.seq ?? "none", view.paused !== null);
  const seconds = left === null ? null : Math.ceil(left / 1000);
  return (
    <header className="flex shrink-0 items-center gap-1.5">
      <p className="min-w-0 flex-1 truncate text-xl leading-tight" aria-live="polite">
        {statusText(view, meId)}
      </p>
      {seconds !== null && (
        <span className={cn("shrink-0 text-2xl tabular-nums", seconds <= 5 ? "text-rose-400" : "text-pop-yellow")}>
          <Icon name="timer" label="Tempo" /> {seconds}
        </span>
      )}
      <button type="button" aria-label="Como jogar" onClick={onHelp} className={SQUARE}>
        <Icon name="question" />
      </button>
      {onMenu && (
        <button type="button" aria-label="Menu do líder" onClick={onMenu} className={SQUARE}>
          <Icon name="crown" />
        </button>
      )}
    </header>
  );
}
