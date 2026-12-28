"use client";

import { cn } from "@party-games/ui";
import { useId, type ReactNode } from "react";
import {
  BASE_ART,
  CLOUD_ART,
  GUARDIAN_ART,
  ISLE_ART,
  ISLE_RATIO,
  LAIR_ART,
  PUFF_ART,
  TOKEN_ART,
  type GuardianPose,
} from "./art";
import { edgePoint, mapOf, MAP_HALF, type GameMap, type MapSize, type Point } from "./map";
import { Art, ArtMark, EmblemMark, RESOURCE_LOOK, ResourceMark, SKY } from "./look";
import { BUILD_NAME, GUARDIAN_NAME, LAIR_NAME, RESOURCE_NAME } from "./texts";
import type { BaseKind, PublicView } from "./types";

/*
 * The map, shared by the TV and the phones: one SVG of 1000 x 1000 units centered on (0, 0). It
 * only draws; what is valid to tap comes from the server. The pieces come from `art.ts`.
 * Animations use CSS classes `vt-*` (all off with prefers-reduced-motion).
 */
const CSS = `
@keyframes vt-pulse { 0%, 100% { opacity: .45; } 50% { opacity: 1; } }
@keyframes vt-pop { 0% { transform: scale(0); } 70% { transform: scale(1.25); } 100% { transform: scale(1); } }
@keyframes vt-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-7px); } }
.vt-pulse { animation: vt-pulse 1.1s ease-in-out infinite; }
.vt-pop { animation: vt-pop .55s ease-out both; transform-box: fill-box; transform-origin: center; }
.vt-float { animation: vt-float 2.6s ease-in-out infinite; }
.vt-glide { transition: transform .9s ease-in-out; }
@media (prefers-reduced-motion: reduce) {
  .vt-pulse, .vt-pop, .vt-float { animation: none; }
  .vt-glide { transition: none; }
}
`;

const CLOUD = "#dfe9ff";

/** "#rrggbb" as the matrix that multiplies a white drawing by that color. */
function tintMatrix(color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255).toFixed(3));
  return `${r} 0 0 0 0 0 ${g} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0`;
}

/** The four puffs of a cloud bridge, between the clouds of its ends. */
function bridgePuffs(map: GameMap, edgeId: string): Point[] {
  const edge = map.edge(edgeId);
  const a = edge && map.cloud(edge.a);
  const b = edge && map.cloud(edge.b);
  if (!a || !b) return [];
  return [0.24, 0.41, 0.59, 0.76].map((t) => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  }));
}

export interface BoardMapProps {
  view: Pick<PublicView, "mapSize" | "isles" | "bases" | "bridges" | "seats" | "guardian">;
  /** Player id -> room color. */
  colors: Readonly<Record<string, string>>;
  /** Isles with a golden glow (the ones that produced). */
  litIsles?: readonly string[];
  /** Pulsing, tappable targets. */
  validClouds?: readonly string[];
  validEdges?: readonly string[];
  validIsles?: readonly string[];
  /** Marked with a red X: too close to a base to build. */
  crowdedClouds?: readonly string[];
  selectedCloud?: string | null;
  selectedEdge?: string | null;
  selectedIsle?: string | null;
  onCloud?: (cloudId: string) => void;
  onEdge?: (edgeId: string) => void;
  onIsle?: (isleId: string) => void;
  /** Just built: these animate in. */
  freshCloud?: string | null;
  freshEdge?: string | null;
  /** Extra SVG in map units, drawn on top. */
  children?: ReactNode;
  className?: string;
}

