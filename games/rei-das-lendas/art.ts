/**
 * Paths of the Rei das Lendas art (`apps/web/public/rei-das-lendas/`), cut from the user's
 * generated sheets. Every image is a transparent `.webp` except the board.
 * Text and numbers are never in the art: the code writes them on top.
 */
import type { Face } from "./types";

const BASE = "/rei-das-lendas";

/** Creature portraits, same order as `MONSTER_NAMES` (constants.ts). All face right. */
const CREATURE_IDS = ["fenix", "hidra", "minotauro", "hipogrifo", "cerbero", "quimera"] as const;

export function creatureArtUrl(monsterIndex: number): string {
  const id = CREATURE_IDS[monsterIndex % CREATURE_IDS.length] ?? CREATURE_IDS[0];
  return `${BASE}/criaturas/${id}.webp`;
}

/** Illustration of a card (`CardDef.id`), drawn inside the frame window. */
export function cardArtUrl(cardId: string): string {
  return `${BASE}/cartas/${cardId}.webp`;
}

/** Die faces: the number faces use the plain face and the code writes the number. */
export const DIE_FACE_URL: Record<Face | "blank", string> = {
  blank: `${BASE}/dado-liso.webp`,
  "1": `${BASE}/dado-liso.webp`,
  "2": `${BASE}/dado-liso.webp`,
  "3": `${BASE}/dado-liso.webp`,
  smash: `${BASE}/dado-pancada.webp`,
  heart: `${BASE}/dado-coracao.webp`,
  energy: `${BASE}/dado-raio.webp`,
};

export type TokenKind = "hp" | "fame" | "energy";

export const TOKEN_URL: Record<TokenKind, string> = {
  hp: `${BASE}/ficha-vida.webp`,
  fame: `${BASE}/ficha-fama.webp`,
  energy: `${BASE}/ficha-energia.webp`,
};

export const ART = {
  board: `${BASE}/tabuleiro.webp`,
  crown: `${BASE}/coroa.webp`,
  cup: `${BASE}/copo.webp`,
  cardBack: `${BASE}/verso.webp`,
  frameNow: `${BASE}/moldura-ja.webp`,
  frameKeep: `${BASE}/moldura-fixo.webp`,
} as const;

/**
 * Areas of the card frames (360x487, both frames share the layout), in % of the card.
 * Measured on the art: title banner, cost coin (center + diameter), art window, type strip and
 * the rules plaque.
 */
export const CARD_FRAME = {
  aspect: "360 / 487",
  title: { left: 21, top: 5.5, width: 54, height: 8.5 },
  coin: { x: 86, y: 10.5, size: 15 },
  window: { left: 16.7, top: 15, width: 66.6, height: 45 },
  strip: { left: 24, top: 61.5, width: 52, height: 5.5 },
  plaque: { left: 15, top: 70.5, width: 70, height: 21.5 },
} as const;

/**
 * Board (1344x756): where a creature stands on each plinth, in % of the board. `x`/`y` is the
 * point under its feet; `height` is the creature height.
 */
export const BOARD_SPOTS = {
  olimpo: { x: 50, y: 45, height: 40 },
  santuario: { x: 70.3, y: 72, height: 27 },
} as const;

/** Every image the TV and the phones use during the match (preloaded on mount). */
export function allArtUrls(): string[] {
  return [
    ...CREATURE_IDS.map((_, i) => creatureArtUrl(i)),
    ...new Set(Object.values(DIE_FACE_URL)),
    ...Object.values(TOKEN_URL),
    ...Object.values(ART),
  ];
}
