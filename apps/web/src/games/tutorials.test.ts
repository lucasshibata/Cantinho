import { checkTutorial } from "@party-games/ui";
import type { AnyGame } from "@party-games/game-sdk";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import elementalCards from "@party-games/game-elemental-cards/server";
import symbolMatch from "@party-games/game-symbol-match/server";
import dobradinha from "@party-games/game-dobradinha/server";
import caleidoscopio from "@party-games/game-caleidoscopio/server";
import andarilhos from "@party-games/game-andarilhos/server";
import portoSino from "@party-games/game-porto-sino/server";
import tijolinhos from "@party-games/game-tijolinhos/server";
import bingo from "@party-games/game-bingo/server";
import reiDasLendas from "@party-games/game-rei-das-lendas/server";
import dungeonBrawl from "@party-games/game-dungeon-brawl/server";
import lastOne from "@party-games/game-last-one/server";
import mostLikely from "@party-games/game-most-likely/server";
import poker from "@party-games/game-poker/server";
import rotaEstelar from "@party-games/game-rota-estelar/server";
import trivia from "@party-games/game-trivia/server";
import truco from "@party-games/game-truco/server";
import ultimaSirene from "@party-games/game-ultima-sirene/server";
import ventania from "@party-games/game-ventania/server";
import { tutorialLoaders } from "./tutorials";

/** The servers of the games in `tutorialLoaders`. */
const servers: readonly AnyGame[] = [
  elementalCards,
  symbolMatch,
  dobradinha,
  caleidoscopio,
  tijolinhos,
  bingo,
  reiDasLendas,
  dungeonBrawl,
  mostLikely,
  trivia,
  ultimaSirene,
  ventania,
  lastOne,
  poker,
  truco,
  portoSino,
  andarilhos,
  rotaEstelar,
];

describe("tutoriais", () => {
  it("todo jogo com tutorial na web o declara no servidor", () => {
    expect(servers.map((g) => g.id).sort()).toEqual(Object.keys(tutorialLoaders).sort());
    for (const game of servers) expect(game.hasTutorial, game.id).toBe(true);
  });

  for (const [id, load] of Object.entries(tutorialLoaders)) {
    it(`${id}: dentro dos limites e desenha todos os passos`, async () => {
      const { default: tutorial } = await load();
      expect(checkTutorial(tutorial)).toEqual([]);
      for (const scene of tutorial.scenes) {
        const frames = scene.beats.map((_, beat) =>
          renderToStaticMarkup(createElement(scene.Stage, { beat })),
        );
        // Every beat changes something on the screen.
        frames.forEach((frame, i) => {
          if (i > 0) expect(frame, `${scene.id}: passo ${i} igual ao anterior`).not.toBe(frames[i - 1]);
        });
      }
    });
  }
});
