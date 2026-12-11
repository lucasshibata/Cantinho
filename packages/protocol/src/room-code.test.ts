import { describe, expect, it } from "vitest";
import { ROOM_CODE_ALPHABET } from "./constants";
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "./room-code";

describe("room codes", () => {
  it("alphabet excludes ambiguous letters", () => {
    for (const ambiguous of ["I", "O", "L"]) {
      expect(ROOM_CODE_ALPHABET).not.toContain(ambiguous);
    }
  });

  it("generates valid 6-letter codes", () => {
    for (let i = 0; i < 500; i++) {
      expect(isValidRoomCode(generateRoomCode())).toBe(true);
    }
  });

  it("uses the edges of the alphabet", () => {
    expect(generateRoomCode(() => 0)).toBe("AAAAAA");
    expect(generateRoomCode(() => 0.9999)).toBe("ZZZZZZ");
  });

  it("validates and normalizes", () => {
    expect(isValidRoomCode("KXQFMA")).toBe(true);
    expect(isValidRoomCode("KXQ")).toBe(false);
    expect(isValidRoomCode("KXQFMI")).toBe(false);
    expect(isValidRoomCode("kxqfma")).toBe(false);
    expect(normalizeRoomCode(" kx qf ma ")).toBe("KXQFMA");
  });
});
