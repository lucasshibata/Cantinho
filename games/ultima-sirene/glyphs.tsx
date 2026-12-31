"use client";

import { cn } from "@party-games/ui";
import {
  actionArt,
  OBJECTIVE_ART,
  eventArt,
  itemArt,
  perkArt,
  survivorArt,
  survivorFace,
  zombieArt,
  zombieFace,
  type ActionIconId,
} from "./art";
import {
  CHARACTERS,
  EVENTS,
  ITEMS,
  PERKS,
  ZOMBIES,
  type CharacterId,
  type EventId,
  type ItemKind,
  type PerkId,
  type ZombieKind,
} from "./constants";
import type { MissionId } from "./map";

/*
 * The pictures of the game by what they show. All are 1em unless the caller sizes them
 * (`className`, e.g. "size-8"), and never stretch. `[:where(&)]:` marks what `className` may replace.
 */

function Art({ src, label, className }: { src: string; label: string; className?: string }) {
  return (
    <img
      src={src}
      alt={label}
      draggable={false}
      className={cn("inline-block [:where(&)]:size-[1em] shrink-0 select-none object-contain", className)}
    />
  );
}

/** The sticker of an action, a bit taller than the text beside it. `label`: only where no word says the same. */
export function ActionIcon({ id, label = "", className }: { id: ActionIconId; label?: string; className?: string }) {
  return (
    <img
      src={actionArt(id)}
      alt={label}
      draggable={false}
      className={cn(
        "inline-block [:where(&)]:size-[1.3em] shrink-0 select-none object-contain align-[-0.25em]",
        className,
      )}
    />
  );
}

/** The drawing alone, for light backgrounds: many items are dark. */
export function ItemArt({ kind, className }: { kind: ItemKind; className?: string }) {
  return <Art src={itemArt(kind)} label={ITEMS[kind].name} className={className} />;
}

/** On a light plate, so it reads over any color. */
export function ItemGlyph({ kind, className }: { kind: ItemKind; className?: string }) {
  return <ItemArt kind={kind} className={cn("[:where(&)]:rounded-[18%] [:where(&)]:bg-[#fdf6e3]", className)} />;
}

/** The head: for small sizes. */
export function ZombieGlyph({ kind, className }: { kind: ZombieKind; className?: string }) {
  return <Art src={zombieFace(kind)} label={ZOMBIES[kind].name} className={cn("[:where(&)]:rounded-[18%]", className)} />;
}

/** The whole body. `look`: different numbers give different drawings, in the kinds that have more than one. */
export function ZombieArt({ kind, look, className }: { kind: ZombieKind; look?: number; className?: string }) {
  return <Art src={zombieArt(kind, look)} label={ZOMBIES[kind].name} className={className} />;
}

export function SurvivorFace({ id, className }: { id: CharacterId; className?: string }) {
  return <Art src={survivorFace(id)} label={CHARACTERS[id].name} className={cn("[:where(&)]:rounded-[18%] bg-[#fdf6e3]", className)} />;
}

export function SurvivorArt({ id, className }: { id: CharacterId; className?: string }) {
  return <Art src={survivorArt(id)} label={CHARACTERS[id].name} className={className} />;
}

export function EventArt({ id, className }: { id: EventId; className?: string }) {
  return <Art src={eventArt(id)} label={EVENTS[id].name} className={className} />;
}

export function PerkArt({ id, className }: { id: PerkId; className?: string }) {
  return <Art src={perkArt(id)} label={PERKS[id].name} className={className} />;
}

/** A bus seen from the side: on the map there is a real one, from above (`Bus`). */
export function BusGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      role="img"
      aria-label="Ônibus"
      className={cn("inline-block shrink-0", className)}
    >
      <path d="M1 5h20l2 6v8H1z" fill="currentColor" />
      <path d="M3 7h4v4H3zM8.500 7h4v4h-4zM14 7h4v4h-4z" fill="#0b0618" />
      <circle cx="6" cy="19" r="2.500" fill="#0b0618" />
      <circle cx="17.500" cy="19" r="2.500" fill="#0b0618" />
    </svg>
  );
}

const OBJECTIVE_LABEL = { radio: "Instalar as peças aqui", sample: "Entregar as amostras aqui" } as const;

/** Marks where the mission items are taken to. */
export function ObjectiveGlyph({ mission, className }: { mission: MissionId; className?: string }) {
  if (mission === "bus") return <BusGlyph className={className} />;
  return <Art src={OBJECTIVE_ART[mission]} label={OBJECTIVE_LABEL[mission]} className={cn("[:where(&)]:rounded-[18%] bg-[#fdf6e3]", className)} />;
}
