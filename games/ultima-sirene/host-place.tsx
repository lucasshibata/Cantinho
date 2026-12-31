"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { ZOMBIES, isMissionItem } from "./constants";
import { boxStyle, carBox } from "./city-art";
import { ItemGlyph, ObjectiveGlyph, ZombieGlyph } from "./glyphs";
import { Face, playerOf } from "./host-common";
import {
  GATE_TILE,
  gateMark,
  gatePieces,
  placeSize,
  stackZombies,
  type PlaceSize,
  type ZombieStack,
} from "./host-logic";
import {
  emptyCorner,
  isSearchable,
  isStreet,
  placeOf,
  MISSIONS,
  type Box,
  type Layout,
  type MissionId,
  type PlaceId,
  type Side,
} from "./map";
import { ZOMBIE_COLORS } from "./theme";
import type { PlaceInfo, SurvivorInfo, Zombie } from "./types";

/** How a place lights up: an attack or a bite, noise, or a group arriving. */
export type Flash = "hit" | "noise" | "arrive";

const BADGE =
  "flex items-center gap-[0.15rem] rounded-md px-[0.25rem] py-[0.1rem] text-[1.15rem] leading-none";

const FLASH_CLASS: Record<Flash, string> = {
  hit: "outline-rose-500",
  noise: "outline-pop-cyan",
  arrive: "outline-pop-yellow",
};

/** Rem-based sizes of each level; "small" is what fits the most crowded place. */
const SIZES: Record<
  PlaceSize,
  {
    avatar: string;
    chip: string;
    glyph: string;
    count: string;
    item: string;
    mission: string;
    maxFloor: number;
  }
> = {
  big: {
    avatar: "text-[2.6rem]",
    chip: "size-[3.4rem]",
    glyph: "size-[3rem]",
    count: "text-[1.9rem]",
    item: "size-[2.2rem]",
    mission: "size-[2.5rem]",
    maxFloor: 4,
  },
  medium: {
    avatar: "text-[2rem]",
    chip: "size-[2.8rem]",
    glyph: "size-[2.4rem]",
    count: "text-[1.6rem]",
    item: "size-[2.2rem]",
    mission: "size-[2.5rem]",
    maxFloor: 4,
  },
  small: {
    avatar: "text-[1.25rem]",
    chip: "h-[2.2rem] px-[0.2rem]",
    glyph: "size-[1.8rem]",
    count: "text-[1.35rem]",
    item: "size-[1.8rem]",
    mission: "size-[1.8rem]",
    maxFloor: 5,
  },
};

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
        playing && "outline outline-[0.3rem] outline-pop-yellow",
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

function ZombieChip({ stack, size }: { stack: ZombieStack; size: PlaceSize }) {
  const sizes = SIZES[size];
  // Outside "small" the number sits on the corner of the drawing, so three chips fit side by side.
  const corner = size !== "small";
  return (
    <span
      className={cn(
        "relative flex items-center justify-center gap-[0.15rem] rounded-lg bg-ink/85 leading-none",
        sizes.chip,
      )}
      title={ZOMBIES[stack.kind].name}
    >
      <ZombieGlyph kind={stack.kind} className={sizes.glyph} />
      <span
        className={cn(
          "tabular-nums",
          // The health of the colossus is wider than a count: lower and smaller, so the drawing shows.
          corner && stack.kind === "colossus"
            ? "-bottom-[0.8rem] text-[1.3rem]"
            : [sizes.count, corner && "-bottom-[0.2rem]"].filter(Boolean).join(" "),
          corner && "absolute -right-[0.2rem] whitespace-nowrap rounded-md bg-ink px-[0.2rem]",
        )}
        style={{ color: ZOMBIE_COLORS[stack.kind] }}
      >
        {stack.kind === "colossus" ? (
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
  mission,
}: {
  mission: MissionId;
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
        <span className={cn(BADGE, "bg-ink text-[1.6rem] text-pop-yellow")}>
          <Icon name="question" label="Ninguém entrou ainda" />
        </span>
      )}
      {info.id === MISSIONS[mission].objective && (
        <span className={cn(BADGE, "bg-pop-cyan text-[1.6rem] text-ink")}>
          <ObjectiveGlyph mission={mission} />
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
            "absolute right-[0.25rem] top-[0.25rem] rounded-md bg-ink/80 p-[0.15rem] text-[1.15rem] leading-none",
            eyeColor(searched),
          )}
        >
          <Icon name="eye" label={searched ? "Já vasculhado" : "Dá para vasculhar"} />
        </span>
      )}
    </>
  );
}

