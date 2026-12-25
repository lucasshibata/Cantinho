import type { DeckId } from "./decks";
import type { HostView, PlayerView } from "./types";

/*
 * Arte do Quem é mais provável (`apps/web/public/most-likely/`), recortada das folhas geradas pelo
 * usuário. Números e textos nunca vêm da arte: o código escreve por cima.
 */

const url = (name: string) => `/most-likely/${name}.webp`;

export const STAGE_ART = url("cenario");

export const ART = {
  ballotBox: url("objetos/urna"),
  emptyBox: url("objetos/urna-vazia"),
  ballot: url("objetos/cedula"),
  stamp: url("objetos/carimbo"),
  crown: url("objetos/coroa"),
  trophy: url("objetos/trofeu"),
  medal: url("objetos/medalha"),
  highFive: url("objetos/toca-aqui"),
  hourglass: url("objetos/ampulheta"),
  megaphone: url("objetos/megafone"),
  peeking: url("objetos/espiando"),
  burst: url("objetos/explosao"),
} as const;

/** Molduras em 9-slice (veja `look.tsx`). */
export const FRAME_ART = {
  billboard: url("molduras/letreiro"),
  card: url("molduras/cartao"),
  classic: url("molduras/classica"),
  adult: url("molduras/adulta"),
  row: url("molduras/linha"),
  goldRow: url("molduras/linha-ouro"),
  ribbon: url("molduras/faixa"),
  tube: url("molduras/tubo"),
} as const;

export const DECK_EMBLEM: Readonly<Record<DeckId, string>> = {
  classic: url("objetos/emblema-classica"),
  adult: url("objetos/emblema-adulta"),
};

/** O Dedo-Duro: doze poses na mesma caixa (256x260), trocar o `src` não faz pular. */
export const MASCOT_POSES = [
  "acena",
  "apresenta",
  "pensa",
  "impaciente",
  "aponta-voce",
  "aponta-lado",
  "chocado",
  "gargalha",
  "comemora",
  "desanimado",
  "festa",
  "campeao",
] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];
export const mascotArt = (pose: MascotPose) => url(`mascote/${pose}`);

export const DECK_POSE: Readonly<Record<DeckId, MascotPose>> = { classic: "acena", adult: "festa" };

/** Abaixo disto a votação está acabando: a barra fica vermelha e o Dedo-Duro, impaciente. */
export const HURRY_MS = 5_000;

type HostReveal = Extract<HostView, { phase: "reveal" }>;
export type RevealMood = "nobody" | "unanimous" | "tie" | "winner";

/** Como a rodada terminou. Um voto só não é unanimidade. */
export function revealMood(view: Pick<HostReveal, "results" | "winnerIds" | "nobodyVoted">): RevealMood {
  if (view.nobodyVoted) return "nobody";
  if (view.winnerIds.length > 1) return "tie";
  const total = view.results.reduce((sum, r) => sum + r.votes, 0);
  const top = view.results.find((r) => r.isWinner)?.votes ?? 0;
  return total > 1 && top === total ? "unanimous" : "winner";
}

export const MOOD_POSE: Readonly<Record<RevealMood, MascotPose>> = {
  nobody: "desanimado",
  unanimous: "gargalha",
  tie: "chocado",
  winner: "aponta-lado",
};

export function votingPose(deck: DeckId, hurry: boolean): MascotPose {
  if (hurry) return "impaciente";
  return deck === "adult" ? "festa" : "pensa";
}

/** Pose do celular no resultado da rodada e no fim. */
export function phonePose(view: Extract<PlayerView, { phase: "reveal" | "final" }>): MascotPose {
  if (view.phase === "final") return view.rank === 1 ? "campeao" : "acena";
  if (view.nobodyVoted) return "desanimado";
  if (view.iWasElected) return "aponta-voce";
  if (view.votedWithMajority) return "comemora";
  return view.myVote ? "chocado" : "impaciente";
}

/** Tamanho da pergunta na TV: as frases vão de 15 a 90 letras. */
export function promptSize(text: string): string {
  if (text.length <= 38) return "text-[6rem]";
  return text.length <= 62 ? "text-[5rem]" : "text-[4.25rem]";
}

const MASCOT = MASCOT_POSES.map(mascotArt);
export const HOST_ART: readonly string[] = [
  STAGE_ART,
  ...Object.values(ART),
  ...Object.values(FRAME_ART),
  ...Object.values(DECK_EMBLEM),
  ...MASCOT,
];
export const CONTROLLER_ART: readonly string[] = [
  STAGE_ART,
  FRAME_ART.card,
  FRAME_ART.tube,
  ART.stamp,
  ...MASCOT,
];
