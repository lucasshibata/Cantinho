import { describe, expect, it } from "vitest";
import {
  DESTINATION,
  DISHES,
  ENCOUNTERS,
  INNS,
  MEAL_POINTS,
  PATH,
  TRAVELERS,
  WALK_MAX_MS,
  WALK_STEP_MS,
} from "./config";
import { moveOptions } from "./queries";
import { goTo, lastRejection, lobby, pass, seat, send, start, type Match } from "./test-helpers";
import { souvenirValue } from "./stops";

const INN = INNS[0] as number;
const spaceOf = (kind: string, double = false) =>
  PATH.findIndex((s) => s.kind === kind && s.double === double);
const option = (room: Match, id: string, position: number) =>
  moveOptions(room.state, id).find((o) => o.position === position);
const answerMeal = (room: Match, id: string, dishId: string | null = null) => {
  send(room, id, { type: "eat", dishId });
  pass(room);
};

describe("escolha do viajante", () => {
  it("oferece viajantes diferentes para toda a mesa e dá as moedas iniciais", () => {
    const room = lobby(5);
    const offers = room.state.seats.flatMap((s) => s.offers);
    expect(new Set(offers).size).toBe(offers.length);
    send(room, "a", { type: "pick", travelerId: offers[2] });
    expect(lastRejection(room)).toMatchObject({ playerId: "a" });
    for (const s of room.state.seats) send(room, s.playerId, { type: "pick", travelerId: s.offers[1] });
    expect(room.state.phase).toBe("move");
    for (const s of room.state.seats) {
      expect(s.coins).toBe(TRAVELERS.find((t) => t.id === s.travelerId)?.coins);
    }
    expect(room.state.seats.map((s) => s.slot).sort()).toEqual([0, 1, 2, 3, 4]);
    expect(room.events).toContainEqual({ type: "journey_start" });
  });
});

describe("ordem dos turnos", () => {
  it("começa quem está no último lugar da vila", () => {
    const room = start(3);
    expect(seat(room, room.state.turnId ?? "").slot).toBe(2);
  });

  it("quem continua atrás joga de novo", () => {
    const room = start(2);
    const first = room.state.turnId as string;
    const other = first === "a" ? "b" : "a";
    send(room, first, { type: "move", position: spaceOf("rice", true) });
    expect(room.state.walk).toMatchObject({ from: 0, ms: spaceOf("rice", true) * WALK_STEP_MS });
    room.advance(WALK_MAX_MS);
    pass(room);
    expect(room.state.turnId).toBe(other);
    goTo(room, other, 1);
    send(room, other, { type: "buy", itemIds: [] });
    pass(room);
    expect(room.state.turnId).toBe(other);
  });

  it("o segundo lugar fica atrás, e só existe com 4 ou 5 jogadores", () => {
    const double = spaceOf("rice", true);
    const small = start(3);
    goTo(small, "a", double);
    expect(option(small, "b", double)?.blocked).toBe("full");

    const big = start(4);
    goTo(big, "a", double);
    expect(option(big, "b", double)).toMatchObject({ blocked: null, slot: 1 });
    goTo(big, "b", double);
    expect(option(big, "c", double)?.blocked).toBe("full");
    seat(big, "c").position = double + 1;
    seat(big, "d").position = double + 1;
    pass(big);
    // Sharing a stop: who arrived first leaves first.
    expect(big.state.turnId).toBe("a");
    // The one ahead leaves: the newcomer still goes behind.
    seat(big, "a").position = double + 1;
    expect(option(big, "c", double)).toBeUndefined();
    seat(big, "c").position = 0;
    expect(option(big, "c", double)).toMatchObject({ blocked: null, slot: 2 });
  });

  it("não dá para passar da hospedaria", () => {
    const room = start(2);
    const moves = moveOptions(room.state, "a");
    expect(moves.at(-1)?.position).toBe(INN);
    send(room, room.state.turnId as string, { type: "move", position: INN + 1 });
    expect(lastRejection(room)).toBeDefined();
  });

  it("na hospedaria, o último a chegar sai primeiro e ninguém sai antes de todos chegarem", () => {
    const room = start(3);
    goTo(room, "a", INN);
    answerMeal(room, "a");
    expect(room.state.turnId).not.toBe("a");
    goTo(room, "b", INN);
    answerMeal(room, "b");
    expect(room.state.turnId).toBe("c");
    goTo(room, "c", INN);
    answerMeal(room, "c");
    expect(room.state.seats.map((s) => s.slot)).toEqual([0, 1, 2]);
    expect(room.state.turnId).toBe("c");
    goTo(room, "c", INN + 1);
  });
});

