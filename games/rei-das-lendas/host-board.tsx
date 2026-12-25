"use client";
/**
 * The TV board: the Olimpo in the middle and the seats around it. Each player has a miniature
 * that stands at its home and walks to the plinth it holds (Olimpo, or the Santuário with 5+
 * seats). Positions in `host-layout.ts`; the board is a size container, so everything on it is
 * in `cqw`.
 */
import type { PublicPlayer } from "@party-games/protocol";
import { InlineAvatar, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { ART, BOARD_SPOTS, STAND_URL, poseOf } from "./art";
import { Deciding, EFFECTS_CSS, GainBehind, GainOver, HitEffect, Landing } from "./host-effects";
import { seatHomes, standOf, type Home } from "./host-layout";
import { SeatCards, SeatPlate } from "./host-seats";
import { CreaturePortrait } from "./monster-badge";
import type { HostView, Resolution, SeatView, SpotId } from "./types";

const LABEL: Record<SpotId, string> = { olimpo: "Olimpo", santuario: "Santuário" };
/** Below the feet, over the front of each plinth, in % of the board. */
const LABEL_DROP: Record<SpotId, number> = { olimpo: 7, santuario: 1 };

const CSS = `
.rdl-mini { transition: left 900ms cubic-bezier(.45,.05,.3,1), top 900ms cubic-bezier(.45,.05,.3,1), height 900ms ease-in-out; }
@keyframes rdl-hit { 0%, 100% { transform: translateX(0); } 20%, 60% { transform: translateX(-6%); } 40%, 80% { transform: translateX(6%); } }
.rdl-hit { animation: rdl-hit 0.5s ease-in-out 2; }
@media (prefers-reduced-motion: reduce) { .rdl-mini { transition: none; } .rdl-hit { animation: none; } }
`;

/** Marble stand, tinted with the color of the player: stays while the miniature is away. */
function HomeStand({ seat, home, color }: { seat: SeatView; home: Home; color: string }) {
  const kind = seat.removed ? "removed" : !seat.alive ? "out" : seat.isTurn ? "turn" : "normal";
  return (
    <div
      aria-hidden
      className="absolute -translate-x-1/2 -translate-y-[42%]"
      style={{ left: `${home.x}%`, top: `${home.y}%`, width: `${home.height * 0.46}cqw` }}
    >
      <img src={STAND_URL[kind]} alt="" draggable={false} className="block w-full" />
      {(kind === "normal" || kind === "turn") && (
        <span
          className="absolute left-[8%] top-[4%] h-[56%] w-[84%] rounded-[50%] mix-blend-multiply"
          style={{ backgroundColor: color }}
        />
      )}
    </div>
  );
}

function Miniature({
  seat,
  home,
  resolution,
  deciding,
}: {
  seat: SeatView;
  home: Home;
  resolution: Resolution | null;
  deciding: boolean;
}) {
  const out = !seat.alive || seat.removed;
  const spot = out ? null : seat.spot;
  const at = standOf(home, spot);
  const hit = resolution?.hits.find((h) => h.targetId === seat.playerId);
  const gains = resolution?.playerId === seat.playerId ? resolution : null;
  return (
    <div
      className="rdl-mini absolute -translate-x-1/2 -translate-y-full"
      style={{
        left: `${at.x}%`,
        top: `${at.y}%`,
        height: `${at.height}%`,
        aspectRatio: "1",
        zIndex: Math.round(at.y),
      }}
    >
      <div className={cn("relative size-full", hit && !hit.blocked && "rdl-hit")}>
        {gains && <GainBehind key={`behind-${gains.seq}`} resolution={gains} />}
        <div
          className={cn(
            "relative size-full transition-[filter,scale] duration-500",
            out && "brightness-75 grayscale-[60%]",
          )}
          // The art faces right: seats on the right look left, to the Olimpo.
          style={{ scale: home.left ? "1 1" : "-1 1" }}
        >
          <CreaturePortrait
            monsterIndex={seat.monsterIndex}
            pose={poseOf(seat, resolution)}
            className="size-full object-bottom"
          />
        </div>
        {out && (
          <img
            src={ART.tombstone}
            alt=""
            draggable={false}
            className={cn(
              "absolute bottom-[8%] w-[34%]",
              home.left ? "-left-[18%]" : "-right-[18%]",
            )}
          />
        )}
        {spot === "olimpo" && (
          <img
            src={ART.crown}
            alt=""
            draggable={false}
            className="animate-pop-in absolute -top-[9%] left-[36%] w-[28%] drop-shadow-md"
          />
        )}
        {spot && <Landing key={spot} />}
        {deciding && <Deciding />}
        {gains && <GainOver key={`over-${gains.seq}`} resolution={gains} />}
        {hit && <HitEffect key={`hit-${resolution?.seq}`} hit={hit} />}
      </div>
    </div>
  );
}

function SpotLabel({ spot, player }: { spot: SpotId; player: PublicPlayer | undefined }) {
  const pos = BOARD_SPOTS[spot];
  const big = spot === "olimpo";
  return (
    <div
      className={cn(
        "absolute flex -translate-x-1/2 items-center gap-[0.6cqw] whitespace-nowrap rounded-full bg-ink-2/90 px-[1cqw] py-[0.2cqw] font-black text-white ring-[0.2cqw]",
        big ? "text-[1.7cqw] ring-amber-300" : "text-[1.3cqw] ring-emerald-300",
      )}
      style={{
        left: `${pos.x}%`,
        top: `${pos.y + LABEL_DROP[spot]}%`,
        zIndex: Math.round(pos.y) + 1,
      }}
    >
      <span className={big ? "text-amber-300" : "text-emerald-300"}>{LABEL[spot]}</span>
      {player ? (
        <span className="inline-flex items-center gap-[0.4cqw]">
          <InlineAvatar player={player} />
          <span className="max-w-[14cqw] truncate">{player.name}</span>
        </span>
      ) : (
        <span className="text-white/85">vazio</span>
      )}
    </div>
  );
}

/** `children` (dice, banners) sit at the bottom center, over the stairs of the board. */
export function Board({
  view,
  byId,
  resolution,
  children,
}: {
  view: HostView;
  byId: Map<string, PublicPlayer>;
  /** The roll being shown, for the poses and the effects. */
  resolution: Resolution | null;
  children: ReactNode;
}) {
  const homes = seatHomes(view.seats.length);
  const spots: SpotId[] = view.spotCount === 2 ? ["olimpo", "santuario"] : ["olimpo"];
  return (
    <div
      className="relative shrink-0 overflow-hidden rounded-[1.5rem] shadow-xl ring-4 ring-ink-2/85 [container-type:size]"
      style={{ width: "min(100cqw, calc(100cqh * 16 / 9))", aspectRatio: "16 / 9" }}
    >
      <style>{CSS + EFFECTS_CSS}</style>
      <img src={ART.board} alt="" draggable={false} className="absolute inset-0 size-full" />
      {view.seats.map((seat, i) => {
        const home = homes[i];
        if (!home) return null;
        const player = byId.get(seat.playerId);
        return (
          <div key={seat.playerId} className="contents">
            <HomeStand seat={seat} home={home} color={player?.color ?? "#888"} />
            <Miniature
              seat={seat}
              home={home}
              resolution={resolution}
              deciding={
                view.pendingYield !== null &&
                view.pendingYield.askedIds.includes(seat.playerId) &&
                !view.pendingYield.answeredIds.includes(seat.playerId)
              }
            />
            <SeatPlate seat={seat} home={home} player={player} />
            <SeatCards seat={seat} home={home} />
          </div>
        );
      })}
      {spots.map((spot) => (
        <SpotLabel key={spot} spot={spot} player={byId.get(view.spots[spot] ?? "")} />
      ))}
      <div className="absolute bottom-[1.5%] left-1/2 z-[110] flex w-[54%] -translate-x-1/2 flex-col items-center gap-[0.8cqw]">
        {children}
      </div>
    </div>
  );
}
