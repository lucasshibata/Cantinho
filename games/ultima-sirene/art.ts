import { useEffect } from "react";
import {
  CHARACTER_IDS,
  EVENT_IDS,
  ITEMS,
  PERK_IDS,
  TRAP_KINDS,
  ZOMBIES,
  isMissionItem,
  isWeapon,
  WEAPONS,
  type CharacterId,
  type EventId,
  type ItemKind,
  type PerkId,
  type TrapKind,
  type ZombieKind,
} from "./constants";

/*
 * Art of Última Sirene (`apps/web/public/ultima-sirene/`), cut out from the sheets the user generated
 * (`tools/cut-art.mjs`). The blocks of the map are apart, in `city-art.tsx`.
 * Words and numbers never come from the art.
 */

const url = (name: string) => `/ultima-sirene/${name}.webp`;

const FRAMES = ["melee", "shooting", "healing", "utility", "mission", "zombie", "event", "back-items", "back-zombies", "back-events"] as const;
export type FrameId = (typeof FRAMES)[number];
/** Empty card of 5:7: the texts and the drawings go over it. */
export const frameArt = (frame: FrameId) => url(`molduras/${frame}`);

export function itemFrame(kind: ItemKind): FrameId {
  if (isWeapon(kind)) return WEAPONS[kind].range > 0 ? "shooting" : "melee";
  if (kind === "bandage" || kind === "medkit") return "healing";
  return isMissionItem(kind) ? "mission" : "utility";
}

export const itemArt = (kind: ItemKind) => url(`itens/${kind}`);

/** How many drawings each kind has, so a group doesn't look like copies. */
const LOOKS: Readonly<Record<ZombieKind, number>> = { walker: 4, sniffer: 2, screamer: 2, armored: 1, colossus: 1 };
const zombieName = (kind: ZombieKind, look: number) => (LOOKS[kind] === 1 ? kind : `${kind}-${(look % LOOKS[kind]) + 1}`);
/** Whole body. `look`: any number, for the ones beside each other to differ. */
export const zombieArt = (kind: ZombieKind, look = 0) => url(`zumbis/${zombieName(kind, look)}`);
/** Only the head, square: what can be read in small sizes. */
export const zombieFace = (kind: ZombieKind, look = 0) => url(`rostos/${zombieName(kind, look)}`);

export const survivorArt = (id: CharacterId) => url(`sobreviventes/${id}`);
export const survivorFace = (id: CharacterId) => url(`rostos/${id}`);

export const eventArt = (id: EventId) => url(`eventos/${id}`);
export const perkArt = (id: PerkId) => url(`simbolos/perk-${id}`);

export const PILE_ART = {
  items: url("simbolos/back-items"),
  zombies: url("simbolos/back-zombies"),
  events: url("simbolos/back-events"),
} as const;
export const OBJECTIVE_ART = { bus: url("simbolos/bus"), radio: url("simbolos/radio"), sample: url("simbolos/sample") } as const;

/** Set on the floor of the map, from above. `BURST_ART`: when it goes off. */
export const trapArt = (kind: TrapKind) => url(`armadilhas/${kind}`);
export const BURST_ART = url("armadilhas/burst");

/** Faces of the die, 1 to 6. */
export const dieArt = (value: number) => url(`dados/${value}`);
/** The table under the map, stretched by `tablePlate`. */
export const TABLE_ART = url("mesa");

/** Empty buttons and panels, stretched by `plates.ts`. */
const PLATES = [
  "main", "good", "bad", "open", "quiet", "on", "off", "menu", "menu-open",
  "square-good", "square-open", "square-off", "square-quiet", "square-bad", "panel", "panel-on",
] as const;
export type PlateId = (typeof PLATES)[number];
export const plateArt = (id: PlateId) => url(`botoes/${id}`);

/** The stickers of the buttons. */
const ACTION_ICONS = [
  "energy", "noise", "health", "attack", "search", "shout", "give", "pickup", "revive", "door-open",
  "door-closed", "reinforce", "install", "research", "depart", "arrow", "menu", "check", "cancel", "end-turn",
] as const;
export type ActionIconId = (typeof ACTION_ICONS)[number];
export const actionArt = (id: ActionIconId) => url(`acoes/${id}`);

/** All the cars are in the middle of the same canvas, facing right. */
export const CARS = 10;
export const carArt = (index: number) => url(`veiculos/car-${(index % CARS) + 1}`);
export const BUS_ART = url("veiculos/bus");
export const BARRIER_ART = url("veiculos/barrier");

const ITEM_KINDS = Object.keys(ITEMS) as ItemKind[];
const LOOKS_LIST = (Object.keys(ZOMBIES) as ZombieKind[]).flatMap((kind) =>
  Array.from({ length: LOOKS[kind] }, (_, look) => ({ kind, look })),
);

export const ALL_ART: readonly string[] = [
  ...FRAMES.map(frameArt),
  ...ITEM_KINDS.map(itemArt),
  ...LOOKS_LIST.flatMap(({ kind, look }) => [zombieArt(kind, look), zombieFace(kind, look)]),
  ...CHARACTER_IDS.flatMap((id) => [survivorArt(id), survivorFace(id)]),
  ...EVENT_IDS.map(eventArt),
  ...PERK_IDS.map(perkArt),
  ...Object.values(PILE_ART),
  ...Object.values(OBJECTIVE_ART),
  ...PLATES.map(plateArt),
  ...ACTION_ICONS.map(actionArt),
  ...Array.from({ length: CARS }, (_, i) => carArt(i)),
  ...TRAP_KINDS.map(trapArt),
  ...Array.from({ length: 6 }, (_, i) => dieArt(i + 1)),
  TABLE_ART,
  BURST_ART,
  BUS_ART,
  BARRIER_ART,
];

/** Not on the phone, that has no map. */
const TV_ONLY = /veiculos|armadilhas|mesa/;

/** Kept alive for the whole visit: the browser reuses them without asking the network again. */
const kept = new Map<string, HTMLImageElement>();

/** Loads everything when the game opens, so no card turns over blank. */
export function usePreloadArt(screen: "tv" | "phone"): void {
  useEffect(() => {
    for (const src of ALL_ART) {
      if (kept.has(src) || (screen === "phone" && TV_ONLY.test(src))) continue;
      const image = new Image();
      // A failed one is dropped, and the next screen that mounts this asks again.
      image.onerror = () => kept.delete(src);
      image.src = src;
      kept.set(src, image);
    }
  }, [screen]);
}
