/**
 * Paths of the Rei das Lendas art (`apps/web/public/rei-das-lendas/`), cut from the user's
 * generated sheets. Every image is a transparent `.webp` except the board.
 * Text and numbers are never in the art: the code writes them on top.
 */
import type { Face, Resolution, SeatView } from "./types";

const BASE = "/rei-das-lendas";

/** Creature portraits, same order as `MONSTER_NAMES` (constants.ts). All face right. */
const CREATURE_IDS = ["fenix", "hidra", "minotauro", "hipogrifo", "cerbero", "quimera"] as const;

export function creatureArtUrl(monsterIndex: number): string {
  const id = CREATURE_IDS[monsterIndex % CREATURE_IDS.length] ?? CREATURE_IDS[0];
  return `${BASE}/criaturas/${id}.webp`;
}

/** Extra poses of the creatures (feet on the bottom edge, same scale as each other). */
export type CreaturePose = "ataca" | "apanha" | "derrotada";
const POSES: readonly CreaturePose[] = ["ataca", "apanha", "derrotada"];

export function creaturePoseUrl(monsterIndex: number, pose: CreaturePose): string {
  return creatureArtUrl(monsterIndex).replace(".webp", `-${pose}.webp`);
}

/** Pose of a miniature on the TV while `resolution` is on screen; null is the usual portrait. */
export function poseOf(
  seat: Pick<SeatView, "playerId" | "alive" | "removed">,
  resolution: Resolution | null,
): CreaturePose | null {
  if (!seat.alive || seat.removed) return "derrotada";
  if (!resolution) return null;
  const hit = resolution.hits.find((h) => h.targetId === seat.playerId);
  if (hit && !hit.blocked) return "apanha";
  return resolution.playerId === seat.playerId && resolution.hits.length > 0 ? "ataca" : null;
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
  scenery: `${BASE}/cenario.webp`,
  tombstone: `${BASE}/objetos/lapide.webp`,
  throne: `${BASE}/objetos/trono.webp`,
  trophy: `${BASE}/objetos/trofeu.webp`,
  brazier: `${BASE}/objetos/braseiro.webp`,
  banner: `${BASE}/objetos/estandarte.webp`,
  hourglass: `${BASE}/objetos/ampulheta.webp`,
} as const;

/** Round stands of the miniatures: usual, on turn, knocked out, left the match. */
export const STAND_URL = {
  normal: `${BASE}/objetos/base.webp`,
  turn: `${BASE}/objetos/base-vez.webp`,
  out: `${BASE}/objetos/base-quebrada.webp`,
  removed: `${BASE}/objetos/base-rocha.webp`,
} as const;

/** 9-slice frames, used through the classes of `look.tsx`. */
export const FRAME_URL = {
  plate: `${BASE}/molduras/placa.webp`,
  plateTurn: `${BASE}/molduras/placa-vez.webp`,
  tray: `${BASE}/molduras/bandeja.webp`,
  scroll: `${BASE}/molduras/pergaminho.webp`,
  cardNow: `${BASE}/molduras/carta-ja.webp`,
  cardKeep: `${BASE}/molduras/carta-fixo.webp`,
  sign: `${BASE}/molduras/letreiro.webp`,
  strip: `${BASE}/molduras/faixa.webp`,
} as const;

export const EFFECT_URL = {
  dust: `${BASE}/efeitos/poeira.webp`,
  claws: `${BASE}/efeitos/garras.webp`,
  impact: `${BASE}/efeitos/impacto.webp`,
  shield: `${BASE}/efeitos/escudo.webp`,
  bolt: `${BASE}/efeitos/raio.webp`,
  fame: `${BASE}/efeitos/fama.webp`,
  heal: `${BASE}/efeitos/cura.webp`,
  energy: `${BASE}/efeitos/energia.webp`,
  rays: `${BASE}/efeitos/brilho.webp`,
  storm: `${BASE}/efeitos/nuvens.webp`,
} as const;
export type EffectId = keyof typeof EFFECT_URL;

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
    ...CREATURE_IDS.flatMap((_, i) => [
      creatureArtUrl(i),
      ...POSES.map((pose) => creaturePoseUrl(i, pose)),
    ]),
    ...new Set(Object.values(DIE_FACE_URL)),
    ...Object.values(TOKEN_URL),
    ...Object.values(ART),
    ...Object.values(STAND_URL),
    ...Object.values(FRAME_URL),
    ...Object.values(EFFECT_URL),
  ];
}
