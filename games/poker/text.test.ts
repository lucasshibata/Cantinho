import { describe, expect, it } from "vitest";
import { actionLabel, describeEvent, joinNames } from "./text";
import type { GameEvent } from "./types";

const names: Record<string, string> = { a: "Ana", b: "Bia", c: "Caio" };
const nameOf = (id: string) => names[id] ?? "Jogador";
const say = (event: GameEvent) => describeEvent(event, nameOf);

describe("poker texts", () => {
  it("joins names in Portuguese", () => {
    expect(joinNames(["Ana"])).toBe("Ana");
    expect(joinNames(["Ana", "Bia", "Caio"])).toBe("Ana, Bia e Caio");
  });

  it("describes actions with the street total", () => {
    expect(
      say({ type: "action", playerId: "a", action: "raise", amount: 90, to: 120, timeout: false }),
    ).toBe("Ana aumentou para 120");
    expect(
      say({ type: "action", playerId: "a", action: "fold", amount: 0, to: 0, timeout: true }),
    ).toBe("Ana desistiu (tempo esgotado)");
    expect(
      say({
        type: "action",
        playerId: "a",
        action: "call",
        amount: 1500,
        to: 1500,
        timeout: false,
      }),
    ).toBe("Ana pagou 1.500");
  });

  it("describes pots and blinds", () => {
    expect(say({ type: "won", playerIds: ["a", "b"], amount: 300, handName: null })).toBe(
      "Ana e Bia dividem 300",
    );
    expect(say({ type: "won", playerIds: ["c"], amount: 40, handName: "Par de valetes" })).toBe(
      "Caio leva 40 com Par de valetes",
    );
    expect(say({ type: "blinds", smallId: null, bigId: "b" })).toBe("Big blind: Bia");
    expect(say({ type: "level_up", level: 2, blinds: { small: 10, big: 20, ante: 2 } })).toBe(
      "Nível 2: blinds 10/20, ante 2",
    );
  });

  it("labels the last action of a seat", () => {
    expect(actionLabel({ type: "bet", amount: 50 })).toBe("Apostou 50");
    expect(actionLabel({ type: "raise", amount: 50 })).toBe("Aumentou");
  });
});
