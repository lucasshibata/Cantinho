import { cardFromId } from "./cards";
import { LETTERS, getLetra } from "./numbers";
import {
  bestMissing,
  canClaim,
  controlsView,
  missingFor,
  nearPlayerIds,
  paperNearIds,
  paperReadyIds,
  placeOf,
  wonStages,
  hasWon,
  type CheckEntry,
  type State,
} from "./rules";
import type {
  CheckView,
  HostView,
  Letter,
  PlayerCardView,
  PlayerView,
  StatsView,
  WinnerView,
} from "./types";

/* Views para a TV e para cada celular (só o que cada um pode ver). */

function checkView(c: CheckEntry): CheckView {
  return {
    id: c.id,
    cardId: c.cardId,
    playerId: c.playerId,
    stage: c.stage,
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
    stage: w.stage,
    place: placeOf(s, w),
    ballCount: w.ballCount,
  }));
}

const byCountDesc = (a: { count: number }, b: { count: number }) => b.count - a.count;

function countsList(counts: Record<string, number>): { playerId: string; count: number }[] {
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([playerId, count]) => ({ playerId, count }))
    .sort(byCountDesc);
}

/** Estatísticas da partida (só na tela final). */
function statsView(s: State): StatsView | null {
  if (s.phase !== "final") return null;
  const letterCounts = Object.fromEntries(LETTERS.map((l) => [l, 0])) as Record<Letter, number>;
  let longestWait: StatsView["longestWait"] = null;
  let previousAt = 0;
  for (const ball of s.globe.drawn) {
    letterCounts[getLetra(ball.n)] += 1;
    const waitMs = ball.atMs - previousAt;
    if (longestWait === null || waitMs > longestWait.waitMs) longestWait = { n: ball.n, waitMs };
    previousAt = ball.atMs;
  }
  const finishedAt = s.stats.finishedAt ?? s.startedAt;
  return {
    ballsDrawn: s.globe.drawn.length,
    durationMs: Math.max(0, finishedAt - s.startedAt),
    letterCounts,
    nearCounts: countsList(s.stats.nearCounts),
    falseClaims: countsList(s.stats.falseClaims),
    firstWinBall: s.winners.length > 0 ? Math.min(...s.winners.map((w) => w.ballCount)) : null,
    longestWait,
  };
}

export function buildHostView(s: State, playerIds: readonly string[]): HostView {
  return {
    phase: s.phase,
    settings: { ...s.settings, stages: s.settings.stages.map((st) => ({ ...st })) },
    stage: s.stage,
    drawn: s.globe.drawn.map((b) => ({ ...b })),
    checks: s.checks.map(checkView),
    winners: winnersView(s),
    near: nearPlayerIds(s, playerIds),
    paperCount: s.paper.length,
    paperNear: paperNearIds(s),
    paperReady: paperReadyIds(s),
    controls: controlsView(s),
    stats: statsView(s),
  };
}

function cardView(s: State, id: string): PlayerCardView {
  return {
    id,
    cells: cardFromId(id).cells,
    marks: [...(s.marks[id] ?? [])],
    missing: missingFor(s, id),
    wonStages: wonStages(s, id),
  };
}

export function buildPlayerView(
  s: State,
  player: { id: string; isVip: boolean },
  isParticipant: boolean,
  now: number,
): PlayerView {
  const ids = isParticipant ? (s.cards[player.id] ?? []) : [];
  const cards = ids.map((id) => cardView(s, id));
  return {
    phase: s.phase,
    isParticipant,
    settings: { ...s.settings, stages: s.settings.stages.map((st) => ({ ...st })) },
    stage: s.stage,
    cards,
    canSetCards: isParticipant && s.phase === "setup" && ids.length > 0,
    drawn: s.globe.drawn.map((b) => b.n),
    checks: s.checks.map(checkView),
    winners: winnersView(s),
    // Só as cartelas que ainda não ganharam o prêmio atual (as que ganharam têm missing 0).
    missing: cards.length > 0 ? (bestMissing(s, player.id) ?? 0) : null,
    hasWon: ids.some((id) => hasWon(s, id)),
    canClaim: isParticipant && canClaim(s, player.id, now),
    claimCooldownMs: Math.max(0, (s.cooldownUntil[player.id] ?? 0) - now),
    controls: isParticipant && player.isVip ? controlsView(s) : null,
  };
}

