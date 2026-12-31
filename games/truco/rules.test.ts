import { describe, expect, it } from "vitest";
import { TAUNT_GAP_MS, TAUNT_WINDOW_MS } from "./constants";
import {
  advance,
  createInitialState,
  parseInput,
  raiseFor,
  startMatch,
  tauntWaitMs,
  timeout,
} from "./rules";
import { handWinner } from "./scoring";
import { ctx, play, playCard, refused, send, table, trick } from "./test-helpers";
import type { State, Variant } from "./types";

/** Weak and strong cards that are not manilhas with the default vira (queens) nor in Mineiro. */
const LOW = ["4-diamonds", "4-spades", "4-hearts"];
const HIGH = ["3-diamonds", "3-spades", "3-hearts"];
const MID = ["K-diamonds", "K-spades", "K-hearts"];

/** 1x1: "a" opens. */
const duel = (a: string[], b: string[], extra: Parameters<typeof table>[0] = {}) =>
  table({ ...extra, hands: { a, b } });
const winner = (s: State) => s.result?.winnerTeam;

describe("empates", () => {
  it.each([
    [[null, 0], 0],
    [[null, 1], 1],
    [[0, null], 0],
    [[1, null], 1],
    [[0, 1, null], 0],
    [[1, 0, null], 1],
    [[null, null, 0], 0],
    [[null, null, 1], 1],
    [[null, null, null], "nobody"],
    [[0, 0], 0],
    [[0, 1, 1], 1],
    [[0, 1], null],
    [[null, null], null],
    [[null], null],
    [[0], null],
  ] as const)("vazas %j → %j", (results, expected) => {
    expect(handWinner(results)).toBe(expected);
  });

  it("1ª empatada: vence quem ganha a 2ª", () => {
    const s = duel(["3-diamonds", "4-hearts", "K-clubs"], ["3-spades", "K-hearts", "4-clubs"]);
    trick(s, "3-diamonds", "3-spades");
    // "b" tied, so "b" opens.
    expect(s.turnId).toBe("b");
    trick(s, "K-hearts", "4-hearts");
    expect([s.phase, winner(s), s.points]).toEqual(["hand_end", 1, [0, 1]]);
  });

  it("empate na 2ª: vence quem ganhou a 1ª", () => {
    const s = duel(["3-diamonds", "K-clubs", "4-hearts"], ["4-spades", "K-hearts", "4-clubs"]);
    trick(s, "3-diamonds", "4-spades");
    trick(s, "K-clubs", "K-hearts");
    expect([s.phase, winner(s)]).toEqual(["hand_end", 0]);
  });

  it("empate na 3ª: vence quem ganhou a 1ª", () => {
    const s = duel(["3-diamonds", "4-hearts", "K-clubs"], ["4-spades", "2-hearts", "K-hearts"]);
    trick(s, "3-diamonds", "4-spades");
    trick(s, "4-hearts", "2-hearts");
    expect(s.turnId).toBe("b");
    trick(s, "K-hearts", "K-clubs");
    expect(winner(s)).toBe(0);
  });

  it("1ª e 2ª empatadas: a 3ª decide", () => {
    const s = duel(["3-diamonds", "K-clubs", "4-hearts"], ["3-spades", "K-hearts", "2-clubs"]);
    trick(s, "3-diamonds", "3-spades");
    trick(s, "K-hearts", "K-clubs");
    expect(s.turnId).toBe("a");
    trick(s, "4-hearts", "2-clubs");
    expect(winner(s)).toBe(1);
  });

  it("três empates: ninguém pontua", () => {
    const s = duel(["3-diamonds", "K-clubs", "4-hearts"], ["3-spades", "K-hearts", "4-clubs"]);
    trick(s, "3-diamonds", "3-spades");
    trick(s, "K-hearts", "K-clubs");
    trick(s, "4-hearts", "4-clubs");
    expect(s.result).toMatchObject({ reason: "all_tied", winnerTeam: null, points: 0 });
    expect(s.points).toEqual([0, 0]);
    advance(s, ctx());
    expect([s.hand, s.phase]).toEqual([3, "playing"]);
  });

  it("2x2: empate entre times reabre por quem empatou; mesmo time não empata", () => {
    const s = table({
      n: 4,
      hands: {
        a: ["3-diamonds", "4-hearts", "5-hearts"],
        b: ["3-spades", "4-spades", "5-spades"],
        c: ["4-diamonds", "3-hearts", "5-diamonds"],
        d: ["3-clubs", "4-clubs", "5-clubs"],
      },
    });
    trick(s, "3-diamonds", "3-spades", "4-diamonds", "3-clubs");
    expect(s.tricks[0]?.winnerTeam).toBeNull();
    expect(s.turnId).toBe("d");
    // c holds nothing above b's card here; a and c tie at the top and share the team.
    trick(s, "4-clubs", "4-hearts", "4-spades", "3-hearts");
    expect([s.tricks[1]?.winnerTeam, s.tricks[1]?.winnerId]).toEqual([0, "c"]);
  });

  it("empate do mesmo time: vence quem jogou primeiro a mais forte", () => {
    const s = table({
      n: 4,
      hands: { a: ["3-diamonds"], b: ["4-spades"], c: ["3-hearts"], d: ["4-clubs"] },
    });
    trick(s, "3-diamonds", "4-spades", "3-hearts", "4-clubs");
    expect(s.tricks[0]).toMatchObject({ winnerTeam: 0, winnerId: "a" });
    expect(s.turnId).toBe("a");
  });
});

