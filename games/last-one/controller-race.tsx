import { cn } from "@party-games/ui";
import { ART } from "./art";
import { CardView } from "./card-view";
import { RACE_MS, RACE_PENALTY } from "./constants";
import { TurnClock } from "./turn-clock";
import type { Input, PlayerView } from "./types";

/** Rule of the 9: the pile takes the place of the hand, and the whole area is the button. */
export function RacePile({ view, sendInput }: { view: PlayerView; sendInput: (input: Input) => void }) {
  if (!view.race) return null;
  return (
    <button
      type="button"
      disabled={!view.canTap}
      onClick={() => sendInput({ type: "tap" })}
      className={cn(
        "flex min-h-0 flex-1 touch-manipulation select-none items-center justify-center gap-4 rounded-3xl p-2",
        view.canTap ? "bg-rose-600 ring-4 ring-white active:brightness-125" : "bg-ink-3",
      )}
    >
      <span className="relative block">
        <CardView card={null} width="min(24vw, calc((100dvh - 12rem) / 1.65), 9rem)" className={cn(view.canTap && "animate-pulse")} />
        {view.canTap && <img src={ART.hand} alt="" className="absolute left-1/2 top-[8%] h-3/5 -translate-x-1/2 animate-bounce" />}
      </span>
      <span className="flex w-40 flex-col gap-1 text-left leading-tight">
        <span className="text-3xl font-black">{view.canTap ? "Toque no monte!" : view.spectator ? "Regra do 9" : "Você tocou!"}</span>
        <span className="text-lg">
          {view.canTap ? `O último compra ${RACE_PENALTY}` : "Esperando os outros…"}
        </span>
        <TurnClock remainingMs={view.race.remainingMs} totalMs={RACE_MS} turnSeq={`race-${view.turnSeq}`} className="text-lg" />
      </span>
    </button>
  );
}
