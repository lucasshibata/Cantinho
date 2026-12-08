import { AVATARS, PLAYER_COLORS, type PublicPlayer } from "@party-games/protocol";
import { makePlayer } from "@party-games/game-sdk/testing";
import { describe, expect, it } from "vitest";
import { isNameTaken, pickAvatar, pickColor, pickVipId } from "./player-slots";

describe("pickColor", () => {
  it("returns the first free color and null when exhausted", () => {
    expect(pickColor([])).toBe(PLAYER_COLORS[0]);
    expect(pickColor([PLAYER_COLORS[0]])).toBe(PLAYER_COLORS[1]);
    expect(pickColor(PLAYER_COLORS)).toBeNull();
  });
});

describe("pickAvatar", () => {
  it("honors a valid, free request", () => {
    expect(pickAvatar(AVATARS[5], [])).toBe(AVATARS[5]);
  });
  it("falls back to a free avatar when taken or invalid", () => {
    expect(pickAvatar(AVATARS[0], [AVATARS[0]])).toBe(AVATARS[1]);
    expect(pickAvatar("not-an-avatar", [])).toBe(AVATARS[0]);
    expect(pickAvatar(42, [])).toBe(AVATARS[0]);
  });
  it("returns null when everything is taken", () => {
    expect(pickAvatar(undefined, AVATARS)).toBeNull();
  });
});

describe("pickVipId", () => {
  const players: PublicPlayer[] = [
    makePlayer("a", { connected: false }),
    makePlayer("b"),
    makePlayer("c"),
  ];
  it("prefers the earliest connected player", () => {
    expect(pickVipId(players)).toBe("b");
  });
  it("falls back to the earliest player and handles empty rosters", () => {
    expect(pickVipId([makePlayer("x", { connected: false })])).toBe("x");
    expect(pickVipId([])).toBeNull();
  });
});

describe("isNameTaken", () => {
  const players = [makePlayer("a", { name: "Ana" })];
  it("is case-insensitive and can ignore the renaming player", () => {
    expect(isNameTaken(players, "ANA")).toBe(true);
    expect(isNameTaken(players, "ana", "a")).toBe(false);
    expect(isNameTaken(players, "Bia")).toBe(false);
  });
});
