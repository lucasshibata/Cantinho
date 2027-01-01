import type { PublicPlayer } from "@party-games/protocol";
import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { VIEWS, VIEW_PARTS, travelerInfo } from "./config";
import { playOrder } from "./host-logic";
import { CoinIcon, INK, PAPER, PointIcon, SPACE_COLORS, SouvenirIcon, TravelerPortrait } from "./look";
import type { HostView, SeatInfo } from "./types";

/** Progress of the three paintings, one bar of segments each. */
export function PaintingBars({ seat }: { seat: SeatInfo }) {
  return (
    <span className="flex gap-[0.5em]">
      {VIEWS.map((view) => (
        <span key={view} className="flex gap-[0.12em]">
          {Array.from({ length: VIEW_PARTS[view] }, (_, i) => (
            <span
              key={i}
              className="h-[1.1em] w-[0.6em] rounded-[0.12em] border-[0.14em]"
              style={{ borderColor: SPACE_COLORS[view], background: i < seat.parts[view] ? SPACE_COLORS[view] : "transparent" }}
            />
          ))}
        </span>
      ))}
    </span>
  );
}

function Card({ seat, player, isTurn }: { seat: SeatInfo; player: PublicPlayer | undefined; isTurn: boolean }) {
  const traveler = travelerInfo(seat.travelerId ?? "");
  return (
    <li
      className={cn("relative flex min-w-0 max-w-[23em] flex-1 gap-[0.5em] rounded-[1.1em] border-[0.4em] p-[0.5em]", seat.removed && "opacity-50")}
      style={{ background: isTurn ? "#ffe58a" : PAPER, color: INK, borderColor: player?.color ?? SPACE_COLORS.village }}
    >
      <TravelerPortrait travelerId={seat.travelerId ?? ""} className="size-[5.2em] shrink-0 self-start" />
      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <p className="flex items-center gap-[0.25em] text-[2em] leading-none">
          {player && <InlineAvatar player={player} />}
          <span className="min-w-0 truncate">{player?.name ?? "Saiu"}</span>
          {player && !player.connected && <Icon name="plug" label="Sem conexão" className="shrink-0" />}
        </p>
        <p className="truncate text-[1.4em] leading-none">{seat.removed ? "Fora da viagem" : traveler?.role}</p>
        <p className="flex items-center gap-[0.9em] text-[2.1em] leading-none tabular-nums">
          <span className="flex items-center gap-[0.15em]">
            <PointIcon />
            {seat.points}
          </span>
          <span className="flex items-center gap-[0.15em]">
            <CoinIcon />
            {seat.coins}
          </span>
        </p>
      </div>
      <div className="absolute inset-x-[0.6em] bottom-[0.5em] flex items-center justify-between">
        <PaintingBars seat={seat} />
        <span className="flex items-center gap-[0.2em] text-[1.6em] leading-none">
          <SouvenirIcon itemId="woven-pouch" />
          {seat.itemIds.length}
        </span>
      </div>
    </li>
  );
}

/** Everybody, in the order they play. */
export function Players({ view, playerOf }: { view: HostView; playerOf: (id: string) => PublicPlayer | undefined }) {
  return (
    <ol className="flex h-[10.2em] justify-center gap-[0.6em] [&>li]:pb-[2.1em]">
      {playOrder(view.seats).map((seat) => (
        <Card key={seat.playerId} seat={seat} player={playerOf(seat.playerId)} isTurn={seat.playerId === view.turnId} />
      ))}
    </ol>
  );
}
