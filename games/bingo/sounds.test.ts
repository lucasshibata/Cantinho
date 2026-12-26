import { describe, expect, it } from "vitest";
import { SOUNDS, checksSound, phaseSound } from "./sounds";

describe("sons do Bingo", () => {
  it("conferências juntas tocam um som só, e o bingo vence", () => {
    expect(checksSound([])).toBeNull();
    expect(checksSound([{ result: "not_yet" }])).toBe(SOUNDS.notYet);
    expect(checksSound([{ result: "already_won" }])).toBe(SOUNDS.notYet);
    expect(checksSound([{ result: "win" }, { result: "not_yet" }])).toBe(SOUNDS.win);
  });

  it("começo e fim têm som; abrir a tela e voltar ao setup não", () => {
    expect(phaseSound("setup", "playing")).toBe(SOUNDS.begin);
    expect(phaseSound("playing", "final")).toBe(SOUNDS.final);
    expect(phaseSound(null, "playing")).toBeNull();
    expect(phaseSound(null, "final")).toBeNull();
    expect(phaseSound("playing", "setup")).toBeNull();
    expect(phaseSound("playing", "playing")).toBeNull();
  });
});
