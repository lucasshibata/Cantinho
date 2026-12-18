import { createTestRoom, makePlayer, type TestRoom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { cardFromId, evaluateCard } from "./cards";
import {
  CHECK_SHOW_MS,
  FALSE_CLAIM_COOLDOWN_MS,
  FINAL_MS,
  MAX_NUMBER,
  MIN_DRAW_GAP_MS,
} from "./constants";
import { parseInput, type State } from "./rules";
import game from "./server";
import type { ControlInput, Input, PlayerView } from "./types";

const vip = makePlayer("a", { isVip: true });
const bob = makePlayer("b");

function setup(seed = 1): TestRoom<State> {
  const room = createTestRoom(game, [vip, bob], { seed });
  game.onStart(room);
  return room;
}

const host = (room: TestRoom<State>, input: ControlInput) => game.onHostInput?.(room, input);
const play = (room: TestRoom<State>, who: typeof vip, input: Input) => game.onInput(room, who, input);
const pview = (room: TestRoom<State>, who: typeof vip) => game.getPlayerView(room, who);

/** Sorteia (respeitando o intervalo mínimo) até a cartela do jogador ganhar. */
function drawUntilWin(room: TestRoom<State>, playerId: string): void {
  const cardId = room.state.cards[playerId] ?? "";
  const { cells } = cardFromId(cardId);
  for (let i = 0; i < MAX_NUMBER; i++) {
    const drawn = new Set(room.state.globe.drawn.map((b) => b.n));
    if (evaluateCard(cells, drawn, room.state.settings.winMode).won) return;
    room.advance(MIN_DRAW_GAP_MS);
    host(room, { type: "draw" });
  }
  throw new Error("não ganhou");
}

describe("bingo: início e permissões", () => {
  it("começa na escolha do modo; só a TV e o VIP controlam o globo", () => {
    const room = setup();
    expect(room.state.phase).toBe("setup");
    play(room, bob, { type: "begin" });
    expect(room.state.phase).toBe("setup");
    play(room, vip, { type: "configure", winMode: "full" });
    expect(room.state.settings.winMode).toBe("full");
    host(room, { type: "begin" });
    expect(room.state.phase).toBe("playing");
    expect(room.events).toContainEqual({ type: "begin" });
    // Modo não muda depois de começar.
    host(room, { type: "configure", winMode: "row", autoIntervalS: 99 });
    expect(room.state.settings).toEqual({ winMode: "full", autoIntervalS: 20 });
  });

  it("cada jogador tem uma cartela diferente; o celular só vê a própria", () => {
    const room = setup();
    const a = pview(room, vip);
    const b = pview(room, bob);
    expect(a.card?.id).not.toBe(b.card?.id);
    expect(JSON.stringify(a)).not.toContain(b.card?.id ?? "-");
    expect(a.controls).not.toBeNull();
    expect(b.controls).toBeNull();
    const spectator = game.getPlayerView(room, makePlayer("z"));
    expect(spectator.card).toBeNull();
    expect(spectator.isParticipant).toBe(false);
  });
});

describe("bingo: sorteio", () => {
  it("ignora o clique duplo e para quando as 75 saem", () => {
    const room = setup();
    host(room, { type: "begin" });
    host(room, { type: "draw" });
    host(room, { type: "draw" });
    expect(room.state.globe.drawn).toHaveLength(1);
    for (let i = 1; i < MAX_NUMBER; i++) {
      room.advance(MIN_DRAW_GAP_MS);
      host(room, { type: "draw" });
    }
    expect(new Set(room.state.globe.drawn.map((b) => b.n)).size).toBe(MAX_NUMBER);
    expect(game.getHostView(room).controls.canDraw).toBe(false);
    room.advance(MIN_DRAW_GAP_MS);
    host(room, { type: "draw" });
    expect(room.state.globe.drawn).toHaveLength(MAX_NUMBER);
  });

  it("guarda a ordem e o tempo de cada bolinha", () => {
    const room = setup();
    room.advance(1000);
    host(room, { type: "begin" });
    room.advance(5000);
    host(room, { type: "draw" });
    expect(room.state.globe.drawn[0]?.atMs).toBe(5000);
    const view = game.getHostView(room);
    expect(view.drawn[0]?.n).toBe(room.state.globe.drawn[0]?.n);
  });

  it("automático sorteia a cada intervalo e pausa", () => {
    const room = setup();
    host(room, { type: "begin" });
    host(room, { type: "configure", autoIntervalS: 5 });
    host(room, { type: "auto", on: true });
    room.advance(0);
    expect(room.state.globe.drawn).toHaveLength(1);
    room.advance(5000);
    expect(room.state.globe.drawn).toHaveLength(2);
    room.advance(5000);
    expect(room.state.globe.drawn).toHaveLength(3);
    host(room, { type: "auto", on: false });
    room.advance(20_000);
    expect(room.state.globe.drawn).toHaveLength(3);
  });

  it("desfazer devolve a bolinha e tira a marcação", () => {
    const room = setup();
    host(room, { type: "begin" });
    drawUntilOnCard(room, "a");
    const n = room.state.globe.drawn.at(-1)?.n ?? 0;
    play(room, vip, { type: "mark", n, on: true });
    expect(pview(room, vip).marks).toContain(n);
    host(room, { type: "undo" });
    expect(room.state.globe.remaining).toContain(n);
    expect(pview(room, vip).marks).not.toContain(n);
    expect(room.events).toContainEqual({ type: "undo", n });
  });
});

/** Sorteia até sair um número da cartela do jogador. */
function drawUntilOnCard(room: TestRoom<State>, playerId: string): void {
  const { cells } = cardFromId(room.state.cards[playerId] ?? "");
  for (let i = 0; i < MAX_NUMBER; i++) {
    room.advance(MIN_DRAW_GAP_MS);
    host(room, { type: "draw" });
    if (cells.includes(room.state.globe.drawn.at(-1)?.n ?? -1)) return;
  }
}

describe("bingo: conferência", () => {
  it("bingo falso: 'Ainda não', espera e some da tela", () => {
    const room = setup();
    host(room, { type: "begin" });
    host(room, { type: "draw" });
    play(room, bob, { type: "claim" });
    const view = game.getHostView(room);
    expect(view.checks).toHaveLength(1);
    expect(view.checks[0]).toMatchObject({ result: "not_yet", playerId: "b" });
    const b: PlayerView = pview(room, bob);
    expect(b.canClaim).toBe(false);
    expect(b.claimCooldownMs).toBe(FALSE_CLAIM_COOLDOWN_MS);
    play(room, bob, { type: "claim" });
    expect(room.state.checks).toHaveLength(1);
    room.advance(CHECK_SHOW_MS);
    expect(game.getHostView(room).checks).toHaveLength(0);
    room.advance(FALSE_CLAIM_COOLDOWN_MS);
    expect(pview(room, bob).canClaim).toBe(true);
  });

  it("bingo válido pausa o sorteio; continuar volta; encerrar vai ao placar", () => {
    const room = setup(5);
    host(room, { type: "begin" });
    drawUntilWin(room, "a");
    play(room, vip, { type: "claim" });
    expect(room.state.winners).toEqual([
      { cardId: room.state.cards.a, playerId: "a", ballCount: room.state.globe.drawn.length },
    ]);
    const before = room.state.globe.drawn.length;
    room.advance(MIN_DRAW_GAP_MS);
    host(room, { type: "draw" });
    expect(room.state.globe.drawn).toHaveLength(before);
    expect(pview(room, vip).hasWon).toBe(true);
    expect(pview(room, vip).canClaim).toBe(false);

    host(room, { type: "resume" });
    host(room, { type: "draw" });
    expect(room.state.globe.drawn).toHaveLength(before + 1);

    host(room, { type: "finish" });
    expect(room.state.phase).toBe("final");
    expect(room.announcedEndMs).toBe(FINAL_MS);
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ a: 3, b: 0 });
  });

  it("automático para no bingo e volta depois de continuar", () => {
    const room = setup(5);
    host(room, { type: "begin" });
    drawUntilWin(room, "a");
    host(room, { type: "auto", on: true });
    play(room, vip, { type: "claim" });
    const count = room.state.globe.drawn.length;
    room.advance(60_000);
    expect(room.state.globe.drawn).toHaveLength(count);
    host(room, { type: "resume" });
    room.advance(room.state.settings.autoIntervalS * 1000);
    expect(room.state.globe.drawn).toHaveLength(count + 1);
  });

  it("cartela de papel pelo ID; a do celular é atribuída ao dono", () => {
    const room = setup(5);
    host(room, { type: "begin" });
    host(room, { type: "check_card", cardId: "ABCDE" });
    expect(room.state.checks[0]).toMatchObject({ cardId: "ABCDE", playerId: null });
    drawUntilWin(room, "a");
    // Digitado em minúsculas: o parseInput normaliza antes de chegar ao jogo.
    const typed = parseInput({ type: "check_card", cardId: (room.state.cards.a ?? "").toLowerCase() });
    expect(typed).not.toBeNull();
    if (typed) host(room, typed as ControlInput);
    expect(room.state.winners[0]?.playerId).toBe("a");
    // A mesma cartela não ganha duas vezes.
    host(room, { type: "check_card", cardId: room.state.cards.a ?? "" });
    expect(room.state.checks.at(-1)?.result).toBe("already_won");
    expect(room.state.winners).toHaveLength(1);
  });

  it("nova partida zera o sorteio e mantém as cartelas", () => {
    const room = setup();
    const cards = { ...room.state.cards };
    host(room, { type: "begin" });
    host(room, { type: "draw" });
    host(room, { type: "reset" });
    expect(room.state.phase).toBe("setup");
    expect(room.state.globe.drawn).toHaveLength(0);
    expect(room.state.globe.remaining).toHaveLength(MAX_NUMBER);
    expect(room.state.cards).toEqual(cards);
  });

  it("encerrar sem vencedor dá zero a todos", () => {
    const room = setup();
    host(room, { type: "begin" });
    host(room, { type: "finish" });
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ a: 0, b: 0 });
  });

  it("jogador comum não controla o globo", () => {
    const room = setup();
    host(room, { type: "begin" });
    play(room, bob, { type: "draw" });
    play(room, bob, { type: "finish" });
    expect(room.state.globe.drawn).toHaveLength(0);
    expect(room.state.phase).toBe("playing");
  });
});

describe("bingo: parseInput", () => {
  it("rejeita lixo e normaliza o ID", () => {
    expect(parseInput(null)).toBeNull();
    expect(parseInput({ type: "hack" })).toBeNull();
    expect(parseInput({ type: "mark", n: 76, on: true })).toBeNull();
    expect(parseInput({ type: "mark", n: 3, on: "sim" })).toBeNull();
    expect(parseInput({ type: "auto" })).toBeNull();
    expect(parseInput({ type: "configure", winMode: "x" })).toBeNull();
    expect(parseInput({ type: "check_card", cardId: "12" })).toBeNull();
    expect(parseInput({ type: "check_card", cardId: "#k7q2x" })).toEqual({
      type: "check_card",
      cardId: "K7Q2X",
    });
    expect(parseInput({ type: "configure", autoIntervalS: 3 })).toEqual({
      type: "configure",
      autoIntervalS: 5,
    });
  });
});
