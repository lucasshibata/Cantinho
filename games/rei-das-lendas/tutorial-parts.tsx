"use client";
/** Small pieces shared by the tutorial scenes. Sizes are in units of the screen they are in. */
import { Actor, cn } from "@party-games/ui";
import { ART, BOARD_SPOTS, creatureArtUrl, TOKEN_URL, type TokenKind } from "./art";
import { DieView } from "./die-view";
import type { Face } from "./types";

/** Order of `MONSTER_NAMES`: the creature each pretend player gets. */
export const CREATURE = { fenix: 0, hidra: 1, minotauro: 2, cerbero: 4 } as const;

/** The real die, without its 44px floor (the scene already sizes it in cqw). */
export function Die({
  face,
  size,
  marked = false,
  rolling = false,
}: {
  face: Face | null;
  /** Width in cqw of the screen it is in. */
  size: number;
  marked?: boolean;
  rolling?: boolean;
}) {
  return (
    <span className="block leading-none [&_[role=img]]:!min-h-0 [&_[role=img]]:!min-w-0">
      <DieView face={face} size={`${size}cqw`} marked={marked} rolling={rolling} />
    </span>
  );
}

export function Creature({
  index,
  size,
  flip = false,
  className,
}: {
  index: number;
  /** CSS length. */
  size: string;
  /** The art faces right; mirror it to look left. */
  flip?: boolean;
  className?: string;
}) {
  return (
    <img
      src={creatureArtUrl(index)}
      alt=""
      draggable={false}
      className={cn("block max-w-none select-none object-contain drop-shadow-lg transition-[filter] duration-500", className)}
      style={{ width: size, height: size, transform: flip ? "scaleX(-1)" : undefined }}
    />
  );
}

export function Coin({ kind, size = "1.4em" }: { kind: TokenKind; size?: string }) {
  return (
    <img
      src={TOKEN_URL[kind]}
      alt=""
      draggable={false}
      className="inline-block max-w-none shrink-0"
      style={{ width: size, height: size }}
    />
  );
}

/** Where a creature stands on the Olimpo plinth of the board (center of its picture, in %). */
export const OLIMPO = {
  x: BOARD_SPOTS.olimpo.x,
  y: BOARD_SPOTS.olimpo.y - BOARD_SPOTS.olimpo.height / 2,
  size: `${BOARD_SPOTS.olimpo.height}cqh`,
};

/** The board art (16:9, the same shape as the stage), with the crown over the Olimpo. */
export function Board({ crown }: { crown: boolean }) {
  return (
    <>
      <img src={ART.board} alt="" draggable={false} className="absolute inset-0 size-full" />
      <Actor x={OLIMPO.x} y={5} show={crown} ease="pop" z={3}>
        <img src={ART.crown} alt="" draggable={false} className="block max-w-none" style={{ width: "7cqw" }} />
      </Actor>
    </>
  );
}
