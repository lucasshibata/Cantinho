"use client";

import { cn } from "@party-games/ui";
import { useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { ART } from "./art";
import { isFlick } from "./controller-format";

const MAX_PULL_PX = 90;
const MAX_PUSH_PX = 16;
/** Only the last stretch of the gesture counts for the speed. */
const SPEED_WINDOW_MS = 100;

interface Sample {
  y: number;
  t: number;
}

function vibrate(ms: number): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function")
    navigator.vibrate(ms);
}

/**
 * Dice cup: drag up and let go (a flick) to roll. Pointer Events with capture; only this
 * control uses `touch-action: none`. No phone shaking (it can damage phones). The "Rolar"
 * button next to it does the same, so the cup is never the only way.
 */
export function DiceCup({
  disabled,
  onRoll,
  className,
  disabledLabel = "Sem rolagens",
}: {
  disabled: boolean;
  onRoll: () => void;
  className?: string;
  /** Caption while the cup cannot roll. */
  disabledLabel?: string;
}) {
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef<number | null>(null);
  const samples = useRef<Sample[]>([]);

  const reset = () => {
    startY.current = null;
    samples.current = [];
    setDragging(false);
    setDy(0);
  };

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startY.current = e.clientY;
    samples.current = [{ y: e.clientY, t: e.timeStamp }];
    setDragging(true);
  };

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (startY.current === null) return;
    const drag = e.clientY - startY.current;
    setDy(Math.max(-MAX_PULL_PX, Math.min(MAX_PUSH_PX, drag)));
    const list = samples.current;
    list.push({ y: e.clientY, t: e.timeStamp });
    while (list.length > 2 && e.timeStamp - (list[0]?.t ?? 0) > SPEED_WINDOW_MS) list.shift();
  };

  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    if (startY.current === null) return;
    const drag = e.clientY - startY.current;
    const first = samples.current[0];
    const dt = first ? Math.max(1, e.timeStamp - first.t) : 1;
    const speedUp = first ? (first.y - e.clientY) / dt : 0;
    const throwIt = isFlick(drag, speedUp);
    reset();
    if (throwIt) {
      vibrate(30);
      onRoll();
    }
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onRoll();
    }
  };

  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label="Copo de dados: arraste para cima e solte para rolar"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={reset}
        onKeyDown={onKey}
        // touch-action none: this is a quick-touch control, nothing around it scrolls from here.
        style={{
          touchAction: "none",
          transform: `translateY(${dy}px) rotate(${dy < 0 ? Math.max(-14, dy / 6) : 0}deg)`,
          transition: dragging ? "none" : "transform 220ms ease-out",
        }}
        className={cn(
          "flex h-20 w-20 [@media(max-height:340px)]:h-14 [@media(max-height:340px)]:w-14 select-none items-center justify-center rounded-2xl",
          "focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-300",
          disabled && "opacity-40",
        )}
      >
        <img
          src={ART.cup}
          alt=""
          draggable={false}
          className="pointer-events-none h-full w-full object-contain drop-shadow-md"
        />
      </div>
      <span className="text-center text-xs font-black uppercase tracking-wide text-white/85">
        {disabled ? disabledLabel : "Arraste para cima"}
      </span>
    </div>
  );
}
