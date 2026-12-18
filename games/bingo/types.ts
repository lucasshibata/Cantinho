/*
 * Bingo: contrato entre servidor, TV e celulares.
 *
 * O site é o globo: o servidor sorteia (fonte da verdade), a TV gira a bolinha, anuncia em voz
 * alta e mostra o painel; cada celular tem uma cartela digital, e quem joga no papel usa as
 * cartelas impressas (o ID impresso gera sempre a mesma cartela, então dá para conferir pelo ID).
 */

export type Letter = "B" | "I" | "N" | "G" | "O";

/**
 * Como se ganha. `line`: qualquer linha, coluna ou diagonal. `full`: cartela cheia.
 * A casa LIVRE do centro conta como marcada em todos os modos.
 */
export type WinMode = "line" | "row" | "column" | "diagonal" | "full";
export const WIN_MODES: readonly WinMode[] = ["line", "row", "column", "diagonal", "full"];

export interface Settings {
  winMode: WinMode;
  /** Intervalo do sorteio automático (AUTO_INTERVAL_MIN_S a AUTO_INTERVAL_MAX_S). */
  autoIntervalS: number;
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
  | { type: "configure"; winMode?: WinMode; autoIntervalS?: number }
  | { type: "begin" }
  | { type: "draw" }
  | { type: "auto"; on: boolean }
  | { type: "undo" }
  | { type: "check_card"; cardId: string }
  | { type: "resume" }
  | { type: "finish" }
  | { type: "reset" };

/** Inputs de qualquer jogador com cartela no celular. */
export type PlayerInput = { type: "mark"; n: number; on: boolean } | { type: "claim" };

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
  /** Colocação (empates na mesma bolinha dividem a colocação). */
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
  canFinish: boolean;
  canReset: boolean;
  canConfigureMode: boolean;
}

export interface HostView {
  phase: Phase;
  settings: Settings;
  drawn: DrawnBall[];
  checks: CheckView[];
  winners: WinnerView[];
  /** Jogadores (celular) a uma bolinha de ganhar. */
  near: string[];
  controls: ControlsView;
}

export interface PlayerView {
  phase: Phase;
  isParticipant: boolean;
  settings: Settings;
  card: Card | null;
  marks: number[];
  /** Números sorteados, na ordem. */
  drawn: number[];
  checks: CheckView[];
  winners: WinnerView[];
  /** Quantos faltam para ganhar (null sem cartela). */
  missing: number | null;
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
  | { type: "reset" }
  | { type: "final" };
