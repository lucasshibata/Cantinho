/**
 * Pixel art for the game cards in the lobby (`apps/web/public/hub`, or the game's own art folder).
 * Icons are 256x256 `.webp` cut out from the user's generated art; a game without an entry
 * shows only its text.
 * The card frame itself is `game-card.webp`, drawn by the `.game-card-frame` class (globals.css).
 */
const GAME_ICONS: Readonly<Record<string, string>> = {
  "elemental-cards": "/hub/elemental-cards.webp",
  "dungeon-brawl": "/hub/dungeon-brawl.webp",
  "symbol-match": "/hub/symbol-match.webp",
  "most-likely": "/hub/most-likely.webp",
  dobradinha: "/hub/dobradinha.webp",
  caleidoscopio: "/caleidoscopio/hub-icon.webp",
  "rei-das-lendas": "/rei-das-lendas/hub-icon.webp",
  tijolinhos: "/tijolinhos/hub-icon.webp",
  bingo: "/bingo/hub-icon.webp",
  ventania: "/ventania/hub-icon.webp",
  "last-one": "/last-one/hub-icon.webp",
  truco: "/truco/hub-icon.webp",
  poker: "/poker/hub-icon.webp",
  "rota-estelar": "/rota-estelar/hub-icon.webp",
  magnatas: "/magnatas/hub-icon.webp",
  trivia: "/noite-de-trivia/hub-icon.webp",
  andarilhos: "/andarilhos/hub-icon.webp",
  "porto-sino": "/porto-sino/hub-icon.webp",
  "ultima-sirene": "/ultima-sirene/hub-icon.webp",
};

export function gameIconUrl(gameId: string): string | null {
  return GAME_ICONS[gameId] ?? null;
}
