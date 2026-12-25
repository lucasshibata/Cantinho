import { defineGame } from "@party-games/game-sdk";
import type { Cancel, GamePlayer, Room } from "@party-games/game-sdk";
import { decideBot } from "./bot";
import { CONFIG } from "./config";
import { isDeckId } from "./decks";
import type { DeckId } from "./decks";
import { ADULT_PROMPTS, PROMPTS } from "./prompts";
import { buildRanking, buildTitles, pickPrompts, scoreRound } from "./rules";
import type { RoundResult } from "./rules";
import type { FinalEntry, GameTitle, HostView, Input, PlayerView } from "./types";

export type { FinalEntry, GameTitle, HostView, Input, PlayerView, RevealEntry } from "./types";
export type { StartInput, VoteInput, VoterStatus } from "./types";

type Phase = "setup" | "voting" | "reveal" | "final";

const DECK_PROMPTS: Readonly<Record<DeckId, readonly string[]>> = {
  classic: PROMPTS,
  adult: ADULT_PROMPTS,
};

export interface State {
  /** Empty until a phrase pack is chosen. */
  prompts: string[];
  deck: DeckId;
  /** 1-based. */
  round: number;
  phase: Phase;
  /** voter id -> target id, current round only. */
  votes: Record<string, string>;
  /** Room time (ms) when the current phase ends. */
  deadline: number;
  phaseDuration: number;
  cancelTimer: Cancel | null;
  result: RoundResult | null;
  final: { ranking: FinalEntry[]; titles: GameTitle[] } | null;
  /** Points earned in this game. */
  points: Record<string, number>;
  elected: Record<string, number>;
  majorityHits: Record<string, number>;
  ended: boolean;
}

type MLRoom = Room<State>;

const ids = (room: MLRoom): string[] => room.players.map((p) => p.id);

function startPhase(room: MLRoom, phase: Phase, durationMs: number, next: () => void): void {
  const s = room.state;
  s.cancelTimer?.();
  s.phase = phase;
  s.phaseDuration = durationMs;
  s.deadline = room.now() + durationMs;
  s.cancelTimer = room.schedule(durationMs, next);
}

function startRound(room: MLRoom): void {
  const s = room.state;
  s.votes = {};
  s.result = null;
  startPhase(room, "voting", CONFIG.votingMs, () => endVoting(room));
  room.emit({ type: "round_start", round: s.round });
}

/** The VIP chooses; without a connected VIP, the first connected human. */
function chooserId(room: MLRoom): string | null {
  const humans = room.players.filter((p) => !p.isBot && p.connected);
  return (humans.find((p) => p.isVip) ?? humans[0])?.id ?? null;
}

/** Leaves the setup with the chosen phrase pack. Ignored once the match is running. */
function begin(room: MLRoom, deck: DeckId): void {
  const s = room.state;
  if (s.ended || s.phase !== "setup") return;
  s.deck = deck;
  s.prompts = pickPrompts(DECK_PROMPTS[deck], CONFIG.rounds, () => room.random());
  startRound(room);
}

function endVoting(room: MLRoom): void {
  const s = room.state;
  if (s.ended || s.phase !== "voting") return;
  const result = scoreRound(s.votes, ids(room));
  s.result = result;
  for (const [id, gained] of Object.entries(result.gained))
    s.points[id] = (s.points[id] ?? 0) + gained;
  for (const id of result.winnerIds) s.elected[id] = (s.elected[id] ?? 0) + 1;
  for (const id of result.majorityVoterIds) s.majorityHits[id] = (s.majorityHits[id] ?? 0) + 1;
  startPhase(room, "reveal", CONFIG.revealMs, () => afterReveal(room));
  room.emit({ type: "reveal" });
}

function afterReveal(room: MLRoom): void {
  const s = room.state;
  if (s.ended) return;
  if (s.round >= s.prompts.length) {
    const participants = ids(room);
    s.final = {
      ranking: buildRanking(participants, s.points, s.elected),
      titles: buildTitles(participants, s.elected, s.majorityHits),
    };
    startPhase(room, "final", CONFIG.finalMs, () => finish(room));
    return;
  }
  s.round += 1;
  startRound(room);
}

function finish(room: MLRoom): void {
  const s = room.state;
  if (s.ended) return;
  s.ended = true;
  s.cancelTimer?.();
  s.cancelTimer = null;
  const scores: Record<string, number> = {};
  for (const id of ids(room)) scores[id] = s.points[id] ?? 0;
  room.endGame(scores);
}

/** Ends voting early once every connected participant has voted. */
function maybeEndVotingEarly(room: MLRoom): void {
  const s = room.state;
  if (s.phase !== "voting") return;
  const connected = room.players.filter((p) => p.connected);
  if (connected.length > 0 && connected.every((p) => p.id in s.votes)) endVoting(room);
}

function remainingMs(room: MLRoom): number {
  return Math.max(0, room.state.deadline - room.now());
}

const isParticipant = (room: MLRoom, playerId: string): boolean =>
  room.players.some((p) => p.id === playerId);

