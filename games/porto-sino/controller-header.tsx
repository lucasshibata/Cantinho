"use client";

import { Icon, cn } from "@party-games/ui";
import { ART, frame } from "./art";
import { statusText } from "./controller-logic";
import { Glyph } from "./look";
import { useCountdown } from "./turn-clock";
import type { PlayerView } from "./types";

const SQUARE = "grid size-11 shrink-0 place-items-center text-2xl";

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
          <Glyph src={ART.hourglass} label="Tempo" /> {seconds}
        </span>
      )}
      <button type="button" aria-label="Como jogar" onClick={onHelp} className={SQUARE} style={frame("dark", "12px")}>
        <Icon name="question" />
      </button>
      {onMenu && (
        <button type="button" aria-label="Menu do líder" onClick={onMenu} className={SQUARE} style={frame("dark", "12px")}>
          <Glyph src={ART.crown} />
        </button>
      )}
    </header>
  );
}