describe("ordem", () => {
  it("o distribuidor roda uma casa por mão e o mão é o seguinte; quem vence começa a vaza", () => {
    const s = createInitialState(
      ["a", "b", "c", "d"].map((id) => ({ id, name: id, isBot: false })),
    );
    startMatch(s, ctx());
    const dealers = [s.dealerId];
    for (let i = 0; i < 4; i++) {
      expect(s.turnId).toBe(
        s.seats[(s.seats.findIndex((x) => x.playerId === s.dealerId) + 1) % 4]?.playerId,
      );
      s.phase = "hand_end";
      advance(s, ctx());
      dealers.push(s.dealerId);
    }
    expect(new Set(dealers.slice(0, 4)).size).toBe(4);
    expect(dealers[4]).toBe(dealers[0]);

    const t = duel(["4-hearts", "K-clubs", "5-hearts"], ["3-spades", "K-hearts", "2-clubs"]);
    trick(t, "4-hearts", "3-spades");
    expect(t.turnId).toBe("b");
  });

  it("a mão acaba assim que está decidida", () => {
    const s = duel(HIGH, LOW);
    trick(s, "3-diamonds", "4-diamonds");
    trick(s, "3-spades", "4-spades");
    expect([s.phase, s.tricks.length, s.points]).toEqual(["hand_end", 2, [1, 0]]);
  });
});

describe("manilhas na mesa", () => {
  it("paulista com vira 3: o 4 é manilha e o zap ganha de tudo", () => {
    const s = duel(["4-hearts", "3-diamonds"], ["4-clubs", "3-spades"], { vira: "3-clubs" });
    const events = [...playCard(s, "a", "4-hearts"), ...playCard(s, "b", "4-clubs")];
    expect(events.flatMap((e) => (e.type === "played" ? [e.manilha] : []))).toEqual([3, 4]);
    expect(s.tricks[0]?.winnerId).toBe("b");
  });

  it("mineiro: sem vira, o 4 de paus ganha do 7 de copas", () => {
    const s = duel(["7-hearts"], ["4-clubs"], { variant: "mineiro" });
    expect(s.vira).toBeNull();
    trick(s, "7-hearts", "4-clubs");
    expect(s.tricks[0]?.winnerId).toBe("b");
  });
});

