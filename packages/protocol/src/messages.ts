import type { Avatar } from "./constants";

/* ------------------------------------------------------------------ */
/* Roles and join options                                              */
/* ------------------------------------------------------------------ */

export type ClientRole = "host" | "player";

/** Options passed to `client.create(ROOM_NAME, options)` by the host. */
export interface HostCreateOptions {
  role: "host";
}

/** Options passed to `client.joinById(code, options)` by a player. */
export interface PlayerJoinOptions {
  role: "player";
  name: string;
  avatar?: Avatar;
  /** Random secret kept by the phone; lets the same person take their seat back. */
  playerKey?: string;
}

export type JoinOptions = HostCreateOptions | PlayerJoinOptions;

/* ------------------------------------------------------------------ */
/* Shared state shapes                                                 */
/* ------------------------------------------------------------------ */

/**
 * Room lifecycle: lobby -> (game selected in lobby) -> tutorial -> playing -> scoreboard -> lobby.
 * `tutorial` only happens for games with `hasTutorial`, and only when started from the lobby
 * ("Jogar de novo" on the scoreboard goes straight to `playing`).
 */
export type RoomPhase = "lobby" | "tutorial" | "playing" | "scoreboard";

export interface PublicPlayer {
  /** Stable for the whole session (survives reconnection). */
  id: string;
  name: string;
  avatar: Avatar;
  color: string;
  connected: boolean;
  /** Accumulated score across games in this room. */
  score: number;
  /** First human to join, or whoever got it from the VIP (`TransferVip`): drives the room from the phone. Never a bot. */
  isVip: boolean;
  /** Computer-controlled player added by the host/VIP (or auto-filled at start). No phone behind it. */
  isBot: boolean;
}

/**
 * Lobby section a game belongs to: `classic` games only use taps on the phone,
 * `motion` games read the phone's motion sensors (accelerometer/gyroscope).
 */
export type GameCategory = "classic" | "motion";

export const GAME_CATEGORIES: readonly GameCategory[] = ["classic", "motion"];

export interface GameInfo {
  id: string;
  name: string;
  /** Short pt-BR description for the lobby. */
  description: string;
  minPlayers: number;
  maxPlayers: number;
  category: GameCategory;
  /** The game can fill seats with bots (a human can play alone). */
  supportsBots: boolean;
}

export interface ScoreEntry {
  playerId: string;
  /** Points earned in the game that just ended. */
  gained: number;
  /** Total after this game. */
  total: number;
  rank: number;
}

/** The "how to play" screen before a match: the match opens when every connected player is ready. */
export interface TutorialInfo {
  gameId: string;
  /** Humans who will play (bots are not listed: they are always ready). */
  playerIds: string[];
  readyIds: string[];
  /** Everybody is ready: ms until the match opens. Null while someone is missing. */
  startsInMs: number | null;
}

interface BaseSnapshot {
  code: string;
  phase: RoomPhase;
  hostConnected: boolean;
  players: PublicPlayer[];
  availableGames: GameInfo[];
  selectedGameId: string | null;
  /** Filled while phase === "scoreboard". */
  lastResults: ScoreEntry[] | null;
  /**
   * While playing: ms until the game ends and the room scoreboard shows (the final screen's
   * countdown), or null when no end is announced. A duration, not a timestamp (clocks differ).
   */
  scoreboardInMs: number | null;
  /** Filled while phase === "tutorial". */
  tutorial: TutorialInfo | null;
}

/** Full room state sent to the host. `game.view` is the game's host view (opaque here). */
export interface HostSnapshot extends BaseSnapshot {
  game: { id: string; view: unknown } | null;
}

/** Room state sent to one player. `game.view` is the game's per-player view (opaque here). */
export interface PlayerSnapshot extends BaseSnapshot {
  /** The receiving player's id. */
  you: string;
  /** True when the receiving player takes part in the running game (false: spectator or no game). */
  isParticipant: boolean;
  game: { id: string; view: unknown } | null;
}

/* ------------------------------------------------------------------ */
/* Messages: client -> server                                          */
/* ------------------------------------------------------------------ */

