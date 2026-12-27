"use client";

import { Icon, cn } from "@party-games/ui";
import { useEffect, useRef } from "react";
import { OBJECT_ART } from "./art";
import { BaseIcon } from "./board-map";
import {
  BASE_COST,
  BASE_KINDS,
  BASE_PRESTIGE,
  BASE_YIELD,
  BRIDGE_COST,
  INVENTION_COST,
} from "./constants";
import { HOST, RULES } from "./host-texts";
import { Art, BundleLine, SKY } from "./look";
import { BUILD_NAME } from "./texts";

const ROWS = [
  { kind: "bridge", cost: BRIDGE_COST },
  ...BASE_KINDS.map((kind) => ({ kind, cost: BASE_COST[kind] })),
  { kind: "invention", cost: INVENTION_COST },
] as const;

function CostTable() {
  return (
    <table className="w-full text-left">
      <thead className="text-[0.85em]">
        <tr>
          <th className="pr-2">Construção</th>
          <th className="pr-2">Custo</th>
          <th className="px-1 text-center">Rende</th>
          <th className="px-1 text-center" aria-label={HOST.prestige}>
            <Art src={OBJECT_ART.prestige} className="h-[1.3em] w-[1.3em]" />
          </th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map(({ kind, cost }) => {
          const base = kind === "bridge" || kind === "invention" ? null : kind;
          return (
            <tr key={kind} className="border-t-2" style={{ borderColor: SKY.ink }}>
              <th className="py-1 pr-2">
                {base && <BaseIcon kind={base} />} {BUILD_NAME[kind]}
              </th>
              <td className="py-1 pr-2">
                <BundleLine value={cost} />
              </td>
              <td className="px-1 text-center">{base ? BASE_YIELD[base] : "–"}</td>
              <td className="px-1 text-center">{base ? BASE_PRESTIGE[base] : "–"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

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
          tv
            ? "max-w-[64em] rounded-3xl p-[2em] text-[clamp(12px,1.9vh,22px)]"
            : "rounded-t-3xl p-4 text-base",
        )}
        style={{ background: SKY.cream, color: SKY.ink }}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[1.6em] font-black">{HOST.howToPlay}</h2>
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
        <ul className={cn("leading-snug", tv && "columns-2 gap-[2.5em]")}>
          {RULES.map((rule) => (
            <li key={rule.title} className="mb-3 break-inside-avoid">
              <b className="block">{rule.title}</b>
              {rule.text}
            </li>
          ))}
        </ul>
        <CostTable />
      </div>
    </div>
  );
}
