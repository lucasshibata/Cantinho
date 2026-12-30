"use client";

import { Icon, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import {
  EVENTS,
  ITEMS,
  ZOMBIES,
  ZOMBIE_CARDS,
  isMissionItem,
  isWeapon,
  type EventId,
  type ItemKind,
  type ZombieCardId,
} from "./constants";
import { EVENT_ICON, ItemGlyph, ZombieGlyph } from "./glyphs";
import { groupEntries, itemFacts, itemKindLabel } from "./host-logic";
import { ZOMBIE_COLORS } from "./theme";

/*
 * Faces and backs of the two piles, for the TV and the phone. Provisional look, without image assets.
 * A card is 5:7 and everything inside scales with its width (cqw).
 */

export interface CardFaceProps {
  /** Width in any CSS unit; the height follows (5:7) and everything inside scales with it (cqw). */
  width: string;
  className?: string;
}

function Frame({ width, className, children }: CardFaceProps & { children: ReactNode }) {
  return (
    <div
      className={cn("aspect-[5/7] shrink-0 text-left [container-type:inline-size]", className)}
      style={{ width }}
    >
      {children}
    </div>
  );
}

const FACE =
  "flex size-full flex-col overflow-hidden rounded-[6cqw] border-[2.5cqw] border-ink bg-[#fdf6e3] text-ink";

/** Color of the header of each kind of item. */
function itemColor(kind: ItemKind): string {
  if (isWeapon(kind)) return itemKindLabel(kind) === "Disparo" ? "#1e3a8a" : "#9a3412";
  if (kind === "bandage" || kind === "medkit") return "#047857";
  if (isMissionItem(kind)) return "#a16207";
  return "#6d28d9";
}

/** `charges`: what this copy still has; undefined on a card just drawn (full). */
export function ItemCard({
  kind,
  charges,
  dimmed,
  width,
  className,
}: CardFaceProps & { kind: ItemKind; charges?: number | null; dimmed?: boolean }) {
  return (
    <Frame width={width} className={cn(dimmed && "opacity-60 grayscale", className)}>
      <div className={FACE}>
        <div
          className="px-[3cqw] py-[2cqw] text-center text-white"
          style={{ backgroundColor: itemColor(kind) }}
        >
          <p className="text-[12cqw] leading-none">{ITEMS[kind].name}</p>
          <p className="text-[7cqw] leading-tight text-white/85">{itemKindLabel(kind)}</p>
        </div>
        {/* The art goes here. */}
        <div className="relative min-h-0 flex-1 bg-[#22123f] text-white">
          <ItemGlyph kind={kind} className="absolute inset-[8%] size-[84%]" />
        </div>
        <p className="px-[3cqw] pt-[2cqw] text-center text-[7.5cqw] leading-[1.05]">
          {ITEMS[kind].text}
        </p>
        <ul className="grid grid-cols-2 gap-[1.5cqw] p-[3cqw]">
          {itemFacts(kind, charges).map((fact, i, all) => (
            <li
              key={fact}
              className={cn(
                "flex items-center justify-center rounded-[2cqw] bg-ink px-[1cqw] py-[1cqw] text-center text-[7cqw] leading-none text-white",
                // A lone last one takes the whole line.
                i === all.length - 1 && i % 2 === 0 && "col-span-2",
              )}
            >
              {fact}
            </li>
          ))}
        </ul>
      </div>
    </Frame>
  );
}

/** `level`: the row that counts now is highlighted. */
export function ZombieCard({
  card,
  level,
  width,
  className,
}: CardFaceProps & { card: ZombieCardId; level: number }) {
  const { name, groups } = ZOMBIE_CARDS[card];
  const coming = groupEntries(groups[level - 1] ?? {});
  return (
    <Frame width={width} className={className}>
      <div className={FACE}>
        <p className="bg-[#9f1239] py-[2cqw] text-center text-[11cqw] leading-none text-white">
          {name}
        </p>
        <ul className="flex flex-col gap-[1cqw] p-[2cqw]">
          {groups.map((group, i) => (
            <li
              key={i}
              className={cn(
                "flex h-[10cqw] items-center gap-[2cqw] rounded-[2cqw] px-[2cqw] text-[7cqw] leading-none",
                i === level - 1 ? "bg-pop-yellow ring-[0.8cqw] ring-ink" : "bg-ink/10 text-ink/70",
              )}
            >
              <span className="w-[24cqw] shrink-0">Nível {i + 1}</span>
              {groupEntries(group).map(([kind, count]) => (
                <span key={kind} className="flex items-center gap-[0.5cqw]">
                  <ZombieGlyph kind={kind} className="size-[8.5cqw] text-ink" />×{count}
                </span>
              ))}
              {groupEntries(group).length === 0 && <span>ninguém</span>}
            </li>
          ))}
        </ul>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-[1.5cqw] bg-ink px-[3cqw] py-[2cqw] text-white">
          {coming.length === 0 && (
            <p className="text-center text-[11cqw] leading-none">Ninguém aparece</p>
          )}
          {coming.map(([kind]) => {
            const z = ZOMBIES[kind];
            return (
              <div key={kind}>
                <p
                  className="flex items-center gap-[1.5cqw] text-[8cqw] leading-none"
                  style={{ color: ZOMBIE_COLORS[kind] }}
                >
                  <ZombieGlyph kind={kind} className="size-[9cqw]" />
                  {z.name}
                </p>
                <p className="text-[6.2cqw] leading-tight">
                  Vida {z.health} · Anda {z.moves} · Dano {z.damage} · Porta {z.doorDamage}
                </p>
                <p className="text-[6.2cqw] leading-[1.05] text-white/75">{z.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </Frame>
  );
}

/** The card of the round. `text`: what it does, with what it drew. */
export function EventCard({ event, text, width, className }: CardFaceProps & { event: EventId; text: string }) {
  return (
    <Frame width={width} className={className}>
      <div className={FACE}>
        <p className="bg-[#4338ca] px-[2cqw] py-[3cqw] text-center text-[12cqw] leading-none text-white">
          {EVENTS[event].name}
        </p>
        <div className="flex min-h-0 flex-1 items-center justify-center bg-[#22123f] text-white">
          <Icon name={EVENT_ICON[event]} className="text-[45cqw]" />
        </div>
        <p className="flex min-h-[38cqw] items-center justify-center px-[4cqw] py-[3cqw] text-center text-[9.5cqw] leading-[1.05]">
          {text}
        </p>
      </div>
    </Frame>
  );
}

const BACKS = {
  items: { color: "#0e7490", title: "Itens" },
  zombies: { color: "#9f1239", title: "Zumbis" },
  events: { color: "#4338ca", title: "Eventos" },
} as const;

export function CardBack({
  pile,
  width,
  className,
}: CardFaceProps & { pile: keyof typeof BACKS }) {
  const { color, title } = BACKS[pile];
  return (
    <Frame width={width} className={className}>
      <div
        className="size-full rounded-[6cqw] border-[2.5cqw] border-ink p-[5cqw] text-white"
        style={{ backgroundColor: color }}
      >
        <div className="flex size-full flex-col items-center justify-center gap-[4cqw] rounded-[4cqw] border-[2cqw] border-white/70">
          {pile === "items" ? (
            <Icon name="backpack" className="text-[44cqw]" />
          ) : pile === "events" ? (
            <Icon name="warning" className="text-[44cqw]" />
          ) : (
            <ZombieGlyph kind="walker" className="size-[48cqw]" />
          )}
          <p className="text-[18cqw] leading-none">{title}</p>
        </div>
      </div>
    </Frame>
  );
}

/** Comes from the side of the pile face down, then turns over. */
const KEYFRAMES = `@keyframes us-draw-card {
  0% { transform: translate(-60%, 35%) scale(0.45) rotateY(180deg); }
  50% { transform: translate(0, 0) scale(1) rotateY(180deg); }
  100% { transform: translate(0, 0) scale(1) rotateY(0deg); }
}
@keyframes us-fade-card { from { opacity: 0; } to { opacity: 1; } }`;

const SIDE = "[backface-visibility:hidden] [-webkit-backface-visibility:hidden]";

/** Leaves the pile face down, turns over and shows `children` (a face of the same width). Plays once, on mount. */
export function DrawnCard({
  pile,
  width,
  delayMs = 0,
  children,
}: {
  pile: keyof typeof BACKS;
  width: string;
  delayMs?: number;
  children: ReactNode;
}) {
  return (
    // The fade is out here: on the turning element it would flatten the two sides into one.
    <div
      className="shrink-0 [perspective:1000px] motion-reduce:![animation:none]"
      style={{ width, animation: `us-fade-card 0.15s linear ${delayMs}ms both` }}
    >
      <style>{KEYFRAMES}</style>
      <div
        className="relative aspect-[5/7] [transform-style:preserve-3d] motion-reduce:![animation:none]"
        style={{ animation: `us-draw-card 0.9s ease-out ${delayMs}ms both` }}
      >
        <div className={SIDE}>{children}</div>
        <div
          aria-hidden="true"
          className={cn("absolute inset-0 [transform:rotateY(180deg)]", SIDE)}
        >
          <CardBack pile={pile} width={width} />
        </div>
      </div>
    </div>
  );
}
