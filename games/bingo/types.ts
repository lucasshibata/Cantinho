/*
 * Bingo: contrato entre servidor, TV e celulares.
 *
 * O site é o globo: o servidor sorteia (fonte da verdade), a TV gira a bolinha, anuncia em voz
 * alta e mostra o painel; cada celular tem uma cartela digital, e quem joga no papel usa as
 * cartelas impressas (o ID impresso gera sempre a mesma cartela, então dá para conferir pelo ID).
 */

export type Letter = "B" | "I" | "N" | "G" | "O";

/**
 * Como se ganha. `line`: qualquer linha, coluna ou diagonal. `corners`: os 4 cantos.
 * `x`: as duas diagonais. `frame`: a moldura (borda inteira). `letter_t`: linha de cima +
 * coluna do meio. `letter_l`: coluna da esquerda + linha de baixo. `full`: cartela cheia.
 * A casa LIVRE do centro conta como marcada em todos os modos.
 */
export type WinMode =
  | "line"
  | "row"
  | "column"
  | "diagonal"
  | "corners"
  | "x"
  | "frame"
  | "letter_t"
  | "letter_l"
  | "full";
export const WIN_MODES: readonly WinMode[] = [
  "line",
  "row",
  "column",
  "diagonal",
  "corners",
  "x",
  "frame",
  "letter_t",
  "letter_l",
  "full",
];

/**
 * Um prêmio da partida. A partida tem de 1 a `MAX_STAGES` prêmios, jogados em sequência
 * (ex.: primeiro qualquer linha, depois cartela cheia), sem zerar o globo entre eles.
 */
export interface Stage {
  mode: WinMode;
  /** Texto livre do prêmio ("bolo de pote"), até `PRIZE_MAX_LENGTH`; "" = sem prêmio escrito. */
  prize: string;
}

export interface Settings {
  /** Prêmios em ordem (1 a MAX_STAGES). */
  stages: Stage[];
  /** Intervalo do sorteio automático (AUTO_INTERVAL_MIN_S a AUTO_INTERVAL_MAX_S). */
  autoIntervalS: number;
}

/** O que dá para mudar no `configure` (cada campo é opcional). */
export interface ConfigurePatch {
  stages?: Stage[];
  autoIntervalS?: number;
}

/** `setup`: escolher o modo e começar. `playing`: sorteio. `final`: tela final antes do placar. */
export type Phase = "setup" | "playing" | "final";

/** Uma bolinha sorteada, na ordem em que saiu. */
export interface DrawnBall {
  n: number;
  /** Quando saiu, em ms desde o começo da partida (os relógios dos aparelhos não batem). */
  atMs: number;
}

