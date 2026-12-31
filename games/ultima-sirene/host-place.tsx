"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import type { CSSProperties } from "react";
import { ZOMBIES, isMissionItem } from "./constants";
import { boxStyle, carBox } from "./city-art";
import { ItemGlyph, TrapArt, ZombieGlyph } from "./glyphs";
import { Face, playerOf } from "./host-common";
import { pieceOverlap, pieceRoom, stackZombies, type ZombieStack } from "./host-logic";
import {
  emptyCorner,
  isSearchable,
  isStreet,
  placeOf,
  type Box,
  type Layout,
  type PlaceId,
} from "./map";
import { ZOMBIE_COLORS } from "./theme";
import type { Item, PlaceInfo, SurvivorInfo, Zombie } from "./types";

/** How a place lights up: an attack or a bite, noise, or a group arriving. */
export type Flash = "hit" | "noise" | "arrive";

const BADGE =
  "flex items-center gap-[calc(0.15*var(--u))] rounded-md px-[calc(0.25*var(--u))] py-[calc(0.1*var(--u))] text-[length:calc(1.15*var(--u))] leading-none";

const FLASH_CLASS: Record<Flash, string> = {
  hit: "outline-rose-500",
  noise: "outline-pop-cyan",
  arrive: "outline-pop-yellow",
};

/**
 * Side of a piece, in the unit of the board (`--u`, about 1rem on a map of two rows). One size for every
 * place, alone or in a crowd: the ones that don't fit overlap.
 */
const PIECE_SIDE = 2;
/** The avatar is a disc of 1.4em. */
export const AVATAR = "text-[length:calc(1.43*var(--u))]";
const CHIP = "size-[calc(2*var(--u))]";
/** Items shown on the floor; the others are a "+N". */
const MAX_FLOOR = 4;

function SurvivorChip({
  survivor,
  player,
  playing,
  walking,
}: {
  /** Has the turn. */
  playing: boolean;
  /** Still on the way (`host-walk.tsx`): only the room for it. */
  walking: boolean;
  survivor: SurvivorInfo;
  player: PublicPlayer | undefined;
}) {
  const down = survivor.status === "down";
  return (
    <span
      className={cn(
        "relative inline-flex rounded-full leading-none",
        playing && "z-10 outline outline-[0.3rem] outline-pop-yellow",
        walking && "invisible",
      )}
    >
      <Face player={player} className={cn(down && "rotate-90 grayscale")} />
      {down && (
        <span className="absolute -bottom-1 -right-1 rounded-full bg-rose-600 p-[0.1em] text-[0.55em] text-white">
          <Icon name="heart" label="Caído" />
        </span>
      )}
    </span>
  );
}

/** The number is on the left corner: when pieces overlap, the next one covers the right side. */
function ZombieChip({ stack }: { stack: ZombieStack }) {
  const colossus = stack.kind === "colossus";
  return (
    <span
      className={cn("relative flex shrink-0 items-center justify-center rounded-lg bg-ink/85 leading-none", CHIP)}
      title={ZOMBIES[stack.kind].name}
    >
      <ZombieGlyph kind={stack.kind} className="size-[calc(1.75*var(--u))]" />
      <span
        className={cn(
          "absolute -bottom-[calc(0.35*var(--u))] -left-[calc(0.25*var(--u))] whitespace-nowrap rounded-md bg-ink px-[calc(0.2*var(--u))] tabular-nums",
          colossus ? "text-[length:calc(1*var(--u))]" : "text-[length:calc(1.25*var(--u))]",
        )}
        style={{ color: ZOMBIE_COLORS[stack.kind] }}
      >
        {colossus ? (
          <>
            <Icon name="heart" />
            {stack.health}
          </>
        ) : (
          stack.count
        )}
      </span>
    </span>
  );
}

/** Green where who has the turn can still search; faded where they already did. */
const eyeColor = (searched: boolean) => (searched ? "text-white/35" : "text-pop-lime");

function Badges({
  info,
  dark,
  searched,
  layout,
}: {
  info: PlaceInfo;
  dark: boolean;
  searched: boolean;
  layout: Layout;
}) {
  const { building } = placeOf(info.id);
  return (
    <>
      {/* Shown once, in the first room of the house: nobody knows what is inside. */}
      {dark && building === info.id && (
        <span className={cn(BADGE, "bg-ink text-[length:calc(1.6*var(--u))] text-pop-yellow")}>
          <Icon name="question" label="Ninguém entrou ainda" />
        </span>
      )}
      {info.noise > 0 && (
        <span className={cn(BADGE, "bg-pop-cyan text-ink")}>
          <Icon name="sound" label="Barulho" />
          {info.noise}
        </span>
      )}
      {isSearchable(layout, info.id) && !dark && !isStreet(info.id) && (
        <span
          className={cn(
            "absolute right-[calc(0.25*var(--u))] top-[calc(0.25*var(--u))] rounded-md bg-ink/80 p-[calc(0.15*var(--u))] text-[length:calc(1.15*var(--u))] leading-none",
            eyeColor(searched),
          )}
        >
          <Icon name="eye" label={searched ? "Já vasculhado" : "Dá para vasculhar"} />
        </span>
      )}
    </>
  );
}

/** Mission items first, so they are never hidden behind the "+N". */
const floorOrder = (info: PlaceInfo): Item[] =>
  [...info.floor].sort((a, b) => Number(isMissionItem(b.kind)) - Number(isMissionItem(a.kind)));

function FloorItem({ item }: { item: Item }) {
  const mission = isMissionItem(item.kind);
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-md",
        mission ? `${CHIP} bg-pop-yellow ring-2 ring-white motion-safe:animate-pulse` : "size-[calc(1.7*var(--u))]",
      )}
    >
      <ItemGlyph kind={item.kind} className={mission ? "size-[88%]" : "size-full"} />
    </span>
  );
}

