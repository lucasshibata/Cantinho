import { describe, expect, it } from "vitest";
import { cueFor, mainAction, podiumSteps, tickSecond } from "./host-logic";
import type { HostView, RankingEntry } from "./types";

const match = { step: 4, quizTitle: "Q", roundName: "R", round: 1, totalRounds: 2 };
const question = { questionInRound: 1, questionsInRound: 2, text: "?", points: 1000 };
const answering: HostView = {
  phase: "answering",
  ...match,
  ...question,
  auto: true,
  paused: null,
  remainingMs: 4_000,
  durationMs: 20_000,
  options: ["a", "b", "c", "d"],
  answeredIds: [],
  expected: 2,
};
const entry = (playerId: string, rank: number): RankingEntry => ({
  playerId,
  rank,
  points: 0,
  correct: 0,
  gained: 0,
});

describe("mainAction", () => {
  it("avança nas telas de espera, levando o passo", () => {
    expect(mainAction({
        phase: "round_intro",
        ...match,
        questionsInRound: 2,
        auto: true,
        autoInMs: 4_000,
      }),
    ).toEqual({
      type: "advance",
      step: 4,
    });
  });

  it("durante a pergunta só retoma a pausa", () => {
    expect(mainAction(answering)).toBeNull();
    expect(mainAction({ ...answering, paused: "host_away" })).toEqual({ type: "resume" });
  });

  it("não faz nada no pódio", () => {
    expect(
      mainAction({ phase: "final", quizTitle: "Q", questionsPlayed: 1, ranking: [] }),
    ).toBeNull();
  });
});

describe("podiumSteps", () => {
  it("agrupa empates e pula a posição que não existe", () => {
    const steps = podiumSteps([entry("a", 1), entry("b", 1), entry("c", 3), entry("d", 4)]);
    expect(steps.map((s) => [s.rank, s.entries.length])).toEqual([
      [1, 2],
      [3, 1],
    ]);
  });

  it("aceita ranking vazio", () => {
    expect(podiumSteps([])).toEqual([]);
  });
});

describe("sons", () => {
  it("ignora eventos desconhecidos", () => {
    expect(cueFor({ type: "reveal" })).toBe("match");
    expect(cueFor({ type: "toString" })).toBeNull();
    expect(cueFor(null)).toBeNull();
  });

  it("só tica nos últimos 5 s, sem pausa", () => {
    expect(tickSecond(answering, 4_200)).toBe(5);
    expect(tickSecond(answering, 6_000)).toBeNull();
    expect(tickSecond(answering, 0)).toBeNull();
    expect(tickSecond({ ...answering, paused: "host" }, 3_000)).toBeNull();
  });
});
