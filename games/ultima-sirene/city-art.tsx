"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { BARRIER_ART, BUS_ART, carArt } from "./art";
import { ZombieGlyph } from "./glyphs";
import { GATE_TILE, gateMark } from "./host-logic";
import { BLOCKS, CROSSWALK, crosswalks, type Box, type Layout, type PlaceId } from "./map";

/** CSS position of a box (or a point) of the map, in percentages of the whole map. */
export const boxStyle = (layout: Layout, [left, top, right, bottom]: Box) => ({
  left: `${(left / layout.columns) * 100}%`,
  top: `${(top / layout.rows) * 100}%`,
  width: `${((right - left) / layout.columns) * 100}%`,
  height: `${((bottom - top) / layout.rows) * 100}%`,
});

export const pointStyle = (layout: Layout, x: number, y: number) => ({
  left: `${(x / layout.columns) * 100}%`,
  top: `${(y / layout.rows) * 100}%`,
});

function Crosswalk({ layout, box, vertical }: { layout: Layout; box: Box; vertical: boolean }) {
  const length = vertical ? box[3] - box[1] : box[2] - box[0];
  const stripes = Math.max(3, Math.round(length / CROSSWALK.stripe / 1.6));
  return (
    <div
      className={cn("absolute flex justify-evenly", vertical ? "flex-col" : "flex-row")}
      style={boxStyle(layout, box)}
    >
      {Array.from({ length: stripes }, (_, i) => (
        <span
          key={i}
          className="bg-white/85"
          style={
            vertical
              ? { height: `${55 / stripes}%`, width: "100%" }
              : { width: `${55 / stripes}%`, height: "100%" }
          }
        />
      ))}
    </div>
  );
}

/** The barriers that shut a side of an outdoor place. */
function Barrier({ layout, place, side }: { layout: Layout; place: PlaceId; side: string }) {
  const box = layout.areas[place];
  if (!box) return null;
  const [left, top, right, bottom] = box;
  const thick = 0.045;
  const along: Box =
    side === "bottom"
      ? [left, bottom - thick, right, bottom]
      : side === "top"
        ? [left, top, right, top + thick]
        : side === "left"
          ? [left, top, left + thick, bottom]
          : [right - thick, top, right, bottom];
  const flat = side === "top" || side === "bottom";
  const [long, wide] = flat ? [right - left, thick] : [bottom - top, thick];
  // One picture after the other, none of them cut.
  const pieces = Math.max(1, Math.round(long / wide / BARRIER_RATIO));
  return (
    <svg
      viewBox={flat ? `0 0 ${long} ${wide}` : `0 0 ${wide} ${long}`}
      className="absolute"
      style={boxStyle(layout, along)}
    >
      <g transform={flat ? undefined : `translate(${wide} 0) rotate(90)`}>
        {Array.from({ length: pieces }, (_, i) => (
          <image
            key={i}
            href={BARRIER_ART}
            x={(i * long) / pieces}
            width={long / pieces}
            height={wide}
            preserveAspectRatio="none"
          />
        ))}
      </g>
    </svg>
  );
}

/** Width of the picture of the barrier, in heights. */
const BARRIER_RATIO = 9;

/** The canvas of the pictures of the cars (`tools/cut-art.mjs`): open doors go past the lane. */
const CAR_CANVAS = { width: 60, height: (60 * 232) / 360 } as const;
const CAR = { long: 0.3, wide: 0.14 } as const;

/** Where the car of a stretch of street is parked: at its end, on the lane of the bottom (or of the right). */
export function carBox(area: Box): Box {
  const [left, top, right, bottom] = area;
  const { long, wide } = CAR;
  const gap = CROSSWALK.deep + 0.02;
  return right - left > bottom - top
    ? [right - gap - long, bottom - wide - 0.01, right - gap, bottom - 0.01]
    : [right - wide - 0.01, bottom - gap - long, right - 0.01, bottom - gap];
}

/** A car seen from above. `look`: which one of the pictures. */
function Car({ layout, place, look }: { layout: Layout; place: PlaceId; look: number }) {
  const area = layout.areas[place];
  if (!area) return null;
  const across = area[2] - area[0] > area[3] - area[1];
  return (
    <svg
      viewBox={across ? "0 0 60 28" : "0 0 28 60"}
      className="absolute overflow-visible"
      style={boxStyle(layout, carBox(area))}
    >
      <image
        href={carArt(look)}
        {...CAR_CANVAS}
        y={(28 - CAR_CANVAS.height) / 2}
        transform={across ? undefined : "translate(28 0) rotate(90)"}
      />
    </svg>
  );
}

