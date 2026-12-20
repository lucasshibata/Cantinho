import type { PublicPlayer } from "@party-games/protocol";
import type { CheckView, WinMode, WinnerView } from "./types";

/* Textos para o usuário (pt-BR), num lugar só para a futura tradução. */

export const WIN_MODE_LABEL: Record<WinMode, string> = {
  line: "Qualquer linha",
  row: "Linha deitada",
  column: "Coluna",
  diagonal: "Diagonal",
  corners: "Quatro cantos",
  x: "Xis",
  frame: "Moldura",
  letter_t: "Letra T",
  letter_l: "Letra L",
  full: "Cartela cheia",
};

export const WIN_MODE_HINT: Record<WinMode, string> = {
  line: "Linha, coluna ou diagonal",
  row: "Uma linha de lado a lado",
  column: "Uma coluna de cima a baixo",
  diagonal: "De canto a canto",
  corners: "Os quatro cantos da cartela",
  x: "As duas diagonais",
  frame: "A borda inteira",
  letter_t: "Linha de cima e coluna do meio",
  letter_l: "Coluna da esquerda e linha de baixo",
  full: "Todos os números da cartela",
};

/** Nome do prêmio na tela: "1º prêmio", "2º prêmio"... */
export const stageLabel = (stage: number) => `${stage + 1}º prêmio`;

/** Nome de quem é a cartela: o jogador do celular ou "Cartela #ABCDE" (papel). */
export function cardOwnerName(
  players: readonly PublicPlayer[],
  playerId: string | null,
  cardId: string,
): string {
  const player = playerId ? players.find((p) => p.id === playerId) : undefined;
  return player ? player.name : `Cartela #${cardId}`;
}

export function missingText(missing: number): string {
  return missing === 1 ? "Falta 1 número" : `Faltam ${missing} números`;
}

/** Título da conferência na tela. */
export function checkTitle(check: CheckView, owner: string): string {
  if (check.result === "win") return `BINGO! ${owner}`;
  if (check.result === "already_won") return `${owner} já ganhou`;
  return `Ainda não, ${owner}!`;
}

/** O que a TV fala na conferência. */
export function checkSpeech(check: CheckView, owner: string): string {
  if (check.result === "win") return `Bingo! ${owner}!`;
  if (check.result === "already_won") return `Essa cartela já ganhou.`;
  return `Ainda não, ${owner}! ${missingText(check.missing)}.`;
}

export const placeLabel = (place: number) => `${place}º lugar`;

/** Tempo desde o começo da partida, "mm:ss". */
export function elapsedLabel(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function sortedWinners(winners: readonly WinnerView[]): WinnerView[] {
  return [...winners].sort((a, b) => a.place - b.place || a.ballCount - b.ballCount);
}
