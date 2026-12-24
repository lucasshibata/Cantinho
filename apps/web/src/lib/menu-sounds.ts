import type { RoomPhase } from "@party-games/protocol";
import type { SoundClip } from "@party-games/ui";

/*
 * Sons do menu da TV (`public/site/sons/`), gerados na ElevenLabs.
 * `volume` iguala os arquivos (medido nos MP3: trocou o arquivo, confira de novo).
 */

/** Um som do menu corta o anterior. */
const MENU = "menu";

const clip = (name: string, volume: number): SoundClip => ({
  src: `/site/sons/${name}.mp3`,
  volume,
  channel: MENU,
});

export const MENU_SOUNDS = {
  join: clip("entrar", 0.3),
  leave: clip("sair", 0.45),
  select: clip("escolher", 2.8),
  start: clip("comecar", 0.35),
  scoreboard: clip("placar", 0.4),
  back: clip("voltar", 0.5),
  open: clip("abrir", 0.7),
  tap: clip("toque", 5),
  error: clip("erro", 1.3),
} as const satisfies Record<string, SoundClip>;

export const MENU_SOUND_URLS: readonly string[] = Object.values(MENU_SOUNDS).map((s) => s.src);

export interface MenuState {
  phase: RoomPhase;
  players: number;
  selectedGameId: string | null;
}

/** Som da mudança entre dois estados da sala (no máximo um; a troca de fase vem primeiro). */
export function menuSoundFor(before: MenuState, now: MenuState): SoundClip | null {
  if (now.phase !== before.phase) {
    if (now.phase === "tutorial") return MENU_SOUNDS.open;
    if (now.phase === "playing") return MENU_SOUNDS.start;
    if (now.phase === "scoreboard") return MENU_SOUNDS.scoreboard;
    return MENU_SOUNDS.back;
  }
  if (now.players > before.players) return MENU_SOUNDS.join;
  // Durante a partida, quem sai não interrompe os sons do jogo.
  if (now.players < before.players) return now.phase === "playing" || now.phase === "tutorial" ? null : MENU_SOUNDS.leave;
  if (now.selectedGameId !== null && now.selectedGameId !== before.selectedGameId) {
    return MENU_SOUNDS.select;
  }
  return null;
}
