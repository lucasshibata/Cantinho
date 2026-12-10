import { describe, expect, it } from "vitest";
import { startBlockReason } from "./lobby";

const game = {
  id: "g",
  name: "G",
  description: "",
  minPlayers: 3,
  maxPlayers: 6,
  category: "classic" as const,
  supportsBots: false,
};

const botGame = { ...game, supportsBots: true };

describe("startBlockReason", () => {
  it("requires a selected game", () => {
    expect(startBlockReason(undefined, 4)).toMatch(/Escolha/);
  });
  it("explains missing players", () => {
    expect(startBlockReason(game, 2)).toBe("Falta 1 jogador (mínimo 3).");
    expect(startBlockReason(game, 0)).toBe("Faltam 3 jogadores (mínimo 3).");
  });
  it("explains too many players", () => {
    expect(startBlockReason(game, 7)).toMatch(/máximo é 6/);
  });
  it("ignores bots for games without bot support", () => {
    expect(startBlockReason(game, 4, 2)).toBe("Falta 1 jogador (mínimo 3).");
  });
  it("lets one person play alone when the game supports bots", () => {
    expect(startBlockReason(botGame, 1)).toBeNull();
    expect(startBlockReason(botGame, 3, 1)).toBeNull();
    expect(startBlockReason(botGame, 0)).toMatch(/pelo menos uma pessoa/);
    expect(startBlockReason(botGame, 7, 7)).toMatch(/máximo é 6/);
  });
  it("allows a valid count", () => {
    expect(startBlockReason(game, 3)).toBeNull();
    expect(startBlockReason(game, 6)).toBeNull();
  });
});
