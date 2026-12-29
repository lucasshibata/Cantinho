import { createTestRoom, makeBot, makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { FINAL_MS, ORDER_MS } from "./constants";
import magnatas from "./server";
import type { Input } from "./types";

const vip = () => makePlayer("a", { isVip: true });

function started() {
  const players = [vip(), makePlayer("b")];
  const room = createTestRoom(magnatas, players);
  magnatas.onStart(room);
  const send = (id: string, input: Input) =>
    magnatas.onInput(room, room.getPlayer(id) ?? vip(), input);
  return { room, send, players };
}

describe("servidor", () => {
  it("espera o VIP começar e responde só a quem foi recusado", () => {
    const { room, send } = started();
    expect(room.state.phase).toBe("setup");
    send("b", { type: "start" });
    expect(room.events).toMatchObject([{ type: "rejected", playerId: "b" }]);
    send("a", { type: "start" });
    room.advance(ORDER_MS);
    expect(room.state.phase).toBe("roll");
    room.advance(45_000);
    expect(room.state.rollSeq).toBe(1);
  });

  it("desconectar encurta o relógio e voltar restaura", () => {
    const { room, send, players } = started();
    send("a", { type: "start" });
    room.advance(ORDER_MS);
    const actor = room.state.actorId ?? "a";
    const player = players.find((p) => p.id === actor) ?? vip();
    magnatas.onPlayerLeave(room, { ...player, connected: false }, "disconnected");
    room.setPlayers(players.map((p) => (p.id === actor ? { ...p, connected: false } : p)));
    room.advance(5_000);
    room.setPlayers(players);
    magnatas.onPlayerJoin(room, player);
    room.advance(20_000);
    expect(room.state.rollSeq).toBe(0);
    room.setPlayers(players.map((p) => (p.id === actor ? { ...p, connected: false } : p)));
    magnatas.onPlayerLeave(room, { ...player, connected: false }, "disconnected");
    room.advance(10_000);
    expect(room.state.rollSeq).toBe(1);
  });

  it("todas as pessoas saindo da sala encerra, com a tela final e os pontos", () => {
    const players = [vip(), makeBot("bot1"), makeBot("bot2")];
    const room = createTestRoom(magnatas, players);
    magnatas.onStart(room);
    magnatas.onInput(room, vip(), { type: "start" });
    room.setPlayers(players.slice(1));
    magnatas.onPlayerLeave(room, vip(), "left");
    expect(room.state.phase).toBe("final");
    expect(room.announcedEndMs).toBe(FINAL_MS);
    room.advance(FINAL_MS);
    expect(room.endedWith).toMatchObject({ a: 0 });
    expect(room.endedWith?.bot1).toBeGreaterThan(0);
  });

  it("só com bots começa sozinho; a mesa solo tem 4", () => {
    const room = createTestRoom(magnatas, [makeBot("x"), makeBot("y")]);
    magnatas.onStart(room);
    expect(room.state.phase).toBe("order");
    expect(magnatas).toMatchObject({ minPlayers: 2, maxPlayers: 8, soloPlayers: 4 });
  });
});
