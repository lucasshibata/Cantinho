"use client";
/** Pieces and the example cards shared by the tutorial scenes. Sizes in units of the screen. */
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@party-games/ui";
import { CardView } from "./card-view";
import { getCard } from "./cards";
import { GOBLIN, SEAT_FRAME, TV_ART, type GoblinPose } from "./tv-art";
import type { ItemCard, ModifierCard, MonsterCard } from "./types";

export const monsterOf = (id: string) => getCard(id) as MonsterCard;
export const itemCard = (id: string) => getCard(id) as ItemCard;

/** The monster of the examples (a real card, so the sums follow cards.ts). */
export const MONSTER = monsterOf("tiozao-do-zap");
export const BOOST = getCard("mod-bombado") as ModifierCard;
export const WEAPON = itemCard("panela-de-pressao");
export const ARMOR = itemCard("colete-de-isopor");
export const HELPER_WEAPON = itemCard("rolo-de-macarrao");

export const MY_LEVEL = 3;
export const HELPER_LEVEL = 2;
export const MY_POWER = MY_LEVEL + ARMOR.bonus + WEAPON.bonus;
export const HELPER_POWER = HELPER_LEVEL + HELPER_WEAPON.bonus;

/** A real card at `width` cqw of the screen it is in (`null` = the back). */
export function Card({
  id,
  width,
  selected,
}: {
  id: string | null;
  width: number;
  selected?: boolean;
}) {
  return (
    <div style={{ width: `${width}cqw` }}>
      <CardView card={id ? getCard(id) : null} size="fill" selected={selected} />
    </div>
  );
}

/* The art of the TV (tv-art.ts), measured in units of the screen (tv-look.tsx uses rem). */

const INK = "[text-shadow:0_0.08em_0_#1c0f06,0_0_0.2em_#1c0f06]";

/** The tavern table behind every scene, darkened so the cards stand out. */
export function Table() {
  return (
    <div aria-hidden className="absolute inset-0">
      <img src={TV_ART.table} alt="" draggable={false} className="size-full object-cover" />
      <div className="absolute inset-0 bg-[#1c0f06]/40" />
    </div>
  );
}

/** A picture `width` cqw wide. */
export function Pic({ src, width, className }: { src: string; width: number; className?: string }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={cn("block max-w-none select-none", className)}
      style={{ width: `${width}cqw` }}
    />
  );
}

export function Goblin({ pose, width }: { pose: GoblinPose; width: number }) {
  return <Pic src={GOBLIN[pose]} width={width} />;
}

/** A picture with a number on it (medal, seal, chest, shield). `size` = width in cqw. */
export function Badge({
  src,
  size,
  children,
  dark = false,
}: {
  src: string;
  size: number;
  children: ReactNode;
  /** Dark number, for the golden medal. */
  dark?: boolean;
}) {
  return (
    <span className="relative grid place-items-center">
      <Pic src={src} width={size} />
      <span
        className={cn("absolute font-black leading-none", dark ? "text-[#3b2410]" : cn("text-white", INK))}
        style={{ fontSize: `${size * 0.52}cqw` }}
      >
        {children}
      </span>
    </span>
  );
}

/** The level medal of a player. */
export function Level({ level, size }: { level: number; size: number }) {
  return (
    <span className="flex flex-col items-center">
      <Badge src={TV_ART.medal} size={size} dark>
        {level}
      </Badge>
      <span className={cn("font-black leading-none", INK)} style={{ fontSize: `${Math.max(2.6, size * 0.3)}cqw` }}>
        Nível
      </span>
    </span>
  );
}

const signFrame: CSSProperties = {
  borderImage: `url(${TV_ART.sign}) 0 92 fill / 0 0.85em stretch`,
};
const parchmentFrame: CSSProperties = {
  borderImage: `url(${TV_ART.parchment}) 40 46 30 fill / 0.95em 1.1em 0.7em stretch`,
};
const boxFrame = (src: string): CSSProperties => ({
  borderImage: `url(${src}) 86 fill / 2em / 0.42em stretch`,
});

/** Wooden sign: names what is on the screen. */
export function Sign({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-[0.35em] whitespace-nowrap px-[1.2em] py-[0.35em] font-black leading-tight text-amber-100", INK, className)}
      style={signFrame}
    >
      {children}
    </span>
  );
}

/** Nailed parchment: what happened, or what somebody says. */
export function Note({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-[0.35em] whitespace-nowrap px-[1.3em] pb-[0.6em] pt-[0.75em] font-black leading-tight text-[#3b2410]", className)}
      style={parchmentFrame}
    >
      {children}
    </span>
  );
}

/** Framed box, in the colors of the seats of the TV. `width` in cqw. */
export function Box({
  tone,
  width,
  children,
}: {
  tone: keyof typeof SEAT_FRAME;
  width: number;
  children: ReactNode;
}) {
  return (
    <div
      className="flex flex-col items-center gap-[0.3em] px-[1em] py-[0.9em] text-center"
      style={{ ...boxFrame(SEAT_FRAME[tone]), width: `${width}cqw` }}
    >
      {children}
    </div>
  );
}

/** The power of each side on the shields, with "Ganhando"/"Perdendo" on the ribbon, as on the TV. */
export function Score({ heroes, monster }: { heroes: number; monster: number }) {
  const winning = heroes > monster;
  return (
    <span className="flex items-center gap-[1cqw]">
      <span className={cn("text-[1.7em] font-black", INK)}>Heróis</span>
      <Badge src={TV_ART.heroShield} size={9}>
        {heroes}
      </Badge>
      <span className="relative grid place-items-center">
        <Pic src={winning ? TV_ART.winningRibbon : TV_ART.losingRibbon} width={18} />
        <span className={cn("absolute top-[22%] text-[1.7em] font-black leading-none text-white", INK)}>
          {winning ? "Ganhando" : "Perdendo"}
        </span>
      </span>
      <Badge src={TV_ART.monsterShield} size={9}>
        {monster}
      </Badge>
      <span className={cn("text-[1.7em] font-black", INK)}>Monstro</span>
    </span>
  );
}

/** A monster with its power on the seal and its treasures on the chest, as on the TV. */
export function Monster({
  card,
  width,
  power = card.level,
  treasures = card.treasures,
}: {
  card: MonsterCard;
  width: number;
  power?: number;
  treasures?: number;
}) {
  return (
    <div className="relative">
      <Card id={card.id} width={width} />
      <div className="absolute" style={{ left: `${-width * 0.13}cqw`, top: `${-width * 0.09}cqw` }}>
        <Badge src={TV_ART.seal} size={width * 0.31}>
          {power}
        </Badge>
      </div>
      <div className="absolute" style={{ right: `${-width * 0.13}cqw`, top: `${-width * 0.09}cqw` }}>
        <Badge src={TV_ART.chest} size={width * 0.31}>
          {treasures}
        </Badge>
      </div>
    </div>
  );
}
