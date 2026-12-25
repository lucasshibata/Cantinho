import type { SoundClip } from "@party-games/ui";
import { revealMood } from "./art";
import type { HostView } from "./types";

/*
 * Sons da TV (`apps/web/public/most-likely/sons/`), gerados na ElevenLabs.
 * `volume` iguala os arquivos e `offset` pula o silêncio do começo (ambos medidos nos MP3: trocou
 * o arquivo, confira os dois).
 */

const url = (name: string) => `/most-likely/sons/${name}.mp3`;

/** Um momento corta o anterior: a revelação cala o tique-taque, a pergunta cala o que sobrou. */
const MOMENT = "most-likely";
/** A reação da turma entra por cima do fim da revelação. */
const REACTION = "most-likely-reacao";

export const SOUNDS = {
  classic: { src: url("classica"), volume: 0.26, channel: REACTION },
  adult: { src: url("adulta"), volume: 0.33, channel: REACTION },
  question: { src: url("pergunta"), volume: 0.26, channel: MOMENT },
  vote: { src: url("voto"), volume: 0.39 },
  hurry: { src: url("tempo-acabando"), volume: 0.33, channel: MOMENT },
  reveal: { src: url("revelacao"), volume: 0.39, channel: MOMENT },
  tie: { src: url("empate"), volume: 0.29, offset: 0.06, delay: 0.9, channel: REACTION },
  unanimous: { src: url("unanimidade"), volume: 1.56, offset: 0.08, delay: 0.8, channel: REACTION },
  nobody: { src: url("ninguem-votou"), volume: 0.59, offset: 0.12, channel: MOMENT },
  win: { src: url("vitoria"), volume: 0.26, channel: MOMENT },
} as const satisfies Record<string, SoundClip>;

/** A primeira pergunta espera o som da versão escolhida. */
export const FIRST_QUESTION: SoundClip = { ...SOUNDS.question, delay: 1.3 };

export const SOUND_URLS: readonly string[] = Object.values(SOUNDS).map((clip) => clip.src);

const votes = (view: HostView) =>
  view.phase === "voting" ? view.voters.filter((v) => v.voted).length : 0;

/** Sons da mudança entre dois estados da partida (o tique-taque é do relógio, em `host.tsx`). */
export function soundsFor(before: HostView, now: HostView): SoundClip[] {
  switch (now.phase) {
    case "setup":
      return [];
    case "voting":
      if (before.phase === "setup") return [SOUNDS[now.deck], FIRST_QUESTION];
      if (before.phase !== "voting" || before.round !== now.round) return [SOUNDS.question];
      return votes(now) > votes(before) ? [SOUNDS.vote] : [];
    case "reveal": {
      if (before.phase === "reveal" && before.round === now.round) return [];
      const mood = revealMood(now);
      if (mood === "nobody") return [SOUNDS.nobody];
      return mood === "winner" ? [SOUNDS.reveal] : [SOUNDS.reveal, SOUNDS[mood]];
    }
    case "final":
      return before.phase === "final" ? [] : [SOUNDS.win];
  }
}
