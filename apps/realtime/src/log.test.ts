import { describe, expect, it } from "vitest";
import { formatRoomLog } from "./log";

describe("formatRoomLog", () => {
  it("writes room, event and key=value pairs in order", () => {
    expect(formatRoomLog("KXQFMA", "drop", { player: "p-1", held: true })).toBe(
      "[room KXQFMA] drop player=p-1 held=true",
    );
  });
  it("skips null and undefined fields", () => {
    expect(formatRoomLog("KXQFMA", "dispose", { a: null, b: undefined, n: 0 })).toBe(
      "[room KXQFMA] dispose n=0",
    );
  });
  it("works without fields", () => {
    expect(formatRoomLog("KXQFMA", "host_drop")).toBe("[room KXQFMA] host_drop");
  });
});
