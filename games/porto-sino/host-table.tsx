"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { Center } from "./host-center";
import { CENTER_BOX, SIDE_W, STAGE, arrowHead, linkBetween, seatSpots, type Spot } from "./host-layout";
import { Seat, type SeatRole } from "./host-seat";
import { Guide, History } from "./host-side";
import { HARBOR } from "./look";
import type { NameOf } from "./text";
import type { HostView } from "./types";

const ARROW = "#fb3a5d";

/** Arrow from the actor to the target. */
function Link({ from, to }: { from: Spot; to: Spot }) {
  const link = linkBetween(from, to);
  const head = arrowHead(link.from, link.to, 1.8);
  return (
    <svg
      aria-hidden
      className="pointer-events-none absolute left-0 top-0"
      viewBox={`0 0 ${STAGE.w} ${STAGE.h}`}
      style={{ width: `${STAGE.w}em`, height: `${STAGE.h}em` }}
    >
      <line
        className="cv-march"
        x1={link.from.x}
        y1={link.from.y}
        x2={link.to.x}
        y2={link.to.y}
        stroke={ARROW}
        strokeWidth={0.7}
        strokeDasharray="1.6 0.8"
      />
      <polygon points={head.map((p) => `${p.x},${p.y}`).join(" ")} fill={ARROW} />
    </svg>
  );
}

function roleOf(view: HostView, playerId: string): SeatRole {
  const { action, phase } = view;
  if (!action || phase === "turn") return null;
  if (action.block?.byId === playerId) return "blocker";
  if (action.actorId === playerId) return "actor";
  return action.targetId === playerId ? "target" : null;
}

export function Table({ view, byId, nameOf }: { view: HostView; byId: ReadonlyMap<string, PublicPlayer>; nameOf: NameOf }) {
  const spots = seatSpots(view.seats.length);
  const spotOf = (id: string) => spots[view.seats.findIndex((s) => s.playerId === id)];
  const { action } = view;
  const from = action ? spotOf(action.actorId) : undefined;
  const to = action?.targetId ? spotOf(action.targetId) : undefined;
  const dimmed = view.phase === "reveal";
  const chooser = view.phase === "lose" ? view.loss?.playerId : view.phase === "exchange" ? action?.actorId : undefined;
  return (
    <>
      <div className="absolute inset-y-0 left-0" style={{ width: `${SIDE_W}em` }}>
        <History view={view} nameOf={nameOf} />
      </div>
      <div className="absolute inset-y-0 right-0" style={{ width: `${SIDE_W}em` }}>
        <Guide />
      </div>
      <div className="absolute inset-y-0" style={{ left: `${SIDE_W}em`, width: `${STAGE.w}em` }}>
        {/* The table of the dock. */}
        <div
          aria-hidden
          className="absolute inset-x-[6em] inset-y-[4em] rounded-[50%]"
          style={{ background: HARBOR.wood, border: `0.8em solid ${HARBOR.rope}` }}
        />
        {view.phase !== "turn" && from && to && <Link from={from} to={to} />}
        {view.seats.map((seat, i) => {
          const spot = spots[i];
          if (!spot) return null;
          return (
            <div
              key={seat.playerId}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${spot.x}em`, top: `${spot.y}em` }}
            >
              <Seat
                seat={seat}
                player={byId.get(seat.playerId)}
                role={roleOf(view, seat.playerId)}
                choosing={chooser === seat.playerId}
              />
            </div>
          );
        })}
        {/* Over the whole arena (the stage has no stacking context): only the center stays lit. */}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 z-10 rounded-[2em] bg-ink transition-opacity duration-500",
            !dimmed ? "opacity-0" : view.reveal?.honest === null ? "opacity-75" : "opacity-40",
          )}
          style={{ left: `-${SIDE_W}em`, right: `-${SIDE_W}em` }}
        />
        <div
          className="absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2"
          style={{ width: `${CENTER_BOX.w}em`, height: `${CENTER_BOX.h}em` }}
        >
          <Center view={view} nameOf={nameOf} />
        </div>
      </div>
    </>
  );
}
