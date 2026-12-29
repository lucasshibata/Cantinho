"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { isProperty, spaceOn, type Space } from "./board";
import { HOTEL } from "./constants";
import { Face, GONE_COLOR, playerOf } from "./host-common";
import { BOARD_ASPECT, BOARD_HEIGHT, CORNER_H, CORNER_W, PAWN_SIZE, pawnSpot, spaceRect, type Side } from "./host-logic";
import { money } from "./text";
import { PAPER, TABLE, propertyColor, spaceIcon } from "./theme";
import type { PropertyInfo } from "./types";

const pct = (value: number): string => `${value}cqw`;

export interface Pawn {
  playerId: string;
  position: number;
}

/** Where the color strip (facing the center) and the owner band (outer edge) go. */
const LAYOUT: Readonly<Record<Exclude<Side, "corner">, { box: string; strip: string; houses: string }>> = {
  left: { box: "flex-row-reverse", strip: "h-full w-[1.8cqw]", houses: "flex-col" },
  right: { box: "flex-row", strip: "h-full w-[1.8cqw]", houses: "flex-col" },
  top: { box: "flex-col-reverse", strip: "h-[1.8cqw] w-full", houses: "flex-row" },
  bottom: { box: "flex-col", strip: "h-[1.8cqw] w-full", houses: "flex-row" },
};

function Buildings({ level }: { level: number }) {
  if (level >= HOTEL) {
    // Black: red would vanish on the red group.
    return (
      <span className="grid size-[1.7cqw] place-items-center border-[0.15cqw] border-white bg-ink text-[1.3cqw] leading-none text-white">
        H
      </span>
    );
  }
  return Array.from({ length: level }, (_, i) => (
    <span key={i} className="size-[1.05cqw] border-[0.15cqw] border-white bg-[#15803d]" />
  ));
}

function Cell({
  position,
  space,
  info,
  owner,
  highlighted,
}: {
  position: number;
  space: Space;
  info: PropertyInfo | undefined;
  owner: string | null;
  highlighted: boolean;
}) {
  const rect = spaceRect(position);
  const style: CSSProperties = { left: pct(rect.x), top: pct(rect.y), width: pct(rect.w), height: pct(rect.h), background: PAPER };
  const icon = spaceIcon(space);
  const layout = rect.side === "corner" ? null : LAYOUT[rect.side];
  const sideways = rect.side === "left" || rect.side === "right";
  return (
    <div className="absolute border-[0.15cqw] border-ink text-ink" style={style}>
      <div className={cn("flex size-full overflow-hidden", layout?.box ?? "flex-col")}>
        {layout && isProperty(space) && space.kind === "lot" && (
          <div className={cn("flex shrink-0 items-center justify-center gap-[0.2cqw]", layout.strip, layout.houses)} style={{ background: propertyColor(space) }}>
            <Buildings level={info?.level ?? 0} />
          </div>
        )}
        <div
          className={cn(
            "flex min-h-0 min-w-0 flex-1 items-center justify-center gap-[0.2cqw] px-[0.3cqw] text-center leading-[0.95]",
            !sideways && "flex-col",
            // The pawns stand on the upper part of a corner.
            rect.side === "corner" && "justify-end pb-[0.4cqw]",
          )}
        >
          {icon && (
            <Icon
              name={icon}
              className={cn(rect.side === "corner" ? "text-[3.6cqw]" : sideways ? "text-[2.2cqw]" : "text-[2.4cqw]")}
            />
          )}
          <span className="flex min-w-0 flex-col items-center gap-[0.2cqw]">
            <span className={rect.side === "corner" ? "text-[1.7cqw]" : "text-[1.4cqw]"}>{space.name}</span>
            {isProperty(space) && !owner && <span className="text-[1.4cqw] leading-none text-ink/70">{money(space.price)}</span>}
            {space.kind === "tax" && <span className="text-[1.4cqw] leading-none">{money(space.amount)}</span>}
          </span>
        </div>
        {owner && (
          <div className={cn("shrink-0", sideways ? "h-full w-[1.2cqw]" : "h-[1.2cqw] w-full")} style={{ background: owner }} />
        )}
      </div>
      {owner && <div className="pointer-events-none absolute inset-0 border-[0.35cqw]" style={{ borderColor: owner }} />}
      {info?.mortgaged && (
        <div className="absolute inset-0 grid place-items-center bg-ink/60">
          <span className="-rotate-12 rounded-[0.4cqw] bg-white px-[0.3cqw] text-[1.5cqw] leading-none text-[#b91c1c]">Hipoteca</span>
        </div>
      )}
      {highlighted && <div className="pointer-events-none absolute -inset-[0.3cqw] z-10 border-[0.5cqw] border-pop-yellow" />}
    </div>
  );
}

