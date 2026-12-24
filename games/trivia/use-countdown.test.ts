import { describe, expect, it } from "vitest";
import { msLeft, syncCountdown } from "./use-countdown";

describe("syncCountdown", () => {
  const first = syncCountdown(null, { step: 1, remainingMs: 10_000, paused: false }, 0);

  it("desce no relógio local", () => {
    expect(msLeft(first, 4_000)).toBe(6_000);
    expect(msLeft(first, 20_000)).toBe(0);
  });

  it("não volta a subir na mesma tela", () => {
    const next = syncCountdown(first, { step: 1, remainingMs: 7_000, paused: false }, 4_000);
    expect(msLeft(next, 4_000)).toBe(6_000);
    const earlier = syncCountdown(first, { step: 1, remainingMs: 5_000, paused: false }, 4_000);
    expect(msLeft(earlier, 4_000)).toBe(5_000);
  });

  it("congela na pausa e continua de onde parou", () => {
    const paused = syncCountdown(first, { step: 1, remainingMs: 6_000, paused: true }, 4_000);
    expect(msLeft(paused, 60_000)).toBe(6_000);
    const resumed = syncCountdown(paused, { step: 1, remainingMs: 6_000, paused: false }, 60_000);
    expect(msLeft(resumed, 61_000)).toBe(5_000);
  });

  it("recomeça quando a tela muda", () => {
    const next = syncCountdown(first, { step: 2, remainingMs: 20_000, paused: false }, 9_000);
    expect(msLeft(next, 9_000)).toBe(20_000);
  });
});