export default defineGame<State, Input, HostView, PlayerView>({
  id: "most-likely",
  name: "Quem é mais provável…",
  description: "Vote em quem combina mais com cada situação e pontue ao votar com a maioria.",
  minPlayers: 2,
  maxPlayers: 12,
  soloPlayers: 4,

  createState() {
    return {
      prompts: [],
      deck: "classic",
      round: 1,
      phase: "setup",
      votes: {},
      deadline: 0,
      phaseDuration: CONFIG.votingMs,
      cancelTimer: null,
      result: null,
      final: null,
      points: {},
      elected: {},
      majorityHits: {},
      ended: false,
    };
  },

  parseInput(input) {
    if (typeof input !== "object" || input === null) return null;
    const { type, targetId, deck } = input as Record<string, unknown>;
    if (type === "start") return isDeckId(deck) ? { type: "start", deck } : null;
    if (type !== "vote") return null;
    if (
      typeof targetId !== "string" ||
      targetId.length === 0 ||
      targetId.length > CONFIG.maxIdLength
    ) {
      return null;
    }
    return { type: "vote", targetId };
  },

  hasTutorial: true,
  decideBot: (room, bot) =>
    decideBot(room.state, bot.id, ids(room), () => room.random()),

  onStart() {
    // Waits in `setup` until the TV or the VIP picks a phrase pack.
  },

  onPlayerJoin() {
    // Reconnection needs no state change: views are derived from room.players.
  },

  onPlayerLeave(room, player, reason) {
    const s = room.state;
    if (s.ended) return;
    if (reason === "disconnected") {
      // Only disconnected: not waited for anymore.
      maybeEndVotingEarly(room);
      return;
    }
    // Left for good.
    s.votes = Object.fromEntries(
      Object.entries(s.votes).filter(
        ([voter, target]) => voter !== player.id && target !== player.id,
      ),
    );
    if (room.players.length < CONFIG.minParticipants) {
      finish(room);
      return;
    }
    maybeEndVotingEarly(room);
  },

  /** The TV may only pick the phrase pack. */
  onHostInput(room, input) {
    if (input.type === "start") begin(room, input.deck);
  },

  onInput(room, player, input) {
    const s = room.state;
    if (input.type === "start") {
      if (player.id === chooserId(room)) begin(room, input.deck);
      return;
    }
    if (s.ended || s.phase !== "voting") return;
    if (!isParticipant(room, player.id)) return;
    if (!isParticipant(room, input.targetId)) return;
    if (player.id in s.votes) return; // first vote is final
    s.votes[player.id] = input.targetId;
    room.emit({ type: "vote_cast" });
    maybeEndVotingEarly(room);
  },

  getHostView(room): HostView {
    const s = room.state;
    if (s.phase === "setup") return { phase: "setup" };
    const timing = { remainingMs: remainingMs(room), durationMs: s.phaseDuration };
    const round = {
      round: s.round,
      totalRounds: s.prompts.length,
      prompt: s.prompts[s.round - 1] ?? "",
      deck: s.deck,
    };
    if (s.phase === "final" && s.final) {
      return { phase: "final", totalRounds: s.prompts.length, ...s.final, ...timing };
    }
    if (s.phase === "reveal" && s.result) {
      const { result } = s;
      return {
        phase: "reveal",
        ...round,
        ...timing,
        results: result.counts.map((c) => ({
          playerId: c.playerId,
          votes: c.votes,
          isWinner: result.winnerIds.includes(c.playerId),
          gained: result.gained[c.playerId] ?? 0,
        })),
        winnerIds: result.winnerIds,
        nobodyVoted: result.nobodyVoted,
      };
    }
    // Secret: only who voted, never for whom.
    return {
      phase: "voting",
      ...round,
      ...timing,
      voters: room.players.map((p) => ({ playerId: p.id, voted: p.id in s.votes })),
    };
  },

  getPlayerView(room, player: GamePlayer): PlayerView {
    const s = room.state;
    const participant = isParticipant(room, player.id);
    if (s.phase === "setup") {
      return {
        phase: "setup",
        isParticipant: participant,
        canChoose: player.id === chooserId(room),
      };
    }
    const timing = { remainingMs: remainingMs(room), durationMs: s.phaseDuration };
    const round = {
      round: s.round,
      totalRounds: s.prompts.length,
      prompt: s.prompts[s.round - 1] ?? "",
      deck: s.deck,
    };
    const myVote = s.votes[player.id] ?? null;
    if (s.phase === "final" && s.final) {
      const mine = s.final.ranking.find((e) => e.playerId === player.id);
      return {
        phase: "final",
        isParticipant: participant,
        rank: mine?.rank ?? null,
        points: mine?.points ?? 0,
        titles: s.final.titles.filter((t) => t.playerIds.includes(player.id)),
        ...timing,
      };
    }
    if (s.phase === "reveal" && s.result) {
      const { result } = s;
      return {
        phase: "reveal",
        isParticipant: participant,
        ...round,
        ...timing,
        winnerIds: result.winnerIds,
        nobodyVoted: result.nobodyVoted,
        myVote,
        votedWithMajority: result.majorityVoterIds.includes(player.id),
        iWasElected: result.winnerIds.includes(player.id),
        gained: result.gained[player.id] ?? 0,
      };
    }
    return {
      phase: "voting",
      isParticipant: participant,
      ...round,
      ...timing,
      options: participant ? ids(room) : [],
      myVote,
    };
  },
});
