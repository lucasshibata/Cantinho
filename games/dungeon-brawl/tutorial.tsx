"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import { FLEE_TARGET, MAX_BUY_LEVEL, WIN_LEVEL } from "./constants";
import { DoorStage, FightStage } from "./tutorial-door";
import { FleeStage, MeddleStage } from "./tutorial-fight";
import { GearStage, WinStage } from "./tutorial-gear";

/* Tutorial shown before the match (see packages/ui/src/tutorial). */

const tutorial: GameTutorial = {
  goal: `Seja o primeiro a chegar ao nível ${WIN_LEVEL} matando um monstro.`,
  scenes: [
    {
      id: "door",
      title: "Chute a porta",
      caption: "Na sua vez, chute a porta e veja o que sai lá de dentro.",
      beats: [0, 1100, 2000, 3000, 5000],
      durationMs: 9000,
      Stage: DoorStage,
      sounds: [
        { beat: 1, sound: "tap" },
        { beat: 2, sound: "door" },
        { beat: 3, sound: "card" },
      ],
    },
    {
      id: "fight",
      title: "Força contra o monstro",
      caption: "Seu nível mais os itens precisa passar o nível do monstro.",
      beats: [0, 900, 2000, 3200, 4600, 7000],
      durationMs: 9500,
      Stage: FightStage,
      sounds: [
        { beat: 2, sound: "card" },
        { beat: 3, sound: "card" },
        { beat: 4, sound: "levelUp" },
      ],
    },
    {
      id: "meddle",
      title: "Todo mundo se mete",
      caption: "Qualquer um pode atrapalhar. Você pode pedir ajuda e dividir o tesouro.",
      beats: [0, 1000, 3000, 4700, 6600],
      durationMs: 9500,
      Stage: MeddleStage,
      sounds: [
        { beat: 1, sound: "curse" },
        { beat: 3, sound: "match" },
        { beat: 4, sound: "coin" },
      ],
    },
    {
      id: "flee",
      title: "Perdeu? Fuja!",
      caption: `Role o dado: ${FLEE_TARGET} ou mais escapa. Senão, o monstro faz a Coisa Ruim dele.`,
      beats: [0, 900, 2100, 3500, 5400],
      durationMs: 8500,
      Stage: FleeStage,
      sounds: [
        { beat: 1, sound: "dice" },
        { beat: 2, sound: "lose" },
        { beat: 3, sound: "curse" },
      ],
    },
    {
      id: "gear",
      title: "Equipe e venda",
      caption: `Itens dão força. O que sobra vira ouro, e ouro vira nível (até o ${MAX_BUY_LEVEL}).`,
      beats: [0, 1200, 2700, 4200, 5600],
      durationMs: 9000,
      Stage: GearStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 2, sound: "tap" },
        { beat: 3, sound: "coin" },
        { beat: 4, sound: "levelUp" },
      ],
    },
    {
      id: "win",
      title: `Corrida ao nível ${WIN_LEVEL}`,
      caption: "Quem chega primeiro vence. Cuidado: quem morre está fora da partida.",
      beats: [0, 1000, 2400, 4200],
      durationMs: 7500,
      Stage: WinStage,
      sounds: [
        { beat: 2, sound: "card" },
        { beat: 3, sound: "win" },
      ],
    },
  ],
  controls: [
    { icon: <Icon name="doorGate" />, label: "Chutar a porta!", detail: "Abre a sua vez e revela uma carta." },
    { icon: <Icon name="cards" />, label: "Toque numa carta", detail: "Lê e usa: equipar, jogar na briga ou amaldiçoar." },
    { icon: <Icon name="handshake" />, label: "Pedir ajuda", detail: "Escolha quem chamar e quantos tesouros oferecer." },
    { icon: <Icon name="run" />, label: "Rolar para fugir", detail: "Aparece quando você perde a briga." },
    { icon: <Icon name="coins" />, label: "Aba Vender", detail: "Marque itens e poções e transforme em ouro." },
  ],
};

export default tutorial;
