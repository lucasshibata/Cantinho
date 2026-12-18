import { AVATARS, ErrorCode } from "@party-games/protocol";
import { describe, expect, it } from "vitest";
import {
  parseGameInput,
  parseJoinOptions,
  parseKickPlayer,
  parsePing,
  parseSelectGame,
  parseUpdateProfile,
} from "./guards";

describe("payload guards", () => {
  it("rejects non-objects everywhere", () => {
    for (const parse of [parseSelectGame, parseKickPlayer, parseGameInput, parsePing]) {
      expect(parse(null).ok).toBe(false);
      expect(parse("x").ok).toBe(false);
      expect(parse(undefined).ok).toBe(false);
    }
  });

  it("validates field types", () => {
    expect(parseSelectGame({ gameId: "elemental-cards" })).toEqual({
      ok: true,
      value: { gameId: "elemental-cards" },
    });
    expect(parseSelectGame({ gameId: 1 }).ok).toBe(false);
    expect(parseKickPlayer({ playerId: {} }).ok).toBe(false);
    expect(parsePing({ sentAt: Number.NaN }).ok).toBe(false);
    expect(parsePing({ sentAt: 5 }).ok).toBe(true);
  });

  it("game input keeps the raw input untouched but requires the key", () => {
    expect(parseGameInput({ input: { a: 1 } })).toEqual({ ok: true, value: { input: { a: 1 } } });
    expect(parseGameInput({}).ok).toBe(false);
  });

  it("update profile sanitizes the name and validates the avatar", () => {
    expect(parseUpdateProfile({ name: "  Ana  " })).toEqual({ ok: true, value: { name: "Ana" } });
    expect(parseUpdateProfile({ name: "   " })).toEqual({ ok: false, code: ErrorCode.InvalidName });
    expect(parseUpdateProfile({ avatar: "nope" }).ok).toBe(false);
    expect(parseUpdateProfile({ avatar: AVATARS[2] }).ok).toBe(true);
    expect(parseUpdateProfile({}).ok).toBe(false);
  });

  it("join options", () => {
    expect(parseJoinOptions({ role: "host" })).toEqual({ ok: true, value: { role: "host" } });
    expect(parseJoinOptions({ role: "player", name: " Bia " })).toMatchObject({
      ok: true,
      value: { role: "player", name: "Bia" },
    });
    expect(parseJoinOptions({ role: "player", name: "" })).toEqual({
      ok: false,
      code: ErrorCode.InvalidName,
    });
    expect(parseJoinOptions({ role: "admin" }).ok).toBe(false);
    expect(parseJoinOptions(undefined).ok).toBe(false);
  });
});

describe("playerKey in join options", () => {
  it("accepts a safe key, omits it when absent, rejects bad ones", () => {
    const key = "a".repeat(32);
    expect(parseJoinOptions({ role: "player", name: "Ana", playerKey: key })).toMatchObject({
      ok: true,
      value: { playerKey: key },
    });
    const without = parseJoinOptions({ role: "player", name: "Ana" });
    expect(without.ok && "playerKey" in without.value).toBe(false);
    for (const bad of ["short", "a".repeat(200), "has space!!!!!!!!!!!!", 12, null]) {
      expect(parseJoinOptions({ role: "player", name: "Ana", playerKey: bad }).ok).toBe(false);
    }
  });
});

