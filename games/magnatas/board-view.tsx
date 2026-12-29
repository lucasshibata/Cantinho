"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { ART, groundArt, panelFrame, spaceArt, spaceFrame } from "./art";
import { isProperty, spaceOn, type Space } from "./board";
import { HOTEL } from "./constants";
import { Face, GONE_COLOR, playerOf } from "./host-common";
import { BOARD_ASPECT, BOARD_HEIGHT, CELL, CORNER, PAWN_HEIGHT, PAWN_SIZE, nameSize, pawnSpot, spaceRect, type Side } from "./host-logic";
import { Art, Token } from "./look";
import { money } from "./text";
import { PAPER, TABLE } from "./theme";
import type { PropertyInfo } from "./types";

/** Over the paper of a mortgaged street. */
const MORTGAGED_PAPER = "#b8b0a0e6";

/** Lines of the board. */
const LINE = "#1b3178";
const LINE_W = 0.15;
/** Thickness of the frames of the art, the same as the frame of the owner, which covers them. */
const FRAME_W = "0.6cqw";

const pct = (value: number): string => `${value}cqw`;

export interface Pawn {
  playerId: string;
  token: number;
  position: number;
}

/** `turn`: degrees that take the strip of the art, drawn at the top, to the center of the board. Where the color strip (facing the center), the room for the frame of the owner and the badge of the owner (outer edge) go. */
const LAYOUT: Readonly<Record<Exclude<Side, "corner">, { turn: number; box: string; strip: string; framed: string; badge: string; badgeRoom: string }>> = {
  left: { turn: 90, box: "flex-row-reverse", strip: "h-full w-[3.8cqw]", framed: "py-[0.6cqw] pr-[0.6cqw]", badge: "-left-[1.4cqw] -top-[0.3cqw]", badgeRoom: "pl-[0.6cqw]" },
  right: { turn: -90, box: "flex-row", strip: "h-full w-[3.8cqw]", framed: "py-[0.6cqw] pl-[0.6cqw]", badge: "-right-[1.4cqw] -top-[0.3cqw]", badgeRoom: "pr-[0.6cqw]" },
  top: { turn: 180, box: "flex-col-reverse", strip: "h-[3.8cqw] w-full", framed: "px-[0.6cqw] pb-[0.6cqw]", badge: "-top-[1.4cqw] left-1/2 -translate-x-1/2", badgeRoom: "pt-[1.6cqw]" },
  bottom: { turn: 0, box: "flex-col", strip: "h-[3.8cqw] w-full", framed: "px-[0.6cqw] pt-[0.6cqw]", badge: "-bottom-[1.4cqw] left-1/2 -translate-x-1/2", badgeRoom: "pb-[1.6cqw]" },
};

/** A flat line around a drawing. */
const outline = (color: string, width: number): string =>
  [`${width}cqw 0`, `-${width}cqw 0`, `0 ${width}cqw`, `0 -${width}cqw`].map((at) => `drop-shadow(${at} 0 ${color})`).join(" ");
/** Keeps the drawing from melting into the color of the group. */
const HALO = outline("#fff", 0.12);

/** Size of each house by how many there are: they fill the strip, to be seen from the sofa. */
const HOUSE_SIZE = ["", "size-[3cqw]", "size-[2.5cqw]", "size-[1.7cqw]", "size-[1.55cqw]"] as const;

function Buildings({ level }: { level: number }) {
  if (level >= HOTEL) return <Art src={ART.hotel} label="Hotel" className="size-[3.1cqw]" style={{ filter: HALO }} />;
  const size = HOUSE_SIZE[level];
  return Array.from({ length: level }, (_, i) => <Art key={i} src={ART.house} label="Casa" className={size} style={{ filter: HALO }} />);
}

