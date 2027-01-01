import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar } from "@party-games/ui";
import { frame } from "./art";
import { STRETCH_ENDS, progress } from "./host-logic";
import { PAPER, SPACE_COLORS, SpaceIcon } from "./look";
import type { HostView, SeatInfo } from "./types";

function prompt(view: HostView, seat: SeatInfo | undefined): string {
  if (!seat) return "";
  if (view.phase === "move") return "está escolhendo para onde ir";
  if (view.phase === "walk") return "está a caminho";
  // The stop card names the place.
  return view.phase === "decide" ? "está decidindo" : "chegou";
}

const FILLS = ["#dc8f98", "#5f8c52", "#cf8440", "#8a6a9c"];

/** The whole journey in one line: four stretches, the inns and everybody's dot. */
function MiniMap({ view, playerOf }: { view: HostView; playerOf: (id: string) => PublicPlayer | undefined }) {
  const ends = [0, ...STRETCH_ENDS];
  return (
    <div className="relative h-full w-[40em] shrink-0">
      {STRETCH_ENDS.map((end, i) => (
        <div
          key={end}
          className="absolute top-[2.9em] h-[0.9em] rounded-full"
          style={{ left: `${progress(ends[i] ?? 0) * 36 + 1}em`, width: `${(progress(end) - progress(ends[i] ?? 0)) * 36 - 0.2}em`, background: FILLS[i] }}
        />
      ))}
      {ends.map((end) => (
        <span key={end} className="absolute top-[2.15em] flex size-[2.4em] -translate-x-1/2 items-center justify-center rounded-full" style={{ left: `${progress(end) * 36 + 1}em`, background: PAPER }}>
          <SpaceIcon kind={end === 0 ? "village" : "inn"} className="text-[2em]" />
        </span>
      ))}
      {view.seats
        .filter((s) => !s.removed)
        .map((seat, i) => (
          <span
            key={seat.playerId}
            className="absolute size-[1.3em] -translate-x-1/2 rounded-full border-[0.2em] transition-[left] duration-700"
            style={{ left: `${progress(seat.position) * 36 + 1}em`, top: `${0.2 + (i % 2) * 0.9}em`, borderColor: PAPER, background: playerOf(seat.playerId)?.color ?? SPACE_COLORS.village }}
          />
        ))}
    </div>
  );
}

export function Header({ view, playerOf }: { view: HostView; playerOf: (id: string) => PublicPlayer | undefined }) {
  const seat = view.seats.find((s) => s.playerId === view.turnId);
  const player = seat && playerOf(seat.playerId);
  return (
    <header className="flex h-[5em] items-center justify-between gap-[2em] px-[2.6em]" style={{ ...frame("sign", "1.6em"), color: PAPER }}>
      <p className="flex min-w-0 items-center gap-[0.4em] text-[2.8em] leading-none">
        {player && <InlineAvatar player={player} />}
        <span className="max-w-[8em] shrink-0 truncate" style={{ color: "#ffd93b" }}>
          {player?.name ?? "..."}
        </span>
        <span className="truncate">{prompt(view, seat)}</span>
      </p>
      <MiniMap view={view} playerOf={playerOf} />
    </header>
  );
}
