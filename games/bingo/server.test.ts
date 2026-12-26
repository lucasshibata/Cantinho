import { createTestRoom, makePlayer, type TestRoom } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { cardFromId, evaluateCard } from "./cards";
import {
  CHECK_SHOW_MS,
  FALSE_CLAIM_COOLDOWN_MS,
  FINAL_MS,
  MAX_CARDS_PER_PLAYER,
  MAX_NUMBER,
  MAX_PAPER_CARDS,
  MIN_DRAW_GAP_MS,
} from "./constants";
import {
  applyPlayer,
  bestMissing,
  createInitialState,
  finalScores,
  missingFor,
  parseInput,
  placeOf,
  type State,
} from "./rules";
import { allBalls } from "./numbers";
import { seededRandom } from "@party-games/game-sdk/testing";
import game from "./server";
import { buildPlayerView } from "./views";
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

const cardOf = (room: TestRoom<State>, playerId: string, index = 0): string =>
  room.state.cards[playerId]?.[index] ?? "";

const modeNow = (room: TestRoom<State>) =>
  room.state.settings.stages[room.state.stage]?.mode ?? "line";

/** Sorteia (respeitando o intervalo mínimo) até `done` ser verdadeiro. */
function drawUntil(room: TestRoom<State>, done: () => boolean): void {
  for (let i = 0; i < MAX_NUMBER; i++) {
    if (done()) return;
    room.advance(MIN_DRAW_GAP_MS);
    host(room, { type: "draw" });
  }
  if (!done()) throw new Error("condição não atingida");
}

const completes = (room: TestRoom<State>, cardId: string): boolean =>
  evaluateCard(
    cardFromId(cardId).cells,
    new Set(room.state.globe.drawn.map((b) => b.n)),
    modeNow(room),
  ).won;

/** Sorteia até a cartela do jogador ganhar. */
function drawUntilWin(room: TestRoom<State>, playerId: string, index = 0): void {
  drawUntil(room, () => completes(room, cardOf(room, playerId, index)));
}

describe("bingo: início e permissões", () => {
  it("começa na escolha do modo; só a TV e o VIP controlam o globo", () => {
    const room = setup();
    expect(room.state.phase).toBe("setup");
    play(room, bob, { type: "begin" });
    expect(room.state.phase).toBe("setup");
    play(room, vip, { type: "configure", stages: [{ mode: "full", prize: "bolo" }] });
    expect(room.state.settings.stages).toEqual([{ mode: "full", prize: "bolo" }]);
    host(room, { type: "begin" });
    expect(room.state.phase).toBe("playing");
    expect(room.events).toContainEqual({ type: "begin" });
    // Modo não muda depois de começar.
    host(room, { type: "configure", stages: [{ mode: "row", prize: "" }], autoIntervalS: 99 });
    expect(room.state.settings).toEqual({
      stages: [{ mode: "full", prize: "bolo" }],
      autoIntervalS: 20,
    });
  });

  it("cada jogador tem uma cartela diferente; o celular só vê a própria", () => {
    const room = setup();
    const a = pview(room, vip);
    const b = pview(room, bob);
    expect(a.cards).toHaveLength(1);
    expect(a.cards[0]?.id).not.toBe(b.cards[0]?.id);
    expect(JSON.stringify(a)).not.toContain(b.cards[0]?.id ?? "-");
    expect(a.controls).not.toBeNull();
    expect(b.controls).toBeNull();
    const spectator = game.getPlayerView(room, makePlayer("z"));
    expect(spectator.cards).toEqual([]);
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
    const cardId = cardOf(room, "a");
    play(room, vip, { type: "mark", cardId, n, on: true });
    expect(pview(room, vip).cards[0]?.marks).toContain(n);
    host(room, { type: "undo" });
    expect(room.state.globe.remaining).toContain(n);
    expect(pview(room, vip).cards[0]?.marks).not.toContain(n);
    expect(room.events).toContainEqual({ type: "undo", n });
  });
});

