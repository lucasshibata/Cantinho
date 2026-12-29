/**
 * Choosing the pieces (phase `pick`, between the options and the draw of the order). Everybody
 * chooses at the same time; a piece belongs to whoever confirms it first, for the whole match.
 * They are only looks: no rule depends on them.
 */
import { PICK_DONE_MS, TOKENS } from "./constants";
import { setWait, type Ctx } from "./flow";
import type { State } from "./types";

export const freeTokens = (state: State): number[] =>
  TOKENS.map((_, i) => i).filter((i) => !state.seats.some((s) => s.token === i));

/** Everybody has a piece: a moment to see them all before the match starts. */
export function closePickIfDone(state: State, ctx: Ctx): void {
  if (state.phase !== "pick" || state.pickDone || state.seats.some((s) => s.token === null)) return;
  state.pickDone = true;
  setWait(state, ctx, "pick", null, PICK_DONE_MS);
}

/** Refusal in pt-BR; null = the piece is the player's. */
export function pickToken(state: State, ctx: Ctx, playerId: string, token: number): string | null {
  const seat = state.seats.find((s) => s.playerId === playerId);
  const piece = TOKENS[token];
  if (state.phase !== "pick" || state.pickDone || !seat || !piece) return "A escolha das peças já acabou";
  if (seat.token !== null) return "Você já escolheu sua peça";
  if (state.seats.some((s) => s.token === token))
    return piece.a ? `A ${piece.name} já foi escolhida! Pegue outra` : `O ${piece.name} já foi escolhido! Pegue outro`;
  seat.token = token;
  closePickIfDone(state, ctx);
  return null;
}

/** Who has no piece gets a free one at random. */
export function drawTokens(state: State, random: () => number): void {
  for (const seat of state.seats) {
    if (seat.token !== null) continue;
    const free = freeTokens(state);
    seat.token = free[Math.floor(random() * free.length)] ?? 0;
  }
}