/** A round disc, so it doesn't look like an item to be picked: in a corner, or in line with the pieces of a crowd. */
function TrapMark({ trap, inLine }: { trap: NonNullable<PlaceInfo["trap"]>; inLine: boolean }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-[#fdf6e3] ring-2 ring-inset ring-orange-500",
        CHIP,
        inLine ? "relative" : "absolute bottom-[calc(0.2*var(--u))] left-[calc(0.2*var(--u))]",
      )}
    >
      <TrapArt kind={trap.kind} className="size-[calc(1.6*var(--u))]" />
      {trap.left !== null && trap.left > 1 && (
        <span className="absolute -right-[calc(0.3*var(--u))] -top-[calc(0.3*var(--u))] rounded-md bg-orange-500 px-[calc(0.2*var(--u))] text-[length:calc(1.1*var(--u))] leading-none text-ink">
          {trap.left}
        </span>
      )}
    </span>
  );
}

interface PlaceProps {
  info: PlaceInfo;
  layout: Layout;
  box: Box;
  /** In a house nobody has looked into yet. */
  dark: boolean;
  /** Who has the turn can go there now. */
  reachable: boolean;
  /** Who has the turn. */
  turn: string | null;
  /** Who has the turn already searched here. */
  searched: boolean;
  survivors: readonly SurvivorInfo[];
  /** Who is on the way to where they are. */
  walking: ReadonlySet<string>;
  zombies: readonly Zombie[];
  players: readonly PublicPlayer[];
  flash: Flash | null;
}

/** At an inner corner a quarter of the crossing is outside of the board: no light there. */
function onlyStreet(layout: Layout, place: PlaceId): string | undefined {
  const empty = emptyCorner(layout, place);
  if (!empty) return undefined;
  const [x, y] = [empty.right ? "100%" : "0", empty.bottom ? "100%" : "0"];
  const [otherX, otherY] = [empty.right ? "0" : "100%", empty.bottom ? "0" : "100%"];
  return `polygon(${otherX} ${otherY}, ${x} ${otherY}, ${x} 50%, 50% 50%, 50% ${y}, ${otherX} ${y})`;
}

/**
 * A place, over the picture: its outline and what is in it. No names: rooms are told apart by the
 * picture and the outline, streets by the crosswalks.
 */
export function PlaceTile({
  info,
  layout,
  box,
  dark,
  reachable,
  searched,
  turn,
  survivors,
  walking,
  zombies,
  players,
  flash,
}: PlaceProps) {
  const here = survivors.filter((s) => s.place === info.id && s.status !== "dead");
  const stacks = stackZombies(zombies, info.id);
  const floor = floorOrder(info);
  const hidden = floor.length - MAX_FLOOR;
  const badges = Number(info.noise > 0) + Number(dark && placeOf(info.id).building === info.id) + Number(hidden > 0);
  const standing = here.length + stacks.length + Math.min(floor.length, MAX_FLOOR) + badges;
  const crowded = standing > 2;
  const pieces = standing + Number(crowded && info.trap !== null);
  const room = pieceRoom(pieces, box);
  const under = (pieceOverlap(pieces, room) * PIECE_SIDE) / 2;
  return (
    <>
      <div
        className={cn(
          "absolute",
          !isStreet(info.id) && "border-[0.15rem] border-white/80",
          dark && "bg-ink/55",
          reachable &&
            "bg-pop-lime/25 outline-dashed outline-[0.2rem] -outline-offset-[0.2rem] outline-pop-lime",
          flash &&
            `outline-solid outline-[0.35rem] -outline-offset-[0.35rem] ${FLASH_CLASS[flash]}`,
        )}
        style={{ ...boxStyle(layout, box), clipPath: onlyStreet(layout, info.id) }}
      />
      {/* On the car itself: it is the car that is searched. */}
      {layout.cars.some((car) => car === info.id) && (
        <span
          className={cn(
            "absolute flex items-center justify-center text-[length:calc(1.15*var(--u))] leading-none",
            eyeColor(searched),
          )}
          style={boxStyle(layout, carBox(box))}
        >
          <span className="rounded-md bg-ink/80 p-[calc(0.15*var(--u))]">
            <Icon
              name="eye"
              label={searched ? "Carro já vasculhado" : "Carro: dá para vasculhar"}
            />
          </span>
        </span>
      )}
      <div
        className={cn(
          "absolute flex flex-wrap content-center items-center justify-center leading-none text-white [&>*]:mx-(--lap)",
          pieces <= 4 && under === 0 && "gap-[calc(0.2*var(--u))]",
          AVATAR,
        )}
        style={{ ...boxStyle(layout, room), "--lap": `calc(${-under} * var(--u))` } as CSSProperties}
      >
        {info.trap && <TrapMark trap={info.trap} inLine={crowded} />}
        <Badges info={info} dark={dark} searched={searched} layout={layout} />
        {here.map((s) => (
          <SurvivorChip
            key={s.playerId}
            survivor={s}
            player={playerOf(players, s.playerId)}
            playing={turn === s.playerId}
            walking={walking.has(s.playerId)}
          />
        ))}
        {stacks.map((stack) => (
          <ZombieChip key={stack.kind} stack={stack} />
        ))}
        {floor.slice(0, MAX_FLOOR).map((item) => (
          <FloorItem key={item.id} item={item} />
        ))}
        {hidden > 0 && <span className={cn(BADGE, "bg-ink")}>+{hidden}</span>}
      </div>
    </>
  );
}
