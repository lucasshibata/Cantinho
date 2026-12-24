import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { PLACE_POINTS } from "./constants";
import { answerPoints, placePoints, prepareRounds, rankPlayers, shuffleOptions } from "./rules";
import type { Quiz, QuizQuestion } from "./types";

const question = (text: string): QuizQuestion => ({
  text,
  options: [`${text}-a`, `${text}-b`, `${text}-c`, `${text}-d`],
  correct: 2,
  explanation: null,
  seconds: 20,
  points: 1000,
});

const quiz = (shuffled: boolean): Quiz => ({
  title: "T",
  shuffleQuestions: shuffled,
  shuffleOptions: shuffled,
  rounds: [
    { name: "R1", questions: ["1", "2", "3", "4", "5"].map(question) },
    { name: "R2", questions: ["6", "7", "8"].map(question) },
  ],
});

describe("answerPoints", () => {
  it("vai de 100% a 50% dos pontos", () => {
    expect(answerPoints(1000, 5_000, 20_000)).toBe(875);
    expect(answerPoints(1000, 0, 20_000)).toBe(1000);
    expect(answerPoints(1000, 20_000, 20_000)).toBe(500);
    expect(answerPoints(1000, -5, 20_000)).toBe(1000);
    expect(answerPoints(1000, 99_000, 20_000)).toBe(500);
    expect(answerPoints(0, 1_000, 20_000)).toBe(0);
  });
});

describe("prepareRounds", () => {
  it("mantém a ordem sem embaralhamento", () => {
    expect(prepareRounds(quiz(false), seededRandom(1))).toEqual(quiz(false).rounds);
  });

  it("embaralha dentro da rodada sem perder a opção correta", () => {
    let moved = false;
    for (let seed = 1; seed <= 20; seed++) {
      const rounds = prepareRounds(quiz(true), seededRandom(seed));
      expect(rounds.map((r) => r.questions.map((q) => q.text).sort())).toEqual([
        ["1", "2", "3", "4", "5"],
        ["6", "7", "8"],
      ]);
      for (const q of rounds.flatMap((r) => r.questions)) {
        expect(q.options[q.correct]).toBe(`${q.text}-c`);
        expect([...q.options].sort()).toEqual(question(q.text).options);
        if (q.correct !== 2) moved = true;
      }
    }
    expect(moved).toBe(true);
  });

  it("não altera a pergunta original", () => {
    const original = question("x");
    shuffleOptions(original, seededRandom(3));
    expect(original).toEqual(question("x"));
  });
});

describe("rankPlayers e placePoints", () => {
  const stats = (points: number, correct: number, correctMs: number) => ({
    points,
    correct,
    correctMs,
    gained: 0,
  });

  it("desempata por acertos e tempo, e divide a posição no empate total", () => {
    const result = rankPlayers(["a", "b", "c", "d", "e", "f"], {
      a: stats(900, 1, 500),
      b: stats(900, 2, 900),
      c: stats(900, 2, 100),
      d: stats(900, 2, 100),
      e: stats(100, 1, 1),
    });
    expect(result.map((e) => [e.playerId, e.rank])).toEqual([
      ["c", 1],
      ["d", 1],
      ["b", 3],
      ["a", 4],
      ["e", 5],
      ["f", 6],
    ]);
  });

  it("dá os pontos por colocação e nada a quem não acertou", () => {
    expect(placePoints(1, 3)).toBe(PLACE_POINTS[0]);
    expect(placePoints(12, 1)).toBe(PLACE_POINTS.at(-1));
    expect(placePoints(1, 0)).toBe(0);
  });
});
