"use client";
/** Pieces shared by the tutorial scenes: the art of the TV in units of the screen they are in. */
import { Actor, CAST, cn, type CastId } from "@party-games/ui";
import type { ReactNode } from "react";
import {
  ART,
  BOARD_SPOTS,
  EFFECT_URL,
  STAND_URL,
  TOKEN_URL,
  creatureArtUrl,
  creaturePoseUrl,
  type CreaturePose,
  type EffectId,
  type TokenKind,
} from "./art";
import { DieView } from "./die-view";
import { LookStyles } from "./look";
import type { Face } from "./types";

/** Order of `MONSTER_NAMES`: the creature each pretend player gets. */
export const CREATURE = { fenix: 0, hidra: 1, minotauro: 2, cerbero: 4 } as const;

/** Who plays each creature (color of the stand and of the fame column). */
export const OWNER: Readonly<Record<number, CastId>> = {
  [CREATURE.fenix]: "ana",
  [CREATURE.hidra]: "beto",
  [CREATURE.minotauro]: "caio",
  [CREATURE.cerbero]: "duda",
};

/** The real die, without its 44px floor (the scene already sizes it in cqw). */
export function Die({
  face,
  size,
  marked = false,
  rolling = false,
  slot,
  hidden,
}: {
  face: Face | null;
  /** Width in cqw of the screen it is in. */
  size: number;
  marked?: boolean;
  rolling?: boolean;
  /** Where its 3D die lands, and whether that one is in the air (`useDiceThrow`). */
  slot?: number;
  hidden?: boolean;
}) {
  return (
    <span className="block leading-none [&_[role=img]]:!min-h-0 [&_[role=img]]:!min-w-0">
      <DieView
        face={face}
        size={`${size}cqw`}
        marked={marked}
        rolling={rolling}
        slot={slot}
        hidden={hidden}
      />
    </span>
  );
}

/** A picture `width` cqw wide. */
export function Pic({ src, width, className }: { src: string; width: number; className?: string }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={cn("block max-w-none select-none", className)}
      style={{ width: `${width}cqw` }}
    />
  );
}

/** An effect of the TV. Put it inside an `Actor`, which shows and hides it. */
export function Fx({ id, width }: { id: EffectId; width: number }) {
  return <Pic src={EFFECT_URL[id]} width={width} />;
}

/** The burst with the damage inside. */
export function Damage({ amount, width }: { amount: number; width: number }) {
  return (
    <span className="relative grid place-items-center">
      <Fx id="impact" width={width} />
      <span
        className="absolute font-black leading-none text-rose-700"
        style={{ fontSize: `${width * 0.32}cqw` }}
      >
        -{amount}
      </span>
    </span>
  );
}

export function Creature({
  index,
  size,
  pose = null,
  flip = false,
  className,
}: {
  index: number;
  /** CSS length. */
  size: string;
  pose?: CreaturePose | null;
  /** The art faces right; mirror it to look left. */
  flip?: boolean;
  className?: string;
}) {
  return (
    <img
      src={pose ? creaturePoseUrl(index, pose) : creatureArtUrl(index)}
      alt=""
      draggable={false}
      className={cn(
        "block max-w-none select-none object-contain object-bottom drop-shadow-lg",
        className,
      )}
      style={{ width: size, height: size, transform: flip ? "scaleX(-1)" : undefined }}
    />
  );
}

/** Marble stand with the color of who plays `index`, as on the TV. `width` in cqw. */
export function Stand({
  index,
  width,
  kind = "normal",
}: {
  index: number;
  width: number;
  kind?: keyof typeof STAND_URL;
}) {
  return (
    <span className="relative block">
      <Pic src={STAND_URL[kind]} width={width} />
      {(kind === "normal" || kind === "turn") && (
        <span
          className="absolute left-[8%] top-[4%] h-[56%] w-[84%] rounded-[50%] mix-blend-multiply"
          style={{ backgroundColor: CAST[OWNER[index] ?? "ana"].color }}
        />
      )}
    </span>
  );
}

/** Center of a creature `size` (cqh) tall whose feet are at `y`. */
export const standing = (y: number, size: number): number => y - size / 2;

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

const PLAQUES = {
  /** Dark slate, golden when it is the focus. */
  plate: "rdl-plate text-white",
  gold: "rdl-plateTurn text-amber-300",
  sign: "rdl-sign text-[#3a2412]",
  scroll: "rdl-scroll text-[#3a2412]",
} as const;

/** Text inside a frame of the game. Font size by `className`; the rest follows it. */
export function Plaque({
  kind = "plate",
  className,
  children,
}: {
  kind?: keyof typeof PLAQUES;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex items-center justify-center gap-[0.35em] whitespace-nowrap font-black leading-tight",
        // The corners must stay well under half the height, or the middle of the frame disappears.
        kind === "scroll"
          ? "px-[1.7em] py-[1.05em] [--frame:1.05em]"
          : kind === "sign"
            ? "px-[1.2em] py-[0.7em] [--frame:0.55em]"
            : "px-[1.1em] py-[0.55em] [--frame:0.95em]",
        PLAQUES[kind],
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Poses and effects the scenes switch to: loaded from the first scene on, so none blinks in. */
const PRELOAD = [
  ...Object.values(CREATURE).flatMap((i) => [
    creaturePoseUrl(i, "ataca"),
    creaturePoseUrl(i, "apanha"),
    creaturePoseUrl(i, "derrotada"),
  ]),
  ...Object.values(EFFECT_URL),
  ART.board,
];

function Preload() {
  return PRELOAD.map((url) => <link key={url} rel="preload" as="image" href={url} />);
}

/** The painting behind the game, under a flat film (green on the phone of who plays). */
export function Scenery({ film = "bg-ink-2/45" }: { film?: string }) {
  return (
    <div aria-hidden className="absolute inset-0">
      <LookStyles />
      <Preload />
      <img src={ART.scenery} alt="" draggable={false} className="size-full object-cover" />
      <div className={cn("absolute inset-0 transition-colors duration-500", film)} />
    </div>
  );
}

/** Where a creature stands on the Olimpo plinth of the board (center of its picture, in %). */
export const OLIMPO = {
  x: BOARD_SPOTS.olimpo.x,
  y: standing(BOARD_SPOTS.olimpo.y, BOARD_SPOTS.olimpo.height),
  size: `${BOARD_SPOTS.olimpo.height}cqh`,
};

/** The board art (16:9, the same shape as the stage), with the crown over the Olimpo. */
export function Board({ crown }: { crown: boolean }) {
  return (
    <>
      <LookStyles />
      <img src={ART.board} alt="" draggable={false} className="absolute inset-0 size-full" />
      <Actor x={OLIMPO.x} y={5} show={crown} ease="pop" z={3}>
        <Pic src={ART.crown} width={7} />
      </Actor>
    </>
  );
}
