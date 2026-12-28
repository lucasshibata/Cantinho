import { memo } from "react";
import { LAUNCH, ORBIT, PLANET_CORNER, POSITIONS, SAFE, TUNNEL, type Cell, type Position } from "./board";
import { THEME } from "./theme";

/* The board itself, in flat SVG: one unit = one square. Nothing here moves. */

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

/** Space station: a hub and two solar panels. */
function Station({ cell: [row, col] }: { cell: Cell }) {
  return (
    <g transform={`translate(${col} ${row})`}>
      <path d="M.12 .28h.2v.4h-.2zM.68 .28h.2v.4h-.2z" fill="#1c6f86" />
      <path d="M.32 .44h.36v.08h-.36z" fill="#0d3746" />
      <circle cx={0.5} cy={0.48} r={0.17} fill="#fff" />
      <circle cx={0.5} cy={0.48} r={0.08} fill="#1c6f86" />
    </g>
  );
}

function Planet({ position }: { position: Position }) {
  const { main, light, dark } = THEME[position];
  const [row, col] = PLANET_CORNER[position];
  return (
    <g transform={`translate(${col} ${row})`}>
      <rect x={0.2} y={0.2} width={5.6} height={5.6} rx={0.6} fill="#1d1540" stroke={main} strokeWidth={0.14} />
      {position === 1 && <ellipse cx={3} cy={3} rx={2.75} ry={0.8} fill="none" stroke={light} strokeWidth={0.2} transform="rotate(-20 3 3)" />}
      <circle cx={3} cy={3} r={2.35} fill={dark} />
      <circle cx={2.9} cy={2.85} r={2.15} fill={main} />
      {position === 0 && (
        <g fill={dark}>
          <circle cx={3} cy={1.2} r={0.24} />
          <circle cx={4.75} cy={3} r={0.18} />
          <circle cx={1.15} cy={3.05} r={0.2} />
          <circle cx={3} cy={4.7} r={0.17} />
        </g>
      )}
      {position === 1 && <path d="M.95 3.6 A2.75 .8 -20 0 0 5.2 2.1" fill="none" stroke={light} strokeWidth={0.2} />}
      {position === 2 && (
        <g fill={light}>
          <path d="M1.5 1.35h2.8v.2h-2.8zM.85 2.95h4.1v.2h-4.1zM1.6 4.45h2.6v.2h-2.6z" />
        </g>
      )}
      {position === 3 && (
        <g fill={light}>
          <path d="M2.8 .95l.2-.4.2.4.4.2-.4.2-.2.4-.2-.4-.4-.2zM1 3l.15-.3.15.3.3.15-.3.15-.15.3-.15-.3-.3-.15zM4.7 3l.12-.25.13.25.25.12-.25.13-.13.25-.12-.25-.25-.13z" />
        </g>
      )}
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
      transform={`translate(${col + 0.5} ${row + 0.45}) rotate(${position * 90})`}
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
            <g key={String(cell)}>
              <Square cell={cell} fill={THEME[p].main} edge={THEME[p].dark} />
              <rect x={cell[1] + 0.3} y={cell[0] + 0.25} width={0.4} height={0.4} rx={0.2} fill={THEME[p].light} />
            </g>
          ))}
        </g>
      ))}
      {ORBIT.map((cell, i) => {
        const owner = launchOwner(i);
        if (owner !== undefined && !off(owner)) {
          return (
            <g key={i}>
              <Square cell={cell} fill={THEME[owner].main} edge={THEME[owner].dark} />
              <Arrow cell={cell} position={owner} fill="#fff" />
            </g>
          );
        }
        return (
          <g key={i}>
            <Square cell={cell} fill={SAFE.has(i) ? "#8fd6e6" : "#5b5296"} edge={SAFE.has(i) ? "#3f8ba0" : "#3a3266"} />
            {SAFE.has(i) && <Station cell={cell} />}
          </g>
        );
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
        <circle cx={7.5} cy={7.5} r={1.3} fill="none" stroke="#fff" strokeWidth={0.12} />
        <circle cx={7.5} cy={7.5} r={0.5} fill="#120a26" stroke="#ffd60a" strokeWidth={0.14} />
        <path d="M7.5 7.2a.3 .3 0 0 1 .3 .3a.2 .2 0 0 1 -.4 0" fill="none" stroke="#fff" strokeWidth={0.09} />
      </g>
    </svg>
  );
});
