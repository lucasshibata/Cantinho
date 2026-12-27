import { describe, expect, it } from "vitest";
import { resultPose, revealPose } from "./art";

describe("poses", () => {
  it("na TV, a lâmpada só acende se alguém acertou", () => {
    expect(revealPose({ counts: [3, 1, 0, 0], correct: 1 })).toBe("comemora");
    expect(revealPose({ counts: [3, 0, 0, 0], correct: 1 })).toBe("triste");
  });

  it("no celular, separa acerto, erro e sem resposta", () => {
    expect(resultPose({ myAnswer: 2, correct: 2 })).toBe("comemora");
    expect(resultPose({ myAnswer: 0, correct: 2 })).toBe("triste");
    expect(resultPose({ myAnswer: null, correct: 0 })).toBe("dorme");
  });
});
