import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar } from "@party-games/ui";
import { frame } from "./art";
import { PATH } from "./config";
import { Choices } from "./host-card-parts";
import { StopEffect } from "./host-effects";
import { OutcomeDetails } from "./host-outcome";
import { INK, SpaceIcon, SpaceScene } from "./look";
import { SPACE_HINTS, placeName } from "./text";
import type { HostView } from "./types";

/** The stop of who is on turn: what is being decided, or what happened. Covers the map. */
export function StopCard({ view, playerOf }: { view: HostView; playerOf: (id: string) => PublicPlayer | undefined }) {
  const outcome = view.phase === "show" ? view.outcome : null;
  const decision = view.phase === "decide" ? view.decision : null;
  if (!outcome && !decision) return null;
  const seat = view.seats.find((s) => s.playerId === (outcome?.playerId ?? view.turnId));
  const position = outcome?.position ?? seat?.position ?? 0;
  const kind = outcome?.kind ?? PATH[position]?.kind ?? "village";
  const player = seat && playerOf(seat.playerId);

  return (
    <section
      // The same card from the choice to the result: it slides in only once per stop.
      key={`${seat?.playerId}-${position}`}
      className="absolute inset-x-[5em] inset-y-[0.5em] z-20 flex gap-[2em] px-[3em] py-[2.4em]"
      style={{ ...frame("gold", "4em"), color: INK, animation: "and-slide 0.35s ease-out both" }}
      role="status"
    >
      <div className="flex w-[36em] shrink-0 flex-col justify-between">
        <h2 className="flex items-center gap-[0.35em] text-[3em] leading-none">
          <SpaceIcon kind={kind} className="text-[1.3em]" />
          <span className="truncate">{placeName(position)}</span>
        </h2>
        <div className="relative overflow-hidden rounded-[1em] border-[0.25em]" style={{ borderColor: INK }}>
          <SpaceScene kind={kind} className="block h-[22em] w-full" />
          {outcome && <StopEffect kind={kind} />}
        </div>
        <p className="flex items-center gap-[0.35em] text-[2.2em] leading-none">
          {player && <InlineAvatar player={player} />}
          <span className="truncate">{player?.name ?? "Jogador"}</span>
        </p>
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-[1em]">
        {outcome ? (
          <OutcomeDetails outcome={outcome} seat={seat} />
        ) : (
          decision && (
            <>
              <p className="text-[2.4em] leading-tight">{SPACE_HINTS[kind]}</p>
              <Choices decision={decision} />
            </>
          )
        )}
      </div>
    </section>
  );
}
