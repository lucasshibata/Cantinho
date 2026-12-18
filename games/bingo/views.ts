import { cardFromId, evaluateCard } from "./cards";
import { drawnSet } from "./draw";
import { canClaim, controlsView, hasWon, placeOf, type CheckEntry, type State } from "./rules";
import type { CheckView, HostView, PlayerView, WinnerView } from "./types";

/* Views para a TV e para cada celular (só o que cada um pode ver). */

function checkView(c: CheckEntry): CheckView {
  return {
    id: c.id,
    cardId: c.cardId,
    playerId: c.playerId,
    result: c.result,
    cells: c.cells,
    winCells: c.winCells,
    missing: c.missing,
  };
}

function winnersView(s: State): WinnerView[] {
  return s.winners.map((w) => ({
    cardId: w.cardId,
    playerId: w.playerId,
    place: placeOf(s, w),
    ballCount: w.ballCount,
  }));
}

/** Jogadores de celular a uma bolinha de ganhar (para a TV mostrar "Por uma!"). */
function nearIds(s: State, playerIds: readonly string[]): string[] {
  if (s.phase !== "playing") return [];
  const drawn = drawnSet(s.globe);
  return playerIds.filter((id) => {
    const cardId = s.cards[id];
    if (!cardId || hasWon(s, cardId)) return false;
    return evaluateCard(cardFromId(cardId).cells, drawn, s.settings.winMode).missing === 1;
  });
}

export function buildHostView(s: State, playerIds: readonly string[]): HostView {
  return {
    phase: s.phase,
    settings: { ...s.settings },
    drawn: s.globe.drawn.map((b) => ({ ...b })),
    checks: s.checks.map(checkView),
    winners: winnersView(s),
    near: nearIds(s, playerIds),
    controls: controlsView(s),
  };
}

export function buildPlayerView(
  s: State,
  player: { id: string; isVip: boolean },
  isParticipant: boolean,
  now: number,
): PlayerView {
  const cardId = isParticipant ? s.cards[player.id] : undefined;
  const card = cardId ? cardFromId(cardId) : null;
  const missing = card
    ? evaluateCard(card.cells, drawnSet(s.globe), s.settings.winMode).missing
    : null;
  return {
    phase: s.phase,
    isParticipant,
    settings: { ...s.settings },
    card,
    marks: [...(s.marks[player.id] ?? [])],
    drawn: s.globe.drawn.map((b) => b.n),
    checks: s.checks.map(checkView),
    winners: winnersView(s),
    missing,
    hasWon: !!cardId && hasWon(s, cardId),
    canClaim: isParticipant && canClaim(s, player.id, now),
    claimCooldownMs: Math.max(0, (s.cooldownUntil[player.id] ?? 0) - now),
    controls: isParticipant && player.isVip ? controlsView(s) : null,
  };
}
