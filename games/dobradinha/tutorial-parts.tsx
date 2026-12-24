"use client";

import { Actor, cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { CardView } from "./card-view";
import { PixelNumber } from "./pixel-number";
import type { Card } from "./types";

/* Pieces shared by the tutorial scenes: the real card art, table and sign, sized in cqw. */

export const ART = "/dobradinha";

export const num = (value: number): Card => ({ id: `t${value}`, kind: "number", value });
export const special = (kind: "wild" | "skip" | "reverse"): Card => ({ id: kind, kind, value: 0 });

/** A real card, `w` cqw wide (of the screen it is in). */
export function TCard({ card, w, dimmed, selected }: { card: Card | null; w: number; dimmed?: boolean; selected?: boolean }) {
  return (
    <span className="block leading-[0]" style={{ "--dob-card": `${w}cqw` } as CSSProperties}>
      <CardView card={card} size="fluid" dimmed={dimmed} selected={selected} />
    </span>
  );
}

/** The felt table of the TV (9-slice of the art), centered on (x, y). */
export function Felt({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <Actor x={x} y={y}>
      <div
        style={{
          width: `${w}cqw`,
          height: `${h}cqw`,
          borderStyle: "solid",
          borderWidth: "4cqw 7cqw",
          borderImage: `url(${ART}/mesa.webp) 40 76 fill / 4cqw 7cqw stretch`,
        }}
      />
    </Actor>
  );
}

/** "Em jogo" sign. `value` null = nothing in play. */
export function Sign({ x, y, value, pop = false }: { x: number; y: number; value: number | null; pop?: boolean }) {
  return (
    <Actor x={x} y={y} scale={pop ? 1.2 : 1} ease="pop" z={3}>
      <div className="relative grid place-items-center" style={{ width: "24cqw", aspectRatio: "264 / 182" }}>
        <img src={`${ART}/placa.webp`} alt="" className="absolute inset-0 size-full" />
        <div className="relative flex flex-col items-center gap-[0.6cqw]">
          <span className="text-[1.4em] font-black uppercase leading-none text-white">Em jogo</span>
          <span className="text-amber-300">
            {value === null ? (
              <span className="block text-[3em] font-black leading-none">0</span>
            ) : (
              <PixelNumber value={value} height="6cqw" />
            )}
          </span>
        </div>
      </div>
    </Actor>
  );
}

/** A button drawn like the ones on the phone. `tone` orange is the small square "Comprar". */
export function PhoneButton({
  tone,
  pressed = false,
  off = false,
  className,
  children,
}: {
  tone: "yellow" | "slate" | "orange";
  pressed?: boolean;
  off?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "flex items-center justify-center gap-[0.3em] whitespace-nowrap rounded-[0.6em] px-[0.8em] py-[0.35em] font-black uppercase leading-tight transition-all duration-200",
        tone === "yellow" && "bg-pop-yellow text-ink",
        tone === "slate" && "bg-slate-600 text-white ring-[0.12em] ring-white/40",
        tone === "orange" && "bg-orange-500 text-white",
        pressed && "scale-90 brightness-125",
        off && "opacity-35",
        className,
      )}
    >
      {children}
    </span>
  );
}
