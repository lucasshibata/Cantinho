"use client";

import { ATELIER_MULTIPLIER, STRONG_YIELD } from "./constants";
import type { ReactNode } from "react";
import { BRIDGE_COST, WORKSHOP_COST, ATELIER_COST } from "./constants";
import { BundleLine, EmblemMark, ResourceIcon, ResourceMark, SKY } from "./look";
import { ACTION_NAME } from "./texts";
import { RESOURCES } from "./types";

const DEMO_COLORS = ["#ff5d73", "#ffd23f", "#3ecf8e", "#4cc9f0", "#b98cff", "#ff9f45"];

function Scene({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 600 200" className="h-[30vh] max-h-[18rem] w-full" aria-hidden>
      {children}
    </svg>
  );
}

function Island({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M-60 0H60L38 24 10 34-28 26Z"
        fill="#8a5a34"
        stroke={SKY.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <path
        d="M-66 0C-46-18 46-18 66 0Z"
        fill="#8cc65a"
        stroke={SKY.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    </g>
  );
}

function House({
  x,
  y,
  guild,
  tall = false,
}: {
  x: number;
  y: number;
  guild: number;
  tall?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d={tall ? "M-30 0V-52L-15-70 0-54 15-70 30-52V0Z" : "M-26 0V-34L0-56 26-34V0Z"}
        fill={tall ? "#ffc93c" : SKY.cream}
        stroke={SKY.ink}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <EmblemMark guild={guild} color={DEMO_COLORS[guild] ?? SKY.rose} x={0} y={-22} r={17} />
    </g>
  );
}

export function GuildsArt() {
  return (
    <Scene>
      {DEMO_COLORS.map((color, i) => (
        <g key={color} transform={`translate(${55 + i * 98} ${i % 2 ? 145 : 110})`}>
          <Island x={0} y={0} />
          <House x={0} y={-6} guild={i} />
        </g>
      ))}
    </Scene>
  );
}

export function WindArt() {
  return (
    <Scene>
      <Island x={170} y={140} />
      <House x={170} y={134} guild={0} />
      <Island x={430} y={140} />
      <House x={430} y={134} guild={1} tall />
      <path
        d="M30 40H110a16 16 0 1 0-16-16M50 68H140M230 30h60"
        fill="none"
        stroke={SKY.dusk}
        strokeWidth={8}
        strokeLinecap="round"
      />
      {[
        { x: 232, label: `+${STRONG_YIELD}`, resource: "cloth" },
        { x: 492, label: `+${STRONG_YIELD * ATELIER_MULTIPLIER}`, resource: "glass" },
      ].map((m) => (
        <g key={m.label} transform={`translate(${m.x} 60)`}>
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={46}
            fontWeight={900}
            fill={SKY.ink}
          >
            {m.label}
          </text>
          <ResourceMark resource={m.resource as "cloth" | "glass"} x={60} y={0} size={60} />
        </g>
      ))}
    </Scene>
  );
}

export function BankArt() {
  return (
    <div className="flex h-[30vh] max-h-[18rem] flex-col items-center justify-center gap-6">
      <div className="flex gap-6">
        {RESOURCES.map((r) => (
          <ResourceIcon key={r} resource={r} className="h-[5rem] w-[5rem]" />
        ))}
      </div>
      <div className="flex items-center gap-6 text-[3rem] font-black">
        <span className="flex">
          {[0, 1, 2].map((i) => (
            <ResourceIcon key={i} resource="copper" className="h-[4rem] w-[4rem]" />
          ))}
        </span>
        <span>→</span>
        <ResourceIcon resource="amber" className="h-[4rem] w-[4rem]" />
      </div>
    </div>
  );
}

export function PlanArt() {
  return (
    <Scene>
      {[1, 2].map((n) => (
        <g key={n} transform={`translate(${n * 200} 100) rotate(${n === 1 ? -5 : 5})`}>
          <rect
            x={-70}
            y={-85}
            width={140}
            height={170}
            rx={14}
            fill={SKY.dusk}
            stroke={SKY.ink}
            strokeWidth={5}
          />
          <rect
            x={-55}
            y={-70}
            width={110}
            height={140}
            rx={8}
            fill="none"
            stroke={SKY.cream}
            strokeWidth={3}
            strokeDasharray="8 8"
          />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={84}
            fontWeight={900}
            fill={SKY.cream}
          >
            {n}
          </text>
        </g>
      ))}
    </Scene>
  );
}

export function BuildArt() {
  return (
    <div className="flex h-[30vh] max-h-[18rem] items-center justify-center gap-[3rem] text-[1.75rem] font-black">
      {(
        [
          [ACTION_NAME.bridge, BRIDGE_COST],
          [ACTION_NAME.workshop, WORKSHOP_COST],
          [ACTION_NAME.atelier, ATELIER_COST],
        ] as const
      ).map(([name, cost]) => (
        <div
          key={name}
          className="flex flex-col items-center gap-3 rounded-2xl border-4 px-6 py-4"
          style={{ borderColor: SKY.dusk }}
        >
          {name}
          <BundleLine value={cost} className="text-[2rem]" />
        </div>
      ))}
    </div>
  );
}

export function StormArt() {
  return (
    <Scene>
      <Island x={300} y={170} />
      <House x={300} y={164} guild={2} />
      <g transform="translate(300 50)">
        <path
          d="M-120 34a40 40 0 0 1 12-76 56 56 0 0 1 104-14 46 46 0 0 1 78 34 32 32 0 0 1-6 56Z"
          fill="#7b86a8"
          stroke={SKY.ink}
          strokeWidth={5}
        />
        <path
          d="M0 34-22 68H0L-12 96 30 54H8L22 34Z"
          fill="#ffc93c"
          stroke={SKY.ink}
          strokeWidth={4}
          strokeLinejoin="round"
        />
      </g>
    </Scene>
  );
}
