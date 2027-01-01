"use client";

import type { GameTutorial } from "@party-games/ui";
import { useEffect, useState } from "react";

type Loader = () => Promise<{ default: GameTutorial }>;

/**
 * Animated tutorials, by game id. A game listed here must have `hasTutorial: true` in its
 * `server.ts` (and vice versa): `tutorials.test.ts` checks both.
 */
export const tutorialLoaders: Readonly<Record<string, Loader>> = {
  "elemental-cards": () => import("@party-games/game-elemental-cards/tutorial"),
  "symbol-match": () => import("@party-games/game-symbol-match/tutorial"),
  dobradinha: () => import("@party-games/game-dobradinha/tutorial"),
  caleidoscopio: () => import("@party-games/game-caleidoscopio/tutorial"),
  tijolinhos: () => import("@party-games/game-tijolinhos/tutorial"),
  bingo: () => import("@party-games/game-bingo/tutorial"),
  "rei-das-lendas": () => import("@party-games/game-rei-das-lendas/tutorial"),
  "dungeon-brawl": () => import("@party-games/game-dungeon-brawl/tutorial"),
  "most-likely": () => import("@party-games/game-most-likely/tutorial"),
  trivia: () => import("@party-games/game-trivia/tutorial"),
  "last-one": () => import("@party-games/game-last-one/tutorial"),
  poker: () => import("@party-games/game-poker/tutorial"),
  truco: () => import("@party-games/game-truco/tutorial"),
  "porto-sino": () => import("@party-games/game-porto-sino/tutorial"),
  andarilhos: () => import("@party-games/game-andarilhos/tutorial"),
  "rota-estelar": () => import("@party-games/game-rota-estelar/tutorial"),
  "ultima-sirene": () => import("@party-games/game-ultima-sirene/tutorial"),
  ventania: () => import("@party-games/game-ventania/tutorial"),
};

/** The tutorial of a game; null while it loads (or when the game has none). */
export function useTutorial(gameId: string): GameTutorial | null {
  const [loaded, setLoaded] = useState<{ gameId: string; tutorial: GameTutorial } | null>(null);
  useEffect(() => {
    let current = true;
    tutorialLoaders[gameId]?.()
      .then((module) => {
        if (current) setLoaded({ gameId, tutorial: module.default });
      })
      // Without the scenes the screen still works: ready buttons and "Começar já".
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [gameId]);
  return loaded?.gameId === gameId ? loaded.tutorial : null;
}
