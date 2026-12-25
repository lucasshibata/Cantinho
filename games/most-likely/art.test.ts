import { describe, expect, it } from "vitest";
import { phonePose, revealMood, votingPose } from "./art";
import type { PlayerView, RevealEntry } from "./types";

const entry = (playerId: string, votes: number, isWinner = false): RevealEntry => ({
  playerId,
  votes,
  isWinner,
  gained: 0,
});

describe("revealMood", () => {
  it("lê como a rodada terminou", () => {
    const mood = (results: RevealEntry[]) =>
      revealMood({
        results,
        winnerIds: results.filter((r) => r.isWinner).map((r) => r.playerId),
        nobodyVoted: results.every((r) => r.votes === 0),
      });
    expect(mood([entry("a", 0), entry("b", 0)])).toBe("nobody");
    expect(mood([entry("a", 2, true), entry("b", 2, true)])).toBe("tie");
    expect(mood([entry("a", 3, true), entry("b", 1)])).toBe("winner");
    expect(mood([entry("a", 4, true), entry("b", 0)])).toBe("unanimous");
    expect(mood([entry("a", 1, true), entry("b", 0)])).toBe("winner");
  });
});

describe("poses", () => {
  it("a pressa vence a versão", () => {
    expect(votingPose("adult", false)).toBe("festa");
    expect(votingPose("adult", true)).toBe("impaciente");
  });

  it("o celular aponta para quem foi eleito", () => {
    const view: Extract<PlayerView, { phase: "reveal" }> = {
      phase: "reveal",
      isParticipant: true,
      round: 1,
      totalRounds: 6,
      prompt: "x",
      deck: "classic",
      remainingMs: 1,
      durationMs: 1,
      winnerIds: ["a"],
      nobodyVoted: false,
      myVote: "a",
      votedWithMajority: true,
      iWasElected: true,
      gained: 150,
    };
    expect(phonePose(view)).toBe("aponta-voce");
    expect(phonePose({ ...view, iWasElected: false })).toBe("comemora");
    expect(phonePose({ ...view, iWasElected: false, votedWithMajority: false })).toBe("chocado");
  });
});