/**
 * The pictures of the blocks, side by side, with what is always on them: crosswalks, barriers and cars.
 * Goes under everything, in a `relative` parent.
 */
export function CityArt({ layout }: { layout: Layout }) {
  return (
    <div aria-hidden="true" className="absolute inset-0">
      <div
        className="absolute inset-0 grid"
        style={{
          gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
        }}
      >
        {layout.blocks.map((id, i) =>
          id === null ? (
            <span key={i} />
          ) : (
          <img
            key={id}
            src={`/ultima-sirene/blocos/${BLOCKS[id].art}.webp`}
            alt=""
            draggable={false}
            className="size-full select-none"
          />
          ),
        )}
      </div>
      {crosswalks(layout).map(({ box, vertical }) => (
        <Crosswalk key={box.join()} layout={layout} box={box} vertical={vertical} />
      ))}
      {layout.barriers.map(({ place, side }) => (
        <Barrier key={`${place}-${side}`} layout={layout} place={place} side={side} />
      ))}
      {layout.cars.map((place, i) => (
        <Car
          key={place}
          layout={layout}
          place={place}
          // Each shape of map starts at another car, so all of them show up in some match.
          look={i + layout.columns + layout.rows * 3}
        />
      ))}
    </div>
  );
}

/**
 * A block on the border of the board, half over the street and half off it: green for the start and
 * exit, red with a letter for each entrance of the horde. Sized in `em`, by the text of the parent.
 */
function BorderBlock({
  layout,
  place,
  className,
  children,
}: {
  layout: Layout;
  place: PlaceId;
  className: string;
  children: ReactNode;
}) {
  const box = layout.areas[place];
  if (!box) return null;
  const { x, y } = gateMark(layout, box);
  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2"
      style={{
        ...pointStyle(layout, x, y),
        width: `${GATE_TILE.width}em`,
        height: `${GATE_TILE.height}em`,
      }}
    >
      <div
        className={cn(
          "flex size-full flex-col items-center justify-center rounded-[0.5em] border-[0.25em] border-ink leading-none",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** `escape`: the mission is accomplished, it is time to go there. */
export function GateBlock({
  layout,
  place,
  escape,
}: {
  layout: Layout;
  place: PlaceId;
  escape: boolean;
}) {
  return (
    <BorderBlock
      layout={layout}
      place={place}
      className={cn("text-ink", escape ? "bg-pop-yellow ring-[0.3em] ring-white" : "bg-pop-lime")}
    >
      <Icon name="door" className="text-[1.5em]" />
      <span className="text-[1.35em] leading-none">Saída</span>
    </BorderBlock>
  );
}

/** `groups`: how many come in here at the end of the round. */
export function EntranceBlock({
  layout,
  place,
  letter,
  groups,
}: {
  layout: Layout;
  place: PlaceId;
  letter: string;
  groups: number;
}) {
  return (
    <BorderBlock
      layout={layout}
      place={place}
      className={cn(
        "text-white",
        groups > 0 ? "bg-rose-600 ring-[0.2em] ring-white" : "bg-rose-950",
      )}
    >
      <span className="flex items-center gap-[0.15em] text-[1.5em] leading-none">
        <ZombieGlyph kind="walker" className="size-[1.15em]" />
        {letter}
      </span>
      <span className="text-[1.35em] leading-none">{groups > 0 ? `+${groups}` : "Zumbis"}</span>
    </BorderBlock>
  );
}

/** The bus of the mission, parked at the top of the square. Goes over the art and under the pieces. */
export function Bus({ layout }: { layout: Layout }) {
  const box = layout.areas.plaza;
  if (!box) return null;
  const [left, top, right] = box;
  const middle = (left + right) / 2;
  return (
    <img
      src={BUS_ART}
      alt="Ônibus"
      draggable={false}
      className="absolute select-none object-contain"
      style={boxStyle(layout, [middle - 0.27, top + 0.03, middle + 0.27, top + 0.24])}
    />
  );
}