describe("aumentos", () => {
  it.each([
    ["paulista", 1, [3, 6, 9, 12]],
    ["mineiro", 2, [4, 6, 10, 12]],
  ] as const)("%s: valores, resposta aumentando e doze sem aumento", (variant, base, values) => {
    const s = duel(MID, MID.slice(), { variant });
    expect(s.value).toBe(base);
    send(s, "a", { type: "raise" });
    for (const [i, value] of values.entries()) {
      expect(s.pending?.value).toBe(value);
      // The pending raise goes back and forth between the two.
      expect(s.pending?.responderId).toBe(i % 2 === 0 ? "b" : "a");
      if (i < 3) send(s, s.pending?.responderId ?? "", { type: "raise" });
    }
    expect(refused(s, s.pending?.responderId ?? "", { type: "raise" })).not.toBeNull();
    send(s, s.pending?.responderId ?? "", { type: "accept" });
    expect([s.value, s.turnId]).toEqual([12, "a"]);
  });

  it.each([
    ["paulista", [1, 3, 6, 9]],
    ["mineiro", [2, 4, 6, 10]],
  ] as const)("%s: correr em cada nível dá o valor anterior a quem pediu", (variant, given) => {
    for (const [level, points] of given.entries()) {
      const s = duel(MID, MID.slice(), { variant: variant as Variant });
      send(s, "a", { type: "raise" });
      for (let i = 0; i < level; i++) send(s, s.pending?.responderId ?? "", { type: "raise" });
      const asker = s.pending?.byTeam;
      send(s, s.pending?.responderId ?? "", { type: "run" });
      expect([s.result?.reason, s.result?.winnerTeam, s.result?.points]).toEqual([
        "run",
        asker,
        points,
      ]);
    }
  });

  it("a mesma equipe não aumenta duas vezes; só na vez; pedido trava a mesa", () => {
    const s = duel(MID, MID.slice());
    expect(refused(s, "b", { type: "raise" })).not.toBeNull();
    send(s, "a", { type: "raise" });
    expect(refused(s, "a", { type: "play", slot: 0 })).not.toBeNull();
    expect(refused(s, "a", { type: "accept" })).not.toBeNull();
    send(s, "b", { type: "accept" });
    expect([s.value, s.lastRaiseTeam, s.turnId]).toEqual([3, 0, "a"]);
    expect(refused(s, "a", { type: "raise" })).not.toBeNull();
    play(s, "a");
    expect(raiseFor(s, "b")).toEqual({ name: "seis", value: 6 });
  });

  it.each([2, 4, 6])("com %i jogadores responde o assento seguinte a quem pediu", (n) => {
    const s = table({ n });
    for (let i = 1; i < n; i++) play(s, s.turnId);
    const last = s.turnId;
    send(s, last, { type: "raise" });
    expect(s.pending?.responderId).toBe("a");
    send(s, "a", { type: "raise" });
    expect(s.pending?.responderId).toBe("b");
  });

  it("o tempo esgotado corre na resposta e joga a carta mais fraca na vez", () => {
    const s = duel(["3-diamonds", "4-hearts", "K-clubs"], MID);
    const events = timeout(s, ctx());
    expect(events[0]).toMatchObject({ type: "timeout", playerId: "a" });
    expect(s.tricks[0]?.cards[0]?.card?.id).toBe("4-hearts");
    send(s, "b", { type: "raise" });
    timeout(s, ctx());
    expect([s.result?.reason, s.result?.winnerTeam]).toEqual(["run", 1]);
  });
});