export function BoardMap(props: BoardMapProps) {
  const { view, colors, litIsles = [], validClouds = [], validEdges = [], validIsles = [] } = props;
  const map = mapOf(view.mapSize);
  const r = map.hexRadius;
  const guildOf = (id: string) => view.seats.find((s) => s.playerId === id)?.guild ?? 0;
  const colorOf = (id: string) => colors[id] ?? "#94a3b8";
  const guardianAt = map.isle(view.guardian);
  // One filter per seat; ids are global to the page, so they need a prefix.
  const tintId = `vt-tint-${useId().replace(/[^\w-]/g, "")}`;

  return (
    <svg
      viewBox={`${-MAP_HALF} ${-MAP_HALF} ${MAP_HALF * 2} ${MAP_HALF * 2}`}
      className={cn("block select-none", props.className)}
      role="group"
      aria-label="Mapa das ilhas voadoras"
    >
      <style>{CSS}</style>
      <defs>
        {view.seats.map((s) => (
          <filter
            key={s.playerId}
            id={`${tintId}-${s.guild}`}
            x="0"
            y="0"
            width="1"
            height="1"
            colorInterpolationFilters="sRGB"
          >
            <feColorMatrix values={tintMatrix(colorOf(s.playerId))} />
          </filter>
        ))}
      </defs>

      {map.isles.map((isle) => {
        const { resource, number } = view.isles[isle.id] ?? { resource: null, number: null };
        const width = r * 1.66;
        const height = width * ISLE_RATIO;
        return (
          <g key={isle.id} transform={`translate(${isle.x.toFixed(1)} ${isle.y.toFixed(1)})`}>
            {litIsles.includes(isle.id) && (
              <ellipse rx={r * 0.95} ry={r * 0.89} fill={RESOURCE_LOOK.amber.fill} />
            )}
            <ArtMark
              href={resource ? ISLE_ART[resource] : LAIR_ART}
              x={-width / 2}
              y={-height / 2}
              width={width}
              height={height}
              role={resource ? undefined : "img"}
              aria-label={resource ? undefined : LAIR_NAME}
            />
            {resource && (
              <>
                <ResourceMark resource={resource} x={0} y={-r * 0.36} size={r * 0.42} />
                <NumberToken number={number} y={r * 0.16} />
              </>
            )}
          </g>
        );
      })}

      {map.edges.map((e) => {
        const a = map.cloud(e.a);
        const b = map.cloud(e.b);
        if (!a || !b) return null;
        return (
          <line
            key={e.id}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={CLOUD}
            strokeOpacity={0.4}
            strokeWidth={4}
            strokeDasharray="2 11"
            strokeLinecap="round"
          />
        );
      })}
      {map.clouds.map((c) => (
        <CloudShape key={c.id} x={c.x} y={c.y} />
      ))}

      {view.bridges.map((b) => {
        const puffs = bridgePuffs(map, b.edgeId);
        const mid = edgePoint(map, b.edgeId);
        return (
          <g key={b.edgeId} className={props.freshEdge === b.edgeId ? "vt-pop" : undefined}>
            <g filter={`url(#${tintId}-${guildOf(b.playerId)})`}>
              {puffs.map((p, i) => (
                <ArtMark key={i} href={PUFF_ART} x={p.x - 19} y={p.y - 14} width={38} height={28} />
              ))}
            </g>
            {mid && (
              <EmblemMark
                guild={guildOf(b.playerId)}
                color={colorOf(b.playerId)}
                x={mid.x}
                y={mid.y}
                r={11}
              />
            )}
          </g>
        );
      })}

      {view.bases.map((b) => {
        const cloud = map.cloud(b.cloudId);
        if (!cloud) return null;
        return (
          <g
            key={`${b.cloudId}:${b.kind}`}
            className={props.freshCloud === b.cloudId ? "vt-pop" : undefined}
          >
            <g transform={`translate(${cloud.x} ${cloud.y})`}>
              <BaseShape kind={b.kind} />
              <EmblemMark
                guild={guildOf(b.playerId)}
                color={colorOf(b.playerId)}
                x={0}
                y={15}
                r={14}
              />
            </g>
          </g>
        );
      })}

      {props.crowdedClouds?.map((id) => {
        const cloud = map.cloud(id);
        return cloud && <CrowdedMark key={id} x={cloud.x} y={cloud.y} r={17} />;
      })}

      {guardianAt && (
        <g
          className="vt-glide"
          style={{
            transform: `translate(${guardianAt.x}px, ${guardianAt.y - r * (guardianAt.id === map.lairId ? 0.05 : 0.55)}px)`,
          }}
          role="img"
          aria-label={GUARDIAN_NAME}
        >
          <ArtMark
            className="vt-float"
            href={GUARDIAN_ART[guardianAt.id === map.lairId ? "asleep" : "alert"]}
            x={-r * 0.44}
            y={-r * 0.44}
            width={r * 0.88}
            height={r * 0.88}
          />
        </g>
      )}

      {map.isles
        .filter((i) => validIsles.includes(i.id))
        .map((i) => {
          const selected = props.selectedIsle === i.id;
          return (
            <circle
              key={i.id}
              cx={i.x}
              cy={i.y}
              r={r * 0.78}
              fill="transparent"
              stroke={selected ? RESOURCE_LOOK.amber.fill : "#fff"}
              strokeWidth={selected ? 13 : 6}
              className={selected ? undefined : "vt-pulse"}
              role="button"
              aria-label={isleLabel(i.id, view.isles)}
              aria-pressed={selected}
              onClick={() => props.onIsle?.(i.id)}
            />
          );
        })}
      {validEdges.map((id) => {
        const puffs = bridgePuffs(map, id);
        const [first, last] = [puffs[0], puffs.at(-1)];
        if (!first || !last) return null;
        const selected = props.selectedEdge === id;
        const ends = { x1: first.x, y1: first.y, x2: last.x, y2: last.y };
        return (
          <g
            key={id}
            role="button"
            aria-label={`Caminho até a ${cloudLabel(map.edge(id)?.b ?? "", view)}`}
            aria-pressed={selected}
            onClick={() => props.onEdge?.(id)}
          >
            <line
              {...ends}
              stroke={selected ? RESOURCE_LOOK.amber.fill : "#fff"}
              strokeWidth={selected ? 24 : 15}
              strokeLinecap="round"
              className={selected ? undefined : "vt-pulse"}
            />
            <line {...ends} stroke="transparent" strokeWidth={46} strokeLinecap="round" />
          </g>
        );
      })}
      {validClouds.map((id) => {
        const cloud = map.cloud(id);
        if (!cloud) return null;
        const selected = props.selectedCloud === id;
        return (
          <g
            key={id}
            role="button"
            aria-label={cloudLabel(id, view)}
            aria-pressed={selected}
            onClick={() => props.onCloud?.(id)}
          >
            <circle
              cx={cloud.x}
              cy={cloud.y}
              r={27}
              fill="transparent"
              stroke={selected ? RESOURCE_LOOK.amber.fill : "#fff"}
              strokeWidth={selected ? 12 : 7}
              className={selected ? undefined : "vt-pulse"}
            />
            {/* Smaller when chosen: a tap on a bridge that leaves it must not undo it. */}
            <circle cx={cloud.x} cy={cloud.y} r={selected ? 27 : 40} fill="transparent" />
          </g>
        );
      })}
      {props.children}
    </svg>
  );
}

