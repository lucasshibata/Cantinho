import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import {
  CARD_ID_LENGTH,
  cardFromId,
  evaluateCard,
  isValidCardId,
  normalizeCardId,
  randomCardId,
  winPatterns,
} from "./cards";
import { FREE_CELL, MAX_NUMBER } from "./constants";
import { drawBall, undoBall, type Globe } from "./draw";
import { allBalls, ballLabel, getLetra, letterRange } from "./numbers";
import { announcementText, digitsToWords, numberToWords } from "./speech-text";

describe("getLetra", () => {
  it("pela faixa do número", () => {
    expect(getLetra(1)).toBe("B");
    expect(getLetra(7)).toBe("B");
    expect(getLetra(15)).toBe("B");
    expect(getLetra(16)).toBe("I");
    expect(getLetra(30)).toBe("I");
    expect(getLetra(38)).toBe("N");
    expect(getLetra(46)).toBe("G");
    expect(getLetra(60)).toBe("G");
    expect(getLetra(72)).toBe("O");
    expect(getLetra(75)).toBe("O");
    expect(ballLabel(52)).toBe("G-52");
  });

  it("rejeita fora de 1 a 75", () => {
    expect(() => getLetra(0)).toThrow();
    expect(() => getLetra(76)).toThrow();
    expect(() => getLetra(2.5)).toThrow();
  });

  it("faixas de 15", () => {
    expect(letterRange("N")).toEqual({ min: 31, max: 45 });
  });
});

describe("sorteio", () => {
  it("tira os 75 sem repetir e depois para", () => {
    const globe: Globe = { remaining: allBalls(), drawn: [] };
    const random = seededRandom(7);
    for (let i = 0; i < MAX_NUMBER; i++) expect(drawBall(globe, random, i)).not.toBeNull();
    expect(drawBall(globe, random, 99)).toBeNull();
    const numbers = globe.drawn.map((b) => b.n);
    expect(new Set(numbers).size).toBe(MAX_NUMBER);
    expect([...numbers].sort((a, b) => a - b)).toEqual(allBalls());
    expect(globe.drawn[3]?.atMs).toBe(3);
  });

  it("desfazer devolve a última ao globo", () => {
    const globe: Globe = { remaining: allBalls(), drawn: [] };
    const n = drawBall(globe, seededRandom(1), 0);
    expect(globe.remaining).toHaveLength(74);
    expect(undoBall(globe)).toBe(n);
    expect(globe.remaining).toEqual(allBalls());
    expect(undoBall(globe)).toBeNull();
  });

  it("random() perto de 1 não estoura o índice", () => {
    const globe: Globe = { remaining: [5, 9], drawn: [] };
    expect(drawBall(globe, () => 0.9999999999, 0)).toBe(9);
  });
});

