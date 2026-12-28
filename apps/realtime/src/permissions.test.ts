import { ErrorCode } from "@party-games/protocol";
import { describe, expect, it } from "vitest";
import {
  checkGameInput,
  checkHostGameInput,
  checkKick,
  checkReturnToLobby,
  checkSelectGame,
  checkSkipTutorial,
  checkStartGame,
  checkTransferVip,
  checkTutorialReady,
  checkUpdateProfile,
} from "./permissions";

const host = { role: "host", isVip: false } as const;
const vip = { role: "player", isVip: true } as const;
const guest = { role: "player", isVip: false } as const;
const game = {
  id: "g",
  name: "G",
  description: "",
  minPlayers: 2,
  maxPlayers: 4,
  category: "classic" as const,
  supportsBots: false,
};

describe("permissions", () => {
  it("select game: host/VIP in lobby only", () => {
    expect(checkSelectGame(host, "lobby")).toBeNull();
    expect(checkSelectGame(vip, "lobby")).toBeNull();
    expect(checkSelectGame(guest, "lobby")).toBe(ErrorCode.NotAllowed);
    expect(checkSelectGame(host, "playing")).toBe(ErrorCode.WrongPhase);
  });

  it("start game: checks role, phase, selection and player count", () => {
    expect(checkStartGame(guest, "lobby", game, 3)).toBe(ErrorCode.NotAllowed);
    expect(checkStartGame(host, "playing", game, 3)).toBe(ErrorCode.WrongPhase);
    // "Jogar de novo" starts straight from the scoreboard.
    expect(checkStartGame(host, "scoreboard", game, 3)).toBeNull();
    expect(checkStartGame(guest, "scoreboard", game, 3)).toBe(ErrorCode.NotAllowed);
    expect(checkStartGame(host, "lobby", null, 3)).toBe(ErrorCode.UnknownGame);
    expect(checkStartGame(host, "lobby", game, 1)).toBe(ErrorCode.NotEnoughPlayers);
    expect(checkStartGame(host, "lobby", game, 5)).toBe(ErrorCode.TooManyPlayers);
    expect(checkStartGame(vip, "lobby", game, 2)).toBeNull();
  });

  it("return to lobby: not from lobby", () => {
    expect(checkReturnToLobby(host, "lobby")).toBe(ErrorCode.WrongPhase);
    expect(checkReturnToLobby(host, "playing")).toBeNull();
    expect(checkReturnToLobby(guest, "scoreboard")).toBe(ErrorCode.NotAllowed);
  });

  it("kick: host only", () => {
    expect(checkKick(host)).toBeNull();
    expect(checkKick(vip)).toBe(ErrorCode.NotAllowed);
  });

  it("transfer VIP: only the VIP, in the lobby or on the scoreboard", () => {
    expect(checkTransferVip(vip, "lobby")).toBeNull();
    expect(checkTransferVip(vip, "scoreboard")).toBeNull();
    expect(checkTransferVip(vip, "playing")).toBe(ErrorCode.WrongPhase);
    expect(checkTransferVip(vip, "tutorial")).toBe(ErrorCode.WrongPhase);
    expect(checkTransferVip(guest, "lobby")).toBe(ErrorCode.NotAllowed);
    expect(checkTransferVip(host, "lobby")).toBe(ErrorCode.NotAllowed);
  });

  it("game input: participants while playing", () => {
    expect(checkGameInput(true, "playing")).toBeNull();
    expect(checkGameInput(true, "lobby")).toBe(ErrorCode.WrongPhase);
    expect(checkGameInput(false, "playing")).toBe(ErrorCode.NotAllowed);
  });

  it("host game input: only the TV, while playing", () => {
    expect(checkHostGameInput(host, "playing")).toBeNull();
    expect(checkHostGameInput(host, "lobby")).toBe(ErrorCode.WrongPhase);
    expect(checkHostGameInput(vip, "playing")).toBe(ErrorCode.NotAllowed);
  });

  it("tutorial: host/VIP skip it, seated players get ready", () => {
    expect(checkSkipTutorial(host, "tutorial")).toBeNull();
    expect(checkSkipTutorial(vip, "tutorial")).toBeNull();
    expect(checkSkipTutorial(guest, "tutorial")).toBe(ErrorCode.NotAllowed);
    expect(checkSkipTutorial(host, "playing")).toBe(ErrorCode.WrongPhase);
    expect(checkTutorialReady(true, "tutorial")).toBeNull();
    expect(checkTutorialReady(false, "tutorial")).toBe(ErrorCode.NotAllowed);
    expect(checkTutorialReady(true, "lobby")).toBe(ErrorCode.WrongPhase);
    expect(checkStartGame(host, "tutorial", game, 3)).toBe(ErrorCode.WrongPhase);
    expect(checkReturnToLobby(host, "tutorial")).toBeNull();
  });

  it("update profile: players in lobby", () => {
    expect(checkUpdateProfile(guest, "lobby")).toBeNull();
    expect(checkUpdateProfile(guest, "playing")).toBe(ErrorCode.WrongPhase);
    expect(checkUpdateProfile(host, "lobby")).toBe(ErrorCode.NotAllowed);
  });
});
