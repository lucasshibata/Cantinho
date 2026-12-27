import { describe, expect, it } from "vitest";
import { SOUNDS, SOUND_URLS, isThinking, soundFor, uploadSound } from "./sounds";
import type { HostView, RankingEntry } from "./types";

const match = { step: 4, quizTitle: "Q", roundName: "R", round: 1, totalRounds: 2, auto: true };
const question = { questionInRound: 1, questionsInRound: 2, text: "?", points: 1000 };
const options = ["a", "b", "c", "d"] as const;
const entry = (correct: number): RankingEntry => ({
  playerId: "a",
  rank: 1,
  points: 0,
  correct,
  gained: 0,
});

const setup: HostView = { phase: "setup", quiz: null, errors: [], errorTotal: 0, auto: true };
const intro: HostView = { phase: "round_intro", ...match, questionsInRound: 2, autoInMs: null };
const reading: HostView = {
  phase: "reading",
  ...match,
  ...question,
  paused: null,
  remainingMs: 3_000,
  durationMs: 3_000,
};
const answering: Extract<HostView, { phase: "answering" }> = {
  phase: "answering",
  ...match,
  ...question,
  step: 5,
  paused: null,
  remainingMs: 20_000,
  durationMs: 20_000,
  options,
  answeredIds: [],
  expected: 2,
};
const reveal = (counts: readonly [number, number, number, number]): HostView => ({
  phase: "reveal",
  ...match,
  ...question,
  step: 6,
  options,
  correct: 1,
  counts,
  noAnswer: 0,
  explanation: null,
  autoInMs: null,
});
const final = (correct: number): HostView => ({
  phase: "final",
  quizTitle: "Q",
  questionsPlayed: 1,
  ranking: [entry(correct)],
});

describe("sons da Noite de Trívia", () => {
  it("cada som tem um arquivo próprio", () => {
    expect(new Set(SOUND_URLS).size).toBe(SOUND_URLS.length);
  });

  it("cada tela nova toca o próprio som, uma vez", () => {
    expect(soundFor(setup, intro)).toBe(SOUNDS.round);
    expect(soundFor(intro, reading)).toBe(SOUNDS.question);
    expect(soundFor(reading, answering)).toBe(SOUNDS.options);
    expect(soundFor(answering, { ...answering, remainingMs: 9_000 })).toBeNull();
    expect(soundFor(final(1), setup)).toBeNull();
  });

  it("pergunta pulada: a seguinte toca de novo", () => {
    expect(soundFor(reading, { ...reading, step: 5 })).toBe(SOUNDS.question);
  });

  it("o resultado depende de alguém ter acertado", () => {
    expect(soundFor(answering, reveal([0, 1, 0, 0]))).toBe(SOUNDS.right);
    expect(soundFor(answering, reveal([2, 0, 0, 0]))).toBe(SOUNDS.nobody);
    expect(soundFor(reveal([0, 1, 0, 0]), final(1))).toBe(SOUNDS.win);
    expect(soundFor(reveal([2, 0, 0, 0]), final(0))).toBe(SOUNDS.nobody);
  });

  it("resposta, pausa e volta", () => {
    const paused: HostView = { ...answering, paused: "host" };
    expect(soundFor(answering, { ...answering, answeredIds: ["a"] })).toBe(SOUNDS.answer);
    expect(soundFor(answering, paused)).toBe(SOUNDS.pause);
    expect(soundFor(paused, answering)).toBe(SOUNDS.options);
  });

  it("o envio do arquivo toca pelo evento; os outros eventos ficam mudos", () => {
    expect(uploadSound({ type: "quiz_loaded" })).toBe(SOUNDS.quizLoaded);
    expect(uploadSound({ type: "quiz_rejected" })).toBe(SOUNDS.quizRejected);
    expect(uploadSound({ type: "reveal" })).toBeNull();
    expect(uploadSound(null)).toBeNull();
  });

  it("a música para na pausa e nos últimos 5 s", () => {
    expect(isThinking(answering, 20_000)).toBe(true);
    expect(isThinking(answering, 5_000)).toBe(false);
    expect(isThinking({ ...answering, paused: "host" }, 20_000)).toBe(false);
    expect(isThinking(reading, 20_000)).toBe(false);
  });
});