/* ---------------------------------- names ---------------------------------- */

/** "Tecido 8" or "Caverna do Guardião". */
export function isleLabel(isleId: string, isles: PublicView["isles"]): string {
  const isle = isles[isleId];
  if (!isle?.resource) return LAIR_NAME;
  return `${RESOURCE_NAME[isle.resource]} ${isle.number}`;
}

/** "nuvem entre Tecido 8, Vidro 5 e Cobre 3". */
export function cloudLabel(
  cloudId: string,
  view: { mapSize: MapSize; isles: PublicView["isles"] },
): string {
  const names = (mapOf(view.mapSize).cloud(cloudId)?.isles ?? []).map((id) =>
    isleLabel(id, view.isles),
  );
  const last = names.pop();
  return last ? `nuvem entre ${names.join(", ")} e ${last}` : "nuvem";
}

/* ---------------------------------- drawings ---------------------------------- */

function NumberToken({ number, y }: { number: number | null; y: number }) {
  if (number === null) return null;
  const strong = number === 6 || number === 8;
  const luck = 6 - Math.abs(7 - number);
  return (
    <g transform={`translate(0 ${y})`}>
      <ArtMark href={TOKEN_ART} x={-29} y={-29} width={58} height={58} />
      <text
        y={-3}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={33}
        fill={strong ? "#b3261e" : SKY.ink}
      >
        {number}
      </text>
      {Array.from({ length: luck }, (_, i) => (
        <circle
          key={i}
          cx={(i - (luck - 1) / 2) * 7}
          cy={16}
          r={2.5}
          fill={strong ? "#b3261e" : SKY.ink}
        />
      ))}
    </g>
  );
}

function CloudShape({ x, y }: Point) {
  return <ArtMark href={CLOUD_ART} x={x - 30} y={y - 18} width={60} height={36} />;
}

/** "Nobody builds here": a red disc with an X. */
function CrowdedMark({ x, y, r }: Point & { r: number }) {
  const arm = r * 0.42;
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      <circle r={r} fill="#b3261e" stroke="#fff" strokeWidth={r * 0.2} />
      <path
        d={`M${-arm} ${-arm}L${arm} ${arm}M${arm} ${-arm}L${-arm} ${arm}`}
        stroke="#fff"
        strokeWidth={r * 0.28}
        strokeLinecap="round"
      />
    </g>
  );
}

/** The mark alone, for the legend of the map. */
export function CrowdedIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="-11 -11 22 22" className={className} aria-hidden>
      <CrowdedMark x={0} y={0} r={10} />
    </svg>
  );
}

/** Width on the map; the drawings stand on the cloud. */
const BASE_SIZE: Record<BaseKind, number> = { outpost: 56, village: 62, citadel: 72 };

function BaseShape({ kind }: { kind: BaseKind }) {
  const size = BASE_SIZE[kind];
  return (
    <ArtMark
      href={BASE_ART[kind]}
      x={-size / 2}
      y={20 - size}
      width={size}
      height={size}
      preserveAspectRatio="xMidYMax meet"
    />
  );
}

/** A base alone, for menus and legends. */
export function BaseIcon({ kind, className }: { kind: BaseKind; className?: string }) {
  return (
    <Art
      src={BASE_ART[kind]}
      label={BUILD_NAME[kind]}
      className={cn("h-[1.4em] w-[1.4em] align-[-0.3em]", className)}
    />
  );
}

/** The dragon alone, for panels and legends; `head` reads best at text size. */
export function GuardianIcon({
  pose = "head",
  className,
}: {
  pose?: GuardianPose;
  className?: string;
}) {
  return (
    <Art
      src={GUARDIAN_ART[pose]}
      label={GUARDIAN_NAME}
      className={cn("h-[1.4em] w-[1.6em] align-[-0.3em]", className)}
    />
  );
}