describe("cartelas", () => {
  it("o mesmo ID gera sempre a mesma cartela, com cada coluna na sua faixa", () => {
    const random = seededRandom(3);
    for (let k = 0; k < 200; k++) {
      const id = randomCardId(random);
      expect(isValidCardId(id)).toBe(true);
      const { cells } = cardFromId(id);
      expect(cardFromId(id).cells).toEqual(cells);
      expect(cells[FREE_CELL]).toBe(0);
      const numbers = cells.filter((n) => n !== 0);
      expect(new Set(numbers).size).toBe(24);
      cells.forEach((n, i) => {
        if (i === FREE_CELL) return;
        const col = i % 5;
        expect(Math.floor((n - 1) / 15)).toBe(col);
      });
    }
  });

  it("normaliza o que foi digitado", () => {
    expect(normalizeCardId(" #k7q-2x ")).toBe("K7Q2X");
    expect(isValidCardId("K7Q2X")).toBe(true);
    expect(isValidCardId("K7Q2")).toBe(false);
    expect(isValidCardId("K7Q2O")).toBe(false); // O não existe no alfabeto
    expect(CARD_ID_LENGTH).toBe(5);
  });

  it("padrões de vitória", () => {
    expect(winPatterns("line")).toHaveLength(12);
    expect(winPatterns("row")).toHaveLength(5);
    expect(winPatterns("full")[0]).toHaveLength(25);
  });

  it("padrões novos: cantos, X, moldura, T e L", () => {
    expect(winPatterns("corners")).toEqual([[0, 4, 20, 24]]);
    const x = winPatterns("x");
    expect(x).toHaveLength(1);
    expect(x[0]).toEqual([0, 4, 6, 8, 12, 16, 18, 20, 24]);
    const frame = winPatterns("frame")[0] ?? [];
    expect(frame).toHaveLength(16);
    expect(frame).not.toContain(FREE_CELL);
    expect(frame).not.toContain(6);
    expect(winPatterns("letter_t")[0]).toEqual([0, 1, 2, 3, 4, 7, 12, 17, 22]);
    expect(winPatterns("letter_l")[0]).toEqual([0, 5, 10, 15, 20, 21, 22, 23, 24]);
  });

  it("cada padrão novo ganha só com todas as casas (LIVRE conta)", () => {
    const { cells } = cardFromId("ABCDE");
    for (const mode of ["corners", "x", "frame", "letter_t", "letter_l"] as const) {
      const pattern = winPatterns(mode)[0] ?? [];
      const numbers = pattern.map((i) => cells[i] ?? 0).filter((n) => n !== 0);
      expect(evaluateCard(cells, new Set(numbers), mode).won).toBe(true);
      const almost = evaluateCard(cells, new Set(numbers.slice(1)), mode);
      expect(almost).toMatchObject({ won: false, missing: 1 });
    }
  });

  it("linha com a casa LIVRE precisa só de 4 números", () => {
    const { cells } = cardFromId("ABCDE");
    const middleRow = [10, 11, 13, 14].map((i) => cells[i] ?? 0);
    const drawn = new Set(middleRow.slice(0, 3));
    expect(evaluateCard(cells, drawn, "row")).toMatchObject({ won: false, missing: 1 });
    drawn.add(middleRow[3] ?? 0);
    const result = evaluateCard(cells, drawn, "row");
    expect(result.won).toBe(true);
    expect(result.winCells).toEqual([10, 11, 12, 13, 14]);
    // A mesma linha não vale no modo coluna nem cartela cheia.
    expect(evaluateCard(cells, drawn, "column").won).toBe(false);
    expect(evaluateCard(cells, drawn, "full")).toMatchObject({ won: false, missing: 20 });
  });

  it("cartela cheia com todos os números", () => {
    const { cells } = cardFromId("ZZZZZ");
    expect(evaluateCard(cells, new Set(allBalls()), "full").won).toBe(true);
  });
});

describe("fala", () => {
  it("número por extenso", () => {
    expect(numberToWords(7)).toBe("sete");
    expect(numberToWords(14)).toBe("quatorze");
    expect(numberToWords(38)).toBe("trinta e oito");
    expect(numberToWords(50)).toBe("cinquenta");
    expect(numberToWords(75)).toBe("setenta e cinco");
    expect(digitsToWords(52)).toBe("cinco, dois");
  });

  it("letra, número, dígitos e frase", () => {
    const plain = { repeatDigits: false, traditional: false };
    expect(announcementText(7, plain)).toBe("Bê... sete.");
    expect(announcementText(38, plain)).toBe("Ene... trinta e oito.");
    expect(announcementText(52, { repeatDigits: true, traditional: false })).toBe(
      "Gê... cinquenta e dois... cinco, dois.",
    );
    // Abaixo de 10 não repete em dígitos.
    expect(announcementText(7, { repeatDigits: true, traditional: false })).toBe("Bê... sete.");
    expect(announcementText(22, { repeatDigits: false, traditional: true })).toBe(
      "I... vinte e dois. Dois patinhos na lagoa!",
    );
    expect(
      announcementText(61, { repeatDigits: false, traditional: true, phrases: { 61: "teste" } }),
    ).toBe("Ó... sessenta e um. Teste!");
  });
});
