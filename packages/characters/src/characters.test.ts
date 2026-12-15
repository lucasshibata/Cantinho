import { AVATARS } from "@party-games/protocol";
import { describe, expect, it } from "vitest";
import { CHARACTERS, characterFor } from "./catalog";

describe("catalog", () => {
  it("has one distinct character for every avatar", () => {
    const kinds = AVATARS.map((avatar) => CHARACTERS[avatar].kind);
    expect(new Set(kinds).size).toBe(AVATARS.length);
  });

  it("falls back for unknown avatars", () => {
    expect(characterFor("🍕").kind).toBe("dog");
  });
});
