import { describe, expect, it } from "vitest";
import { defineGame } from "./game";
import { createTestRoom, makePlayer } from "./testing";

const counter = defineGame<{ count: number }, "inc", number, number>({
  id: "counter",
  name: "Contador",
  description: "Teste",
  minPlayers: 1,
  maxPlayers: 4,
  createState: () => ({ count: 0 }),
  parseInput: (input) => (input === "inc" ? "inc" : null),
  onStart(room) {
    room.schedule(1000, () => room.endGame({ a: room.state.count }));
  },
  onPlayerJoin() {},
  onPlayerLeave() {},
  onInput(room) {
    room.state.count++;
  },
  getHostView: (room) => room.state.count,
  getPlayerView: (room) => room.state.count,
});

describe("createTestRoom", () => {
  it("runs scheduled callbacks when the clock advances", () => {
    const room = createTestRoom(counter, [makePlayer("a")]);
    counter.onStart(room);
    counter.onInput(room, makePlayer("a"), "inc");
    room.advance(999);
    expect(room.endedWith).toBeNull();
    room.advance(1);
    expect(room.endedWith).toEqual({ a: 1 });
    expect(room.now()).toBe(1000);
  });

  it("cancels scheduled callbacks", () => {
    const room = createTestRoom(counter, [makePlayer("a")]);
    let ran = false;
    const cancel = room.schedule(10, () => (ran = true));
    cancel();
    room.advance(20);
    expect(ran).toBe(false);
  });
});
