"use client";

import type { GameTutorial } from "@party-games/ui";
import { FLEE_TARGET, MAX_BUY_LEVEL, WIN_LEVEL } from "./constants";
import { SOUNDS } from "./sounds";
import { DoorStage, FightStage } from "./tutorial-door";
import { FleeStage, MeddleStage } from "./tutorial-fight";
import { GearStage, WinStage } from "./tutorial-gear";
import { GOBLIN, TV_ART } from "./tv-art";

/* Tutorial shown before the match (see packages/ui/src/tutorial). */

/** Picture of a control on the phone (fills the square of the icon). */
function Picture({ src }: { src: string }) {
  return <img src={src} alt="" draggable={false} className="size-full object-contain p-0.5" />;
}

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
        { beat: 2, sound: SOUNDS.kick },
        { beat: 3, sound: SOUNDS.monster },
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
        { beat: 2, sound: SOUNDS.equip },
        { beat: 3, sound: SOUNDS.equip },
        { beat: 4, sound: SOUNDS.combatWon },
        { beat: 5, sound: SOUNDS.levelUp },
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
        { beat: 1, sound: SOUNDS.boost },
        { beat: 3, sound: SOUNDS.card },
        { beat: 4, sound: SOUNDS.loot },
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
        { beat: 1, sound: SOUNDS.dice },
        { beat: 2, sound: SOUNDS.caught },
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
        { beat: 1, sound: SOUNDS.equip },
        { beat: 3, sound: SOUNDS.loot },
        { beat: 4, sound: SOUNDS.levelUp },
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
        { beat: 2, sound: SOUNDS.monster },
        { beat: 3, sound: SOUNDS.win },
      ],
    },
  ],
  controls: [
    { icon: <Picture src={TV_ART.door} />, label: "Chutar a porta!", detail: "Abre a sua vez e revela uma carta." },
    { icon: <Picture src={TV_ART.dungeonDeck} />, label: "Toque numa carta", detail: "Lê e usa: equipar, jogar na briga ou amaldiçoar." },
    { icon: <Picture src={TV_ART.heroShield} />, label: "Pedir ajuda", detail: "Escolha quem chamar e quantos tesouros oferecer." },
    { icon: <Picture src={GOBLIN.running} />, label: "Rolar para fugir", detail: "Aparece quando você perde a briga." },
    { icon: <Picture src={TV_ART.chest} />, label: "Aba Vender", detail: "Marque itens e poções e transforme em ouro." },
  ],
};

export default tutorial;