/** Cartela 5x5 em ordem de linha (índice = linha * 5 + coluna); 0 é a casa LIVRE. */
export interface Card {
  id: string;
  cells: number[];
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

/** Inputs de quem controla o globo: a TV ou o celular do VIP. */
export type ControlInput =
  /** `stages` só no setup; `autoIntervalS` no setup e durante a partida. */
  | ({ type: "configure" } & ConfigurePatch)
  | { type: "begin" }
  | { type: "draw" }
  | { type: "auto"; on: boolean }
  | { type: "undo" }
  | { type: "check_card"; cardId: string }
  /**
   * Depois de um bingo válido. Sem `advance`: continua valendo o mesmo prêmio (2º lugar...).
   * `advance: true`: passa para o próximo prêmio (só se houver; `controls.canAdvance`).
   */
  | { type: "resume"; advance?: boolean }
  /** Fecha os avisos "Ainda não!" antes da hora (um bingo válido espera o `resume`). */
  | { type: "dismiss_checks" }
  | { type: "finish" }
  | { type: "reset" }
  /**
   * Registra cartelas de papel na sala (IDs impressos), até `MAX_PAPER_CARDS` no total. A TV
   * passa a mostrar "por uma!" e avisar quando uma delas tem bingo. Repetidos são ignorados.
   */
  | { type: "register_paper"; cardIds: string[] }
  | { type: "clear_paper" };

/** Inputs de qualquer jogador com cartela no celular. */
export type PlayerInput =
  | { type: "mark"; cardId: string; n: number; on: boolean }
  /** Confere todas as cartelas do jogador no prêmio atual. */
  | { type: "claim" }
  /** Quantas cartelas quer (1 a MAX_CARDS_PER_PLAYER); só no setup. */
  | { type: "set_cards"; count: number };

export type Input = ControlInput | PlayerInput;

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

/** "win": bingo! "not_yet": ainda falta. "already_won": essa cartela já ganhou antes. */
export type CheckResult = "win" | "not_yet" | "already_won";

/** Uma conferência de cartela (grito de BINGO no celular ou ID de papel digitado). */
export interface CheckView {
  /** Sequencial, para chaves de UI e para a TV falar só uma vez. */
  id: number;
  cardId: string;
  /** Jogador dono da cartela, ou null para cartela de papel. */
  playerId: string | null;
  /** Índice do prêmio (em `settings.stages`) que estava valendo. */
  stage: number;
  result: CheckResult;
  cells: number[];
  /** Casas da linha vencedora (vazio se não ganhou). */
  winCells: number[];
  /** Quantos números faltam no padrão mais perto de completar. */
  missing: number;
}

export interface WinnerView {
  cardId: string;
  playerId: string | null;
  /** Índice do prêmio ganho (em `settings.stages`). */
  stage: number;
  /** Colocação dentro do prêmio (empates na mesma bolinha dividem a colocação). */
  place: number;
  /** Quantas bolinhas tinham saído quando ganhou. */
  ballCount: number;
}

/** O que os botões do globo podem fazer agora (o cliente só mostra). */
export interface ControlsView {
  canBegin: boolean;
  canDraw: boolean;
  canUndo: boolean;
  canAuto: boolean;
  auto: boolean;
  canCheck: boolean;
  /** Um bingo está sendo anunciado: o sorteio espera "Continuar" ou "Encerrar". */
  canResume: boolean;
  /** Com bingo anunciado e outro prêmio depois deste: "Próximo prêmio". */
  canAdvance: boolean;
  /** Registrar/limpar cartelas de papel (setup e partida). */
  canRegisterPaper: boolean;
  canFinish: boolean;
  canReset: boolean;
  canConfigureMode: boolean;
}

/** Estatísticas da partida (só na fase `final`). */
export interface StatsView {
  ballsDrawn: number;
  /** Do começo do sorteio até o fim. */
  durationMs: number;
  /** Quantas bolinhas de cada letra saíram. */
  letterCounts: Record<Letter, number>;
  /** Quantas vezes cada jogador ficou "por uma!" (entrou nesse estado), maior primeiro, só > 0. */
  nearCounts: { playerId: string; count: number }[];
  /** Bingos falsos por jogador, maior primeiro, só > 0. */
  falseClaims: { playerId: string; count: number }[];
  /** Em qual bolinha (contagem) saiu o primeiro bingo; null se ninguém ganhou. */
  firstWinBall: number | null;
  /** A bolinha sorteada que ficou mais tempo sem sair depois da anterior (maior espera), ou null. */
  longestWait: { n: number; waitMs: number } | null;
}

export interface HostView {
  phase: Phase;
  settings: Settings;
  /** Índice do prêmio que está valendo (em `settings.stages`). */
  stage: number;
  drawn: DrawnBall[];
  checks: CheckView[];
  winners: WinnerView[];
  /** Jogadores (celular ou bot) a uma bolinha de ganhar o prêmio atual, em qualquer cartela. */
  near: string[];
  /** Quantas cartelas de papel estão registradas. */
  paperCount: number;
  /** Cartelas de papel registradas a uma bolinha do prêmio atual. */
  paperNear: string[];
  /** Cartelas de papel registradas que já completam o prêmio atual e ainda não foram conferidas. */
  paperReady: string[];
  controls: ControlsView;
  /** Só na fase `final`. */
  stats: StatsView | null;
}

/** Uma cartela do celular. */
export interface PlayerCardView {
  id: string;
  cells: number[];
  /** Números marcados pelo jogador (ajuda visual; o servidor confere pelo sorteio). */
  marks: number[];
  /** Quantos faltam para o prêmio atual. */
  missing: number;
  /** Índices dos prêmios que esta cartela já ganhou. */
  wonStages: number[];
}

export interface PlayerView {
  phase: Phase;
  isParticipant: boolean;
  settings: Settings;
  /** Índice do prêmio que está valendo. */
  stage: number;
  /** As cartelas do jogador (vazio para espectador). */
  cards: PlayerCardView[];
  /** No setup: pode escolher quantas cartelas quer (input `set_cards`). */
  canSetCards: boolean;
  /** Números sorteados, na ordem. */
  drawn: number[];
  checks: CheckView[];
  winners: WinnerView[];
  /** Menor `missing` entre as cartelas (null sem cartela). */
  missing: number | null;
  /** Já ganhou o prêmio atual com alguma cartela. */
  hasWon: boolean;
  canClaim: boolean;
  /** Espera depois de um bingo falso. */
  claimCooldownMs: number;
  /** Só para o VIP (controla o globo junto com a TV). */
  controls: ControlsView | null;
}

/* ------------------------------------------------------------------ */
/* Eventos (sons e animações)                                          */
/* ------------------------------------------------------------------ */

export type GameEvent =
  | { type: "begin" }
  | { type: "draw"; n: number; count: number }
  | { type: "undo"; n: number }
  | { type: "check"; id: number; result: CheckResult }
  /** Passou para o próximo prêmio. */
  | { type: "stage"; stage: number }
  | { type: "reset" }
  | { type: "final" };
