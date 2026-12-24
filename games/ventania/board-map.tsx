"use client";

import { cn } from "@party-games/ui";
import type { ReactNode } from "react";
import {
  BAZAAR,
  BAZAAR_RADIUS,
  EDGES,
  ISLES,
  ISLE_RADIUS,
  MAP_HALF,
  SECTORS,
  nodePoint,
  polar,
  type Point,
  type Sector,
} from "./map";
import { EmblemMark, RESOURCE_LOOK, ResourceMark, SKY } from "./look";
import { RESOURCE_NAME, SECTOR_NAME, SECTOR_SHORT } from "./texts";
import type { PublicView } from "./types";

/*
 * The map, shared by the TV and the phones: one SVG of 1000 x 1000 units centered on (0, 0). It
 * only draws; what is valid to tap comes from the server. Animations use CSS classes `vt-*`
 * (all off with prefers-reduced-motion).
 */
const CSS = `
@keyframes vt-pulse { 0%, 100% { opacity: .45; } 50% { opacity: 1; } }
@keyframes vt-pop { 0% { transform: scale(0); } 70% { transform: scale(1.25); } 100% { transform: scale(1); } }
@keyframes vt-rope { from { stroke-dashoffset: 100; } to { stroke-dashoffset: 0; } }
@keyframes vt-gust { 0% { opacity: 0; transform: translateX(-60px); } 40% { opacity: .9; } 100% { opacity: 0; transform: translateX(60px); } }
.vt-pulse { animation: vt-pulse 1.1s ease-in-out infinite; }
.vt-pop { animation: vt-pop .55s ease-out both; transform-box: fill-box; transform-origin: center; }
.vt-rope { animation: vt-rope .9s ease-out both; }
.vt-gust { animation: vt-gust 1.8s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .vt-pulse, .vt-pop, .vt-rope, .vt-gust { animation: none; }
}
`;

/** Outline of an isle: a wobbly paper cut, one of 4 so that neighbours differ. */
function islePath(seed: number, radius: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const wobble = 1 + 0.07 * Math.sin(i * 2.4 + seed * 1.7) + 0.04 * Math.cos(i * 4.1 + seed);
    const angle = (i / 10) * Math.PI * 2;
    return [Math.cos(angle) * radius * wobble, Math.sin(angle) * radius * wobble * 0.94] as const;
  });
  return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z`;
}

/** Wedge of one sector, from just outside the Bazar to the edge of the map. */
export function sectorPath(sector: Sector): string {
  const p = (r: number, s: number) => {
    const q = polar(r, s);
    return `${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
  };
  return `M${p(88, sector - 0.5)}L${p(494, sector - 0.5)}A494 494 0 0 1 ${p(494, sector + 0.5)}L${p(88, sector + 0.5)}A88 88 0 0 0 ${p(88, sector - 0.5)}Z`;
}

/** Ends of the i-th of n parallel ropes of an edge, cut at the border of the nodes. */
export function bridgeLine(a: string, b: string, lane: number, lanes: number): [Point, Point] {
  const p = nodePoint(a);
  const q = nodePoint(b);
  const length = Math.hypot(q.x - p.x, q.y - p.y);
  const u = { x: (q.x - p.x) / length, y: (q.y - p.y) / length };
  const shift = (lane - (lanes - 1) / 2) * 22;
  const cut = (node: string) => (node === BAZAAR ? BAZAAR_RADIUS : ISLE_RADIUS) - 8;
  return [
    { x: p.x + u.x * cut(a) - u.y * shift, y: p.y + u.y * cut(a) + u.x * shift },
    { x: q.x - u.x * cut(b) - u.y * shift, y: q.y - u.y * cut(b) + u.x * shift },
  ];
}

/** Where the i-th building of an isle sits. */
export function buildingPoint(nodeId: string, index: number): Point {
  const p = nodePoint(nodeId);
  return { x: p.x + (index === 0 ? -27 : 27), y: p.y + 27 };
}

