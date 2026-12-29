import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { STANDARD_LAYOUT, nextTerminal, shuffledLayout, spaceOn } from "./board";
import { cardTone, DECKS } from "./cards";
import { Table } from "./test-helpers";

const CORNERS = [0, 10, 20, 30];

describe("casas embaralhadas", () => {
  it("cada partida tem as mesmas 40 casas em outra ordem, com as 4 pontas no lugar", () => {
    const boards = Array.from({ length: 20 }, (_, i) => shuffledLayout(seededRandom(i + 1)));
    for (const layout of boards) {
      expect([...layout].sort((a, b) => a - b)).toEqual(STANDARD_LAYOUT);
      for (const corner of CORNERS) expect(layout[corner]).toBe(corner);
    }
    expect(new Set(boards.map((b) => b.join())).size).toBe(20);
  });

  it("a opção desligada mantém a ordem do documento", () => {
    expect(new Table().start().state.layout).toEqual(STANDARD_LAYOUT);
    expect(new Table({ options: { shuffle: true } }).start().state.layout).not.toEqual(STANDARD_LAYOUT);
  });

  it("compra, aluguel e carta valem para a casa que está na posição", () => {
    const t = new Table({ options: { shuffle: true } });
    t.start();
    // Position 3 gets "Torre do Horizonte" (39) and position 39 what was there.
    const at = t.state.layout.indexOf(39);
    t.state.layout[at] = t.state.layout[3] as number;
    t.state.layout[3] = 39;
    t.state.seats.forEach((s) => (s.position = 3));
    t.state.phase = "buy";
    t.state.actorId = "a";
    t.state.tasks = [{ type: "after_roll", again: false }];
    expect(t.act("a", { type: "buy" }).ok).toBe(true);
    expect(t.state.holdings[39]?.ownerId).toBe("a");
    expect(t.seat("a").cash).toBe(1_100);
  });

  it("o próximo terminal é o primeiro à frente neste tabuleiro", () => {
    const layout = shuffledLayout(seededRandom(5));
    for (let from = 0; from < 40; from++) {
      const to = nextTerminal(layout, from);
      expect(spaceOn(layout, to).kind).toBe("terminal");
      for (let i = (from + 1) % 40; i !== to; i = (i + 1) % 40) expect(spaceOn(layout, i).kind).not.toBe("terminal");
    }
  });
});

describe("cor das cartas", () => {
  it("pagar é ruim, receber é bom", () => {
    for (const card of [...DECKS.manchete, ...DECKS.envelope]) {
      if (/^Pague/.test(card.text)) expect(cardTone(card)).toBe("bad");
      if (/[Rr]eceba/.test(card.text)) expect(cardTone(card)).toBe("good");
    }
  });
});
