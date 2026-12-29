"use client";

import { ITEMS, ZOMBIES, type ItemKind, type ZombieKind } from "./constants";
import { WeaponFacts } from "./controller-ui";
import { ItemGlyph, ZombieGlyph } from "./glyphs";

const CARD = "flex items-start gap-3 rounded-2xl bg-ink-2 p-2 ring-2 ring-white/20";

export function ItemsRules() {
  return (
    <ul className="flex flex-col gap-2 p-1">
      {(Object.keys(ITEMS) as ItemKind[]).map((kind) => (
        <li key={kind} className={CARD}>
          <ItemGlyph kind={kind} className="size-10 shrink-0 text-3xl" />
          <div className="min-w-0 text-base leading-tight">
            <p className="text-xl text-pop-yellow">{ITEMS[kind].name}</p>
            <p>{ITEMS[kind].text}</p>
            <WeaponFacts kind={kind} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ZombiesRules() {
  return (
    <ul className="flex flex-col gap-2 p-1">
      {(Object.keys(ZOMBIES) as ZombieKind[]).map((kind) => {
        const zombie = ZOMBIES[kind];
        return (
          <li key={kind} className={CARD}>
            <ZombieGlyph kind={kind} className="size-12 shrink-0 text-4xl" />
            <div className="min-w-0 text-base leading-tight">
              <p className="text-xl text-pop-yellow">{zombie.name}</p>
              <p>{zombie.text}</p>
              <p className="text-white/75">
                Vida {zombie.health} · anda {zombie.moves} · dano {zombie.damage} · dano em portas{" "}
                {zombie.doorDamage}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
