import type { LoopClip, SoundClip } from "@party-games/ui";
import { URGENT_SECONDS } from "./host-logic";
import type { HostView } from "./types";

/*
 * Sons da TV (`apps/web/public/noite-de-trivia/sons/`), gerados pelo usuário na ElevenLabs.
 * `volume` iguala os arquivos, que saíram com volumes muito diferentes, e `offset` pula o silêncio
 * do começo (ambos medidos nos MP3: trocou o arquivo, confira os dois).
 */

const url = (name: string) => `/noite-de-trivia/sons/${name}.mp3`;

/** Os sons de troca de tela se cortam: pular telas depressa não embola nada. */
const MAIN = "noite-de-trivia";

export const SOUNDS = {
  quizLoaded: { src: url("quiz-carregado"), volume: 4.5, offset: 0.1, channel: MAIN },
  quizRejected: { src: url("quiz-recusado"), volume: 0.7, offset: 0.25, channel: MAIN },
  round: { src: url("rodada"), volume: 0.27, channel: MAIN },
  question: { src: url("pergunta"), volume: 0.8, offset: 0.3, channel: MAIN },
  options: { src: url("opcoes"), volume: 0.35, channel: MAIN },
  answer: { src: url("resposta"), volume: 1.2 },
  tick: { src: url("tique"), volume: 0.6 },
  right: { src: url("acerto"), volume: 0.3, channel: MAIN },
  nobody: { src: url("ninguem-acertou"), volume: 0.4, channel: MAIN },
  ranking: { src: url("placar"), volume: 1.1, offset: 0.3, channel: MAIN },
  roundEnd: { src: url("fim-rodada"), volume: 0.5, channel: MAIN },
  pause: { src: url("pausa"), volume: 0.27, channel: MAIN },
  win: { src: url("vitoria"), volume: 0.36, channel: MAIN },
} as const satisfies Record<string, SoundClip>;

/**
 * Música enquanto respondem, mais baixa que os efeitos. O arquivo tem um corte perto dos 10 s
 * (uma batida entra antes da hora), então só se repete um trecho de 9,6 s (16 tempos a 100 bpm)
 * de antes dele. Trocou o arquivo, refaça os dois pontos.
 */
export const THINKING: LoopClip = {
  src: url("pensando"),
  volume: 0.6,
  loopStart: 0.18,
  loopEnd: 9.78,
};

export const SOUND_URLS: readonly string[] = [...Object.values(SOUNDS), THINKING].map(
  (clip) => clip.src,
);

/** Som do arquivo enviado, pelo evento: a view não distingue dois envios com o mesmo erro. */
export function uploadSound(event: unknown): SoundClip | null {
  if (typeof event !== "object" || event === null || !("type" in event)) return null;
  if (event.type === "quiz_loaded") return SOUNDS.quizLoaded;
  if (event.type === "quiz_rejected") return SOUNDS.quizRejected;
  return null;
}

function screenSound(view: HostView): SoundClip | null {
  switch (view.phase) {
    case "setup":
      return null;
    case "round_intro":
      return SOUNDS.round;
    case "reading":
      return SOUNDS.question;
    case "answering":
      return SOUNDS.options;
    case "reveal":
      return view.counts[view.correct] > 0 ? SOUNDS.right : SOUNDS.nobody;
    case "leaderboard":
      return SOUNDS.ranking;
    case "round_ranking":
      return SOUNDS.roundEnd;
    case "final":
      return view.ranking.some((entry) => entry.correct > 0) ? SOUNDS.win : SOUNDS.nobody;
  }
}

const stepOf = (view: HostView): number | null => ("step" in view ? view.step : null);
const pausedOf = (view: HostView): boolean => "paused" in view && view.paused !== null;

/**
 * Som da mudança entre duas views, no máximo um. Lido da view, e não dos eventos, porque eles
 * chegam antes dela e não dizem se alguém acertou.
 */
export function soundFor(before: HostView, now: HostView): SoundClip | null {
  if (before.phase !== now.phase || stepOf(before) !== stepOf(now)) return screenSound(now);
  if (pausedOf(before) !== pausedOf(now)) return pausedOf(now) ? SOUNDS.pause : SOUNDS.options;
  if (before.phase === "answering" && now.phase === "answering") {
    return now.answeredIds.length > before.answeredIds.length ? SOUNDS.answer : null;
  }
  return null;
}

/** A música toca enquanto respondem e para nos últimos segundos, que são do tique-taque. */
export function isThinking(view: HostView, leftMs: number): boolean {
  return view.phase === "answering" && !view.paused && leftMs > URGENT_SECONDS * 1000;
}
