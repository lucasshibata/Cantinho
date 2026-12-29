"use client";

import { BLOCKS, type Box, type Layout } from "./map";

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

/** The pictures of the blocks, side by side. Goes under everything, in a `relative` parent. */
export function CityArt({ layout }: { layout: Layout }) {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 grid overflow-hidden rounded-xl bg-slate-600"
      style={{
        gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${layout.rows}, minmax(0, 1fr))`,
      }}
    >
      {layout.blocks.map((id) => (
        <img
          key={id}
          src={`/ultima-sirene/blocos/${BLOCKS[id].art}.webp`}
          alt=""
          draggable={false}
          className="size-full select-none"
        />
      ))}
    </div>
  );
}
