"use client";

import { Icon } from "@party-games/ui";
import type { ReactNode } from "react";
import { BaseIcon, GuardianIcon } from "./board-map";
import {
  BASE_COST,
  BASE_KINDS,
  BRIDGE_COST,
  GUARDIAN_ROLL,
  INVENTION_COST,
  TARGET_PRESTIGE,
} from "./constants";
import { Die } from "./host-dice";
import { BundleLine, RESOURCE_LOOK, ResourceIcon, ResourceMark, SKY } from "./look";
import { BUILD_NAME } from "./texts";
import { RESOURCES, type Resource } from "./types";

/** Height shared by the drawings, so the card never jumps. */
const BOX = "flex h-[15em] w-full shrink-0 items-center justify-center gap-[3em]";

function Scene({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 600 220" className="h-full w-full" aria-hidden>
      {children}
    </svg>
  );
}

/** A small isle of the board: hexagon, resource and number. */
function Isle({
  x,
  y,
  resource,
  number,
}: {
  x: number;
  y: number;
  resource: Resource;
  number: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path
        d="M0-62 54-31V31L0 62-54 31V-31Z"
        fill={RESOURCE_LOOK[resource].fill}
        stroke={SKY.ink}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <ResourceMark resource={resource} x={0} y={-18} size={44} />
      <circle cy={25} r={19} fill={SKY.cream} stroke={SKY.ink} strokeWidth={3} />
      <text y={25} textAnchor="middle" dominantBaseline="central" fontSize={26} fill={SKY.ink}>
        {number}
      </text>
    </g>
  );
}

export function IslesArt() {
  return (
    <div className={BOX}>
      <div className="flex gap-[1em]">
        {RESOURCES.map((r) => (
          <ResourceIcon key={r} resource={r} className="h-[5em] w-[5em]" />
        ))}
      </div>
      <p className="flex items-center gap-[0.2em] text-[5em] font-black">
        <Icon name="star" /> {TARGET_PRESTIGE}
      </p>
    </div>
  );
}

export function CloudArt() {
  return (
    <div className={BOX}>
      <Scene>
        <Isle x={246} y={79} resource="cloth" number={5} />
        <Isle x={354} y={79} resource="glass" number={9} />
        <Isle x={300} y={173} resource="seeds" number={4} />
        <circle cx={300} cy={110} r={33} fill="#dfe9ff" stroke={SKY.ink} strokeWidth={4} />
        <foreignObject x={274} y={82} width={52} height={52}>
          <BaseIcon kind="outpost" className="block h-full w-full" />
        </foreignObject>
      </Scene>
    </div>
  );
}

export function DiceArt() {
  return (
    <div className={BOX}>
      <span className="flex gap-[0.2em] text-[6em]">
        <Die value={3} />
        <Die value={5} />
      </span>
      <span className="text-[4em] font-black">→</span>
      <svg viewBox="-60 -66 120 132" className="h-[11em] w-[10em]" aria-hidden>
        <Isle x={0} y={0} resource="amber" number={8} />
      </svg>
    </div>
  );
}

export function BuildArt() {
  const items = [
    { key: "bridge", cost: BRIDGE_COST, art: <Puffs /> },
    ...BASE_KINDS.map((kind) => ({
      key: kind,
      cost: BASE_COST[kind],
      art: <BaseIcon kind={kind} className="h-[5em] w-[5em]" />,
    })),
  ] as const;
  return (
    <div className={BOX}>
      {items.map((item) => (
        <div key={item.key} className="flex flex-col items-center gap-[0.5em]">
          {item.art}
          <span className="text-[1.5em] font-black">{BUILD_NAME[item.key]}</span>
          <BundleLine value={item.cost} className="text-[1.6em]" />
        </div>
      ))}
    </div>
  );
}

function Puffs() {
  return (
    <svg viewBox="0 0 100 40" className="h-[5em] w-[7em]" aria-hidden>
      {[14, 38, 62, 86].map((x) => (
        <circle key={x} cx={x} cy={20} r={12} fill="#dfe9ff" stroke={SKY.ink} strokeWidth={3} />
      ))}
    </svg>
  );
}

export function TradeArt() {
  return (
    <div className={BOX}>
      <span className="flex items-center gap-[0.3em] text-[4em] font-black">
        <ResourceIcon resource="copper" />
        <Icon name="handshake" />
        <ResourceIcon resource="amber" />
      </span>
      <span className="flex flex-col items-center gap-[0.3em]">
        <Icon name="scroll" className="text-[5em]" />
        <span className="text-[1.5em] font-black">{BUILD_NAME.order}</span>
      </span>
      <span className="flex flex-col items-center gap-[0.3em]">
        <Icon name="magic" className="text-[5em]" />
        <span className="text-[1.5em] font-black">{BUILD_NAME.invention}</span>
        <BundleLine value={INVENTION_COST} className="text-[1.6em]" />
      </span>
    </div>
  );
}

export function GuardianArt() {
  return (
    <div className={BOX}>
      <span className="flex items-center gap-[0.2em] text-[6em] font-black">{GUARDIAN_ROLL}</span>
      <GuardianIcon className="h-[13em] w-[15em]" />
    </div>
  );
}
