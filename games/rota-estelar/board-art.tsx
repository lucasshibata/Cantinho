import { memo } from "react";
import { ART, padArt, planetArt, tunnelArt } from "./art";
import { LAUNCH, ORBIT, PLANET_CORNER, POSITIONS, SAFE, TUNNEL, type Cell, type Position } from "./board";
import { THEME } from "./theme";

/* The board itself, in SVG: one unit = one square. Nothing here moves. */

/** Fixed little stars between the planets and the path. */
const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: ((i * 37) % 149) / 10,
  y: ((i * 61 + 23) % 149) / 10,
  size: i % 5 === 0 ? 0.1 : 0.05,
}));

function Square({ cell: [row, col], fill, edge }: { cell: Cell; fill: string; edge: string }) {
  return (
    <>
      <rect x={col + 0.05} y={row + 0.05} width={0.9} height={0.9} rx={0.16} fill={edge} />
      <rect x={col + 0.05} y={row + 0.05} width={0.9} height={0.8} rx={0.16} fill={fill} />
    </>
  );
}

/** A tile of the sheet over its flat square, which shows until the image arrives. */
function Tile({ cell, src, fill, edge }: { cell: Cell; src: string; fill: string; edge: string }) {
  return (
    <>
      <Square cell={cell} fill={fill} edge={edge} />
      <image href={src} x={cell[1] + 0.02} y={cell[0] + 0.02} width={0.96} height={0.96} />
    </>
  );
}

/** Size of the 256 px box of the planet, whose radius is 95 px. */
const PLANET_BOX = 5.9;

function Planet({ position }: { position: Position }) {
  const { main, light, dark } = THEME[position];
  const [row, col] = PLANET_CORNER[position];
  return (
    <g transform={`translate(${col} ${row})`}>
      <rect x={0.2} y={0.2} width={5.6} height={5.6} rx={0.6} fill="#1d1540" stroke={main} strokeWidth={0.14} />
      <circle cx={3} cy={3} r={2.15} fill={dark} />
      <image href={planetArt(position)} x={3 - PLANET_BOX / 2} y={3 - PLANET_BOX / 2} width={PLANET_BOX} height={PLANET_BOX} />
      {[2.1, 3.9].map((y) =>
        [2.1, 3.9].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r={0.74} fill="#120a26" stroke={light} strokeWidth={0.09} />),
      )}
    </g>
  );
}

/** Arrow (pointing right in its own square) turned to each position's way in. */
function Arrow({ cell: [row, col], position, fill }: { cell: Cell; position: Position; fill: string }) {
  return (
    <path
      d="M-.24 -.09h.2v-.17l.28 .26l-.28 .26v-.17h-.2z"
      fill={fill}
      transform={`translate(${col + 0.5} ${row + 0.49}) rotate(${position * 90})`}
    />
  );
}

export const BoardArt = memo(function BoardArt({ dimmed }: { dimmed: string }) {
  const off = (p: Position) => dimmed.includes(String(p));
  const launchOwner = (i: number) => POSITIONS.find((p) => LAUNCH[p] === i);
  return (
    <svg viewBox="0 0 15 15" className="absolute inset-0 size-full" aria-hidden="true">
      <rect width={15} height={15} rx={0.5} fill="#0f0a24" />
      {STARS.map((s, i) => (
        <rect key={i} x={s.x} y={s.y} width={s.size} height={s.size} fill="#cfc6ff" />
      ))}
      {POSITIONS.map((p) => (
        <g key={p} opacity={off(p) ? 0.3 : 1}>
          <Planet position={p} />
          {TUNNEL[p].map((cell) => (
            <Tile key={String(cell)} cell={cell} src={tunnelArt(p)} fill={THEME[p].main} edge={THEME[p].dark} />
          ))}
        </g>
      ))}
      {ORBIT.map((cell, i) => {
        const owner = launchOwner(i);
        if (owner !== undefined && !off(owner)) {
          return (
            <g key={i}>
              <Tile cell={cell} src={padArt(owner)} fill={THEME[owner].main} edge={THEME[owner].dark} />
              <Arrow cell={cell} position={owner} fill="#fff" />
            </g>
          );
        }
        const safe = SAFE.has(i);
        return <Tile key={i} cell={cell} src={safe ? ART.station : ART.square} fill={safe ? "#8fd6e6" : "#5b5296"} edge={safe ? "#3f8ba0" : "#3a3266"} />;
      })}
      {/* Last square of the orbit of each color: the way into its tunnel. */}
      {POSITIONS.filter((p) => !off(p)).map((p) => (
        <Arrow key={p} cell={ORBIT[(LAUNCH[p] + 50) % 52] ?? [0, 0]} position={p} fill={THEME[p].light} />
      ))}
      <g>
        <path d="M6 6L7.5 7.5L6 9z" fill={THEME[0].main} opacity={off(0) ? 0.3 : 1} />
        <path d="M6 6L7.5 7.5L9 6z" fill={THEME[1].main} opacity={off(1) ? 0.3 : 1} />
        <path d="M9 6L7.5 7.5L9 9z" fill={THEME[2].main} opacity={off(2) ? 0.3 : 1} />
        <path d="M6 9L7.5 7.5L9 9z" fill={THEME[3].main} opacity={off(3) ? 0.3 : 1} />
        <image href={ART.portal} x={6.4} y={6.4} width={2.2} height={2.2} />
      </g>
    </svg>
  );
});
