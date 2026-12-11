import { isValidRoomCode } from "@party-games/protocol";
import { describe, expect, it } from "vitest";
import {
  activeRoomCodeCount,
  generateUniqueRoomCode,
  releaseRoomCode,
  reserveRoomCode,
} from "./room-codes";

describe("room codes", () => {
  it("retries on collision", () => {
    const values = [0, 0, 0, 0, 0.5, 0.5, 0.5, 0.5];
    let i = 0;
    const code = generateUniqueRoomCode(new Set(["AAAAAA"]), () => values[i++] ?? 0.9);
    expect(code).not.toBe("AAAAAA");
    expect(isValidRoomCode(code)).toBe(true);
  });

  it("throws when no code is free", () => {
    const everything = { has: () => true } as unknown as ReadonlySet<string>;
    expect(() => generateUniqueRoomCode(everything)).toThrow();
  });

  it("reserves unique codes and releases them", () => {
    const before = activeRoomCodeCount();
    const codes = new Set(Array.from({ length: 200 }, () => reserveRoomCode()));
    expect(codes.size).toBe(200);
    expect(activeRoomCodeCount()).toBe(before + 200);
    for (const code of codes) releaseRoomCode(code);
    expect(activeRoomCodeCount()).toBe(before);
  });
});