export const ClientMessage = {
  /** Host (or VIP player) picks a game in the lobby. */
  SelectGame: "select_game",
  /** Host (or VIP player) starts the selected game. */
  StartGame: "start_game",
  /** A player says they understood the tutorial (or takes it back). */
  TutorialReady: "tutorial_ready",
  /** Host (or VIP player) opens the match without waiting for everybody. */
  SkipTutorial: "skip_tutorial",
  /** Host (or VIP player) aborts a running game / leaves scoreboard, back to lobby. */
  ReturnToLobby: "return_to_lobby",
  /** Host removes a player. */
  KickPlayer: "kick_player",
  /** The VIP hands the role over to another connected human (lobby or scoreboard). */
  TransferVip: "transfer_vip",
  /** Host (or VIP player) adds a bot to the lobby. */
  AddBot: "add_bot",
  /** Host (or VIP player) removes a bot from the lobby. */
  RemoveBot: "remove_bot",
  /** Player sends an input to the running game. Payload validated by the game. */
  GameInput: "game_input",
  /**
   * The TV sends an input to the running game (games that implement `onHostInput`, e.g. the
   * bingo globe's "draw" button). Payload validated by the game.
   */
  HostGameInput: "host_game_input",
  /** Player changes name/avatar while in the lobby. */
  UpdateProfile: "update_profile",
  /** Keep-alive / latency probe. */
  Ping: "ping",
} as const;
export type ClientMessageType = (typeof ClientMessage)[keyof typeof ClientMessage];

export interface ClientMessagePayloads {
  [ClientMessage.SelectGame]: { gameId: string };
  [ClientMessage.StartGame]: Record<string, never>;
  [ClientMessage.TutorialReady]: { ready: boolean };
  [ClientMessage.SkipTutorial]: Record<string, never>;
  [ClientMessage.ReturnToLobby]: Record<string, never>;
  [ClientMessage.KickPlayer]: { playerId: string };
  [ClientMessage.TransferVip]: { playerId: string };
  [ClientMessage.AddBot]: Record<string, never>;
  [ClientMessage.RemoveBot]: { playerId: string };
  [ClientMessage.GameInput]: { input: unknown };
  [ClientMessage.HostGameInput]: { input: unknown };
  [ClientMessage.UpdateProfile]: { name?: string; avatar?: Avatar };
  [ClientMessage.Ping]: { sentAt: number };
}

/* ------------------------------------------------------------------ */
/* Messages: server -> client                                          */
/* ------------------------------------------------------------------ */

export const ServerMessage = {
  /** Full state snapshot (HostSnapshot for the host, PlayerSnapshot for players). */
  State: "state",
  /** A request was rejected. */
  Error: "error",
  /** One-off game event useful for sounds/animations (not state). */
  GameEvent: "game_event",
  /** Player was removed by the host. Client should leave and go home. */
  Kicked: "kicked",
  /** Room is closing (host timed out). */
  RoomClosing: "room_closing",
  Pong: "pong",
  /** The seat was taken over by a newer connection (other tab or device). Do not clear stored keys. */
  SessionReplaced: "session_replaced",
} as const;
export type ServerMessageType = (typeof ServerMessage)[keyof typeof ServerMessage];

export const ErrorCode = {
  InvalidMessage: "invalid_message",
  NotAllowed: "not_allowed",
  WrongPhase: "wrong_phase",
  UnknownGame: "unknown_game",
  NotEnoughPlayers: "not_enough_players",
  TooManyPlayers: "too_many_players",
  RoomFull: "room_full",
  InvalidName: "invalid_name",
  NameTaken: "name_taken",
  RoomNotFound: "room_not_found",
  InvalidInput: "invalid_input",
  GameError: "game_error",
} as const;
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];

/** Default pt-BR messages for each error code (UI may override). */
export const errorMessages: Record<ErrorCode, string> = {
  invalid_message: "Mensagem inválida.",
  not_allowed: "Você não tem permissão para isso.",
  wrong_phase: "Isso não pode ser feito agora.",
  unknown_game: "Jogo não encontrado.",
  not_enough_players: "Jogadores insuficientes para este jogo.",
  too_many_players: "Jogadores demais para este jogo.",
  room_full: "A sala está cheia.",
  invalid_name: "Nome inválido. Use de 1 a 16 caracteres.",
  name_taken: "Já existe alguém com esse nome na sala.",
  room_not_found: "Sala não encontrada. Confira o código.",
  invalid_input: "Jogada inválida.",
  game_error: "O jogo encontrou um erro e foi encerrado.",
};

export interface ServerMessagePayloads {
  [ServerMessage.State]: HostSnapshot | PlayerSnapshot;
  [ServerMessage.Error]: { code: ErrorCode; message: string };
  [ServerMessage.GameEvent]: { gameId: string; event: unknown };
  [ServerMessage.Kicked]: Record<string, never>;
  [ServerMessage.RoomClosing]: { reason: "host_timeout" | "empty" };
  [ServerMessage.Pong]: { sentAt: number; serverTime: number };
  [ServerMessage.SessionReplaced]: Record<string, never>;
}

/**
 * Error codes used to reject a join (thrown in onAuth / onJoin).
 * Colyseus surfaces them as the error message on the client.
 */
export const JoinErrorCode = {
  RoomFull: ErrorCode.RoomFull,
  InvalidName: ErrorCode.InvalidName,
  NameTaken: ErrorCode.NameTaken,
  NotAllowed: ErrorCode.NotAllowed,
} as const;
