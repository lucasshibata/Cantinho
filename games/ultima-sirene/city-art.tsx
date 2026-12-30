"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { ZombieGlyph } from "./glyphs";
import { GATE_TILE, gateMark } from "./host-logic";
import { BLOCKS, cornerPatches, isStreet, sideOf, type Box, type Layout, type PlaceId } from "./map";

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

/** How much of the street a crosswalk takes, in blocks, and how far apart its stripes are. */
const CROSSWALK = { deep: 0.07, stripe: 0.045 } as const;

/** The crosswalks: one where each stretch of street meets a crossing, on the side of the stretch. */
function crosswalks(layout: Layout): { box: Box; vertical: boolean }[] {
  return layout.links.flatMap(({ a, b }): { box: Box; vertical: boolean }[] => {
    const box = layout.areas[a];
    if (!box || !isStreet(a) || !isStreet(b)) return [];
    const [left, top, right, bottom] = box;
    const { deep } = CROSSWALK;
    // The stretch is the longer one of the two; the crosswalk lies inside it.
    const other = layout.areas[b] ?? box;
    const size = ([l, t, r, d]: Box) => Math.max(r - l, d - t);
    const mine = size(box) > size(other);
    const strip = (at: number, inwards: number): readonly [number, number] =>
      inwards > 0 ? [at, at + deep] : [at - deep, at];
    switch (sideOf(layout, a, b)) {
      case "left":
      case "right": {
        const toRight = sideOf(layout, a, b) === "right";
        const [from, to] = strip(toRight ? right : left, toRight === mine ? -1 : 1);
        return [{ box: [from, top, to, bottom] as const, vertical: true }];
      }
      default: {
        const down = sideOf(layout, a, b) === "bottom";
        const [from, to] = strip(down ? bottom : top, down === mine ? -1 : 1);
        return [{ box: [left, from, right, to] as const, vertical: false }];
      }
    }
  });
}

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
  return (
    <div
      className={cn("absolute flex border border-ink", !flat && "flex-col")}
      style={boxStyle(layout, along)}
    >
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className={cn("flex-1", i % 2 === 0 ? "bg-orange-500" : "bg-white")} />
      ))}
    </div>
  );
}

const CAR_COLORS = ["#dc2626", "#2563eb", "#eab308", "#16a34a", "#9333ea", "#e2e8f0"];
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

/** A car seen from above. Provisional, until there is art. */
function Car({ layout, place, color }: { layout: Layout; place: PlaceId; color: string }) {
  const area = layout.areas[place];
  if (!area) return null;
  const across = area[2] - area[0] > area[3] - area[1];
  return (
    <svg
      viewBox={across ? "0 0 60 28" : "0 0 28 60"}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className="absolute"
      style={boxStyle(layout, carBox(area))}
    >
      <g transform={across ? undefined : "translate(28 0) rotate(90)"}>
        <path d="M8 0h10v3H8zM42 0h10v3H42zM8 25h10v3H8zM42 25h10v3H42z" fill="#0b0618" />
        <path d="M4 2h52v2h3v20h-3v2H4v-2H1V4h3z" fill="#0b0618" />
        <path d="M5 4h50v2h2v16h-2v2H5v-2H3V6h2z" fill={color} />
        <path d="M17 6h5v16h-5zM40 6h6v16h-6z" fill="#1e293b" />
        <path d="M24 5h14v2H24zM24 21h14v2H24z" fill="#1e293b" />
        <path d="M24 9h14v10H24z" fill="#ffffff" fillOpacity="0.25" />
        <path d="M55 6h2v4h-2zM55 18h2v4h-2z" fill="#fef9c3" />
        <path d="M3 6h2v4H3zM3 18h2v4H3z" fill="#fca5a5" />
      </g>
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
      {cornerPatches(layout).map((box) => (
        <div key={box.join()} className="absolute bg-[#5a5a63]" style={boxStyle(layout, box)} />
      ))}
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
          color={CAR_COLORS[i % CAR_COLORS.length] ?? "#dc2626"}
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
    <svg
      viewBox="0 0 80 32"
      aria-label="Ônibus"
      role="img"
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      className="absolute"
      style={boxStyle(layout, [middle - 0.27, top + 0.03, middle + 0.27, top + 0.24])}
    >
      <path d="M10 0h12v4H10zM56 0h12v4H56zM10 28h12v4H10zM56 28h12v4H56z" fill="#0b0618" />
      <path d="M2 2h76v28H2z" fill="#0b0618" />
      <path d="M4 4h72v24H4z" fill="#facc15" />
      <path d="M68 6h6v20h-6z" fill="#1e293b" />
      <path d="M8 6h56v3H8zM8 23h56v3H8z" fill="#1e293b" />
      <path d="M12 12h14v8H12zM32 12h14v8H32zM52 12h10v8H52z" fill="#fef08a" />
      <path d="M76 5h2v5h-2zM76 22h2v5h-2z" fill="#fef9c3" />
    </svg>
  );
}
