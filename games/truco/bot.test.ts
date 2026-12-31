import { describe, expect, it } from "vitest";
import { chooseInput, decideBot } from "./bot";
import { play, send, table } from "./test-helpers";

const never = () => 0.99;

describe("bot", () => {
  it("vence com a menor carta que basta", () => {
    const s = table({
      hands: { a: ["K-clubs", "4-hearts", "5-hearts"], b: ["3-spades", "A-hearts", "4-spades"] },
    });
    play(s, "a", 0);
    expect(chooseInput(s, "b", never)).toEqual({ type: "play", slot: 1 });
  });

  it("parceiro ganhando: descarta a mais fraca", () => {
    const s = table({
      n: 4,
      hands: { a: ["3-clubs"], b: ["4-hearts"], c: ["Q-clubs", "5-hearts"], d: ["5-clubs"] },
    });
    play(s, "a");
    play(s, "b");
    expect(chooseInput(s, "c", never)).toEqual({ type: "play", slot: 1 });
  });

  it("aceita com zap e corre sem nada", () => {
    const strong = table({ hands: { b: ["Q-clubs", "Q-hearts", "3-hearts"] } });
    send(strong, "a", { type: "raise" });
    expect(chooseInput(strong, "b", () => 0.5)?.type).toBe("accept");
    const weak = table({ hands: { b: ["4-clubs", "5-hearts", "4-hearts"] } });
    send(weak, "a", { type: "raise" });
    expect(chooseInput(weak, "b", () => 0.5)?.type).toBe("run");
  });

  it("decide a mão de 11 olhando o time, age com atraso humano e só na própria hora", () => {
    const s = table({
      n: 4,
      points: [11, 0],
      hands: { a: ["4-clubs", "4-hearts", "5-hearts"], c: ["Q-clubs", "Q-hearts", "3-hearts"] },
    });
    expect(chooseInput(s, "a", () => 0.5)?.type).toBe("accept");
    expect(decideBot(s, "b", never)).toBeNull();
    const plan = decideBot(s, "a", () => 0.5);
    expect(plan?.delayMs).toBeGreaterThanOrEqual(1_000);
    expect(plan?.delayMs).toBeLessThanOrEqual(2_500);
  });

  it("não age na preparação nem no fim", () => {
    const s = table();
    s.phase = "setup";
    expect(chooseInput(s, s.turnId, never)).toBeNull();
    s.phase = "final";
    expect(chooseInput(s, s.turnId, never)).toBeNull();
  });
});
