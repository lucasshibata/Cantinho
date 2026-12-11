import { describe, expect, it } from "vitest";
import { parseRoomCodeInput } from "./room-code-input";

describe("parseRoomCodeInput", () => {
  it("normalizes case and spaces", () => {
    expect(parseRoomCodeInput(" kx qf ma ")).toEqual({ ok: true, code: "KXQFMA" });
  });
  it("rejects ambiguous letters and wrong length", () => {
    expect(parseRoomCodeInput("ABCDEO").ok).toBe(false);
    expect(parseRoomCodeInput("ABC").ok).toBe(false);
    expect(parseRoomCodeInput("ABCDE").ok).toBe(false);
  });
});
