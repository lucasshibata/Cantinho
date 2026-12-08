import { describe, expect, it } from "vitest";
import { ROOM_CODE_ALPHABET } from "./constants";
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "./room-code";

describe("room codes", () => {
  it("alphabet excludes ambiguous letters", () => {
    for (const ambiguous of ["I", "O", "L"]) {
      expect(ROOM_CODE_ALPHABET).not.toContain(ambiguous);
    }
  });

  it("generates valid 4-letter codes", () => {
    for (let i = 0; i < 500; i++) {
      expect(isValidRoomCode(generateRoomCode())).toBe(true);
    }
  });

  it("uses the edges of the alphabet", () => {
    expect(generateRoomCode(() => 0)).toBe("AAAA");
    expect(generateRoomCode(() => 0.9999)).toBe("ZZZZ");
  });

  it("validates and normalizes", () => {
    expect(isValidRoomCode("KXQF")).toBe(true);
    expect(isValidRoomCode("KXQ")).toBe(false);
    expect(isValidRoomCode("KXQI")).toBe(false);
    expect(isValidRoomCode("kxqf")).toBe(false);
    expect(normalizeRoomCode(" kx qf ")).toBe("KXQF");
  });
});