/** The art under a space. Seen from above, a street is one picture turned to each side. */
function Ground({ space, mortgaged, turn }: { space: Space; mortgaged: boolean; turn: number }) {
  const src = groundArt(space);
  const frame = spaceFrame(space, mortgaged, FRAME_W);
  if (frame) return <div className="absolute inset-0" style={frame} />;
  if (!src) return null;
  const width = space.kind === "lot" ? CELL : CORNER;
  return (
    <Art
      src={src}
      className="absolute left-1/2 top-1/2 max-w-none object-fill"
      style={{ width: pct(width - 2 * LINE_W), height: pct(CORNER - 2 * LINE_W), transform: `translate(-50%, -50%) rotate(${turn}deg)` }}
    />
  );
}

function Cell({
  position,
  space,
  info,
  owner,
  ownerPlayer,
  highlighted,
}: {
  position: number;
  space: Space;
  info: PropertyInfo | undefined;
  owner: string | null;
  ownerPlayer: PublicPlayer | undefined;
  highlighted: boolean;
}) {
  const rect = spaceRect(position);
  const style: CSSProperties = { left: pct(rect.x), top: pct(rect.y), width: pct(rect.w), height: pct(rect.h), borderColor: LINE, background: PAPER };
  const layout = rect.side === "corner" ? null : LAYOUT[rect.side];
  const sideways = rect.side === "left" || rect.side === "right";
  const mortgaged = info?.mortgaged ?? false;
  // In a lot the seal takes the place of the houses.
  const art = mortgaged && space.kind !== "lot" ? ART.mortgage : spaceArt(space);
  const lot = space.kind === "lot";
  // With a price there are too many lines for the short height of the sides: the icon goes beside them.
  const beside = sideways && !owner && (space.kind === "tax" || (isProperty(space) && !lot));
  const most = nameSize(space.name, owner !== null || !lot, sideways && !lot && !beside);
  // Four lines have to fit: beside an icon, or with the word "Hipoteca".
  const letters = beside ? Math.min(1.2, most) : mortgaged && lot && !sideways ? Math.min(1.12, most) : most;
  if (rect.side === "corner") {
    // The drawings have an empty plate for the name at the bottom; the one of "Início" is lower.
    return (
      <div className="absolute border-[0.15cqw] text-ink" style={style}>
        <Ground space={space} mortgaged={false} turn={0} />
        <div
          className={cn("absolute inset-x-[0.2cqw] bottom-[0.2cqw] flex items-center justify-center text-center leading-[0.95]", space.kind === "start" ? "h-[2.4cqw]" : "h-[2.8cqw]")}
          style={{ fontSize: pct(space.name.length > 12 ? 1.4 : 1.75) }}
        >
          {space.name}
        </div>
        {highlighted && <Highlight />}
      </div>
    );
  }
  return (
    <div className="absolute border-[0.15cqw] text-ink" style={style}>
      <Ground space={space} mortgaged={mortgaged} turn={layout?.turn ?? 0} />
      <div className={cn("relative flex size-full overflow-hidden", layout?.box)}>
        {layout && isProperty(space) && space.kind === "lot" && (
          <div className={cn("shrink-0", layout.strip, owner && layout.framed)}>
            {/* Four houses go in two rows of two. */}
            <div className={cn("mx-auto flex size-full flex-wrap content-center items-center justify-center", info?.level === 4 && "max-w-[3.15cqw]")}>
              {mortgaged ? <Art src={ART.mortgage} className="size-[2.9cqw]" /> : <Buildings level={info?.level ?? 0} />}
            </div>
          </div>
        )}
        <div
          style={{ background: mortgaged && lot ? MORTGAGED_PAPER : undefined }}
          className={cn(
            "flex min-h-0 min-w-0 flex-1 items-center justify-center gap-[0.2cqw] text-center leading-[0.95]",
            // Room for the badge of the owner.
            owner && layout?.badgeRoom,
            owner && !sideways && "px-[0.5cqw]",
            (!sideways || !lot) && !beside && "flex-col",
            // On the sides the badge is in the upper corner: the name of a street goes below it.
            owner && sideways && (lot ? "items-end pb-[0.8cqw]" : "px-[0.6cqw] py-[0.6cqw]"),
            !owner && (lot ? "px-[0.2cqw]" : "p-[0.6cqw]"),
          )}
        >
          {art && (
            <Art
              src={art}
              // Gives room to a name of two lines.
              style={beside ? undefined : { flexShrink: 1, minHeight: 0 }}
              className={beside ? "size-[3cqw]" : sideways ? "h-[3.4cqw] w-[6cqw]" : owner ? "h-[3cqw] w-[5cqw]" : "h-[3.6cqw] w-[4.8cqw]"}
            />
          )}
          <span className={cn("flex min-w-0 max-w-full flex-col items-center gap-[0.2cqw]", art && !beside && "shrink-0")}>
            <span style={{ fontSize: pct(letters) }}>{space.name}</span>
            {isProperty(space) && !owner && <span className="text-[1.3cqw] leading-none text-ink/70">{money(space.price)}</span>}
            {/* Elsewhere there is no room for the word: the seal is big and the paper gray. */}
            {mortgaged && !sideways && space.kind === "lot" && <span className="-mt-[0.1cqw] bg-[#b91c1c] px-[0.4cqw] text-[1.05cqw] leading-none text-white">Hipoteca</span>}
            {space.kind === "tax" && <span className="text-[1.4cqw] leading-none">{money(space.amount)}</span>}
          </span>
        </div>
      </div>
      {owner && (
        <>
          {/* A dark line on the inside keeps the frame apart from a strip of the same color. */}
          <div className="pointer-events-none absolute inset-0 border-[0.45cqw]" style={{ borderColor: owner }}>
            <div className="size-full border-[0.15cqw]" style={{ borderColor: LINE }} />
          </div>
          {/* The face says who it is even when two colors look alike. Hangs out of the board, off the names. */}
          <span
            className={cn("absolute z-[15] grid size-[3.2cqw] place-items-center rounded-full border-[0.2cqw]", layout?.badge)}
            style={{ background: owner, borderColor: LINE }}
          >
            <span className="text-[1.8cqw] leading-none">
              <Face player={ownerPlayer} />
            </span>
          </span>
        </>
      )}
      {highlighted && <Highlight />}
    </div>
  );
}

