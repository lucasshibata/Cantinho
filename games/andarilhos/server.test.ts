import { describe, expect, it } from "vitest";
import {
  AUTO_PLAY_AFTER_MS,
  AWARDS,
  AWARD_REVEAL_MS,
  AWARD_SUSPENSE_MS,
  DESTINATION,
  FINAL_MS,
  INNS,
  WALK_MAX_MS,
} from "./config";
import game from "./server";
import { goTo, lastRejection, leave, lobby, pass, seat, send, setConnected, start, type Match } from "./test-helpers";

const view = (room: Match, id = "a") => {
  const player = room.getPlayer(id);
  if (!player) throw new Error("no player");
  return game.getPlayerView(room, player);
};
const host = (room: Match) => game.getHostView(room);

/** Everybody at the destination and the last stop read. */
function finish(room: Match): void {
  for (const s of room.state.seats.slice(1)) s.position = DESTINATION;
  seat(room, "a").position = DESTINATION - 1;
  goTo(room, "a", DESTINATION);
  send(room, "a", { type: "eat", dishId: null });
  pass(room);
}

describe("validação", () => {
  it("rejeita formatos errados", () => {
    const bad = [
      null,
      "move",
      { type: "move", position: 1.5 },
      { type: "move", position: "1" },
      { type: "buy", itemIds: ["a", "a"] },
      { type: "buy", itemIds: ["a", "b", "c", "d"] },
      { type: "buy", itemIds: [1] },
      { type: "offer" },
      { type: "eat" },
      { type: "pick", travelerId: "" },
      { type: "x" },
    ];
    for (const raw of bad) expect(game.parseInput(raw)).toBeNull();
    expect(game.parseInput({ type: "eat", dishId: null })).toEqual({ type: "eat", dishId: null });
  });

  it("recusa fora da vez e fora da fase", () => {
    const room = start(2);
    const turn = room.state.turnId as string;
    const other = turn === "a" ? "b" : "a";
    send(room, other, { type: "move", position: 2 });
    expect(lastRejection(room)).toMatchObject({ playerId: other });
    send(room, turn, { type: "offer", coins: 1 });
    send(room, turn, { type: "pick", travelerId: "monk" });
    expect(room.state.phase).toBe("move");
  });
});

describe("visões", () => {
  it("os viajantes oferecidos são secretos", () => {
    const room = lobby(2);
    expect(view(room).offers).toHaveLength(2);
    expect(JSON.stringify(host(room))).not.toContain("offers");
    send(room, "a", { type: "pick", travelerId: view(room).offers[0] });
    expect(view(room).offers).toEqual([]);
  });

  it("os caminhos vão só para quem é a vez", () => {
    const room = start(2);
    const turn = room.state.turnId as string;
    expect(view(room, turn).moves.length).toBe(INNS[0]);
    expect(view(room, turn === "a" ? "b" : "a").moves).toEqual([]);
    goTo(room, turn, 1);
    expect(view(room, turn)).toMatchObject({ canDecide: true, moves: [], outcome: null });
  });

  it("o suspense não vaza vencedores nem pontos", () => {
    const room = start(3);
    seat(room, "b").springs = 2;
    finish(room);
    const points = () => host(room).seats.map((s) => [s.points, s.awards]);
    const before = points();
    expect(host(room).award).toMatchObject({ index: 0, id: "meals", winners: null, values: null });
    room.advance(AWARD_SUSPENSE_MS);
    room.advance(AWARD_REVEAL_MS);
    expect(host(room).award).toMatchObject({ id: "springs", winners: null, values: null });
    expect(points()).toEqual(before);
    room.advance(AWARD_SUSPENSE_MS);
    expect(host(room).award?.winners).toEqual([{ playerId: "b", points: 3 }]);
    expect(seat(room, "b").awards).toBe(1);
  });

  it("depois dos prêmios vem o final e o placar", () => {
    const room = start(2);
    finish(room);
    room.advance(AWARDS.length * (AWARD_SUSPENSE_MS + AWARD_REVEAL_MS));
    expect(host(room).phase).toBe("final");
    expect(host(room).seats.every((s) => s.place !== null)).toBe(true);
    expect(room.announcedEndMs).toBe(FINAL_MS);
    room.advance(FINAL_MS);
    expect(Object.values(room.endedWith ?? {}).every((n) => n > 0)).toBe(true);
    expect(room.events.filter((e) => (e as { type: string }).type === "award")).toHaveLength(AWARDS.length * 2);
  });
});

