"use client";

import { Actor, cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { FRAME_ART } from "./art";
import { TileView } from "./tile-view";

/*
 * Peças comuns das cenas do tutorial. Tudo em cqw/%: dentro de um `Phone`, cqw é do celular.
 */

/** Uma peça em (x, y) %, com `size` cqw de largura. Fica montada a cena toda e desliza. */
export function Tile({
  id,
  x,
  y,
  size,
  selected,
  placed,
  show = true,
  opacity,
  rotate,
  delay,
  z = 2,
}: {
  id: string;
  x: number;
  y: number;
  size: number;
  selected?: boolean;
  placed?: boolean;
  show?: boolean;
  opacity?: number;
  rotate?: number;
  delay?: number;
  z?: number;
}) {
  return (
    <Actor x={x} y={y} show={show} opacity={opacity} rotate={rotate} delay={delay} ms={700} z={z}>
      <TileView tileId={id} size={`${size}cqw`} selected={selected} placed={placed} />
    </Actor>
  );
}

/** Caixa de tamanho fixo no palco, com a moldura em 9-slice da arte (mesa ou suporte). */
function Frame({
  image,
  slice,
  border,
  repeat,
  width,
  height,
  className,
  children,
}: {
  image: string;
  slice: string;
  border: string;
  repeat: "round" | "stretch";
  width: number;
  height: number;
  className?: string;
  children?: ReactNode;
}) {
  const style: CSSProperties = {
    width: `${width}cqw`,
    height: `${height}cqw`,
    boxSizing: "border-box",
    borderStyle: "solid",
    borderColor: "transparent",
    borderWidth: border,
    borderImage: `url("${image}") ${slice} fill / ${border} ${repeat}`,
  };
  return (
    <div className={cn(className)} style={style}>
      {children}
    </div>
  );
}

/** A mesa de tijolos. */
export function Mesa({ width, height }: { width: number; height: number }) {
  return (
    <Frame
      image={FRAME_ART.table}
      slice="84 96 86 96"
      border="3cqw 3.4cqw"
      repeat="round"
      width={width}
      height={height}
    />
  );
}

/** O suporte de madeira do celular. */
export function Suporte({ width, height }: { width: number; height: number }) {
  return (
    <Frame
      image={FRAME_ART.rack}
      slice="40 50 48 50"
      border="1.4cqw 1.6cqw"
      repeat="stretch"
      width={width}
      height={height}
    />
  );
}

/** Botão desenhado (como os do celular). `pressed` afunda, `off` apaga. */
export function Button({
  children,
  tone = "yellow",
  pressed = false,
  off = false,
  width,
}: {
  children: ReactNode;
  tone?: "yellow" | "dark";
  pressed?: boolean;
  off?: boolean;
  width: number;
}) {
  return (
    <div
      className={cn(
        "rounded-[2cqw] py-[1.6cqw] text-center font-black leading-tight transition-all duration-200",
        tone === "yellow"
          ? "bg-pop-yellow text-ink"
          : "bg-ink-3 text-white ring-[0.4cqw] ring-white/40",
        off && "opacity-40",
      )}
      style={{
        width: `${width}cqw`,
        fontSize: "1.1em",
        transform: pressed ? "scale(0.9)" : "none",
      }}
    >
      {children}
    </div>
  );
}
