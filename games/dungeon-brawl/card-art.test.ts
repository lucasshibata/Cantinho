import { describe, expect, it } from "vitest";
import { CARDS_WITH_ART, bannerUrl, cardArtUrl } from "./card-art";
import { ALL_CARDS, hasCard } from "./cards";

describe("card art", () => {
  it("only lists real cards", () => {
    for (const id of CARDS_WITH_ART) expect(hasCard(id), id).toBe(true);
  });

  it("points to the webp of the card, or null without art", () => {
    expect(cardArtUrl("pombo-de-praca")).toBe("/dungeon-brawl/cartas/pombo-de-praca.webp");
    expect(cardArtUrl("carta-que-nao-existe")).toBeNull();
  });

  it("covers every card", () => {
    for (const card of ALL_CARDS) expect(CARDS_WITH_ART.has(card.id), card.id).toBe(true);
  });

  it("has a banner per card kind", () => {
    expect(bannerUrl("level_up")).toBe("/dungeon-brawl/faixas/level_up.webp");
  });
});