describe("paradas sem moedas", () => {
  it("fecha mercado e santuário; a habilidade de mercado abre o mercado", () => {
    const room = start(2, ["collector", "merchant"]);
    seat(room, "a").coins = 0;
    seat(room, "b").coins = 0;
    expect(option(room, "a", spaceOf("market"))?.blocked).toBe("no_coins");
    expect(option(room, "a", spaceOf("temple", true))?.blocked).toBe("no_coins");
    expect(option(room, "b", spaceOf("market"))?.blocked).toBeNull();
    goTo(room, "b", spaceOf("market"));
    expect(room.state.outcome).toMatchObject({ coins: 1, ability: true });
  });

  it("recusa compra cara e repetida", () => {
    const room = start(2);
    seat(room, "a").coins = 1;
    room.state.souvenirDeck = ["blue-plate", "dango", "mochi"];
    goTo(room, "a", 1);
    send(room, "a", { type: "buy", itemIds: ["blue-plate"] });
    send(room, "a", { type: "buy", itemIds: ["dango", "mochi"] });
    send(room, "a", { type: "buy", itemIds: ["yokan"] });
    expect(room.state.phase).toBe("decide");
    send(room, "a", { type: "buy", itemIds: ["dango"] });
    expect(seat(room, "a")).toMatchObject({ coins: 0, points: 2, itemIds: ["dango"] });
    expect(room.state.souvenirDiscard).toEqual(["blue-plate", "mochi"]);
    expect(room.state.outcome).toMatchObject({ coins: -1, points: 2 });
  });

  it("a oferenda respeita as moedas", () => {
    const room = start(2);
    seat(room, "a").coins = 2;
    goTo(room, "a", spaceOf("temple", true));
    expect(room.state.decision).toEqual({ kind: "temple", max: 2 });
    send(room, "a", { type: "offer", coins: 3 });
    send(room, "a", { type: "offer", coins: 2 });
    expect(seat(room, "a")).toMatchObject({ coins: 0, offered: 2, points: 2 });
  });
});

describe("coleções", () => {
  it("cada lembrança entra no primeiro conjunto sem a categoria", () => {
    expect(souvenirValue([], "dango")).toBe(1);
    expect(souvenirValue(["dango"], "tea-bowl")).toBe(3);
    expect(souvenirValue(["dango", "tea-bowl"], "fox-charm")).toBe(5);
    expect(souvenirValue(["dango", "tea-bowl", "fox-charm"], "noren")).toBe(7);
    expect(souvenirValue(["dango", "tea-bowl"], "mochi")).toBe(1);
    expect(souvenirValue(["dango", "tea-bowl", "mochi"], "wind-bell")).toBe(3);
  });

  it("o baralho embaralha o descarte quando acaba e aceita menos de 3 cartas", () => {
    const room = start(2);
    room.state.souvenirDeck = ["dango"];
    room.state.souvenirDiscard = ["mochi"];
    goTo(room, "a", 1);
    expect(room.state.decision).toEqual({ kind: "market", itemIds: ["dango", "mochi"] });
    send(room, "a", { type: "buy", itemIds: ["dango", "mochi"] });
    pass(room);
    room.state.souvenirDeck = [];
    goTo(room, "b", spaceOf("market", true));
    expect(room.state.phase).toBe("show");
  });

  it("o baralho de encontros nunca acaba", () => {
    const room = start(2);
    const encounter = spaceOf("encounter", true);
    const total = ENCOUNTERS.reduce((sum, e) => sum + e.copies, 0);
    for (let i = 0; i < total + 3; i++) {
      seat(room, "a").position = 0;
      goTo(room, "a", encounter);
      expect(room.state.outcome?.encounterId).toBeTruthy();
    }
    expect(seat(room, "a").encounters).toBe(total + 3);
  });

  it("pintura completa não dá mais nada; o encontro dá pontos no lugar", () => {
    const room = start(2);
    seat(room, "a").parts.bamboo = 2;
    goTo(room, "a", spaceOf("bamboo"));
    expect(room.state.outcome).toMatchObject({ points: 3, firstToFinish: true, part: { view: "bamboo", part: 3 } });
    expect(room.state.firstToFinish.bamboo).toBe("a");
    goTo(room, "a", spaceOf("bamboo", true));
    expect(room.state.outcome).toMatchObject({ points: 0, part: null });
    room.state.encounterDeck = ["bamboo-cutter"];
    seat(room, "a").position = INN;
    goTo(room, "a", PATH.findIndex((s, i) => i > INN && s.kind === "encounter"));
    expect(room.state.outcome).toMatchObject({ points: 3, part: null });
  });
});

