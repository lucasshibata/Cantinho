"use client";

import { Icon, cn } from "@party-games/ui";
import { SLOT_ICON, SLOT_LABEL, signed } from "./labels";
import type { Card, ItemCard, Slot } from "./types";

/** Character art (apps/web/public), transparent background, 794x912. */
const DOLL_IMAGE = "/dungeon-hero.webp";
const DOLL_WIDTH = 794;
const DOLL_HEIGHT = 912;

/** CSS `inset()` boxes (top right bottom left, in %) covering each body part on the art. */
const REGION = {
  head: "inset(0% 36% 73% 36%)",
  armor: "inset(26% 37% 41% 37%)",
  leftHand: "inset(22% 77% 63% 0%)",
  rightHand: "inset(22% 0% 63% 77%)",
  feet: "inset(76% 0% 0% 0%)",
} as const;

function itemsOf(equipped: Card[]): ItemCard[] {
  return equipped.filter((card): card is ItemCard => card.kind === "item");
}

function handsUsed(items: ItemCard[]): number {
  return items.reduce((sum, item) => sum + (item.hands ?? 1), 0);
}

/** The art sits in the middle half; slot labels live in the side columns, with arrows to the body. */
const ART_WIDTH_PCT = 50;
const ART_LEFT_PCT = (100 - ART_WIDTH_PCT) / 2;
const BOX_RATIO = DOLL_WIDTH / (ART_WIDTH_PCT / 100) / DOLL_HEIGHT;
/** SVG viewBox height for a width of 100, so arrows are never stretched. */
const BOX_HEIGHT = 100 / BOX_RATIO;

/** Hand-drawn style arrows (label side -> body part), in viewBox units. */
const ARROW: Record<Slot, string> = {
  head: "M24.5 3.5 Q33 0.5 42 6.5",
  armor: "M24.5 27 Q33 33 43.5 24.5",
  hands: "M75 9.5 Q71.5 10.5 70.5 16.5",
  feet: "M75 43 Q69 53 59.5 50.5",
};

const TEXT_SHADOW = "[text-shadow:0_1px_3px_#000,0_0_6px_#000,0_0_2px_#000]";

function SlotArrow({ slot, filled }: { slot: Slot; filled: boolean }) {
  const d = ARROW[slot];
  const ink = filled ? "#fde68a" : "#e2e8f0";
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={filled ? 1 : 0.75}>
      <path d={d} stroke="#2b1b0a" strokeWidth={1.7} markerEnd="url(#doll-head-dark)" />
      <path
        d={d}
        stroke={ink}
        strokeWidth={0.8}
        strokeDasharray={filled ? undefined : "1.6 1.4"}
        markerEnd={filled ? "url(#doll-head-fill)" : "url(#doll-head-empty)"}
      />
    </g>
  );
}

function SlotLabel({
  slot,
  items,
  className,
  align,
}: {
  slot: Slot;
  items: ItemCard[];
  className: string;
  align: "left" | "right";
}) {
  const filled = items.length > 0;
  return (
    <div
      className={cn(
        "absolute flex w-[24%] flex-col gap-0.5 text-sm font-bold leading-tight text-white",
        align === "right" ? "items-end text-right" : "items-start text-left",
        TEXT_SHADOW,
        className,
      )}
    >
      <span className="flex items-center gap-1 text-xs font-black uppercase tracking-wide text-amber-200">
        <Icon name={SLOT_ICON[slot]} /> {SLOT_LABEL[slot]}
      </span>
      {filled ? (
        items.map((item) => (
          <span key={item.id}>
            {item.name} <span className="font-black text-amber-200">{signed(item.bonus)}</span>
          </span>
        ))
      ) : (
        <span className="text-white/80">Vazio</span>
      )}
    </div>
  );
}

/** The hero; each body part lights up when its slot has an equipped item. */
export function EquipmentDoll({ equipped, className }: { equipped: Card[]; className?: string }) {
  const items = itemsOf(equipped);
  const bySlot = (slot: Slot): ItemCard[] => items.filter((item) => item.slot === slot);
  const head = bySlot("head");
  const armor = bySlot("armor");
  const feet = bySlot("feet");
  const hands = bySlot("hands");
  const used = handsUsed(hands);
  const lit: string[] = [];
  if (head.length) lit.push(REGION.head);
  if (armor.length) lit.push(REGION.armor);
  if (feet.length) lit.push(REGION.feet);
  if (used >= 1) lit.push(REGION.leftHand);
  if (used >= 2) lit.push(REGION.rightHand);
  return (
    <div
      role="img"
      aria-label={`Equipamento: ${items.length === 0 ? "nenhum item" : items.map((item) => item.name).join(", ")}`}
      className={cn("relative w-full", className)}
      style={{ aspectRatio: String(BOX_RATIO) }}
    >
      <div
        className="absolute inset-y-0"
        style={{ left: `${ART_LEFT_PCT}%`, width: `${ART_WIDTH_PCT}%` }}
      >
        {/* Dim base: the hero without gear. */}
        <img
          src={DOLL_IMAGE}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none opacity-40 grayscale"
        />
        {/* Full colour, only inside the regions that have gear. */}
        {lit.map((clip) => (
          <img
            key={clip}
            src={DOLL_IMAGE}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none"
            style={{ clipPath: clip }}
          />
        ))}
      </div>
      <svg
        viewBox={`0 0 100 ${BOX_HEIGHT}`}
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <marker id="doll-head-dark" viewBox="0 0 6 6" refX="4.5" refY="3" markerWidth="4" markerHeight="4" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M1 0.8 L5 3 L1 5.2" fill="none" stroke="#2b1b0a" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </marker>
          <marker id="doll-head-fill" viewBox="0 0 6 6" refX="4.5" refY="3" markerWidth="4" markerHeight="4" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M1 0.8 L5 3 L1 5.2" fill="none" stroke="#fde68a" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" />
          </marker>
          <marker id="doll-head-empty" viewBox="0 0 6 6" refX="4.5" refY="3" markerWidth="4" markerHeight="4" markerUnits="userSpaceOnUse" orient="auto">
            <path d="M1 0.8 L5 3 L1 5.2" fill="none" stroke="#e2e8f0" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        </defs>
        <SlotArrow slot="head" filled={head.length > 0} />
        <SlotArrow slot="armor" filled={armor.length > 0} />
        <SlotArrow slot="hands" filled={hands.length > 0} />
        <SlotArrow slot="feet" filled={feet.length > 0} />
      </svg>
      <SlotLabel slot="head" items={head} align="left" className="left-0 top-[1%]" />
      <SlotLabel slot="armor" items={armor} align="left" className="left-0 top-[44%]" />
      <SlotLabel slot="hands" items={hands} align="left" className="right-0 top-[12%]" />
      <SlotLabel slot="feet" items={feet} align="left" className="right-0 top-[70%]" />
    </div>
  );
}
