"use client";

import { cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { edgePoint, mapOf, MAP_HALF, type GameMap, type MapSize, type Point } from "./map";
import { EmblemMark, RESOURCE_LOOK, ResourceMark, SKY } from "./look";
import { BUILD_NAME, GUARDIAN_NAME, LAIR_NAME, RESOURCE_NAME } from "./texts";
import type { BaseKind, PublicView } from "./types";

/*
 * The map, shared by the TV and the phones: one SVG of 1000 x 1000 units centered on (0, 0). It
 * only draws; what is valid to tap comes from the server. Placeholder drawings: the final art will
 * replace `IsleShape`, `CloudShape`, `BaseShape`, `GuardianShape` and `Lair`. Animations use CSS
 * classes `vt-*` (all off with prefers-reduced-motion).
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

/** Outline of an isle: a wobbly paper cut, one of 4 so that neighbours differ. */
function islePath(seed: number, radius: number): string {
  const points = Array.from({ length: 12 }, (_, i) => {
    const wobble = 1 + 0.06 * Math.sin(i * 2.4 + seed * 1.7) + 0.04 * Math.cos(i * 4.1 + seed);
    const angle = (i / 12) * Math.PI * 2;
    return [Math.cos(angle) * radius * wobble, Math.sin(angle) * radius * wobble * 0.94] as const;
  });
  return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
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

  return (
    <svg
      viewBox={`${-MAP_HALF} ${-MAP_HALF} ${MAP_HALF * 2} ${MAP_HALF * 2}`}
      className={cn("block select-none", props.className)}
      role="group"
      aria-label="Mapa das ilhas voadoras"
    >
      <style>{CSS}</style>

      {map.isles.map((isle, i) => {
        const { resource, number } = view.isles[isle.id] ?? { resource: null, number: null };
        const outline = islePath(i % 4, r * 0.8);
        const lit = litIsles.includes(isle.id);
        return (
          <g key={isle.id} transform={`translate(${isle.x.toFixed(1)} ${isle.y.toFixed(1)})`}>
            <path d={outline} transform="translate(0 9)" fill={SKY.ink} />
            <path d={outline} fill={lit ? RESOURCE_LOOK.amber.fill : SKY.cream} />
            <path
              d={outline}
              transform={lit ? "scale(.84)" : "scale(.9)"}
              fill={resource ? RESOURCE_LOOK[resource].fill : "#6d6a86"}
              fillOpacity={resource ? 0.6 : 1}
            />
            {resource ? (
              <>
                <ResourceMark resource={resource} x={0} y={-r * 0.27} size={r * 0.52} />
                <NumberToken number={number} y={r * 0.29} />
              </>
            ) : (
              <Lair />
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
            {puffs.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={15} fill={SKY.ink} />
            ))}
            {puffs.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={11.5} fill={colorOf(b.playerId)} />
            ))}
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
                y={4}
                r={16}
              />
            </g>
          </g>
        );
      })}

      {guardianAt && (
        <g
          className="vt-glide"
          style={{
            transform: `translate(${guardianAt.x}px, ${guardianAt.y - r * 0.42}px) scale(.85)`,
          }}
          role="img"
          aria-label={GUARDIAN_NAME}
        >
          <GuardianShape />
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
      <circle r={25} fill={SKY.cream} stroke={SKY.ink} strokeWidth={4} />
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
  return (
    <path
      transform={`translate(${x} ${y})`}
      d="M-17 10a9 9 0 0 1 1-18 12 12 0 0 1 22-4 10 10 0 0 1 12 10 7 7 0 0 1-2 12Z"
      fill={CLOUD}
      stroke={SKY.ink}
      strokeWidth={3}
      strokeLinejoin="round"
    />
  );
}

const BASE_PATH: Record<BaseKind, string> = {
  /** Tent. */
  outpost: "M-25 22 0-26 25 22Z",
  /** House with a chimney. */
  village: "M-26 24V-8L0-31 12-20V-29H20V-13L26-8V24Z",
  /** Castle with three towers. */
  citadel: "M-32 26V-26H-20V-14H-8V-38H8V-14H20V-26H32V26Z",
};

function BaseShape({ kind }: { kind: BaseKind }) {
  return (
    <path
      d={BASE_PATH[kind]}
      fill={kind === "citadel" ? RESOURCE_LOOK.amber.fill : SKY.cream}
      stroke={SKY.ink}
      strokeWidth={4}
      strokeLinejoin="round"
    />
  );
}

/** A base alone, for menus and legends. */
export function BaseIcon({ kind, className }: { kind: BaseKind; className?: string }) {
  return (
    <svg
      viewBox="-38 -42 76 72"
      className={cn("inline-block h-[1.4em] w-[1.4em] shrink-0 align-[-0.3em]", className)}
      role="img"
      aria-label={BUILD_NAME[kind]}
    >
      <BaseShape kind={kind} />
    </svg>
  );
}

function Lair() {
  return (
    <g aria-label={LAIR_NAME} role="img">
      <path
        d="M-46 34C-46-8-24-36 0-36S46-8 46 34Z"
        fill="#8c89a6"
        stroke={SKY.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <path d="M-24 34C-24 8-14-8 0-8S24 8 24 34Z" fill={SKY.ink} />
    </g>
  );
}

/** Placeholder of the sky dragon: a coiled green serpent. */
function GuardianShape() {
  return (
    <g className="vt-float">
      {[
        { stroke: SKY.ink, width: 23 },
        { stroke: "#2f9e6b", width: 15 },
      ].map(({ stroke, width }) => (
        <path
          key={width}
          d="M-44 26C-20 40 14 34 10 14S-34 6-28-14 8-34 26-24"
          fill="none"
          stroke={stroke}
          strokeWidth={width}
          strokeLinecap="round"
        />
      ))}
      <path
        d="M14-38 6-58 26-44 40-60 42-38 54-22 34-8 16-14Z"
        fill="#2f9e6b"
        stroke={SKY.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <circle
        cx={32}
        cy={-28}
        r={4.5}
        fill={RESOURCE_LOOK.amber.fill}
        stroke={SKY.ink}
        strokeWidth={2}
      />
    </g>
  );
}

/** The dragon alone, for panels and legends. */
export function GuardianIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-62 -66 124 112"
      className={cn("inline-block h-[1.4em] w-[1.6em] shrink-0 align-[-0.3em]", className)}
      role="img"
      aria-label={GUARDIAN_NAME}
    >
      <GuardianShape />
    </svg>
  );
}