describe("hospedarias", () => {
  it("cardápio pelo número de jogadores, sem repetir prato na viagem", () => {
    const room = start(3);
    goTo(room, "a", INN);
    const menu = room.state.menus[INN] as string[];
    expect(menu).toHaveLength(4);
    const dish = menu[0] as string;
    const cost = DISHES.find((d) => d.id === dish)?.cost as number;
    const coins = seat(room, "a").coins;
    send(room, "a", { type: "eat", dishId: dish });
    expect(seat(room, "a")).toMatchObject({ coins: coins - cost, mealSpent: cost, points: MEAL_POINTS });
    expect(room.state.menus[INN]).not.toContain(dish);
    pass(room);
    // The next inn prefers new dishes; a repeated one is blocked.
    goTo(room, "a", INNS[1] as number);
    expect(room.state.menus[INNS[1] as number]?.some((id) => menu.includes(id))).toBe(false);
    room.state.decision = { kind: "meal", dishes: [{ dishId: dish, cost, blocked: "eaten" }] };
    send(room, "a", { type: "eat", dishId: dish });
    expect(lastRejection(room)).toMatchObject({ message: "Você já comeu esse prato na viagem." });
  });

  it("marca o que já comeu e o que não dá para pagar", () => {
    const room = start(2);
    seat(room, "a").coins = 1;
    room.state.usedDishIds = DISHES.map((d) => d.id).filter((id) => !["sushi", "tofu", "soba"].includes(id));
    seat(room, "a").dishIds = ["tofu"];
    goTo(room, "a", INN);
    expect(room.state.decision).toMatchObject({
      dishes: expect.arrayContaining([
        { dishId: "tofu", cost: 1, blocked: "eaten" },
        { dishId: "sushi", cost: 3, blocked: "no_coins" },
      ]),
    });
  });
});

describe("habilidades", () => {
  const stop = (traveler: string, position: number, before?: (room: Match) => void) => {
    const room = start(2, [traveler]);
    before?.(room);
    goTo(room, "a", position);
    return room;
  };

  it("lavrador, curandeira, pintor", () => {
    expect(stop("farmer", spaceOf("rice", true)).state.outcome).toMatchObject({ coins: 4, ability: true });
    const spring = stop("bather", spaceOf("spring")).state.outcome;
    expect([3, 4]).toContain(spring?.points);
    expect(stop("painter", spaceOf("sea")).state.outcome).toMatchObject({ points: 2, ability: true });
  });

  it("monge conta uma moeda a mais", () => {
    const room = stop("monk", spaceOf("temple", true));
    send(room, "a", { type: "offer", coins: 2 });
    expect(room.state.outcome).toMatchObject({ coins: -2, offered: 3, points: 3, ability: true });
  });

  it("contador de histórias ganha moeda no encontro", () => {
    const room = stop("storyteller", spaceOf("encounter", true), (r) => (r.state.encounterDeck = ["old-swordsman"]));
    expect(room.state.outcome).toMatchObject({ coins: 1, points: 3, ability: true });
  });

  it("colecionador ganha ponto só pelo que compra", () => {
    const room = stop("collector", 1, (r) => (r.state.souvenirDeck = ["dango", "mochi", "yokan"]));
    send(room, "a", { type: "buy", itemIds: ["dango"] });
    expect(room.state.outcome).toMatchObject({ points: 2, ability: true });
    const gift = stop("collector", spaceOf("encounter", true), (r) => {
      r.state.encounterDeck = ["toy-maker"];
      r.state.souvenirDeck = ["dango"];
    });
    expect(gift.state.outcome).toMatchObject({ points: 1, itemIds: ["dango"], ability: false });
  });

  it("cozinheira e provadora", () => {
    for (const traveler of ["cook", "gourmet"]) {
      const room = stop(traveler, INN, (r) => (r.state.usedDishIds = DISHES.slice(3).map((d) => d.id)));
      const coins = seat(room, "a").coins;
      send(room, "a", { type: "eat", dishId: "onigiri" });
      expect(room.state.outcome?.ability).toBe(true);
      expect(seat(room, "a").points).toBe(traveler === "cook" ? MEAL_POINTS + 1 : MEAL_POINTS);
      expect(seat(room, "a").coins).toBe(coins - (traveler === "gourmet" ? 0 : 1));
    }
  });

  it("mensageiro ganha moedas só ao chegar primeiro, antes de comer", () => {
    const room = start(2, ["messenger", "messenger"]);
    seat(room, "a").coins = 0;
    goTo(room, "a", INN);
    expect(room.state.outcome?.coins).toBe(2);
    expect(room.state.decision).toMatchObject({ kind: "meal" });
    answerMeal(room, "a");
    goTo(room, "b", INN);
    expect(room.state.outcome?.coins).toBe(0);
  });

  it("no destino a viagem acaba para quem chegou", () => {
    const room = start(2);
    seat(room, "a").position = DESTINATION - 1;
    seat(room, "b").position = DESTINATION - 2;
    goTo(room, "a", DESTINATION);
    answerMeal(room, "a");
    expect(room.state.turnId).toBe("b");
    goTo(room, "b", DESTINATION);
    answerMeal(room, "b");
    expect(room.state.phase).toBe("awards");
  });
});
