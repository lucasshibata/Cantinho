import { describe, expect, it } from "vitest";
import { CARDS_WITH_ART, cardArtUrl } from "./card-art";
import { hasCard } from "./cards";

describe("card art", () => {
  it("only lists real cards", () => {
    for (const id of CARDS_WITH_ART) expect(hasCard(id), id).toBe(true);
  });

  it("points to the webp of the card, or null without art", () => {
    expect(cardArtUrl("pombo-de-praca")).toBe("/dungeon-brawl/cartas/pombo-de-praca.webp");
    expect(cardArtUrl("nivel-cashback")).toBeNull();
  });
});
