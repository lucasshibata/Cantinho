import { describe, expect, it } from "vitest";
import { sanitizePlayerName } from "./player-name";

describe("sanitizePlayerName", () => {
  it("trims and collapses spaces", () => {
    expect(sanitizePlayerName("  Ana   Maria ")).toBe("Ana Maria");
  });
  it("rejects empty, too long and non-strings", () => {
    expect(sanitizePlayerName("   ")).toBeNull();
    expect(sanitizePlayerName("a".repeat(17))).toBeNull();
    expect(sanitizePlayerName(42)).toBeNull();
  });
  it("counts emoji as one character", () => {
    expect(sanitizePlayerName("🦊".repeat(16))).toBe("🦊".repeat(16));
  });
});
