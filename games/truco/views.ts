import type { AbsentTurn, GamePlayer } from "@party-games/game-sdk";
import { VARIANT_RULES } from "./constants";
import { manilhaLevel, manilhaRank } from "./deck";
import { actingId, isBlind, raiseFor, tauntWaitMs } from "./rules";
import { teamOf } from "./scoring";
import type { Card, HandSlot, HostView, PlayerView, State, Team } from "./types";

interface ViewCtx {
  turnRemainingMs: number | null;
  absent: AbsentTurn | null;
}

const cardsIn = (state: State, playerId: string): Card[] =>
  (state.hands[playerId] ?? []).filter((c): c is Card => c !== null);

/** Public information only. */
export function buildHostView(state: State, ctx: ViewCtx): HostView {
  const acting = actingId(state);
  return {
    phase: state.phase,
    options: state.options,
    seats: state.seats.map((seat, index) => ({
      playerId: seat.playerId,
      name: seat.name,
      team: (index % 2) as Team,
      auto: seat.isBot || seat.gone,
      gone: seat.gone,
      cardCount: cardsIn(state, seat.playerId).length,
      isDealer: state.dealerId === seat.playerId,
      isActing: acting === seat.playerId,
    })),
    points: [state.points[0], state.points[1]],
    wins: state.wins,
    matches: state.matches,
    hand: state.hand,
    handKind: state.handKind,
    vira: state.vira,
    manilhaRank: state.vira ? manilhaRank(state.vira, state.options.deck) : null,
    value: state.value,
    pending: state.pending,
    tricks: state.tricks,
    actingId: acting,
    turnSeq: state.turnSeq,
    turnRemainingMs: acting === null ? null : ctx.turnRemainingMs,
    paused: state.paused,
    absent: ctx.absent,
    result: state.phase === "hand_end" || state.phase === "final" ? state.result : null,
    winnerTeam: state.winnerTeam,
    log: state.log,
  };
}

export function buildPlayerView(
  state: State,
  player: GamePlayer,
  ctx: ViewCtx & { leaderId: string | null; now: number },
): PlayerView {
  const id = player.id;
  const team = teamOf(state, id);
  const seated = team !== null;
  const open = !state.paused;
  const acting = actingId(state);
  // Somebody has to answer a raise or decide the 11/10 hand.
  const asked = acting !== null && (state.phase === "decision" || state.pending !== null);
  const myTeamAsked = asked && team !== null && teamOf(state, acting) === team;
  const myTurn = state.phase === "playing" && !state.pending && state.turnId === id;
  const blind = isBlind(state);

  const handSlots: HandSlot[] = seated
    ? (state.hands[id] ?? []).flatMap((card, slot) =>
        card
          ? [
              {
                slot,
                card: blind ? null : card,
                manilha: blind ? null : manilhaLevel(card, state.options, state.vira),
              },
            ]
          : [],
      )
    : [];

  const partnerHands =
    state.phase === "decision" && myTeamAsked
      ? state.seats
          .filter((s) => s.playerId !== id && teamOf(state, s.playerId) === team)
          .map((s) => ({ playerId: s.playerId, cards: cardsIn(state, s.playerId) }))
      : null;

  return {
    ...buildHostView(state, ctx),
    spectator: !seated,
    canConfigure: seated && ctx.leaderId === id,
    leaderName: state.seats.find((s) => s.playerId === ctx.leaderId)?.name ?? null,
    myTeam: team,
    handSlots,
    partnerHands,
    canPlay: open && myTurn,
    canPlayFaceDown: open && myTurn && state.tricks.length >= 2,
    raise: open ? raiseFor(state, id) : null,
    canAnswer: open && asked && acting === id,
    runCost: !myTeamAsked
      ? null
      : state.phase === "decision"
        ? VARIANT_RULES[state.options.variant].specialRun
        : state.value,
    canSuggest: open && myTeamAsked && acting !== id,
    suggestions: myTeamAsked
      ? Object.entries(state.suggestions).map(([playerId, choice]) => ({ playerId, choice }))
      : [],
    tauntWaitMs: seated && state.phase !== "setup" ? tauntWaitMs(state, id, ctx.now) : null,
  };
}
