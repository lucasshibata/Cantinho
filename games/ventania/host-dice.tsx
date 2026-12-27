"use client";

import { cn } from "@party-games/ui";
import { useEffect, useState } from "react";
import { SKY } from "./look";

const ROLL_ANIMATION_MS = 700;

/** Pip positions on a 3 x 3 grid (0 to 8) for each face. */
const PIPS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export function Die({ value, className }: { value: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={cn("inline-block h-[1em] w-[1em] shrink-0", className)}
      role="img"
      aria-label={String(value)}
    >
      <rect x={4} y={8} width={92} height={90} rx={18} fill={SKY.ink} />
      <rect
        x={4}
        y={3}
        width={92}
        height={90}
        rx={18}
        fill="#fff"
        stroke={SKY.ink}
        strokeWidth={5}
      />
      {(PIPS[value] ?? []).map((spot) => (
        <circle
          key={spot}
          cx={26 + (spot % 3) * 24}
          cy={24 + Math.floor(spot / 3) * 24}
          r={9}
          fill={SKY.ink}
        />
      ))}
    </svg>
  );
}

/** Two big dice that tumble for a moment before showing the roll; remount it to roll again. */
export function RollingDice({ dice }: { dice: readonly [number, number] }) {
  const [faces, setFaces] = useState<readonly [number, number] | null>([1, 6]);
  useEffect(() => {
    let step = 0;
    const id = setInterval(() => {
      step += 1;
      setFaces([(step % 6) + 1, ((step * 5) % 6) + 1]);
    }, 90);
    const stop = setTimeout(() => {
      clearInterval(id);
      setFaces(null);
    }, ROLL_ANIMATION_MS);
    return () => {
      clearInterval(id);
      clearTimeout(stop);
    };
  }, []);
  const shown = faces ?? dice;
  return (
    <div className={cn("flex justify-center gap-[0.25em] text-[7.5em]", faces && "vt-shake")}>
      <Die value={shown[0]} />
      <Die value={shown[1]} />
    </div>
  );
}