describe("jogar por quem falta", () => {
  it("na escolha: na hora só os desconectados; depois do prazo, todos", () => {
    const room = lobby(3);
    send(room, "a", { type: "auto_play" });
    expect(lastRejection(room)).toMatchObject({ playerId: "a" });
    setConnected(room, "b", false);
    expect(host(room)).toMatchObject({ absentId: "b", leaderId: "a", canAutoPlay: true });
    send(room, "c", { type: "auto_play" });
    expect(seat(room, "b").travelerId).toBeNull();
    send(room, "a", { type: "auto_play" });
    expect(room.state.seats.map((s) => s.travelerId !== null)).toEqual([false, true, false]);
    room.advance(AUTO_PLAY_AFTER_MS);
    send(room, "a", { type: "auto_play" });
    expect(room.state.phase).toBe("move");
  });

  it("no turno e na decisão, só depois do prazo (o líder também)", () => {
    const room = start(2);
    const turn = room.state.turnId as string;
    send(room, "a", { type: "auto_play" });
    expect(room.state.phase).toBe("move");
    const syncs = room.syncCount;
    room.advance(AUTO_PLAY_AFTER_MS);
    expect(syncs).toBeLessThanOrEqual(room.syncCount);
    expect(host(room).canAutoPlay).toBe(true);
    send(room, "a", { type: "auto_play" });
    expect(room.state.phase).toBe("walk");
    expect(seat(room, turn).position).toBeGreaterThan(0);
  });

  it("sem o VIP, o líder é o primeiro conectado", () => {
    const room = start(3);
    setConnected(room, "a", false);
    expect(view(room, "b")).toMatchObject({ leaderId: "b", isLeader: true });
  });
});

describe("quedas e saídas", () => {
  it("quem cai mantém o lugar e volta", () => {
    const room = start(2);
    const turn = room.state.turnId as string;
    setConnected(room, turn, false);
    expect(seat(room, turn).removed).toBe(false);
    expect(host(room).absentId).toBe(turn);
    setConnected(room, turn, true);
    send(room, turn, { type: "move", position: 2 });
    expect(room.state.phase).toBe("walk");
  });

  it("sair na escolha começa a viagem se os outros já escolheram", () => {
    const room = lobby(3);
    for (const id of ["a", "b"]) send(room, id, { type: "pick", travelerId: view(room, id).offers[0] });
    leave(room, "c");
    expect(room.state.phase).toBe("move");
    expect(room.state.turnId).not.toBe("c");
  });

  it.each(["move", "walk", "decide", "show"] as const)("sair na própria vez em %s passa a vez", (phase) => {
    const room = start(3);
    room.state.turnId = "b";
    if (phase !== "move") {
      send(room, "b", { type: "move", position: 1 });
      if (phase !== "walk") room.advance(WALK_MAX_MS);
      if (phase === "show") send(room, "b", { type: "buy", itemIds: [] });
    }
    expect(room.state.phase).toBe(phase);
    const cards = room.state.souvenirDiscard.length;
    leave(room, "b");
    expect(room.state.phase).toBe("move");
    expect(room.state.turnId).not.toBe("b");
    if (phase === "decide") expect(room.state.souvenirDiscard.length).toBe(cards + 3);
    pass(room);
    expect(room.state.phase).toBe("move");
  });

  it("sobrando um, vêm os prêmios; sair neles ou no final não trava", () => {
    const room = start(2);
    // A second human keeps the match alive.
    leave(room, "b");
    expect(room.state.phase).toBe("awards");
    room.advance(AWARDS.length * (AWARD_SUSPENSE_MS + AWARD_REVEAL_MS) + FINAL_MS);
    expect(Object.keys(room.endedWith ?? {})).toEqual(["a"]);
  });

  it("sair durante os prêmios tira a pessoa dos seguintes", () => {
    const room = start(3);
    seat(room, "b").encounters = 5;
    finish(room);
    leave(room, "b");
    room.advance(AWARDS.length * (AWARD_SUSPENSE_MS + AWARD_REVEAL_MS) + FINAL_MS);
    expect(Object.keys(room.endedWith ?? {})).toEqual(["a", "c"]);
    expect(seat(room, "b").points).toBe(0);
  });

  it("sem humanos, a partida acaba na hora", () => {
    const room = start(2);
    leave(room, "a");
    leave(room, "b");
    expect(room.endedWith).not.toBeNull();
  });
});
