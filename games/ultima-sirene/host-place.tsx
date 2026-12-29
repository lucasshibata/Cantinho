"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { ZOMBIES, isMissionItem } from "./constants";
import { boxStyle } from "./city-art";
import { ItemGlyph, ZombieGlyph } from "./glyphs";
import { Face, playerOf } from "./host-common";
import { placeSize, stackZombies, type PlaceSize, type ZombieStack } from "./host-logic";
import { PLACES, type Box, type Layout } from "./map";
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
}: {
  survivor: SurvivorInfo;
  player: PublicPlayer | undefined;
}) {
  const down = survivor.status === "down";
  return (
    <span className="relative inline-flex leading-none">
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
        stack.dormant && "border-2 border-dashed border-white/50",
      )}
      title={ZOMBIES[stack.kind].name}
    >
      <ZombieGlyph kind={stack.kind} className={cn(sizes.glyph, stack.dormant && "opacity-55")} />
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
      {stack.dormant && (
        <span
          className={cn(
            "text-[1.15rem] text-pop-cyan",
            corner ? "absolute right-0 top-0" : "self-start",
          )}
        >
          zz
        </span>
      )}
    </span>
  );
}

function Badges({
  info,
  stock,
  entrance,
}: {
  info: PlaceInfo;
  stock: boolean;
  entrance: boolean;
}) {
  return (
    <>
      {info.noise > 0 && (
        <span className={cn(BADGE, "bg-pop-cyan text-ink")}>
          <Icon name="sound" label="Barulho" />
          {info.noise}
        </span>
      )}
      {stock && (
        <span className={cn(BADGE, "bg-ink/80")}>
          <Icon name="chest" label="Itens para vasculhar" />
          {info.stock}
        </span>
      )}
      {entrance && (
        <span className={cn(BADGE, info.groups > 0 ? "bg-rose-600" : "bg-ink/80 text-rose-300")}>
          <Icon name="warning" label="Entrada da horda" />
          {info.groups > 0 && `+${info.groups}`}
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
                : [sizes.item, "bg-ink/80"].join(" "),
            )}
          >
            <ItemGlyph kind={item.kind} className="size-[78%]" />
          </span>
        );
      })}
      {items.length > shown.length && <span>+{items.length - shown.length}</span>}
    </div>
  );
}

interface PlaceProps {
  info: PlaceInfo;
  layout: Layout;
  box: Box;
  entrance: boolean;
  survivors: readonly SurvivorInfo[];
  zombies: readonly Zombie[];
  players: readonly PublicPlayer[];
  flash: Flash | null;
}

/** What is in a place, over the picture. Everything flows in lines, so it fits rooms and narrow streets. */
export function PlaceTile({
  info,
  layout,
  box,
  entrance,
  survivors,
  zombies,
  players,
  flash,
}: PlaceProps) {
  const place = PLACES[info.id];
  const here = survivors.filter((s) => s.place === info.id && s.status !== "dead");
  const stacks = stackZombies(zombies, info.id);
  const size = placeSize(here.length + stacks.length + Math.min(info.floor.length, 3), box);
  return (
    <div
      className={cn(
        "absolute flex flex-wrap content-center items-center justify-center gap-[0.2rem] p-[0.15rem] leading-none text-white",
        place.building === null && "border border-dashed border-white/25",
        flash && `outline outline-[0.35rem] -outline-offset-[0.35rem] ${FLASH_CLASS[flash]}`,
        SIZES[size].avatar,
      )}
      style={boxStyle(layout, box)}
    >
      <h3 className="rounded-md bg-ink/80 px-[0.3rem] text-center text-[1.1rem] leading-[1.05]">
        {place.name}
      </h3>
      {/* The stock belongs to the building: shown once, in its first room. */}
      <Badges info={info} stock={place.building === info.id} entrance={entrance} />
      {here.map((s) => (
        <SurvivorChip key={s.playerId} survivor={s} player={playerOf(players, s.playerId)} />
      ))}
      {stacks.map((stack) => (
        <ZombieChip key={`${stack.kind}-${stack.dormant}`} stack={stack} size={size} />
      ))}
      <FloorItems info={info} size={size} />
    </div>
  );
}
