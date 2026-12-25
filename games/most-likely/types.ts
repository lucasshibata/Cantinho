import type { DeckId } from "./decks";

/** Picks the phrase pack and starts the first round (the TV or the VIP's phone). */
export interface StartInput {
  type: "start";
  deck: DeckId;
}

/** Input sent by a phone: a vote for another participant. */
export interface VoteInput {
  type: "vote";
  targetId: string;
}
export type Input = StartInput | VoteInput;

/** Fun title handed out on the final screen. */
export interface GameTitle {
  id: "most-elected" | "in-sync";
  label: string;
  playerIds: string[];
  /** How many times (rounds) the winners earned it. */
  count: number;
}

export interface FinalEntry {
  playerId: string;
  points: number;
  timesElected: number;
  rank: number;
}

export interface VoterStatus {
  playerId: string;
  voted: boolean;
}

export interface RevealEntry {
  playerId: string;
  votes: number;
  isWinner: boolean;
  /** Points this player earned in the round. */
  gained: number;
}

interface RoundInfo {
  round: number;
  totalRounds: number;
  /** Completion of "Quem é mais provável de…". */
  prompt: string;
  /** Phrase pack being played. */
  deck: DeckId;
}

/** Durations only: clients do not share the server clock. */
interface Timing {
  remainingMs: number;
  durationMs: number;
}

export type HostView =
  | { phase: "setup" }
  | ({ phase: "voting"; voters: VoterStatus[] } & RoundInfo & Timing)
  | ({
      phase: "reveal";
      results: RevealEntry[];
      winnerIds: string[];
      nobodyVoted: boolean;
    } & RoundInfo &
      Timing)
  | ({ phase: "final"; totalRounds: number; ranking: FinalEntry[]; titles: GameTitle[] } & Timing);

export type PlayerView =
  | {
      phase: "setup";
      isParticipant: boolean;
      /** This phone may pick the phrase pack. */
      canChoose: boolean;
    }
  | ({
      phase: "voting";
      isParticipant: boolean;
      /** Ids the player may vote for (everyone but themselves). */
      options: string[];
      /** Only the player's own vote. */
      myVote: string | null;
    } & RoundInfo &
      Timing)
  | ({
      phase: "reveal";
      isParticipant: boolean;
      winnerIds: string[];
      nobodyVoted: boolean;
      myVote: string | null;
      votedWithMajority: boolean;
      iWasElected: boolean;
      gained: number;
    } & RoundInfo &
      Timing)
  | ({
      phase: "final";
      isParticipant: boolean;
      rank: number | null;
      points: number;
      titles: GameTitle[];
    } & Timing);
