import { memo } from "react";
import { SEASONS } from "./art";
import { MAP_H, STRETCH_ENDS, WORLD_W, nodeX, roadY } from "./host-logic";
import { INK, PAPER, Picture } from "./look";

/** How far each season reaches over the previous one (its left side fades). */
const OVERLAP = 9;

const ROAD = Array.from({ length: Math.ceil(WORLD_W / 6) + 1 }, (_, i) => {
  const x = Math.min(WORLD_W, i * 6);
  return [x, roadY(x)] as const;
});
const roadLine = (offset: number) => ROAD.map(([x, y]) => `${x} ${y + offset}`).join("L");

/** The whole road and its landscape: drawn once, then only moved by the camera. */
export const Backdrop = memo(function Backdrop() {
  const starts = [0, ...STRETCH_ENDS.map((end) => nodeX(end))];
  return (
    <div className="absolute left-0 top-0" style={{ width: `${WORLD_W}em`, height: `${MAP_H}em`, background: PAPER }} aria-hidden>
      {SEASONS.map((src, i) => {
        const from = Math.max(0, (starts[i] ?? 0) - OVERLAP);
        const to = i === SEASONS.length - 1 ? WORLD_W : (starts[i + 1] ?? WORLD_W) + OVERLAP;
        return <Picture key={src} src={src} className="absolute top-0 h-full object-cover" style={{ left: `${from}em`, width: `${to - from}em` }} />;
      })}
      <svg viewBox={`0 0 ${WORLD_W} ${MAP_H}`} className="absolute inset-0 block size-full">
        <path d={`M${roadLine(-1.2)}L${ROAD.map(([x, y]) => `${x} ${y + 1.2}`).reverse().join("L")}Z`} fill="#d9c49a" />
        {[-1.2, 1.2].map((offset) => (
          <path key={offset} d={`M${roadLine(offset)}`} fill="none" stroke={INK} strokeWidth="0.22" opacity="0.55" />
        ))}
        <path d={`M${roadLine(0)}`} fill="none" stroke={INK} strokeWidth="0.18" strokeDasharray="0.6 1.1" opacity="0.45" />
      </svg>
    </div>
  );
});
