import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import { PATH } from "./config";
import { ART, frame } from "./art";
import { Backdrop } from "./host-backdrop";
import { MAP_H, NODE_R, WIDE_R, WORLD_W, cameraX, isWide, nodeX, nodeY, placeCount, spotAt, type Spot } from "./host-logic";
import { INK, PAPER, Picture, SPACE_COLORS, SpaceIcon, TravelerPiece } from "./look";
import { placeName } from "./text";
import type { HostView, SeatInfo } from "./types";
import type { Walking } from "./use-walk";

function Node({ position }: { position: number }) {
  const space = PATH[position];
  if (!space) return null;
  const wide = isWide(position);
  const r = wide ? WIDE_R : NODE_R;
  const x = nodeX(position);
  const y = nodeY(position);
  return (
    <>
      <div
        className="absolute grid place-items-center rounded-full border-solid"
        style={{
          left: `${x - r}em`,
          top: `${y - r}em`,
          width: `${2 * r}em`,
          height: `${2 * r}em`,
          borderWidth: wide ? "0.55em" : "0.4em",
          borderColor: SPACE_COLORS[space.kind],
          background: PAPER,
        }}
      >
        <SpaceIcon kind={space.kind} className={wide ? "text-[6em]" : "text-[3.7em]"} />
      </div>
      <div className="absolute flex justify-center text-center" style={{ left: `${x - (wide ? 4.5 : 3.2)}em`, top: `${y + r + 0.2}em`, width: `${wide ? 9 : 6.4}em` }}>
        <span className={cn("text-[1.35em]", wide ? "px-[0.9em] py-[0.35em] leading-none" : "rounded-[0.4em] px-[0.25em] leading-[1.05]")} style={wide ? { ...frame("label", "0.9em"), color: INK } : { background: "rgb(244 234 213 / 0.85)", color: INK }}>
          {placeName(position)}
        </span>
      </div>
    </>
  );
}

/** Empty place: a stone ring on the ground, above the stop. */
function Ring({ spot }: { spot: Spot }) {
  return (
    <Picture src={ART.ring} className="absolute" style={{ left: `${spot.x - spot.w / 2}em`, top: `${spot.y - 1.35}em`, width: `${spot.w}em`, height: "1.6em" }} />
  );
}

function Piece({ spot, player, isTurn, step }: { spot: Spot; player: PublicPlayer | undefined; isTurn: boolean; step: number | undefined }) {
  const color = player?.color ?? "#7d8590";
  return (
    <div
      className={cn("absolute transition-all duration-200 ease-linear", isTurn && "z-10")}
      style={{ left: `${spot.x - spot.w / 2}em`, top: `${spot.y - spot.h}em`, width: `${spot.w}em`, height: `${spot.h}em` }}
    >
      <div className="size-full" style={step !== undefined || isTurn ? { animation: `and-hop ${step !== undefined ? 0.25 : 1.2}s ease-in-out infinite` } : undefined}>
        <TravelerPiece color={color} step={step} className={cn("size-full", player && !player.connected && "opacity-50")} />
        {player && (
          <span className="absolute left-1/2 top-[-1.15em] flex -translate-x-1/2 rounded-full text-[1.5em]" style={{ outline: isTurn ? `0.18em solid ${INK}` : undefined }}>
            <InlineAvatar player={player} />
          </span>
        )}
      </div>
    </div>
  );
}

interface MapProps {
  view: HostView;
  walking: Walking | null;
  playerOf: (id: string) => PublicPlayer | undefined;
}

/** The scrolling road: the camera glides to who is on turn. */
export function TripMap({ view, walking, playerOf }: MapProps) {
  const seats = view.seats.filter((s) => !s.removed);
  const turn = seats.find((s) => s.playerId === view.turnId);
  // While walking the camera waits at the start, so the destination is already on screen.
  const focus = view.walk?.from ?? turn?.position ?? Math.min(...seats.map((s) => s.position), 0);
  const left = cameraX(focus);
  const spot = (seat: SeatInfo) =>
    walking?.playerId === seat.playerId && walking.position !== seat.position
      ? spotAt(walking.position, 0, false, 1)
      : spotAt(seat.position, seat.slot, view.doubles, view.seats.length);
  const taken = (position: number, slot: number) =>
    seats.some((s) => s.position === position && s.slot === slot && walking?.playerId !== s.playerId);

  return (
    <div className="relative overflow-hidden rounded-[1.2em] ring-[0.3em]" style={{ height: `${MAP_H}em`, ["--tw-ring-color" as string]: INK }}>
      <div className="absolute left-0 top-0 h-full transition-transform duration-[900ms] ease-in-out" style={{ width: `${WORLD_W}em`, transform: `translateX(${-left}em)` }}>
        <Backdrop />
        {PATH.map((_, position) => (
          <Node key={position} position={position} />
        ))}
        {PATH.flatMap((_, position) =>
          Array.from({ length: placeCount(position, view.doubles, view.seats.length) }, (_, slot) =>
            taken(position, slot) ? null : <Ring key={`${position}-${slot}`} spot={spotAt(position, slot, view.doubles, view.seats.length)} />,
          ),
        )}
        {seats.map((seat) => (
          <Piece
            key={seat.playerId}
            spot={spot(seat)}
            player={playerOf(seat.playerId)}
            isTurn={seat.playerId === view.turnId}
            step={walking?.playerId === seat.playerId ? walking.step : undefined}
          />
        ))}
      </div>
    </div>
  );
}
