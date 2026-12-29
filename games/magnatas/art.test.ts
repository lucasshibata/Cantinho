import { describe, expect, it } from "vitest";
import { ALL_ART, ART, cardArt, eventArt, finalPose, groundArt, poseFor, propertyArt, spaceArt, spaceFrame } from "./art";
import { BOARD, PROPERTIES } from "./board";
import { DECKS } from "./cards";

/** Files that exist, as the site serves them. */
const files = new Set(
  Object.keys(
    (import.meta as unknown as { glob(pattern: string): Record<string, unknown> }).glob("../../apps/web/public/magnatas/**/*.*"),
  ).map((path) => path.replace("../../apps/web/public", ""))
    // Checked in `sounds.test.ts`.
    .filter((path) => !path.startsWith("/magnatas/sons/")),
);
const byName = (name: string) => {
  const found = PROPERTIES.find((p) => p.name === name);
  if (!found) throw new Error(name);
  return propertyArt(found);
};

describe("arte", () => {
  it("todos os arquivos existem e nenhum sobra", () => {
    expect(ALL_ART.filter((src) => !files.has(src))).toEqual([]);
    // The sheets the user generated wait there until they are cut.
    expect([...files].filter((f) => !ALL_ART.includes(f) && !f.includes("folha-gerada"))).toEqual(["/magnatas/hub-icon.webp"]);
  });
  it("cada conjunto de ruas e cada companhia tem o próprio desenho", () => {
    expect(new Set(PROPERTIES.map(propertyArt)).size).toBe(24 + 4 + 4);
    expect(byName("Rua do Brigadeiro")).toBe("/magnatas/ruas/rosa-1.webp");
    expect(byName("Terminal Oeste")).toBe("/magnatas/casas/balsa.webp");
    expect(byName("Companhia de Água")).toBe("/magnatas/casas/agua.webp");
    expect(byName("Companhia de Telefone")).toBe("/magnatas/casas/telefone.webp");
  });
  it("cada casa do tabuleiro tem fundo próprio ou moldura com ícone", () => {
    for (const space of BOARD) {
      const ground = groundArt(space) !== null;
      expect(spaceArt(space) === null).toBe(ground);
      expect(spaceFrame(space, false, "1px") === null).toBe(ground);
    }
    expect(BOARD.filter((s) => s.kind === "tax").map(spaceArt)).toEqual([ART.incomeTax, ART.luxuryTax]);
  });
  it("cada carta tem o desenho dela", () => {
    const of = (deck: "manchete" | "envelope", title: string) => cardArt(deck, DECKS[deck].findIndex((c) => c.title === title));
    for (const deck of ["manchete", "envelope"] as const) {
      DECKS[deck].forEach((_, i) => expect(cardArt(deck, i)).not.toBe(ART[deck]));
      expect(cardArt(deck, DECKS[deck].length)).toBe(ART[deck]);
      expect(of(deck, "Saída Livre")).toBe(ART.key);
    }
    expect(of("manchete", "Ações em alta")).toContain("acoes");
    expect(of("envelope", "Intimação")).toContain("fiscal");
    expect(of("envelope", "Venda de garagem")).toContain("garagem");
    expect(of("envelope", "De volta ao começo")).toContain("feriado");
  });
  it("a capivara e o desenho seguem o que aconteceu", () => {
    const built = { type: "built", playerId: "a", property: 1, level: 5 } as const;
    expect(eventArt(built)).toBe(ART.hotel);
    expect(eventArt({ ...built, level: 2 })).toBe(ART.house);
    expect(eventArt(undefined)).toBeNull();
    expect(poseFor("free", built, false)).toBe("comemora");
    expect(poseFor("free", built, true)).toBe("dorme");
    expect(poseFor("auction", built, false)).toBe("martelo");
    expect(poseFor("roll", undefined, false)).toBe("acena");
    expect(finalPose(1, null)).toBe("campea");
    expect(finalPose(3, "bankrupt")).toBe("triste");
  });
});
