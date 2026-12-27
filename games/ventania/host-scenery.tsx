"use client";

import { SKY } from "./look";

/* Own animations of the TV; the map's ones live in `board-map.tsx`. */
const CSS = `
@keyframes vt-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-14px); } }
@keyframes vt-drift { from { transform: translateX(-40px); } to { transform: translateX(40px); } }
@keyframes vt-card { from { opacity: 0; transform: translateY(1.2rem) rotate(-2deg) scale(.94); } to { opacity: 1; transform: none; } }
@keyframes vt-shake { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg) translateY(-6px); } }
@keyframes vt-jump { 0% { opacity: 0; transform: translateY(34px) scale(.3); } 60% { opacity: 1; transform: translateY(-16px) scale(1.2); } 100% { opacity: 1; transform: none; } }
.vt-bob { animation: vt-bob 7s ease-in-out infinite; }
.vt-shake { animation: vt-shake .35s ease-in-out infinite; }
.vt-drift { animation: vt-drift 18s ease-in-out infinite alternate; }
.vt-card { animation: vt-card .45s ease-out both; }
.vt-jump { animation: vt-jump .8s ease-out both; transform-box: fill-box; transform-origin: center; }
@media (prefers-reduced-motion: reduce) {
  .vt-bob, .vt-shake, .vt-drift, .vt-card, .vt-jump { animation: none; }
}
`;

function Balloon({
  x,
  y,
  size,
  color,
  delay,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
  delay: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <g className="vt-bob" style={{ animationDelay: `${delay}s` }}>
        <path
          d="M0-60C34-60 46-34 40-12 34 10 14 26 8 40H-8C-14 26-34 10-40-12-46-34-34-60 0-60Z"
          fill={color}
        />
        <path d="M0-60C16-48 18-6 6 40H-6C-18-6-16-48 0-60Z" fill={SKY.cream} />
        <path d="M-8 40-6 54M8 40 6 54" stroke={SKY.ink} strokeWidth={2} />
        <path d="M-11 54h22l-3 16h-16Z" fill="#8a5a34" />
      </g>
    </g>
  );
}

function Cloud({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path
        className="vt-drift"
        d="M-90 20a30 30 0 0 1 12-58 46 46 0 0 1 84-12 36 36 0 0 1 60 30 26 26 0 0 1-4 40Z"
        fill="#7a5590"
      />
    </g>
  );
}

/** Flat paper sky at dusk, above the site background. */
export function Scenery() {
  return (
    <>
      <style>{CSS}</style>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0"
        style={{ zIndex: -1, background: SKY.night }}
      >
        <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="h-full w-full">
          <path d="M0 260Q400 200 800 270T1600 240V900H0Z" fill="#3d2d63" />
          <path d="M0 560Q300 470 700 570T1600 520V900H0Z" fill={SKY.dusk} />
          <Cloud x={250} y={180} size={1.2} />
          <Cloud x={1150} y={110} size={0.9} />
          <Cloud x={1480} y={430} size={1.1} />
          <path d="M0 800Q200 730 460 790T960 800T1600 750V900H0Z" fill={SKY.rose} />
          <path d="M0 862Q380 820 820 866T1600 840V900H0Z" fill={SKY.peach} />
          <Balloon x={90} y={790} size={0.8} color={SKY.peach} delay={0} />
          <Balloon x={1530} y={160} size={0.9} color={SKY.rose} delay={-3} />
          <Balloon x={455} y={60} size={0.45} color="#7fd3ea" delay={-5} />
        </svg>
      </div>
    </>
  );
}