describe("mão de 11 e de 10", () => {
  it.each([
    ["paulista", 11, 3, 1],
    ["mineiro", 10, 4, 2],
  ] as const)(
    "%s: jogar vale %i→%i, correr entrega o fixo, sem truco",
    (variant, at, value, run) => {
      const playing = table({ n: 4, variant, points: [at, 3] });
      expect([playing.phase, playing.handKind, playing.deciderId]).toEqual([
        "decision",
        "eleven",
        "a",
      ]);
      expect(refused(playing, "a", { type: "raise" })).not.toBeNull();
      expect(refused(playing, "a", { type: "play", slot: 0 })).not.toBeNull();
      expect(refused(playing, "c", { type: "accept" })).not.toBeNull();
      send(playing, "a", { type: "accept" });
      expect([playing.phase, playing.value, playing.turnId]).toEqual(["playing", value, "a"]);
      expect(raiseFor(playing, "a")).toBeNull();

      const running = table({ n: 4, variant, points: [at, 3] });
      send(running, "a", { type: "run" });
      expect(running.result).toMatchObject({ reason: "eleven_run", winnerTeam: 1, points: run });
      expect(running.points).toEqual([at, 3 + run]);
    },
  );

  it("decide o primeiro do time a partir do mão", () => {
    expect(table({ n: 4, points: [3, 11] }).deciderId).toBe("b");
  });

  it("11 a 11: cego, sem truco, e o vencedor leva a partida", () => {
    const s = duel(HIGH, LOW, { points: [11, 11] });
    expect([s.phase, s.handKind, s.value]).toEqual(["playing", "iron", 1]);
    expect(refused(s, "a", { type: "raise" })).not.toBeNull();
    // Timeout in the blind hand: the first slot that still has a card.
    timeout(s, ctx());
    expect(s.tricks[0]?.cards[0]?.card?.id).toBe("3-diamonds");
    play(s, "b", 0);
    advance(s, ctx());
    trick(s, "3-spades", "4-spades");
    expect(s.points).toEqual([12, 11]);
    advance(s, ctx());
    expect([s.phase, s.winnerTeam, s.wins, s.matches]).toEqual(["final", 0, { a: 1 }, 1]);
  });

  it("10 a 10 no mineiro: vale 4, sem truco", () => {
    const s = duel(HIGH, LOW, { variant: "mineiro", points: [10, 10] });
    expect([s.phase, s.handKind, s.value]).toEqual(["playing", "iron", 4]);
    expect(raiseFor(s, "a")).toBeNull();
    trick(s, "3-diamonds", "4-diamonds");
    trick(s, "3-spades", "4-spades");
    expect(s.points).toEqual([12, 10]);
  });
});

describe("carta encoberta", () => {
  it("proibida na 1ª vaza, sem força, e a identidade não fica em lugar nenhum", () => {
    const s = duel(["K-clubs", "3-hearts", "5-hearts"], ["3-spades", "4-hearts", "6-hearts"]);
    expect(refused(s, "a", { type: "play", slot: 0, faceDown: true })).not.toBeNull();
    trick(s, "K-clubs", "3-spades");
    const events = [...playCard(s, "b", "4-hearts"), ...playCard(s, "a", "3-hearts", true)];
    expect(events.filter((e) => e.type === "played")[1]).toMatchObject({
      card: null,
      manilha: null,
    });
    expect(s.tricks[1]?.winnerId).toBe("b");
    expect(JSON.stringify([s, events])).not.toContain("3-hearts");
  });

  it("todas encobertas: empate, e quem abriu a vaza abre a próxima", () => {
    const s = duel(["3-diamonds", "4-hearts", "K-clubs"], ["4-spades", "2-hearts", "K-hearts"]);
    trick(s, "3-diamonds", "4-spades");
    playCard(s, "a", "4-hearts", true);
    playCard(s, "b", "2-hearts", true);
    expect(s.tricks[1]?.winnerTeam).toBeNull();
    // Tie on the 2nd: the winner of the 1st takes the hand.
    advance(s, ctx());
    expect(s.result?.winnerTeam).toBe(0);
  });
});

