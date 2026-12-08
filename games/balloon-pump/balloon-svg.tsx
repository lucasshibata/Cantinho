"use client";

import type { CSSProperties } from "react";

/** Flat balloon for the phone. `fill` grows from 0 (deflated) to 1 (about to pop). */
export function BalloonSvg({
  color,
  fill,
  className,
  style,
}: {
  color: string;
  fill: number;
  className?: string;
  style?: CSSProperties;
}) {
  const scale = 0.3 + 0.7 * Math.min(1, Math.max(0, fill));
  // Close to popping, the balloon stretches and trembles a little.
  const tense = fill > 0.8;
  return (
    <svg viewBox="0 0 200 260" className={className} style={style} aria-hidden="true">
      <path
        d="M100 196 C 96 214, 112 222, 100 240 S 92 252, 100 258"
        fill="none"
        stroke="rgb(255 255 255 / 0.55)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g
        style={{
          transform: `scale(${scale})`,
          transformOrigin: "100px 196px",
          transition: "transform 160ms cubic-bezier(0.2, 1.6, 0.4, 1)",
          animation: tense ? "balloon-tremble 90ms linear infinite alternate" : undefined,
        }}
      >
        <path
          d="M100 196 C 40 190, 14 130, 22 88 C 30 40, 66 12, 100 12 C 134 12, 170 40, 178 88 C 186 130, 160 190, 100 196 Z"
          fill={color}
        />
        <path d="M92 196 L 108 196 L 104 206 L 96 206 Z" fill={color} />
        <ellipse
          cx="66"
          cy="62"
          rx="16"
          ry="26"
          fill="white"
          opacity="0.45"
          transform="rotate(-25 66 62)"
        />
        <ellipse cx="58" cy="100" rx="6" ry="9" fill="white" opacity="0.3" />
      </g>
      <style>{`@keyframes balloon-tremble { from { translate: -1.5px 0; } to { translate: 1.5px 0; } }`}</style>
    </svg>
  );
}
