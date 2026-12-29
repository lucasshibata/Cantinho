import { seededRandom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { CORNERS, PROPERTIES, STANDARD_LAYOUT, dearestOf, nextTerminal, shuffledLayout, siblings, spaceAt, spaceOn, type Property } from "./board";
import { cardTone, DECKS } from "./cards";
import { Table } from "./test-helpers";

describe("casas embaralhadas", () => {
  const boards = Array.from({ length: 200 }, (_, i) => shuffledLayout(seededRandom(i + 1)));
  const key = (id: number) => {
    const s = spaceAt(id);
    return s.kind === "lot" ? `${s.group} ${s.price}` : s.kind === "card" ? s.deck : s.kind === "tax" ? s.name : s.kind;
  };

  it("todo tabuleiro tem os mesmos tipos e preços do documento, com as 4 pontas no lugar", () => {
    const standard = STANDARD_LAYOUT.map(key).sort();
    for (const layout of boards) {
      expect(new Set(layout).size).toBe(40);
      expect(layout.map(key).sort()).toEqual(standard);
      expect(CORNERS.map((corner) => spaceOn(layout, corner).kind)).toEqual(["start", "jail", "parking", "arrest"]);
    }
    expect(new Set(boards.map((b) => b.join())).size).toBe(200);
  });

  it("cada cor fica junta, no mesmo lado, com no máximo uma casa entre duas dela", () => {
    for (const layout of boards) {
      for (const p of PROPERTIES.filter((q) => q.kind === "lot" && layout.includes(q.id))) {
        const at = siblings(p.id).map((q) => layout.indexOf(q.id)).sort((a, b) => a - b);
        expect(at[0]).toBeGreaterThan(-1);
        for (let i = 1; i < at.length; i++) expect((at[i] as number) - (at[i - 1] as number)).toBeLessThanOrEqual(2);
        expect(CORNERS.some((corner) => corner > (at[0] as number) && corner < (at.at(-1) as number))).toBe(false);
      }
    }
  });

  it("a ordem do documento continua, só com duas pontas em outra posição", () => {
    expect(CORNERS).toEqual([0, 7, 20, 27]);
    expect(CORNERS.map((corner) => STANDARD_LAYOUT[corner])).toEqual([0, 10, 20, 30]);
    const rest = STANDARD_LAYOUT.filter((id) => id % 10 !== 0);
    expect(rest).toEqual([...rest].sort((a, b) => a - b));
  });

  it("todos os conjuntos aparecem, e nomes não se repetem", () => {
    const seen = new Set(boards.flat());
    for (const p of PROPERTIES) expect(seen.has(p.id)).toBe(true);
    expect(new Set(PROPERTIES.map((p) => p.name)).size).toBe(PROPERTIES.length);
    for (const p of PROPERTIES) {
      const size = p.kind === "terminal" ? 4 : p.kind === "lot" && !["brown", "blue"].includes(p.group) ? 3 : 2;
      expect(siblings(p.id)).toHaveLength(size);
    }
  });

  it("propriedade fora da partida não aparece nem aceita ação", () => {
    const t = new Table({ options: { shuffle: true } }).start();
    const away = PROPERTIES.find((p) => !t.state.layout.includes(p.id)) as Property;
    expect(t.host().properties).toHaveLength(28);
    expect(t.host().properties.some((p) => p.id === away.id)).toBe(false);
    for (const type of ["mortgage", "redeem"] as const) expect(t.act("a", { type, property: away.id }).ok).toBe(false);
    const goods = { cash: 0, jailCards: 0, properties: [] };
    t.state.phase = "free";
    t.state.actorId = "a";
    t.refuse("a", { type: "propose", toId: "b", give: { ...goods, cash: 10 }, want: { ...goods, properties: [away.id] } });
  });

  it("as cartas levam à propriedade mais cara da cor, seja qual for o conjunto", () => {
    for (const layout of boards) {
      expect(spaceOn(layout, dearestOf(layout, "blue"))).toMatchObject({ group: "blue", price: 400 });
      expect(spaceOn(layout, dearestOf(layout, "red"))).toMatchObject({ group: "red", price: 240 });
    }
  });

  it("a opção desligada mantém a ordem do documento", () => {
    expect(new Table().start().state.layout).toEqual(STANDARD_LAYOUT);
    expect(new Table({ options: { shuffle: true } }).start().state.layout).not.toEqual(STANDARD_LAYOUT);
  });

  it("compra, aluguel e carta valem para a casa que está na posição", () => {
    const t = new Table({ options: { shuffle: true } });
    t.start();
    // Position 3 gets "Torre do Horizonte" (39).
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