function FloorItems({ info, size }: { info: PlaceInfo; size: PlaceSize }) {
  const sizes = SIZES[size];
  // Mission items first, so they are never hidden behind the "+N".
  const items = [...info.floor].sort(
    (a, b) => Number(isMissionItem(b.kind)) - Number(isMissionItem(a.kind)),
  );
  const shown = items.slice(0, sizes.maxFloor);
  if (shown.length === 0) return null;
  return (
    <div className="flex shrink-0 items-center gap-[0.2rem] text-[1.2rem] leading-none">
      {shown.map((item) => {
        const mission = isMissionItem(item.kind);
        return (
          <span
            key={item.id}
            className={cn(
              "flex items-center justify-center rounded-md",
              mission
                ? [
                    sizes.mission,
                    "bg-pop-yellow text-ink ring-2 ring-white motion-safe:animate-pulse",
                  ].join(" ")
                : sizes.item,
            )}
          >
            <ItemGlyph kind={item.kind} className={mission ? "size-[88%]" : "size-full"} />
          </span>
        );
      })}
      {items.length > shown.length && <span>+{items.length - shown.length}</span>}
    </div>
  );
}

interface PlaceProps {
  mission: MissionId;
  info: PlaceInfo;
  layout: Layout;
  box: Box;
  /** A block of the border (exit or horde) takes the start of the street. */
  blocked: boolean;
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

/** The part of the street given by `gatePieces`, less the half of the block that lies over it. */
function besideBlock(layout: Layout, box: Box, side: Side) {
  const style = boxStyle(layout, box);
  if (side === "top" || side === "bottom") {
    const cut = `${GATE_TILE.width / 2}rem`;
    return {
      ...style,
      left: `calc(${style.left} + ${cut})`,
      width: `calc(${style.width} - ${cut})`,
    };
  }
  const cut = `${GATE_TILE.height / 2}rem`;
  return { ...style, top: `calc(${style.top} + ${cut})`, height: `calc(${style.height} - ${cut})` };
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
  mission,
  info,
  layout,
  box,
  blocked,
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
  const side = blocked ? gateMark(layout, box).side : null;
  const room = side ? gatePieces(box, side) : box;
  const size = placeSize(here.length + stacks.length + Math.min(info.floor.length, 3), room);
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
            "absolute flex items-center justify-center text-[1.15rem] leading-none",
            eyeColor(searched),
          )}
          style={boxStyle(layout, carBox(box))}
        >
          <span className="rounded-md bg-ink/80 p-[0.15rem]">
            <Icon
              name="eye"
              label={searched ? "Carro já vasculhado" : "Carro: dá para vasculhar"}
            />
          </span>
        </span>
      )}
      <div
        className={cn(
          "absolute flex flex-wrap content-center items-center justify-center gap-[0.2rem] p-[0.15rem] leading-none text-white",
          SIZES[size].avatar,
        )}
        style={side ? besideBlock(layout, room, side) : boxStyle(layout, box)}
      >
        <Badges info={info} dark={dark} searched={searched} layout={layout} mission={mission} />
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
          <ZombieChip key={stack.kind} stack={stack} size={size} />
        ))}
        <FloorItems info={info} size={size} />
      </div>
    </>
  );
}
