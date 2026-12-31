import { ABSENT_GRACE_MS } from "@party-games/game-sdk";
import { createTestRoom, makeBot, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { AUTOPILOT_STEP_MS, FINAL_MS, HAND_END_MS, TRICK_END_MS } from "./constants";
import { actingId } from "./rules";
import game from "./server";
import {
  cards,
  comeBack,
  drop,
  hostView,
  input,
  quit,
  startedRoom,
  view,
  type Room,
} from "./test-helpers";

const acting = (r: Room) => actingId(r.state) as string;
const foe = (id: string) => (id === "a" ? "b" : "a");
const onTable = (r: Room) => r.state.tricks.reduce((n, t) => n + t.cards.length, 0);
const ids = (r: Room, id: string) => (r.state.hands[id] ?? []).flatMap((c) => (c ? [c.id] : []));

/** Puts the team of "a" one hand from winning and lets the other team run from it. */
function toFinal(r: Room): void {
  r.state.points = [11, 5];
  if (["b", "d"].includes(acting(r))) input(r, acting(r), { type: "play", slot: 0 });
  input(r, acting(r), { type: "raise" });
  input(r, acting(r), { type: "run" });
  r.advance(HAND_END_MS);
}

describe("servidor", () => {
  it("só bots começam sozinhos; com humano espera o líder", () => {
    const alone = createTestRoom(game, [makeBot("x"), makeBot("y")]);
    game.onStart(alone);
    expect(alone.state.phase).toBe("playing");
    const waiting = createTestRoom(game, [makePlayer("a"), makeBot("y")]);
    game.onStart(waiting);
    expect(waiting.state.phase).toBe("setup");
    expect(game.getPlayerView(waiting, makePlayer("a"))).toMatchObject({
      canConfigure: true,
      leaderName: "a",
      tauntWaitMs: null,
    });
  });

  it("mesa de 4 ou 6: a sala completa com bots", () => {
    expect(game.minPlayers).toBe(4);
    expect(game.tableSizes).toEqual([4, 6]);
    expect(game.decideBot).toBeTypeOf("function");
  });

  it("recusa emite rejected só com a mensagem", () => {
    const r = startedRoom();
    input(r, foe(acting(r)), { type: "play", slot: 0 });
    expect(r.events.at(-1)).toMatchObject({ type: "rejected", message: "Não é a sua vez." });
  });

  it.each(["paulista", "mineiro"] as const)(
    "%s: a TV e os adversários não veem cartas; encoberta não vaza",
    (variant) => {
      const r = startedRoom({ n: 4, variant });
      const secret = (viewer: string) => {
        const json = JSON.stringify(viewer === "tv" ? hostView(r) : view(r, viewer));
        for (const id of ["a", "b", "c", "d"]) {
          if (id !== viewer) for (const c of ids(r, id)) expect(json).not.toContain(`"${c}"`);
        }
      };
      for (const viewer of ["tv", "a", "b", "c", "d"]) secret(viewer);
      expect(view(r, "a").handSlots).toHaveLength(3);
      expect(view(r, "z")).toMatchObject({ spectator: true, handSlots: [], partnerHands: null });
      for (let i = 0; i < 4; i++) input(r, acting(r), { type: "play", slot: 0 });
      r.advance(TRICK_END_MS);
      if (r.state.phase !== "playing") return;
      const id = acting(r);
      const hidden = ids(r, id)[0] as string;
      expect(view(r, id).canPlayFaceDown).toBe(true);
      const slot = (r.state.hands[id] ?? []).findIndex((c) => c?.id === hidden);
      input(r, id, { type: "play", slot, faceDown: true });
      const all = JSON.stringify([
        hostView(r),
        ["a", "b", "c", "d"].map((p) => view(r, p)),
        r.events,
        r.state,
      ]);
      expect(all).not.toContain(`"${hidden}"`);
    },
  );

  it("sugestões só no time de quem responde, sem evento", () => {
    const r = startedRoom({ n: 4 });
    const asker = acting(r);
    input(r, asker, { type: "raise" });
    const responder = acting(r);
    const partner =
      r.state.seats[(r.state.seats.findIndex((s) => s.playerId === responder) + 2) % 4]?.playerId ??
      "";
    expect(view(r, partner)).toMatchObject({ canSuggest: true, canAnswer: false, runCost: 1 });
    const before = r.events.length;
    input(r, partner, { type: "suggest", choice: "raise" });
    expect(r.events).toHaveLength(before);
    expect(view(r, responder).suggestions).toEqual([{ playerId: partner, choice: "raise" }]);
    expect(view(r, asker)).toMatchObject({ suggestions: [], canSuggest: false, runCost: null });
    expect(JSON.stringify(hostView(r))).not.toContain("suggestions");
    input(r, asker, { type: "suggest", choice: "run" });
    expect(r.events.at(-1)).toMatchObject({ type: "rejected" });
    input(r, responder, { type: "accept" });
    expect(r.state.suggestions).toEqual({});
  });

  it("mão de 11: só o time que decide vê as cartas dos parceiros; cego 11x11 não vê nem as próprias", () => {
    const r = startedRoom({ n: 4 });
    r.state.points = [11, 3];
    input(r, acting(r), { type: "raise" });
    input(r, acting(r), { type: "run" });
    r.state.points = [11, 3];
    r.advance(HAND_END_MS);
    expect(r.state.phase).toBe("decision");
    expect(view(r, "a").partnerHands).toEqual([{ playerId: "c", cards: cards(...ids(r, "c")) }]);
    expect(view(r, "c").partnerHands?.[0]?.playerId).toBe("a");
    expect([view(r, "b").partnerHands, view(r, "d").partnerHands]).toEqual([null, null]);
    expect(view(r, acting(r)).runCost).toBe(1);

    r.state.points = [11, 11];
    input(r, acting(r), { type: "run" });
    r.state.points = [11, 11];
    r.advance(HAND_END_MS);
    expect(r.state.handKind).toBe("iron");
    expect(view(r, "a").handSlots.map((h) => [h.card, h.manilha])).toEqual([
      [null, null],
      [null, null],
      [null, null],
    ]);
  });

  it("o relógio recomeça a cada ação e age no estouro", () => {
    const r = startedRoom();
    r.advance(29_000);
    input(r, acting(r), { type: "raise" });
    expect(hostView(r).turnRemainingMs).toBe(30_000);
    r.advance(30_000);
    expect([r.state.phase, r.state.result?.reason]).toEqual(["hand_end", "run"]);
    expect(hostView(r).turnRemainingMs).toBeNull();
    r.advance(HAND_END_MS);
    expect(r.state.hand).toBe(2);
  });

  it("sem limite ninguém é cortado", () => {
    const r = startedRoom({ turnMs: null });
    r.advance(10 * 60_000);
    expect(onTable(r)).toBe(0);
    expect(hostView(r).turnRemainingMs).toBeNull();
  });

  it("reconexão: mesmo lugar e mesmas cartas, sem piloto automático", () => {
    const r = startedRoom();
    const id = acting(r);
    const hand = view(r, id).handSlots;
    drop(r, id);
    expect(hostView(r).absent).toMatchObject({ playerId: id, inMs: ABSENT_GRACE_MS });
    r.advance(ABSENT_GRACE_MS - 1);
    comeBack(r, id);
    r.advance(5_000);
    expect(view(r, id).handSlots).toEqual(hand);
    expect(hostView(r).absent).toBeNull();
    expect(onTable(r)).toBe(0);
  });

  it("ausente: espera e depois o cérebro joga, a cada passo, até voltar", () => {
    const r = startedRoom({ turnMs: null });
    const id = acting(r);
    drop(r, id);
    r.advance(ABSENT_GRACE_MS - 1);
    expect(onTable(r)).toBe(0);
    r.advance(1);
    // Played or asked truco: either way somebody else has to act now.
    expect(acting(r)).not.toBe(id);
    for (let i = 0; i < 20 && acting(r) !== id; i++) {
      if (r.state.phase === "trick_end") r.advance(TRICK_END_MS);
      else if (r.state.phase === "hand_end") r.advance(HAND_END_MS);
      else if (r.state.pending) input(r, acting(r), { type: "accept" });
      else input(r, acting(r), { type: "play", slot: view(r, acting(r)).handSlots[0]?.slot });
    }
    expect(acting(r)).toBe(id);
    expect(hostView(r).absent).toMatchObject({ inMs: 0 });
    const seq = r.state.turnSeq;
    r.advance(AUTOPILOT_STEP_MS);
    expect(r.state.turnSeq).toBeGreaterThan(seq);
  });

  it("relógio curto vence a espera do ausente, e o cérebro joga", () => {
    const r = startedRoom({ turnMs: 15_000 });
    const id = acting(r);
    drop(r, id);
    expect(hostView(r).absent?.inMs).toBe(15_000);
    r.advance(15_000);
    expect(acting(r)).not.toBe(id);
    expect(r.events.some((e) => (e as { type: string }).type === "timeout")).toBe(false);
  });

  it("saída definitiva: o lugar é jogado até o fim e o nome continua", () => {
    const r = startedRoom({ n: 4 });
    const id = acting(r);
    quit(r, id);
    expect(hostView(r).seats.find((s) => s.playerId === id)).toMatchObject({
      name: id,
      gone: true,
      auto: true,
    });
    r.advance(AUTOPILOT_STEP_MS);
    expect(acting(r)).not.toBe(id);
    expect(r.endedWith).toBeNull();
  });

  it("sem humanos restantes, encerra", () => {
    const r = startedRoom({ n: 4, bots: 3 });
    quit(r, "a");
    expect(r.endedWith).not.toBeNull();
  });

  it("TV caiu: relógios congelam, inputs recusados, e volta de onde parou", () => {
    const r = startedRoom();
    r.advance(10_000);
    const id = acting(r);
    game.onHostConnection?.(r, false);
    r.advance(10 * 60_000);
    expect(hostView(r)).toMatchObject({ paused: true, turnRemainingMs: 20_000 });
    expect(view(r, id)).toMatchObject({ canPlay: false, raise: null });
    input(r, id, { type: "play", slot: 0 });
    expect(r.events.at(-1)).toMatchObject({ type: "rejected" });
    expect(game.decideBot?.(r, makeBot(id))).toBeNull();
    game.onHostConnection?.(r, true);
    r.advance(19_999);
    expect(onTable(r)).toBe(0);
    r.advance(1);
    expect(onTable(r)).toBe(1);
  });

  it("TV caiu na pausa entre vazas e com ausente: tudo congela", () => {
    const r = startedRoom({ turnMs: null });
    drop(r, acting(r));
    r.advance(5_000);
    game.onHostConnection?.(r, false);
    r.advance(60_000);
    expect(hostView(r).absent?.inMs).toBe(ABSENT_GRACE_MS - 5_000);
    game.onHostConnection?.(r, true);
    r.advance(ABSENT_GRACE_MS - 5_001);
    expect(onTable(r)).toBe(0);

    const t = startedRoom();
    for (let i = 0; i < 4; i++) input(t, acting(t), { type: "play", slot: 0 });
    game.onHostConnection?.(t, false);
    t.advance(60_000);
    expect(t.state.phase).toBe("trick_end");
    game.onHostConnection?.(t, true);
    t.advance(TRICK_END_MS);
    expect(t.state.phase).not.toBe("trick_end");
  });

  it("final: anuncia o placar, pausa zera o aviso, e encerra", () => {
    const r = startedRoom();
    toFinal(r);
    expect([r.state.phase, r.announcedEndMs]).toEqual(["final", FINAL_MS]);
    r.advance(5_000);
    game.onHostConnection?.(r, false);
    expect(r.announcedEndMs).toBeNull();
    r.advance(FINAL_MS * 2);
    game.onHostConnection?.(r, true);
    expect(r.announcedEndMs).toBe(FINAL_MS - 5_000);
    r.advance(FINAL_MS - 5_000);
    expect(r.endedWith).toEqual({ a: 113, b: 6, c: 113, d: 6 });
  });

  it("revanche cancela o encerramento; finish encerra já", () => {
    const r = startedRoom();
    toFinal(r);
    input(r, "a", { type: "rematch", swapTeams: false });
    expect([r.state.phase, r.announcedEndMs, r.state.points]).toEqual(["playing", null, [0, 0]]);
    toFinal(r);
    input(r, "a", { type: "rematch", swapTeams: true });
    expect([r.state.phase, r.announcedEndMs]).toEqual(["setup", null]);
    r.advance(FINAL_MS * 3);
    expect(r.endedWith).toBeNull();
    input(r, "a", { type: "start" });
    toFinal(r);
    input(r, "a", { type: "finish" });
    expect(r.endedWith).toEqual({ a: 313, b: 6, c: 313, d: 6 });
  });
});
