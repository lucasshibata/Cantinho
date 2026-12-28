import { ErrorCode, type ClientRole, type GameInfo, type RoomPhase } from "@party-games/protocol";

/** Who is sending a message, as known by the server. */
export interface Sender {
  role: ClientRole;
  isVip: boolean;
}

/** Host and VIP can drive the room (pick/start games, go back to lobby). */
export function canControlRoom(sender: Sender): boolean {
  return sender.role === "host" || sender.isVip;
}

export type Check = ErrorCode | null;

export function checkSelectGame(sender: Sender, phase: RoomPhase): Check {
  if (!canControlRoom(sender)) return ErrorCode.NotAllowed;
  if (phase !== "lobby") return ErrorCode.WrongPhase;
  return null;
}

/** Phases where a game may be started: the lobby and the scoreboard ("Jogar de novo"). */
export function canStartFrom(phase: RoomPhase): boolean {
  return phase === "lobby" || phase === "scoreboard";
}

export function checkStartGame(
  sender: Sender,
  phase: RoomPhase,
  selected: GameInfo | null,
  connectedPlayers: number,
): Check {
  if (!canControlRoom(sender)) return ErrorCode.NotAllowed;
  // From the lobby, or straight from the scoreboard ("Jogar de novo"), never mid-game.
  if (!canStartFrom(phase)) return ErrorCode.WrongPhase;
  if (!selected) return ErrorCode.UnknownGame;
  if (connectedPlayers < selected.minPlayers) return ErrorCode.NotEnoughPlayers;
  if (connectedPlayers > selected.maxPlayers) return ErrorCode.TooManyPlayers;
  return null;
}

/** Opening the match before everybody is ready. */
export function checkSkipTutorial(sender: Sender, phase: RoomPhase): Check {
  if (!canControlRoom(sender)) return ErrorCode.NotAllowed;
  if (phase !== "tutorial") return ErrorCode.WrongPhase;
  return null;
}

export function checkTutorialReady(isSeated: boolean, phase: RoomPhase): Check {
  if (phase !== "tutorial") return ErrorCode.WrongPhase;
  if (!isSeated) return ErrorCode.NotAllowed;
  return null;
}

/** Adding or removing bots: same rights as picking the game, lobby only. */
export function checkManageBots(sender: Sender, phase: RoomPhase): Check {
  return checkSelectGame(sender, phase);
}

export function checkReturnToLobby(sender: Sender, phase: RoomPhase): Check {
  if (!canControlRoom(sender)) return ErrorCode.NotAllowed;
  if (phase === "lobby") return ErrorCode.WrongPhase;
  return null;
}

export function checkKick(sender: Sender): Check {
  return sender.role === "host" ? null : ErrorCode.NotAllowed;
}

/** Only the VIP gives the role away, and never mid-game (the games' own controls depend on it). */
export function checkTransferVip(sender: Sender, phase: RoomPhase): Check {
  if (!sender.isVip) return ErrorCode.NotAllowed;
  if (phase !== "lobby" && phase !== "scoreboard") return ErrorCode.WrongPhase;
  return null;
}

export function checkGameInput(isParticipant: boolean, phase: RoomPhase): Check {
  if (phase !== "playing") return ErrorCode.WrongPhase;
  if (!isParticipant) return ErrorCode.NotAllowed;
  return null;
}

export function checkHostGameInput(sender: Sender, phase: RoomPhase): Check {
  if (sender.role !== "host") return ErrorCode.NotAllowed;
  if (phase !== "playing") return ErrorCode.WrongPhase;
  return null;
}

export function checkUpdateProfile(sender: Sender, phase: RoomPhase): Check {
  if (sender.role !== "player") return ErrorCode.NotAllowed;
  if (phase !== "lobby") return ErrorCode.WrongPhase;
  return null;
}