export interface BoardMapProps {
  view: Pick<PublicView, "isles" | "buildings" | "bridges" | "seats" | "wind" | "storm">;
  /** Player id -> room color. */
  colors: Readonly<Record<string, string>>;
  /** Paint the wind sectors (strong and breeze). */
  showWind?: boolean;
  /** Pulsing, tappable targets. */
  validNodes?: readonly string[];
  validEdges?: readonly string[];
  selectedNode?: string | null;
  selectedEdge?: string | null;
  onNode?: (nodeId: string) => void;
  onEdge?: (edgeId: string) => void;
  /** Tappable sectors (storm vote, vane). */
  validSectors?: readonly Sector[];
  selectedSector?: Sector | null;
  onSector?: (sector: Sector) => void;
  /** Just built: these animate in. */
  freshNode?: { nodeId: string; playerId: string } | null;
  freshBridge?: { edgeId: string; playerId: string } | null;
  /** Extra SVG in map units, drawn on top. */
  children?: ReactNode;
  className?: string;
}

export function BoardMap(props: BoardMapProps) {
  const {
    view,
    colors,
    showWind = false,
    validNodes = [],
    validEdges = [],
    validSectors = [],
  } = props;
  const guildOf = (id: string) => view.seats.find((s) => s.playerId === id)?.guild ?? 0;
  const colorOf = (id: string) => colors[id] ?? "#94a3b8";
  const picking = validNodes.length + validEdges.length > 0;

  return (
    <svg
      viewBox={`${-MAP_HALF} ${-MAP_HALF} ${MAP_HALF * 2} ${MAP_HALF * 2}`}
      className={cn("block select-none", props.className)}
      role="group"
      aria-label="Mapa das ilhotas"
    >
      <style>{CSS}</style>
      <circle r={494} fill={SKY.dusk} stroke={SKY.cream} strokeWidth={5} />
      {SECTORS.map((s) => {
        const strong = showWind && view.wind?.strong === s;
        const breeze = showWind && view.wind?.breeze === s;
        const storm = view.storm?.sector === s;
        const selected = props.selectedSector === s;
        const fill = selected
          ? SKY.peach
          : storm
            ? "#1c1633"
            : strong
              ? "#3f8fc4"
              : breeze
                ? "#7a6bb5"
                : s % 2
                  ? "#543570"
                  : SKY.dusk;
        return <path key={s} d={sectorPath(s)} fill={fill} stroke={SKY.night} strokeWidth={2} />;
      })}
      {view.storm && <StormClouds sector={view.storm.sector} />}
      {showWind && view.wind && (
        <>
          <Gusts sector={view.wind.strong} lines={6} />
          <Gusts sector={view.wind.breeze} lines={3} />
        </>
      )}

      {EDGES.map((e) => {
        const p = nodePoint(e.a);
        const q = nodePoint(e.b);
        return (
          <line
            key={e.id}
            x1={p.x}
            y1={p.y}
            x2={q.x}
            y2={q.y}
            stroke={SKY.cream}
            strokeOpacity={0.35}
            strokeWidth={4}
            strokeDasharray="3 12"
            strokeLinecap="round"
          />
        );
      })}
      {EDGES.map((e) => {
        const own = view.bridges.filter((b) => b.edgeId === e.id);
        return own.map((b, lane) => {
          const [p, q] = bridgeLine(e.a, e.b, lane, own.length);
          const fresh =
            props.freshBridge?.edgeId === e.id && props.freshBridge.playerId === b.playerId;
          const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
          return (
            <g key={b.playerId}>
              <line
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                stroke={SKY.ink}
                strokeWidth={17}
                strokeLinecap="round"
              />
              <line
                x1={p.x}
                y1={p.y}
                x2={q.x}
                y2={q.y}
                pathLength={100}
                stroke={colorOf(b.playerId)}
                strokeWidth={11}
                strokeLinecap="round"
                strokeDasharray={fresh ? "100" : undefined}
                className={fresh ? "vt-rope" : undefined}
              />
              <EmblemMark
                guild={guildOf(b.playerId)}
                color={colorOf(b.playerId)}
                x={mid.x}
                y={mid.y}
                r={11}
              />
            </g>
          );
        });
      })}

      <g>
        <circle r={BAZAAR_RADIUS + 5} cy={7} fill={SKY.ink} />
        <circle r={BAZAAR_RADIUS} fill={SKY.peach} stroke={SKY.cream} strokeWidth={5} />
        {/* striped tent */}
        <path
          d="M-42 6 0-34 42 6Z"
          fill={SKY.cream}
          stroke={SKY.ink}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <path
          d="M-14 6 0-34 14 6Z"
          fill={SKY.rose}
          stroke={SKY.ink}
          strokeWidth={3}
          strokeLinejoin="round"
        />
        <path
          d="M-34 6h68v14h-68Z"
          fill={SKY.rose}
          stroke={SKY.ink}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <text y={45} textAnchor="middle" fontSize={23} fontWeight={900} fill={SKY.ink}>
          Bazar
        </text>
      </g>

      {ISLES.map((isle, i) => {
        const p = nodePoint(isle.id);
        const resource = view.isles[isle.id];
        if (!resource) return null;
        const look = RESOURCE_LOOK[resource];
        const outline = islePath(i % 4, ISLE_RADIUS);
        const dim = view.storm?.sector === isle.sector;
        return (
          <g key={isle.id} transform={`translate(${p.x} ${p.y})`} opacity={dim ? 0.7 : 1}>
            <path d={outline} transform="translate(0 9)" fill={SKY.ink} />
            <path d={outline} fill={SKY.cream} />
            <path d={outline} transform="scale(.86)" fill={look.fill} fillOpacity={0.55} />
            <ResourceMark resource={resource} x={0} y={-12} size={54} />
          </g>
        );
      })}
      {ISLES.map((isle) =>
        view.buildings
          .filter((b) => b.nodeId === isle.id)
          .map((b, index) => {
            const p = buildingPoint(isle.id, index);
            const fresh =
              props.freshNode?.nodeId === isle.id && props.freshNode.playerId === b.playerId;
            return (
              <g key={b.playerId} className={fresh ? "vt-pop" : undefined}>
                {/* workshop = house; atelier = taller house with two gold flags */}
                <path
                  d={
                    b.kind === "atelier"
                      ? "M-25 25V-17L-12-34 0-19 12-34 25-17V25Z"
                      : "M-22 23V-9L0-29 22-9V23Z"
                  }
                  transform={`translate(${p.x} ${p.y})`}
                  fill={b.kind === "atelier" ? RESOURCE_LOOK.amber.fill : SKY.cream}
                  stroke={SKY.ink}
                  strokeWidth={4}
                  strokeLinejoin="round"
                />
                <EmblemMark
                  guild={guildOf(b.playerId)}
                  color={colorOf(b.playerId)}
                  x={p.x}
                  y={p.y + 4}
                  r={17}
                />
              </g>
            );
          }),
      )}

      {SECTORS.map((s) => {
        // Between sectors, so that the label never covers an isle.
        const p = polar(474, s + 0.24);
        return (
          <g key={s} transform={`translate(${p.x} ${p.y})`} aria-hidden>
            <circle r={19} fill={SKY.night} stroke={SKY.cream} strokeWidth={2.5} />
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={18}
              fontWeight={900}
              fill={SKY.cream}
            >
              {SECTOR_SHORT[s]}
            </text>
          </g>
        );
      })}

      {EDGES.filter((e) => validEdges.includes(e.id)).map((e) => {
        const [p, q] = bridgeLine(e.a, e.b, 0, 1);
        const selected = props.selectedEdge === e.id;
        return (
          <g
            key={e.id}
            role="button"
            aria-label={`Ponte entre ${nodeLabel(e.a, view.isles)} e ${nodeLabel(e.b, view.isles)}`}
            aria-pressed={selected}
            onClick={() => props.onEdge?.(e.id)}
          >
            <line
              x1={p.x}
              y1={p.y}
              x2={q.x}
              y2={q.y}
              stroke={selected ? RESOURCE_LOOK.amber.fill : "#fff"}
              strokeWidth={selected ? 20 : 13}
              strokeLinecap="round"
              className={selected ? undefined : "vt-pulse"}
            />
            <line
              x1={p.x}
              y1={p.y}
              x2={q.x}
              y2={q.y}
              stroke="transparent"
              strokeWidth={64}
              strokeLinecap="round"
            />
          </g>
        );
      })}
      {ISLES.filter((i) => validNodes.includes(i.id)).map((i) => {
        const p = nodePoint(i.id);
        const selected = props.selectedNode === i.id;
        return (
          <g
            key={i.id}
            role="button"
            aria-label={nodeLabel(i.id, view.isles)}
            aria-pressed={selected}
            onClick={() => props.onNode?.(i.id)}
          >
            <circle
              cx={p.x}
              cy={p.y}
              r={ISLE_RADIUS + 9}
              fill="transparent"
              stroke={selected ? RESOURCE_LOOK.amber.fill : "#fff"}
              strokeWidth={selected ? 13 : 8}
              className={selected ? undefined : "vt-pulse"}
            />
          </g>
        );
      })}
      {!picking &&
        validSectors.map((s) => (
          <path
            key={s}
            d={sectorPath(s)}
            fill="transparent"
            stroke={props.selectedSector === s ? RESOURCE_LOOK.amber.fill : "#fff"}
            strokeWidth={props.selectedSector === s ? 12 : 5}
            className={props.selectedSector === s ? undefined : "vt-pulse"}
            role="button"
            aria-label={SECTOR_NAME[s]}
            aria-pressed={props.selectedSector === s}
            onClick={() => props.onSector?.(s)}
          />
        ))}
      {props.children}
    </svg>
  );
}

