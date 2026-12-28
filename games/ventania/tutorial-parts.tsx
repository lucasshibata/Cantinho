"use client";
/** Pieces shared by the tutorial scenes: the real board and art, in units of the screen they are in. */
import { Actor, CAST, cn, type CastId } from "@party-games/ui";
import type { ReactNode } from "react";
import { ALL_ART, OBJECT_ART, SKY_ART } from "./art";
import { BoardMap, type BoardMapProps } from "./board-map";
import { DICE_SKIN } from "./dice-skin";
import { StillDie, useDiceThrow } from "@party-games/dice";
import { Art, GuildEmblem, Paper, SKY } from "./look";
import { mapOf, type Point } from "./map";
import type { Base, Bridge, Isle, Resource } from "./types";

const MAP = mapOf("small");

/* ------------------------------------------------------------------ a board drawn by hand */

const isle = (resource: Resource, number: number): Isle => ({ resource, number });

/** Same amounts of resources and numbers as a real match of 3 or 4 players. */
export const ISLES: Record<string, Isle> = {
  "i0-0": isle("seeds", 9),
  "i0-1": isle("amber", 4),
  "i0-2": isle("glass", 10),
  "i0-3": isle("cloth", 3),
  "i0-4": isle("copper", 6),
  "i1-0": isle("copper", 11),
  "i1-1": isle("seeds", 8),
  "i1-2": isle("amber", 5),
  "i1-3": isle("glass", 9),
  "i2-0": isle("glass", 3),
  "i2-1": isle("cloth", 5),
  "i2-2": { resource: null, number: null },
  "i2-3": isle("copper", 10),
  "i2-4": isle("cloth", 4),
  "i3-0": isle("amber", 6),
  "i3-1": isle("copper", 9),
  "i3-2": isle("seeds", 8),
  "i3-3": isle("amber", 12),
  "i4-0": isle("cloth", 10),
  "i4-1": isle("seeds", 2),
  "i4-2": isle("glass", 11),
  "i4-3": isle("cloth", 4),
  "i4-4": isle("seeds", 5),
};

/** The cloud between 3 isles. */
export function cloudOf(...isles: [string, string, string]): string {
  const cloud = MAP.clouds.find((c) => isles.every((id) => c.isles.includes(id)));
  if (!cloud) throw new Error(`no cloud between ${isles.join(", ")}`);
  return cloud.id;
}
/** The way between 2 neighbour clouds. */
export function edgeOf(a: string, b: string): string {
  const edge = MAP.edges.find((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a));
  if (!edge) throw new Error(`no edge between ${a} and ${b}`);
  return edge.id;
}

const PLAYERS: readonly CastId[] = ["ana", "beto", "caio"];
const COLORS = Object.fromEntries(PLAYERS.map((id) => [id, CAST[id].color]));
const SEATS = PLAYERS.map((playerId, guild) => ({
  playerId,
  guild,
  prestige: 0,
  resourceCount: 0,
  inventionCount: 0,
  ordersDelivered: 0,
  removed: false,
}));

/** Where the camera points: `center` of the board shown at (x, y) % of the stage. */
export interface Camera {
  center: Point;
  x: number;
  y: number;
  /** Width of the whole board, in cqw. */
  size: number;
}

/** Height of the 16:9 stage, in cqw. */
const STAGE_HEIGHT = 56.25;

/** Position of a point of the board, in % of the stage (for an `Actor`). */
export function onStage(camera: Camera, point: Point): Point {
  const scale = camera.size / 1000;
  return {
    x: camera.x + (point.x - camera.center.x) * scale,
    y: camera.y + ((point.y - camera.center.y) * scale * 100) / STAGE_HEIGHT,
  };
}
export const cloudPoint = (id: string): Point => MAP.cloud(id) ?? { x: 0, y: 0 };
export const islePoint = (id: string): Point => MAP.isle(id) ?? { x: 0, y: 0 };

export function Board({
  camera,
  bases,
  bridges,
  guardian = MAP.lairId,
  ...map
}: {
  camera: Camera;
  bases: Base[];
  bridges: Bridge[];
  guardian?: string;
} & Omit<BoardMapProps, "view" | "colors" | "className">) {
  const corner = onStage(camera, { x: -500, y: -500 });
  return (
    <div
      className="absolute"
      style={{
        left: `${corner.x}cqw`,
        top: `${corner.y}cqh`,
        width: `${camera.size}cqw`,
        height: `${camera.size}cqw`,
      }}
    >
      <BoardMap
        view={{ mapSize: "small", isles: ISLES, seats: SEATS, bases, bridges, guardian }}
        colors={COLORS}
        className="size-full"
        {...map}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ pieces */

/** The sky of the game under a flat veil, with all the art loading from the first scene on. */
export function Sky() {
  return (
    <div aria-hidden className="absolute inset-0">
      {ALL_ART.map((url) => (
        <link key={url} rel="preload" as="image" href={url} />
      ))}
      <img src={SKY_ART} alt="" draggable={false} className="size-full object-cover" />
      <div className="absolute inset-0" style={{ background: SKY.night, opacity: 0.45 }} />
    </div>
  );
}

/** Parchment sized by its own text (set the font size in `className`). */
export function Sheet({
  gold = false,
  className,
  children,
}: {
  gold?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="[--vt-frame:0.8cqw]">
      <Paper
        gold={gold}
        className={cn(
          "flex items-center justify-center gap-[0.4em] whitespace-nowrap px-[1em] py-[0.6em] font-black leading-tight",
          className,
        )}
      >
        {children}
      </Paper>
    </div>
  );
}

export function Prestige({ value }: { value: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-[0.2em] tabular-nums">
      <Art src={OBJECT_ART.prestige} className="h-[1.3em] w-[1.3em]" />
      {value}
    </span>
  );
}

/** Guild symbol and name of a pretend player. */
export function Person({ who }: { who: CastId }) {
  return (
    <span className="inline-flex items-center gap-[0.35em]">
      <GuildEmblem guild={PLAYERS.indexOf(who)} color={CAST[who].color} className="align-middle" />
      {CAST[who].name}
    </span>
  );
}

/** Two dice thrown in 3D that land around (x, y); `size` in cqw. Nothing shows before the throw. */
export function Dice({
  values,
  x,
  y,
  size,
  thrown,
}: {
  values: readonly [number, number];
  x: number;
  y: number;
  size: number;
  thrown: boolean;
}) {
  const { trayRef, flying } = useDiceThrow({
    rollKey: thrown ? "roll" : null,
    dice: values.map((value, slot) => ({ slot, face: String(value) })),
    skin: DICE_SKIN,
  });
  return (
    <div ref={trayRef}>
      {values.map((value, i) => (
        <Actor key={i} x={x + (i - 0.5) * size * 1.2} y={y} z={5}>
          <span className="block leading-none" style={{ fontSize: `${size}cqw` }}>
            <StillDie
              skin={DICE_SKIN}
              face={value}
              slot={i}
              hidden={!thrown || flying}
              className="block"
            />
          </span>
        </Actor>
      ))}
    </div>
  );
}
