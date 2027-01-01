import { artFrame } from "@party-games/ui";
import type { CSSProperties } from "react";
import { AWARDS, CATEGORIES, DISHES, ENCOUNTERS, PATH, SOUVENIRS, TRAVELERS, VIEWS, type AwardId, type Category, type SpaceKind, type ViewKind } from "./config";

/*
 * Art of Andarilhos (`apps/web/public/andarilhos/`), cut out from the sheets the user generated.
 * Most files are named after the id they draw. Names and numbers never come from the art.
 */

const url = (name: string) => `/andarilhos/${name}.webp`;

export const ART = {
  scenery: url("cenario"),
  coin: url("icones/moeda"),
  point: url("icones/ponto"),
  ring: url("icones/anel"),
  lantern: url("icones/lanterna"),
  laurel: url("icones/coroa"),
  petals: url("efeitos/petalas"),
  steam: url("efeitos/vapor"),
  coins: url("efeitos/moedas"),
  leaves: url("efeitos/folhas"),
  sparkles: url("efeitos/brilhos"),
  portraitFrame: url("molduras/retrato"),
} as const;

/** Besides one per stop: the destination at night and the prize ceremony. */
export type SceneId = SpaceKind | "arrival" | "ceremony";
export const sceneArt = (scene: SceneId): string =>
  url(`cenas/${scene === "arrival" ? "chegada" : scene === "ceremony" ? "premiacao" : scene}`);
export const spaceArt = (kind: SpaceKind): string => url(`paradas/${kind}`);
export const paintingArt = (view: ViewKind): string => url(`pinturas/${view}`);
export const categoryArt = (category: Category): string => url(`categorias/${category}`);
export const souvenirArt = (itemId: string): string => url(`lembrancas/${itemId}`);
export const dishArt = (dishId: string): string => url(`pratos/${dishId}`);
export const travelerArt = (travelerId: string): string => url(`viajantes/${travelerId}`);
export const encounterArt = (encounterId: string): string => url(`encontros/${encounterId}`);
export const medalArt = (award: AwardId): string => url(`medalhas/${award}`);

/** Background of each stretch of the road; the left side of each one fades over the one before. */
export const SEASONS = ["primavera", "verao", "outono", "inverno"].map((season) => url(`mapa/${season}`));

/** The piece: standing, then the two steps. `robe` is the mask painted with the player's color. */
export const PIECE_POSES = ["parado", "passo-1", "passo-2"].map((pose) => ({
  figure: url(`peca/${pose}`),
  robe: url(`peca/${pose}-roupa`),
}));

/** `slice`: corner in pixels of the picture (`artFrame`); `color` until it arrives. */
const FRAMES = {
  paper: { file: "papel", slice: 40, color: "#f4ead5" },
  gold: { file: "dourado", slice: 46, color: "#f4ead5" },
  gray: { file: "cinza", slice: 40, color: "#b9b2a6" },
  wood: { file: "madeira", slice: 54, color: "#6b4630" },
  red: { file: "botao-vermelho", slice: 28, color: "#a5483a" },
  cream: { file: "botao-creme", slice: 34, color: "#f4ead5" },
  indigo: { file: "botao-anil", slice: 28, color: "#2b3c66" },
  yellow: { file: "botao-ouro", slice: 28, color: "#d8a92f" },
  sign: { file: "placa", slice: 36, color: "#6b4630" },
  label: { file: "etiqueta", slice: 40, color: "#f4ead5" },
} as const;
export type FrameId = keyof typeof FRAMES;

/** Frame of a button or panel: no `bg-`, `ring-` or `rounded-` on the same element. */
export function frame(id: FrameId, corner = "14px"): CSSProperties {
  const { file, slice, color } = FRAMES[id];
  return artFrame(url(`molduras/${file}`), slice, corner, color);
}

const SPACE_KINDS = [...new Set(PATH.map((space) => space.kind))];

export const ALL_ART: readonly string[] = [
  // The frames and what one reads first.
  ...Object.values(FRAMES).map(({ file }) => url(`molduras/${file}`)),
  ...Object.values(ART),
  ...SPACE_KINDS.map(spaceArt),
  ...TRAVELERS.map((t) => travelerArt(t.id)),
  ...PIECE_POSES.flatMap(({ figure, robe }) => [figure, robe]),
  ...SEASONS,
  ...SPACE_KINDS.map(sceneArt),
  ...VIEWS.map(paintingArt),
  ...CATEGORIES.map(categoryArt),
  ...SOUVENIRS.map((s) => souvenirArt(s.id)),
  ...DISHES.map((d) => dishArt(d.id)),
  ...ENCOUNTERS.map((e) => encounterArt(e.id)),
  ...AWARDS.map(medalArt),
  sceneArt("arrival"),
  sceneArt("ceremony"),
];