export function nodeLabel(nodeId: string, isles: PublicView["isles"]): string {
  if (nodeId === BAZAAR) return "Grande Bazar";
  const isle = ISLES.find((i) => i.id === nodeId);
  const resource = isles[nodeId];
  if (!isle || !resource) return "ilhota";
  return `ilhota de ${RESOURCE_NAME[resource]} (${SECTOR_NAME[isle.sector]})`;
}

function StormClouds({ sector }: { sector: Sector }) {
  return (
    <g aria-hidden>
      {(
        [
          [232, -0.2],
          [368, 0.22],
          [370, -0.27],
          [470, -0.12],
        ] as const
      ).map(([r, d]) => {
        const p = polar(r, sector + d);
        return (
          <g key={`${r}${d}`} transform={`translate(${p.x} ${p.y})`}>
            <path
              d="M-34 14a15 15 0 0 1 4-29 21 21 0 0 1 39-5 17 17 0 0 1 21 34Z"
              fill="#7b86a8"
              stroke={SKY.ink}
              strokeWidth={4}
            />
            <path
              d="M2 14-7 30H2L-3 44 13 24H5L10 14Z"
              fill={RESOURCE_LOOK.amber.fill}
              stroke={SKY.ink}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
          </g>
        );
      })}
    </g>
  );
}

function Gusts({ sector, lines }: { sector: Sector; lines: number }) {
  return (
    <g aria-hidden>
      {Array.from({ length: lines }, (_, i) => {
        const p = polar(205 + ((i * 97) % 260), sector + (((i * 37) % 60) - 30) / 100);
        return (
          <g key={i} transform={`translate(${p.x} ${p.y})`}>
            <path
              className="vt-gust"
              style={{ animationDelay: `${i * 0.23}s` }}
              d="M-36 0H18a9 9 0 1 0-9-9M-22 12H34"
              fill="none"
              stroke={SKY.cream}
              strokeWidth={5}
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </g>
  );
}
