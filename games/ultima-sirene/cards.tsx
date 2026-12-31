"use client";

import { cn } from "@party-games/ui";
import type { CSSProperties, ReactNode } from "react";
import { PILE_ART, frameArt, itemFrame, type FrameId } from "./art";
import {
  DANGERS,
  EVENTS,
  ITEMS,
  ZOMBIES,
  ZOMBIE_CARDS,
  type EventId,
  type ItemKind,
  type ZombieCardId,
} from "./constants";
import { EventArt, ItemArt, ZombieArt, ZombieGlyph } from "./glyphs";
import { groupEntries, itemFacts, itemKindLabel } from "./host-logic";
import { DANGER_CLASS, ZOMBIE_COLORS } from "./theme";

/*
 * Faces and backs of the piles, for the TV and the phone: an empty frame of the art with the drawing
 * and the texts over its panels. A card is 5:7 and everything inside scales with its width (cqw).
 */

export interface CardFaceProps {
  /** Width in any CSS unit; the height follows (5:7) and everything inside scales with it (cqw). */
  width: string;
  className?: string;
}

function Frame({ frame, width, className, children }: CardFaceProps & { frame: FrameId; children: ReactNode }) {
  return (
    <div
      className={cn("aspect-[5/7] shrink-0 text-left text-ink [container-type:inline-size]", className)}
      style={{ width }}
    >
      <div
        className="relative size-full bg-[length:100%_100%]"
        style={{ backgroundImage: `url(${frameArt(frame)})` }}
      >
        {children}
      </div>
    </div>
  );
}

/** A panel of the frames, from top to bottom (% of the card, measured in the art). */
const PANEL = {
  header: { top: "6%", bottom: "84%" },
  itemArt: { top: "20%", bottom: "43.5%" },
  itemText: { top: "61.5%", bottom: "7%" },
  eventArt: { top: "20%", bottom: "41%" },
  eventText: { top: "65%", bottom: "7%" },
  zombieLevels: { top: "19.5%", bottom: "46.5%" },
  zombieComing: { top: "58%", bottom: "7%" },
} as const satisfies Record<string, CSSProperties>;

function Panel({ at, className, children }: { at: keyof typeof PANEL; className?: string; children: ReactNode }) {
  return (
    <div className={cn("absolute inset-x-[9.5%] flex flex-col justify-center", className)} style={PANEL[at]}>
      {children}
    </div>
  );
}

/** The name in one line, smaller when it is long. */
function Header({ children }: { children: string }) {
  const size = children.length > 15 ? 9.5 : children.length > 12 ? 10.5 : 12;
  return (
    <Panel at="header" className="text-center text-white">
      <p
        className="whitespace-nowrap leading-none [text-shadow:0_0.6cqw_0_#0b0618]"
        style={{ fontSize: `${size}cqw` }}
      >
        {children}
      </p>
    </Panel>
  );
}

/** `charges`: what this copy still has; undefined on a card just drawn (full). */
export function ItemCard({
  kind,
  charges,
  dimmed,
  width,
  className,
}: CardFaceProps & { kind: ItemKind; charges?: number | null; dimmed?: boolean }) {
  const facts = itemFacts(kind, charges);
  return (
    <Frame frame={itemFrame(kind)} width={width} className={cn(dimmed && "opacity-60 grayscale", className)}>
      <Header>{ITEMS[kind].name}</Header>
      <Panel at="itemArt">
        <ItemArt kind={kind} className="absolute inset-0 size-full" />
        <span className="absolute left-0 top-0 rounded-[1.5cqw] bg-ink px-[1.5cqw] py-[0.6cqw] text-[5.5cqw] leading-none text-white">
          {itemKindLabel(kind)}
        </span>
      </Panel>
      <Panel at="itemText" className="gap-[1.6cqw]">
        {/* Weapons have three rows of numbers: less room for the text. */}
        <p
          className={cn(
            "px-[1cqw] text-center leading-none",
            facts.length > 2 ? "text-[6cqw]" : "text-[7cqw]",
          )}
        >
          {ITEMS[kind].text}
        </p>
        <ul className="grid grid-cols-2 gap-[1cqw]">
          {facts.map((fact, i) => (
            <li
              key={fact}
              className={cn(
                "flex items-center justify-center whitespace-nowrap rounded-[1.5cqw] bg-ink py-[1cqw] text-center text-[5.5cqw] leading-none text-white",
                // A lone last one takes the whole line.
                i === facts.length - 1 && i % 2 === 0 && "col-span-2",
              )}
            >
              {fact}
            </li>
          ))}
        </ul>
      </Panel>
    </Frame>
  );
}

