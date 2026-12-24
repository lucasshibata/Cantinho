import { describe, expect, it } from "vitest";
import { OPTION_MAX_LENGTH, QUESTION_MAX_LENGTH } from "./constants";
import {
  answeringQuestionSize,
  phoneOptionSize,
  readingQuestionSize,
  revealQuestionSize,
  tvOptionSize,
} from "./text-size";

const rem = (className: string): number => Number(/\[([\d.]+)rem\]/.exec(className)?.[1]);

describe("tamanho do texto", () => {
  it("diminui conforme a pergunta cresce", () => {
    for (const size of [readingQuestionSize, answeringQuestionSize, revealQuestionSize]) {
      const sizes = [10, 80, 140, QUESTION_MAX_LENGTH].map((n) => rem(size("x".repeat(n))));
      expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
      expect(sizes[0]).toBeGreaterThan(sizes.at(-1) ?? 0);
    }
  });

  it("usa a opção mais comprida para as quatro", () => {
    const long = "x".repeat(OPTION_MAX_LENGTH);
    expect(tvOptionSize(["a", "b", long, "d"])).toBe(tvOptionSize([long, long, long, long]));
    expect(phoneOptionSize(["a", "b", "c", long])).toBe("text-base");
    expect(phoneOptionSize(["a", "b", "c", "d"])).toBe("text-2xl");
  });
});
