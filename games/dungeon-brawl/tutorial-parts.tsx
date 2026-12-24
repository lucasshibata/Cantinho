"use client";
/** Pieces and the example cards shared by the tutorial scenes. Sizes in units of the screen. */
import { Icon, cn } from "@party-games/ui";
import { CardView } from "./card-view";
import { getCard } from "./cards";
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

export function Level({ level, className }: { level: number; className?: string }) {
  return (
    <span
      className={cn(
        "flex flex-col items-center rounded-[0.5em] bg-pop-yellow px-[0.7em] py-[0.2em] font-black leading-none text-ink",
        className,
      )}
    >
      <span className="text-[0.55em] uppercase">Nível</span>
      <span className="text-[1.6em]">{level}</span>
    </span>
  );
}

/** "Heróis 8 x 5 Monstro", green while the heroes are ahead. */
export function Score({ heroes, monster }: { heroes: number; monster: number }) {
  const winning = heroes > monster;
  return (
    <span className="flex items-center gap-[0.6em] whitespace-nowrap rounded-full bg-ink px-[1em] py-[0.2em] font-black ring-[0.12em] ring-white/40">
      <span className={cn("flex items-center gap-[0.3em]", winning ? "text-emerald-300" : "text-rose-400")}>
        Heróis <Icon name="swords" /> <span className="text-[1.4em]">{heroes}</span>
      </span>
      <span className="text-white/60">x</span>
      <span className={cn("flex items-center gap-[0.3em]", winning ? "text-white" : "text-rose-400")}>
        <span className="text-[1.4em]">{monster}</span> <Icon name="monster" /> Monstro
      </span>
    </span>
  );
}
