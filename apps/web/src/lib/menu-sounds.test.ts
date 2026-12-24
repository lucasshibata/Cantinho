import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MENU_SOUNDS, MENU_SOUND_URLS, menuSoundFor, type MenuState } from "./menu-sounds";

const lobby: MenuState = { phase: "lobby", players: 2, selectedGameId: null };

describe("sons do menu", () => {
  it("todo arquivo existe e nenhum se repete", () => {
    expect(new Set(MENU_SOUND_URLS).size).toBe(MENU_SOUND_URLS.length);
    for (const src of MENU_SOUND_URLS) {
      expect(existsSync(fileURLToPath(new URL(`../../public${src}`, import.meta.url)))).toBe(true);
    }
  });

  it("nada mudou: silêncio", () => {
    expect(menuSoundFor(lobby, { ...lobby })).toBeNull();
  });

  it("entrada, saída e escolha do jogo", () => {
    expect(menuSoundFor(lobby, { ...lobby, players: 3 })).toBe(MENU_SOUNDS.join);
    expect(menuSoundFor(lobby, { ...lobby, players: 1 })).toBe(MENU_SOUNDS.leave);
    expect(menuSoundFor(lobby, { ...lobby, selectedGameId: "bingo" })).toBe(MENU_SOUNDS.select);
  });

  it("a troca de fase vence os bots criados ao começar", () => {
    const playing: MenuState = { phase: "playing", players: 4, selectedGameId: "bingo" };
    expect(menuSoundFor(lobby, playing)).toBe(MENU_SOUNDS.start);
    expect(menuSoundFor(playing, { ...playing, phase: "scoreboard" })).toBe(MENU_SOUNDS.scoreboard);
    expect(menuSoundFor(playing, { ...playing, phase: "lobby" })).toBe(MENU_SOUNDS.back);
  });

  it("tutorial: abre, começa a partida ou volta ao lobby", () => {
    const tutorial: MenuState = { phase: "tutorial", players: 2, selectedGameId: "bingo" };
    expect(menuSoundFor(lobby, tutorial)).toBe(MENU_SOUNDS.open);
    expect(menuSoundFor(tutorial, { ...tutorial, phase: "playing" })).toBe(MENU_SOUNDS.start);
    expect(menuSoundFor(tutorial, { ...tutorial, phase: "lobby" })).toBe(MENU_SOUNDS.back);
  });

  it("quem sai durante a partida não faz som", () => {
    const playing: MenuState = { phase: "playing", players: 4, selectedGameId: "bingo" };
    expect(menuSoundFor(playing, { ...playing, players: 3 })).toBeNull();
  });
});