/** Sorteia até sair um número da cartela do jogador. */
function drawUntilOnCard(room: TestRoom<State>, playerId: string): void {
  const { cells } = cardFromId(cardOf(room, playerId));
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

  it("dois avisos seguidos somem cada um na sua hora", () => {
    const room = setup();
    host(room, { type: "begin" });
    host(room, { type: "draw" });
    play(room, bob, { type: "claim" });
    room.advance(2_000);
    play(room, vip, { type: "claim" });
    room.advance(CHECK_SHOW_MS - 2_000);
    expect(room.state.checks.map((c) => c.playerId)).toEqual(["a"]);
    room.advance(2_000);
    expect(room.state.checks).toHaveLength(0);
  });

  it("o aviso some mesmo se o temporizador disparar antes da hora", () => {
    const room = setup();
    const schedule = room.schedule.bind(room);
    room.schedule = (ms, callback) => schedule(ms > 1 ? ms - 0.5 : ms, callback);
    host(room, { type: "begin" });
    host(room, { type: "draw" });
    play(room, bob, { type: "claim" });
    room.advance(CHECK_SHOW_MS + 10);
    expect(room.state.checks).toHaveLength(0);
  });

  it("a TV e o VIP fecham o 'Ainda não'; um bingo válido continua na tela", () => {
    const room = setup(5);
    host(room, { type: "begin" });
    host(room, { type: "draw" });
    play(room, bob, { type: "claim" });
    play(room, bob, { type: "dismiss_checks" });
    expect(room.state.checks).toHaveLength(1);
    host(room, { type: "dismiss_checks" });
    expect(room.state.checks).toHaveLength(0);
    expect(pview(room, bob).canClaim).toBe(false);
    play(room, vip, { type: "claim" });
    play(room, vip, { type: "dismiss_checks" });
    expect(room.state.checks).toHaveLength(0);

    room.advance(FALSE_CLAIM_COOLDOWN_MS);
    drawUntilWin(room, "a");
    play(room, vip, { type: "claim" });
    host(room, { type: "dismiss_checks" });
    expect(room.state.checks.map((c) => c.result)).toEqual(["win"]);
    expect(parseInput({ type: "dismiss_checks" })).toEqual({ type: "dismiss_checks" });
  });

  it("bingo válido pausa o sorteio; continuar volta; encerrar vai ao placar", () => {
    const room = setup(5);
    host(room, { type: "begin" });
    drawUntilWin(room, "a");
    play(room, vip, { type: "claim" });
    expect(room.state.winners).toEqual([
      { cardId: cardOf(room, "a"), playerId: "a", ballCount: room.state.globe.drawn.length, stage: 0 },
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
    const typed = parseInput({ type: "check_card", cardId: cardOf(room, "a").toLowerCase() });
    expect(typed).not.toBeNull();
    if (typed) host(room, typed as ControlInput);
    expect(room.state.winners[0]?.playerId).toBe("a");
    // A mesma cartela não ganha duas vezes.
    host(room, { type: "check_card", cardId: cardOf(room, "a") });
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
    expect(parseInput({ type: "mark", cardId: "ABCDE", n: 76, on: true })).toBeNull();
    expect(parseInput({ type: "mark", cardId: "ABCDE", n: 3, on: "sim" })).toBeNull();
    expect(parseInput({ type: "auto" })).toBeNull();
    expect(parseInput({ type: "configure", stages: [{ mode: "xx", prize: "" }] })).toBeNull();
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

const TWO_STAGES = [
  { mode: "line" as const, prize: "bolo" },
  { mode: "full" as const, prize: "  café\u0007  " },
];

describe("bingo: prêmios em sequência", () => {
  it("configure valida, limpa o texto e só vale no setup", () => {
    const room = setup(5);
    host(room, { type: "configure", stages: TWO_STAGES });
    expect(room.state.settings.stages).toHaveLength(2);
    expect(room.state.settings.stages[1]?.prize).toBe("café");
    expect(parseInput({ type: "configure", stages: [] })).toBeNull();
    expect(
      parseInput({ type: "configure", stages: Array(4).fill({ mode: "line", prize: "" }) }),
    ).toBeNull();
    const long = parseInput({ type: "configure", stages: [{ mode: "x", prize: "a".repeat(100) }] });
    expect(long).not.toBeNull();
    expect(JSON.stringify(long)).toContain("a".repeat(40));
    expect(JSON.stringify(long)).not.toContain("a".repeat(41));
  });

  it("continuar fica no mesmo prêmio; avançar passa ao próximo e a cartela ganha de novo", () => {
    const room = setup(5);
    host(room, { type: "configure", stages: TWO_STAGES });
    host(room, { type: "begin" });
    drawUntilWin(room, "a");
    play(room, vip, { type: "claim" });
    expect(pview(room, vip).hasWon).toBe(true);
    expect(game.getHostView(room).controls.canAdvance).toBe(true);

    // Continuar não muda o prêmio, e a cartela já ganhou esse.
    host(room, { type: "resume" });
    expect(room.state.stage).toBe(0);
    host(room, { type: "check_card", cardId: cardOf(room, "a") });
    expect(room.state.checks.at(-1)?.result).toBe("already_won");
    room.advance(CHECK_SHOW_MS);

    // Sem bingo pendente não dá para avançar.
    host(room, { type: "resume", advance: true });
    expect(room.state.stage).toBe(0);

    // Bingo de outro (papel) volta a pausar; aí sim avança.
    drawUntil(room, () => completes(room, "ABCDE"));
    host(room, { type: "check_card", cardId: "ABCDE" });
    host(room, { type: "resume", advance: true });
    expect(room.state.stage).toBe(1);
    expect(room.events).toContainEqual({ type: "stage", stage: 1 });
    expect(room.state.checks).toHaveLength(0);
    const v = pview(room, vip);
    expect(v.stage).toBe(1);
    expect(v.hasWon).toBe(false);
    expect(v.cards[0]?.wonStages).toEqual([0]);

    drawUntilWin(room, "a");
    play(room, vip, { type: "claim" });
    expect(room.state.winners.filter((w) => w.cardId === cardOf(room, "a"))).toHaveLength(2);
    expect(pview(room, vip).cards[0]?.wonStages).toEqual([0, 1]);
    // Último prêmio: não há para onde avançar.
    expect(game.getHostView(room).controls.canAdvance).toBe(false);
    host(room, { type: "finish" });
    room.advance(FINAL_MS);
    expect(room.endedWith?.a).toBe(6);
  });

  it("colocação por prêmio e placar somando", () => {
    const random = seededRandom(1);
    const s = createInitialState(["a", "b", "c"], random);
    const win = (playerId: string | null, ballCount: number, stage: number) => ({
      cardId: `${playerId}${ballCount}${stage}`,
      playerId,
      ballCount,
      stage,
    });
    s.winners = [
      win("a", 20, 0),
      win("b", 20, 0),
      win("c", 25, 0),
      win(null, 22, 0),
      win("c", 60, 1),
      win("a", 61, 1),
      win("a", 62, 1),
    ];
    const places = s.winners.map((w) => placeOf(s, w));
    expect(places).toEqual([1, 1, 4, 3, 1, 2, 3]);
    // a: 1º (3) no prêmio 0 + melhor entre 2º e 3º (2) no prêmio 1; papel não pontua.
    expect(finalScores(s, ["a", "b", "c"])).toEqual({ a: 5, b: 3, c: 1 + 3 });
  });
});

describe("bingo: várias cartelas", () => {
  it("set_cards só no setup, com limites e IDs únicos", () => {
    const room = setup(3);
    const first = cardOf(room, "a");
    play(room, vip, { type: "set_cards", count: MAX_CARDS_PER_PLAYER });
    play(room, bob, { type: "set_cards", count: MAX_CARDS_PER_PLAYER });
    const all = Object.values(room.state.cards).flat();
    expect(all).toHaveLength(MAX_CARDS_PER_PLAYER * 2);
    expect(new Set(all).size).toBe(all.length);
    expect(cardOf(room, "a")).toBe(first);
    expect(pview(room, vip).canSetCards).toBe(true);
    expect(pview(room, vip).cards).toHaveLength(MAX_CARDS_PER_PLAYER);

    const keep = room.state.cards.a?.slice(0, 2);
    play(room, vip, { type: "set_cards", count: 2 });
    expect(room.state.cards.a).toEqual(keep);

    expect(parseInput({ type: "set_cards", count: 0 })).toBeNull();
    expect(parseInput({ type: "set_cards", count: MAX_CARDS_PER_PLAYER + 1 })).toBeNull();
    expect(parseInput({ type: "set_cards", count: 1.5 })).toBeNull();

    host(room, { type: "begin" });
    play(room, vip, { type: "set_cards", count: 4 });
    expect(room.state.cards.a).toHaveLength(2);
    expect(pview(room, vip).canSetCards).toBe(false);
  });

  it("marca só cartela e número do próprio jogador", () => {
    const room = setup(3);
    play(room, vip, { type: "set_cards", count: 2 });
    host(room, { type: "begin" });
    const [c1, c2] = room.state.cards.a ?? [];
    const n1 = cardFromId(c1 ?? "").cells[0] ?? 0;
    play(room, vip, { type: "mark", cardId: c1 ?? "", n: n1, on: true });
    expect(room.state.marks[c1 ?? ""]).toEqual([n1]);
    expect(room.state.marks[c2 ?? ""]).toBeUndefined();
    play(room, vip, { type: "mark", cardId: cardOf(room, "b"), n: 1, on: true });
    expect(room.state.marks[cardOf(room, "b")]).toBeUndefined();
    const notOnCard = allBalls().find((n) => !cardFromId(c1 ?? "").cells.includes(n)) ?? 0;
    play(room, vip, { type: "mark", cardId: c1 ?? "", n: notOnCard, on: true });
    expect(room.state.marks[c1 ?? ""]).toEqual([n1]);
  });

  it("claim com duas cartelas completas vira dois bingos", () => {
    const s = createInitialState(["a"], seededRandom(2));
    s.settings.stages = [{ mode: "full", prize: "" }];
    s.phase = "playing";
    s.cards.a = ["ABCDE", "FGHJK"];
    s.globe.drawn = allBalls().map((n) => ({ n, atMs: n }));
    s.globe.remaining = [];
    const events = applyPlayer(s, "a", { type: "claim" }, { now: 0, random: () => 0.5 });
    expect(events).toHaveLength(2);
    expect(s.winners.map((w) => w.cardId)).toEqual(["ABCDE", "FGHJK"]);
    expect(s.checks.filter((c) => c.result === "win")).toHaveLength(2);
    // Nenhuma cartela aberta: não dá para gritar de novo neste prêmio.
    expect(applyPlayer(s, "a", { type: "claim" }, { now: 0, random: () => 0.5 })).toEqual([]);
  });

  it("o celular conta o que falta só nas cartelas que ainda não ganharam o prêmio", () => {
    const s = createInitialState(["a"], seededRandom(3));
    s.settings.stages = [{ mode: "full", prize: "" }];
    s.phase = "playing";
    s.cards.a = ["ABCDE", "FGHJK"];
    // Saem só os números da primeira: ela completa e ganha; a segunda continua aberta.
    const first = cardFromId("ABCDE").cells.filter((n) => n !== 0);
    s.globe.drawn = first.map((n, i) => ({ n, atMs: i }));
    s.globe.remaining = allBalls().filter((n) => !first.includes(n));
    applyPlayer(s, "a", { type: "claim" }, { now: 0, random: () => 0.5 });
    expect(s.winners.map((w) => w.cardId)).toEqual(["ABCDE"]);
    const open = missingFor(s, "FGHJK");
    expect(open).toBeGreaterThan(0);
    const view = buildPlayerView(s, { id: "a", isVip: false }, true, 0);
    expect(view.missing).toBe(open); // antes: 0, por causa da cartela que já ganhou
    expect(view.hasWon).toBe(true);
    expect(view.canClaim).toBe(true);
  });

  it("bingo falso mostra a cartela mais perto", () => {
    const room = setup(9);
    play(room, vip, { type: "set_cards", count: 3 });
    host(room, { type: "begin" });
    drawUntil(room, () => (bestMissing(room.state, "a") ?? 9) <= 2);
    play(room, vip, { type: "claim" });
    const check = room.state.checks.at(-1);
    const best = Math.min(...(room.state.cards.a ?? []).map((id) => missingFor(room.state, id)));
    expect(check?.result).toBe("not_yet");
    expect(check?.missing).toBe(best);
    expect(check?.stage).toBe(0);
  });
});

describe("bingo: cartelas de papel", () => {
  it("registra, ignora repetidos, respeita o limite e limpa", () => {
    const room = setup(4);
    host(room, { type: "register_paper", cardIds: ["abcde", "ABCDE", "FGHJK"] });
    expect(room.state.paper).toEqual(["ABCDE", "FGHJK"]);
    expect(game.getHostView(room).paperCount).toBe(2);
    play(room, bob, { type: "clear_paper" });
    expect(room.state.paper).toHaveLength(2);
    expect(parseInput({ type: "register_paper", cardIds: ["12"] })).toBeNull();
    expect(parseInput({ type: "register_paper", cardIds: "ABCDE" })).toBeNull();

    const many = seededRandom(11);
    const ids = new Set<string>();
    while (ids.size < MAX_PAPER_CARDS + 10) {
      let id = "";
      for (let i = 0; i < 5; i++) id += "ABCDEFGHJK"[Math.floor(many() * 10)];
      ids.add(id);
    }
    host(room, { type: "register_paper", cardIds: [...ids] });
    expect(room.state.paper).toHaveLength(MAX_PAPER_CARDS);

    host(room, { type: "clear_paper" });
    expect(room.state.paper).toEqual([]);
  });

  it("paperNear e paperReady acompanham o sorteio", () => {
    const room = setup(6);
    host(room, { type: "register_paper", cardIds: ["ABCDE"] });
    host(room, { type: "begin" });
    drawUntil(room, () => missingFor(room.state, "ABCDE") === 1);
    expect(game.getHostView(room).paperNear).toEqual(["ABCDE"]);
    drawUntil(room, () => completes(room, "ABCDE"));
    expect(game.getHostView(room).paperReady).toEqual(["ABCDE"]);
    host(room, { type: "check_card", cardId: "ABCDE" });
    expect(room.state.winners[0]).toMatchObject({ cardId: "ABCDE", playerId: null, stage: 0 });
    expect(game.getHostView(room).paperReady).toEqual([]);
    // Papel não pontua.
    host(room, { type: "finish" });
    room.advance(FINAL_MS);
    expect(room.endedWith).toEqual({ a: 0, b: 0 });
  });
});

describe("bingo: estatísticas e nova partida", () => {
  it("conta 'por uma!', bingos falsos, letras e esperas", () => {
    const room = setup(8);
    host(room, { type: "begin" });
    expect(game.getHostView(room).stats).toBeNull();
    drawUntil(room, () => bestMissing(room.state, "b") === 0);
    expect(room.state.stats.nearCounts.b).toBeGreaterThanOrEqual(1);
    play(room, vip, { type: "claim" });
    room.advance(1_000);
    host(room, { type: "finish" });
    const stats = game.getHostView(room).stats;
    expect(stats).not.toBeNull();
    expect(stats?.ballsDrawn).toBe(room.state.globe.drawn.length);
    expect(Object.values(stats?.letterCounts ?? {}).reduce((x, y) => x + y, 0)).toBe(
      stats?.ballsDrawn,
    );
    expect(stats?.nearCounts.find((n) => n.playerId === "b")?.count).toBeGreaterThanOrEqual(1);
    expect(stats?.durationMs).toBe(room.now() - room.state.startedAt);
    expect(stats?.longestWait?.waitMs).toBeGreaterThanOrEqual(MIN_DRAW_GAP_MS);
    expect(stats?.firstWinBall).toBeNull();
    expect(stats?.falseClaims.length).toBe(room.state.stats.falseClaims.a ? 1 : 0);
  });

  it("falsos e primeiro bingo aparecem", () => {
    const room = setup(5);
    host(room, { type: "begin" });
    host(room, { type: "draw" });
    play(room, bob, { type: "claim" });
    drawUntilWin(room, "a");
    play(room, vip, { type: "claim" });
    host(room, { type: "finish" });
    const stats = game.getHostView(room).stats;
    expect(stats?.falseClaims).toEqual([{ playerId: "b", count: 1 }]);
    expect(stats?.firstWinBall).toBe(room.state.globe.drawn.length);
  });

  it("nova partida zera tudo menos cartelas, configuração e papel", () => {
    const room = setup(5);
    host(room, { type: "configure", stages: TWO_STAGES });
    play(room, vip, { type: "set_cards", count: 2 });
    host(room, { type: "register_paper", cardIds: ["ABCDE"] });
    const cards = structuredClone(room.state.cards);
    host(room, { type: "begin" });
    drawUntilWin(room, "a");
    play(room, vip, { type: "claim" });
    host(room, { type: "resume", advance: true });
    play(room, bob, { type: "claim" });
    host(room, { type: "reset" });
    expect(room.state.phase).toBe("setup");
    expect(room.state.stage).toBe(0);
    expect(room.state.winners).toEqual([]);
    expect(room.state.stats).toEqual({
      nearCounts: {},
      nearNow: {},
      falseClaims: {},
      finishedAt: null,
    });
    expect(room.state.cards).toEqual(cards);
    expect(room.state.paper).toEqual(["ABCDE"]);
    expect(room.state.settings.stages).toHaveLength(2);
  });
});