function Pawns({
  pawns,
  players,
  turnId,
  walkingId,
  stepMs,
}: {
  pawns: readonly Pawn[];
  players: readonly PublicPlayer[];
  turnId: string | null;
  walkingId: string | null;
  stepMs: number;
}) {
  // The order in the page never changes, so the CSS transitions are not restarted.
  return pawns.map((pawn) => {
    const here = pawns.filter((p) => p.position === pawn.position);
    const spot = pawnSpot(pawn.position, here.indexOf(pawn), here.length);
    const player = playerOf(players, pawn.playerId);
    const ms = pawn.playerId === walkingId ? stepMs : 300;
    const top = pawn.playerId === turnId;
    return (
      <span
        key={pawn.playerId}
        className={cn("absolute grid place-items-center rounded-full ring-[0.2cqw]", top ? "z-30 ring-pop-yellow" : "z-20 ring-ink")}
        style={{
          left: pct(spot.x - PAWN_SIZE / 2),
          top: pct(spot.y - PAWN_SIZE / 2),
          width: pct(PAWN_SIZE),
          height: pct(PAWN_SIZE),
          background: player?.color ?? GONE_COLOR,
          transition: `left ${ms}ms linear, top ${ms}ms linear`,
        }}
        role="img"
        aria-label={player?.name ?? "Jogador"}
      >
        <span className="text-[1.7cqw] leading-none">
          <Face player={player} />
        </span>
      </span>
    );
  });
}

export interface BoardProps {
  /** Space id at each position. */
  layout: readonly number[];
  properties: readonly PropertyInfo[];
  /** Only who is still playing. */
  pawns: readonly Pawn[];
  players: readonly PublicPlayer[];
  turnId?: string | null;
  walkingId?: string | null;
  stepMs?: number;
  /** Drawn in the middle of the board. */
  children?: ReactNode;
}

/** The 40 spaces. Fills the width of its parent; every measure follows it (cqw). */
export function Board({ layout, properties, pawns, players, turnId = null, walkingId = null, stepMs = 0, children }: BoardProps) {
  const turnSpace = pawns.find((p) => p.playerId === turnId)?.position;
  return (
    <div className="w-full [container-type:inline-size]" style={{ aspectRatio: BOARD_ASPECT }}>
      <div className="relative size-full">
        <div
          className="absolute flex flex-col items-center justify-center overflow-hidden text-white"
          style={{ left: pct(CORNER_W), top: pct(CORNER_H), width: pct(100 - 2 * CORNER_W), height: pct(BOARD_HEIGHT - 2 * CORNER_H), background: TABLE }}
        >
          {children}
        </div>
        {layout.map((id, position) => {
          const space = spaceOn(layout, position);
          const info = properties.find((p) => p.id === id);
          const owner = info?.ownerId ? (playerOf(players, info.ownerId)?.color ?? GONE_COLOR) : null;
          return <Cell key={id} position={position} space={space} info={info} owner={owner} highlighted={position === turnSpace} />;
        })}
        <Pawns pawns={pawns} players={players} turnId={turnId} walkingId={walkingId} stepMs={stepMs} />
      </div>
    </div>
  );
}
