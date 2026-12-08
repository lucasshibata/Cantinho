import { describe, expect, it } from "vitest";
import { describeJoinError, toErrorCode } from "./errors";

describe("join error mapping", () => {
  it("maps protocol codes sent as messages", () => {
    expect(toErrorCode(new Error("name_taken"))).toBe("name_taken");
    expect(describeJoinError(new Error("room_full"))).toBe("A sala está cheia.");
  });
  it("maps unknown rooms", () => {
    expect(toErrorCode({ code: 4212, message: "x" })).toBe("room_not_found");
    expect(toErrorCode(new Error('provided roomId "ABCD" not found'))).toBe("room_not_found");
  });
  it("detects network failures", () => {
    expect(describeJoinError(new TypeError("Failed to fetch"))).toMatch(/servidor/);
  });
  it("falls back to a generic message", () => {
    expect(describeJoinError("boom")).toMatch(/Algo deu errado/);
  });
});
