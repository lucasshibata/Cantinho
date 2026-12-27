import type { HostView, OptionIndex, PlayerView } from "./types";

/*
 * Arte da Noite de Trívia (`apps/web/public/noite-de-trivia/`), recortada das folhas geradas pelo
 * usuário. Letras, números e textos nunca vêm da arte: o código escreve por cima.
 */

const url = (name: string) => `/noite-de-trivia/${name}.webp`;

export const LIBRARY_ART = url("cenario");

export const ART = {
  book: url("objetos/livro"),
  openBook: url("objetos/livro-aberto"),
  clock: url("objetos/relogio"),
  right: url("objetos/certo"),
  wrong: url("objetos/errado"),
  crown: url("objetos/coroa"),
  tornPage: url("objetos/pagina"),
  burst: url("objetos/explosao"),
  confetti: url("objetos/confete"),
} as const;

/** Medalhão de cada opção (A a D). */
export const SHAPE_ART: Readonly<Record<OptionIndex, string>> = {
  0: url("objetos/forma-a"),
  1: url("objetos/forma-b"),
  2: url("objetos/forma-c"),
  3: url("objetos/forma-d"),
};

/** Molduras em 9-slice (veja `look.tsx`). */
export const FRAME_ART = {
  board: url("molduras/quadro"),
  panel: url("molduras/painel"),
  tube: url("molduras/tubo"),
  optionA: url("molduras/opcao-a"),
  optionB: url("molduras/opcao-b"),
  optionC: url("molduras/opcao-c"),
  optionD: url("molduras/opcao-d"),
  row: url("molduras/linha"),
  goldRow: url("molduras/linha-ouro"),
  gold: url("molduras/podio-ouro"),
  silver: url("molduras/podio-prata"),
  bronze: url("molduras/podio-bronze"),
} as const;

/** O vaga-lume: doze poses na mesma caixa (239x246), trocar o `src` não faz pular. */
export const MASCOT_POSES = [
  "parado",
  "acena",
  "le",
  "apresenta",
  "pensa",
  "nervoso",
  "comemora",
  "triste",
  "dorme",
  "confuso",
  "campeao",
  "aplaude",
] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];
export const mascotArt = (pose: MascotPose) => url(`mascote/${pose}`);

/** Pose da TV enquanto a pergunta corre. */
export const answeringPose = (urgent: boolean): MascotPose => (urgent ? "nervoso" : "pensa");

/** Como a turma foi na pergunta: a lâmpada acende se alguém acertou e apaga se ninguém acertou. */
export function revealPose(
  view: Pick<Extract<HostView, { phase: "reveal" }>, "counts" | "correct">,
): MascotPose {
  return view.counts[view.correct] > 0 ? "comemora" : "triste";
}

/** Pose do celular no resultado da pergunta. */
export function resultPose(
  view: Pick<Extract<PlayerView, { phase: "reveal" }>, "myAnswer" | "correct">,
): MascotPose {
  if (view.myAnswer === null) return "dorme";
  return view.myAnswer === view.correct ? "comemora" : "triste";
}

const MASCOT = MASCOT_POSES.map(mascotArt);
export const HOST_ART: readonly string[] = [
  LIBRARY_ART,
  ...Object.values(ART),
  ...Object.values(SHAPE_ART),
  ...Object.values(FRAME_ART),
  ...MASCOT,
];
export const CONTROLLER_ART: readonly string[] = [
  LIBRARY_ART,
  ART.right,
  ART.wrong,
  ...Object.values(SHAPE_ART),
  FRAME_ART.panel,
  FRAME_ART.tube,
  FRAME_ART.optionA,
  FRAME_ART.optionB,
  FRAME_ART.optionC,
  FRAME_ART.optionD,
  ...MASCOT,
];
