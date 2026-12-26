import type { SoundClip } from "@party-games/ui";
import type { CheckView, Phase } from "./types";

/*
 * Sons da TV e do tutorial (`apps/web/public/bingo/sons/`), gerados pelo usuário na ElevenLabs.
 * `volume` iguala os arquivos, que saíram com volumes muito diferentes, e `offset` pula o silêncio
 * do começo (ambos medidos nos MP3: trocou o arquivo, confira os dois).
 */

const url = (name: string) => `/bingo/sons/${name}.mp3`;

/** Sons do mesmo canal não se sobrepõem: o novo corta o anterior. */
const GLOBE = "bingo:globo";
const MAIN = "bingo:festa";

export const SOUNDS = {
  begin: { src: url("comecar"), volume: 0.3, channel: MAIN },
  globe: { src: url("globo"), volume: 2, offset: 0.1, channel: GLOBE },
  ball: { src: url("bolinha"), volume: 0.55, channel: GLOBE },
  undo: { src: url("desfazer"), volume: 0.3, offset: 0.3, channel: GLOBE },
  /** Espera a bolinha estourar: os dois saem na mesma revelação. */
  near: { src: url("por-uma"), volume: 0.5, delay: 0.3, channel: MAIN },
  win: { src: url("bingo"), volume: 0.42, channel: MAIN },
  notYet: { src: url("ainda-nao"), volume: 1.5, channel: MAIN },
  prize: { src: url("novo-premio"), volume: 0.5, channel: MAIN },
  final: { src: url("vitoria"), volume: 0.42, channel: MAIN },
  /** Só no tutorial. O arquivo é quase mudo (pico de 0,03), por isso o ganho alto. */
  stamp: { src: url("marcar"), volume: 14, offset: 0.31 },
} as const satisfies Record<string, SoundClip>;

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

/** Um som só para as conferências que chegam juntas: o bingo vence o "Ainda não!". */
export function checksSound(fresh: readonly Pick<CheckView, "result">[]): SoundClip | null {
  if (fresh.length === 0) return null;
  return fresh.some((c) => c.result === "win") ? SOUNDS.win : SOUNDS.notYet;
}

/** Som da troca de fase (`before` null: a tela acabou de abrir, fica muda). */
export function phaseSound(before: Phase | null, phase: Phase): SoundClip | null {
  if (before === "setup" && phase === "playing") return SOUNDS.begin;
  if (before === "playing" && phase === "final") return SOUNDS.final;
  return null;
}
