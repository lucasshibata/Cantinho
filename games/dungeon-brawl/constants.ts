/** All tunable numbers of "Masmorra do Rolê" live here (re-exported by rules.ts). */
export const HAND_LIMIT = 5;
export const START_DUNGEON_CARDS = 4;
export const START_TREASURE_CARDS = 4;
export const WIN_LEVEL = 10;
export const MAX_BUY_LEVEL = 9;
export const FLEE_TARGET = 5;
export const SELL_GOLD_PER_LEVEL = 1000;
export const MIN_SEATS = 3;
export const LOG_LIMIT = 60;

export const BOT_NAMES: readonly string[] = [
  "Bot Zé Ruela",
  "Bot Tia do Zap",
  "Bot Cunhado Sabe-Tudo",
  "Bot Primo do Pix",
  "Bot Seu Madruga Fiscal",
  "Bot Dona Fofoca",
  "Bot Mano do Rolê",
  "Bot Vovó Sem Paciência",
];

/**
 * Server wrapper pacing (server.ts). The game has NO turn timers: humans take all the time they
 * need. These pauses only slow down the bots and autopilot so the table can follow along.
 */
export const BOT_DELAY_MS = 3000; // pause before a bot / autopilot plays a visible action
export const BOT_PASS_MS = 1800; // pause before a bot passes in a combat window
export const BOT_QUICK_MS = 1500; // pause after housekeeping moves (equip, sell, class, level up)
export const BOT_RESULT_MS = 6000; // pause after a combat ends, to read the result
export const FINAL_MS = 30_000; // final screen before the room scoreboard
export const MAX_AUTOMATED_ACTIONS = 150; // per turn+phase; beyond this the engine's own default action is forced
