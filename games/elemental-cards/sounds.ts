import type { SoundClip } from "@party-games/ui";
import type { AttackKind, SpecialAttackKind } from "./attacks";
import type { GameEvent } from "./types";

/*
 * Sons da TV (`apps/web/public/elemental-cards/sons/`), gerados na ElevenLabs.
 * `volume` iguala os arquivos, que saíram com volumes muito diferentes, e `offset` pula o silêncio
 * do começo (ambos medidos nos MP3: trocou o arquivo, confira os dois).
 */

const url = (name: string) => `/elemental-cards/sons/${name}.mp3`;

/** O impacto corta o resto da carga do golpe especial. */
const ATTACK = "elemental-attack";

/** Tocam no impacto do ataque (`AttackTiming.impactAt`). */
export const IMPACT_SOUNDS: Record<AttackKind, SoundClip> = {
  "water-fire": { src: url("agua-fogo"), volume: 3, offset: 0.05, channel: ATTACK },
  "fire-ice": { src: url("fogo-gelo"), volume: 1.1, channel: ATTACK },
  "ice-water": { src: url("gelo-agua"), volume: 4, offset: 0.25, channel: ATTACK },
  "fire-fire": { src: url("fogo-fogo"), volume: 0.5, offset: 0.2, channel: ATTACK },
  "water-water": { src: url("agua-agua"), volume: 0.75, offset: 0.45, channel: ATTACK },
  "ice-ice": { src: url("gelo-gelo"), volume: 0.55, channel: ATTACK },
  "fire-special": { src: url("erupcao"), volume: 1.2, channel: ATTACK },
  "water-special": { src: url("tsunami"), volume: 1, offset: 0.18, channel: ATTACK },
  "ice-special": { src: url("nevasca"), volume: 1, offset: 0.25, channel: ATTACK },
};

/** Tocam enquanto a carta vencedora carrega o golpe especial (`AttackTiming.readyAt`). */
export const CHARGE_SOUNDS: Record<SpecialAttackKind, SoundClip> = {
  "fire-special": { src: url("carga-fogo"), volume: 1.6, offset: 0.1, channel: ATTACK },
  "water-special": { src: url("carga-agua"), volume: 0.6, offset: 0.1, channel: ATTACK },
  "ice-special": { src: url("carga-gelo"), volume: 4.5, channel: ATTACK },
};

export const SOUNDS = {
  cardPlayed: { src: url("carta"), volume: 1.5, offset: 0.15 },
  reveal: { src: url("revelar"), volume: 1, offset: 0.3 },
  roundWon: { src: url("rodada"), volume: 0.5 },
  draw: { src: url("empate"), volume: 1.4 },
  gameOver: { src: url("vitoria"), volume: 0.36 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = [
  ...Object.values(SOUNDS),
  ...Object.values(IMPACT_SOUNDS),
  ...Object.values(CHARGE_SOUNDS),
].map((clip) => clip.src);

/** Som de um evento. Os do ataque e do resultado da rodada tocam no palco, junto com a animação. */
export function soundFor(event: GameEvent): SoundClip {
  switch (event.type) {
    case "card_played":
      return SOUNDS.cardPlayed;
    case "bracket":
    case "reveal":
      return SOUNDS.reveal;
    case "game_over":
      return event.winnerIds.length > 0 ? SOUNDS.gameOver : SOUNDS.draw;
  }
}