/** More than this of a kind overlap too much: the number is in the row of the danger. */
const MAX_FIGURES = 3;

/** `danger`: the row that counts now is highlighted. */
export function ZombieCard({
  card,
  danger,
  width,
  className,
}: CardFaceProps & { card: ZombieCardId; danger: number }) {
  const { name, groups } = ZOMBIE_CARDS[card];
  const coming = groupEntries(groups[danger - 1] ?? {});
  const alone = coming.length === 1;
  return (
    <Frame frame="zombie" width={width} className={className}>
      <Header>{name}</Header>
      <Panel at="zombieLevels">
        <ul className="flex flex-col gap-[0.8cqw]">
          {groups.map((group, i) => (
            <li
              key={i}
              className={cn(
                "flex h-[10.4cqw] items-center gap-[2cqw] rounded-[2cqw] px-[2cqw] text-[7cqw] leading-none",
                i === danger - 1 ? "bg-pop-yellow ring-[0.8cqw] ring-ink" : "bg-ink/10 text-ink/70",
              )}
            >
              <span className={cn("w-[21cqw] shrink-0 rounded-[1.5cqw] py-[0.8cqw] text-center text-[6cqw]", DANGER_CLASS[i], i !== 1 && "text-white")}>
                Nv {DANGERS[i]?.from}+
              </span>
              {groupEntries(group).map(([kind, count]) => (
                <span key={kind} className="flex items-center gap-[0.5cqw]">
                  <ZombieGlyph kind={kind} className="size-[9.5cqw]" />×{count}
                </span>
              ))}
              {groupEntries(group).length === 0 && <span>ninguém</span>}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel at="zombieComing" className="gap-[1cqw] text-white">
        {coming.length === 0 && (
          <>
            <p className="text-center text-[10cqw] leading-none">Ninguém aparece</p>
            <EventArt id="silence" className="mx-auto h-[36cqw] w-auto rounded-[2cqw] bg-[#5b7a99] px-[8cqw]" />
          </>
        )}
        {coming.map(([kind, count]) => {
          const z = ZOMBIES[kind];
          const figures = Math.min(count, MAX_FIGURES);
          return (
            <div key={kind} className={cn("flex items-center gap-[2cqw]", alone ? "h-[46cqw]" : "h-[23cqw]")}>
              <div className={cn("relative h-full shrink-0", alone ? "w-[37cqw]" : "w-[27cqw]")}>
                {Array.from({ length: figures }, (_, i) => (
                  // One takes the room; more of them share it, the first in front.
                  <div
                    key={i}
                    className="absolute inset-y-0"
                    style={{
                      width: figures === 1 ? "100%" : "62%",
                      left: figures === 1 ? 0 : `${(i * 38) / (figures - 1)}%`,
                      zIndex: figures - i,
                    }}
                  >
                    <ZombieArt kind={kind} look={i} className="size-full" />
                  </div>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[8cqw] leading-none" style={{ color: ZOMBIE_COLORS[kind] }}>
                  {z.name}
                </p>
                <p className="text-[5.8cqw] leading-none">
                  Vida {z.health} · Anda {z.moves}
                  <br />
                  Dano {z.damage} · Porta {z.doorDamage}
                </p>
                {alone && <p className="mt-[0.8cqw] text-[5.2cqw] leading-none text-white/80">{z.text}</p>}
              </div>
            </div>
          );
        })}
      </Panel>
    </Frame>
  );
}

/** The card of the round. `text`: what it does, with what it drew. */
export function EventCard({ event, text, width, className }: CardFaceProps & { event: EventId; text: string }) {
  return (
    <Frame frame="event" width={width} className={className}>
      <Header>{EVENTS[event].name}</Header>
      <Panel at="eventArt">
        <EventArt id={event} className="absolute inset-0 size-full" />
      </Panel>
      <Panel at="eventText">
        <p className="px-[2cqw] text-center text-[8.5cqw] leading-none">{text}</p>
      </Panel>
    </Frame>
  );
}

export type Pile = keyof typeof PILE_ART;

const PILE_LABEL: Readonly<Record<Pile, string>> = { items: "Itens", zombies: "Zumbis", events: "Eventos" };

export function CardBack({ pile, width, className }: CardFaceProps & { pile: Pile }) {
  return (
    <Frame frame={`back-${pile}`} width={width} className={className}>
      <img
        src={PILE_ART[pile]}
        alt={PILE_LABEL[pile]}
        draggable={false}
        className="absolute left-1/2 top-1/2 size-[46cqw] -translate-x-1/2 -translate-y-1/2 object-contain"
      />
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
  pile: Pile;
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
