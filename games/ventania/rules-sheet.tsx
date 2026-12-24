"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { ATELIER_COST, BRIDGE_COST, INVENTION_COST, WORKSHOP_COST } from "./constants";
import { HOST, RULES } from "./host-texts";
import { BundleLine, SKY } from "./look";
import { ACTION_NAME } from "./texts";

const COSTS = [
  [ACTION_NAME.bridge, BRIDGE_COST],
  [ACTION_NAME.workshop, WORKSHOP_COST],
  [ACTION_NAME.atelier, ATELIER_COST],
  [ACTION_NAME.invention, INVENTION_COST],
] as const;

/** "Como jogar" for the TV (`tv`, centered box) and the phone (bottom sheet). */
export function RulesSheet({ tv = false, onClose }: { tv?: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div
      className={cn(
        "fixed inset-0 z-40 flex bg-black/70",
        tv ? "items-center justify-center p-[2rem]" : "items-end",
      )}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={HOST.howToPlay}
        className={cn(
          "flex max-h-[92dvh] w-full touch-manipulation flex-col gap-3 overflow-y-auto outline-none",
          tv ? "max-w-[76rem] rounded-3xl p-[2rem]" : "rounded-t-3xl p-4",
        )}
        style={{ background: SKY.cream, color: SKY.ink }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className={cn("font-black", tv ? "text-[2.25rem]" : "text-2xl")}>{HOST.howToPlay}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={HOST.close}
            className="flex min-h-12 min-w-12 items-center justify-center rounded-full text-2xl focus-visible:outline-4 focus-visible:outline-amber-500"
            style={{ background: SKY.night, color: SKY.cream }}
          >
            <Icon name="close" />
          </button>
        </div>
        <ul
          className={cn("leading-snug", tv ? "columns-2 gap-[2.5rem] text-[1.3rem]" : "text-base")}
        >
          {RULES.map((rule) => (
            <li key={rule.title} className="mb-3 break-inside-avoid">
              <b className="block">{rule.title}</b>
              {rule.text}
            </li>
          ))}
        </ul>
        <ul
          className={cn(
            "flex flex-wrap gap-x-6 gap-y-2 font-bold",
            tv ? "text-[1.3rem]" : "text-base",
          )}
        >
          {COSTS.map(([name, cost]) => (
            <li key={name} className="flex items-center gap-2">
              {name}: <BundleLine value={cost} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