const Highlight = () => <div className="pointer-events-none absolute -inset-[0.3cqw] z-10 border-[0.5cqw] border-pop-yellow" />;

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
    const turn = pawn.playerId === turnId;
    return (
      <span
        key={pawn.playerId}
        className="absolute"
        style={{
          left: pct(spot.x),
          top: pct(spot.y + PAWN_SIZE / 2 - PAWN_HEIGHT),
          translate: "-50% 0",
          // The ones in front cover the ones behind; whoever plays is always whole.
          zIndex: turn ? 39 : 20 + Math.floor(here.indexOf(pawn) / 2),
          filter: outline(turn ? "#ffd60a" : "#0b0618", turn ? 0.2 : 0.1),
          transition: `left ${ms}ms linear, top ${ms}ms linear`,
        }}
        role="img"
        aria-label={player?.name ?? "Jogador"}
      >
        <Token token={pawn.token} color={player?.color ?? GONE_COLOR} className="block" style={{ height: pct(PAWN_HEIGHT) }} />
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
          className="absolute text-white"
          style={{ left: pct(CORNER), top: pct(CORNER), width: pct(100 - 2 * CORNER), height: pct(BOARD_HEIGHT - 2 * CORNER), background: TABLE }}
        >
          {/* The pawns stand on the wooden rim. */}
          <div className="absolute inset-0" style={{ ...panelFrame("4cqw", "0px"), borderRadius: 0 }} />
          <div className="absolute inset-0 overflow-hidden">{children}</div>
        </div>
        {layout.map((id, position) => {
          const space = spaceOn(layout, position);
          const info = properties.find((p) => p.id === id);
          const owner = info?.ownerId ? (playerOf(players, info.ownerId)?.color ?? GONE_COLOR) : null;
          return <Cell key={id} position={position} space={space} info={info} owner={owner} ownerPlayer={playerOf(players, info?.ownerId)} highlighted={position === turnSpace} />;
        })}
        <Pawns pawns={pawns} players={players} turnId={turnId} walkingId={walkingId} stepMs={stepMs} />
      </div>
    </div>
  );
}
