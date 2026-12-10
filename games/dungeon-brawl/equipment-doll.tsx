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

function SlotLabel({ slot, items, className }: { slot: Slot; items: ItemCard[]; className: string }) {
  const filled = items.length > 0;
  return (
    <div
      className={cn(
        "absolute flex flex-col gap-0.5 rounded-xl border-2 px-2 py-1 text-left text-sm font-bold leading-tight",
        filled ? "border-amber-200 bg-slate-900/90 text-white" : "border-dashed border-white/30 bg-slate-900/60 text-white/60",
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
        <span>Vazio</span>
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
      style={{ aspectRatio: `${DOLL_WIDTH} / ${DOLL_HEIGHT}` }}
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
      <SlotLabel slot="head" items={head} className="left-0 top-[2%] w-[34%]" />
      <SlotLabel slot="armor" items={armor} className="left-0 top-[42%] w-[34%]" />
      <SlotLabel slot="hands" items={hands} className="right-0 top-[42%] w-[34%]" />
      <SlotLabel slot="feet" items={feet} className="right-0 top-[60%] w-[34%]" />
    </div>
  );
}