describe("preparação, fim e provocações", () => {
  const fresh = (n: number) =>
    createInitialState(
      ["a", "b", "c", "d", "e"].slice(0, n).map((id) => ({ id, name: id, isBot: false })),
    );

  it("líder configura, troca lugares e começa; número ímpar é recusado", () => {
    const s = fresh(3);
    expect(refused(s, "b", { type: "start" })).not.toBeNull();
    expect(refused(s, "a", { type: "start" })).toContain("duplas");
    expect(refused(fresh(2), "a", { type: "start" })).toContain("duplas");
    const t = fresh(4);
    send(t, "a", { type: "set_options", options: { variant: "mineiro" } });
    send(t, "a", { type: "set_options", options: { turnMs: null } });
    expect(t.options).toEqual({ variant: "mineiro", deck: "full", turnMs: null });
    send(t, "a", { type: "set_options", options: { deck: "short" } });
    expect(t.options).toEqual({ variant: "mineiro", deck: "short", turnMs: null });
    send(t, "a", { type: "swap_seats", aId: "a", bId: "b" });
    expect(t.seats.map((x) => x.playerId)).toEqual(["b", "a", "c", "d"]);
    send(t, "a", { type: "shuffle_teams" });
    expect(t.seats).toHaveLength(4);
    send(t, "a", { type: "start" });
    expect(t.phase).toBe("playing");
    expect(refused(t, "a", { type: "shuffle_teams" })).not.toBeNull();
  });

  it("revanche com os mesmos times ou trocando; finish avisa o servidor", () => {
    const s = duel(HIGH, LOW, { points: [11, 11] });
    trick(s, "3-diamonds", "4-diamonds");
    trick(s, "3-spades", "4-spades");
    advance(s, ctx());
    expect(refused(s, "b", { type: "rematch", swapTeams: false })).not.toBeNull();
    const same = structuredClone(s);
    send(same, "a", { type: "rematch", swapTeams: false });
    expect([same.phase, same.points, same.hand, same.wins, same.matches]).toEqual([
      "playing",
      [0, 0],
      1,
      { a: 1 },
      1,
    ]);
    send(s, "a", { type: "rematch", swapTeams: true });
    expect([s.phase, s.points, s.hands, s.winnerTeam]).toEqual(["setup", [0, 0], {}, null]);
  });

  it("provocações: pausa entre duas e máximo por minuto", () => {
    const s = table();
    const say = (now: number) => refused(s, "a", { type: "taunt", tauntId: "duvido" }, now);
    expect(say(0)).toBeNull();
    expect(say(TAUNT_GAP_MS - 1)).not.toBeNull();
    for (let i = 1; i < 5; i++) expect(say(i * TAUNT_GAP_MS)).toBeNull();
    expect(say(5 * TAUNT_GAP_MS)).not.toBeNull();
    expect(tauntWaitMs(s, "a", 5 * TAUNT_GAP_MS)).toBe(TAUNT_WINDOW_MS - 5 * TAUNT_GAP_MS);
    expect(say(TAUNT_WINDOW_MS)).toBeNull();
    expect(refused(s, "b", { type: "taunt", tauntId: "xingar" })).not.toBeNull();
    expect(refused(fresh(2), "a", { type: "taunt", tauntId: "duvido" })).not.toBeNull();
  });

  it("parseInput recusa lixo", () => {
    for (const raw of [
      null,
      1,
      [],
      {},
      { type: "x" },
      { type: "play", slot: 3 },
      { type: "play", slot: 0.5 },
      { type: "play", slot: 0, faceDown: "s" },
      { type: "set_options", options: { variant: "x" } },
      { type: "set_options", options: { deck: "x" } },
      { type: "set_options", options: { turnMs: 1 } },
      { type: "set_options", options: { other: 1 } },
      { type: "swap_seats", aId: "a", bId: "a" },
      { type: "taunt", tauntId: "x".repeat(99) },
      { type: "rematch" },
      { type: "suggest", choice: "no" },
    ]) {
      expect(parseInput(raw)).toBeNull();
    }
    expect(parseInput({ type: "play", slot: 2, faceDown: false, extra: 1 })).toEqual({
      type: "play",
      slot: 2,
    });
  });
});
