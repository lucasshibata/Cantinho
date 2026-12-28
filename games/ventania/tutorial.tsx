"use client";

import { Icon, type GameTutorial } from "@party-games/ui";
import {
  BASE_DISTANCE,
  GUARDIAN_ROLL,
  MAX_ROUNDS,
  TARGET_PRESTIGE,
  TRIBUTE_ABOVE,
} from "./constants";
import { SOUNDS } from "./sounds";
import { LevelsStage, TradeStage, WinStage } from "./tutorial-cards";
import { GuardianStage, HarvestStage, WayStage } from "./tutorial-map";

/* Tutorial shown before the match (see packages/ui/src/tutorial). */

const tutorial: GameTutorial = {
  goal: `Chegue a ${TARGET_PRESTIGE} de Prestígio antes de todos (ou tenha mais depois de ${MAX_ROUNDS} rodadas).`,
  scenes: [
    {
      id: "harvest",
      title: "Os dados dão recursos",
      caption:
        "A soma escolhe as ilhas. Quem tem base numa nuvem ao lado colhe, mesmo fora da sua vez.",
      beats: [0, 900, 2400, 3400, 4800],
      durationMs: 9000,
      Stage: HarvestStage,
      sounds: [
        { beat: 1, sound: SOUNDS.dice },
        { beat: 3, sound: SOUNDS.harvest },
      ],
    },
    {
      id: "way",
      title: "Pontes levam a novas bases",
      caption: `Um Posto precisa ficar a pelo menos ${BASE_DISTANCE} pontes de qualquer outra base.`,
      beats: [0, 800, 2900, 4200, 5700, 6500],
      durationMs: 9000,
      Stage: WayStage,
      sounds: [
        { beat: 2, sound: SOUNDS.bridge },
        { beat: 4, sound: SOUNDS.outpost },
      ],
    },
    {
      id: "levels",
      title: "Melhore suas bases",
      caption:
        "No mesmo lugar, o Posto vira Vila e a Vila vira Cidadela: colhem mais e valem mais.",
      beats: [0, 400, 2000, 3600],
      durationMs: 7500,
      Stage: LevelsStage,
      sounds: [
        { beat: 1, sound: SOUNDS.outpost },
        { beat: 2, sound: SOUNDS.upgrade },
        { beat: 3, sound: SOUNDS.upgrade },
      ],
    },
    {
      id: "trade",
      title: "Falta algo? Troque",
      caption:
        "Quem está na vez negocia com todos pelo celular. Os outros só negociam com quem joga.",
      beats: [0, 900, 2000, 3300, 4200, 6000],
      durationMs: 8500,
      Stage: TradeStage,
      sounds: [
        { beat: 1, sound: "tap" },
        { beat: 3, sound: "tap" },
        { beat: 4, sound: SOUNDS.trade },
      ],
    },
    {
      id: "guardian",
      title: `Saiu ${GUARDIAN_ROLL}? O Guardião acorda`,
      caption: `Com mais de ${TRIBUTE_ABOVE} recursos, você paga metade. Quem rolou move o dragão: bloqueia e rouba.`,
      beats: [0, 900, 2400, 4000, 5900, 7500],
      durationMs: 10000,
      Stage: GuardianStage,
      sounds: [
        { beat: 1, sound: SOUNDS.dice },
        { beat: 2, sound: SOUNDS.guardianWakes },
        { beat: 3, sound: SOUNDS.tribute },
        { beat: 4, sound: SOUNDS.guardianFlies },
        { beat: 5, sound: SOUNDS.steal },
      ],
    },
    {
      id: "win",
      title: "Rumo à vitória",
      caption:
        "Bases e encomendas dão Prestígio. Inventos ajudam, a partir do turno seguinte à compra.",
      beats: [0, 900, 2600, 4400, 5800],
      durationMs: 9000,
      Stage: WinStage,
      sounds: [
        { beat: 1, sound: SOUNDS.order },
        { beat: 2, sound: SOUNDS.inventionBought },
        { beat: 3, sound: SOUNDS.upgrade },
        { beat: 4, sound: SOUNDS.win },
      ],
    },
  ],
  controls: [
    { icon: <Icon name="dice" />, label: "Toque em Rolar os dados", detail: "Começa a sua vez." },
    {
      icon: <Icon name="cards" />,
      label: "Construir, Trocar e Inventos",
      detail: "As abas da sua vez. Use na ordem que quiser.",
    },
    {
      icon: <Icon name="eye" />,
      label: "Toque no mapa",
      detail: "Escolhe a nuvem, a ponte ou a ilha. Toque de novo para desfazer.",
    },
    {
      icon: <Icon name="check" />,
      label: "Toque 2 vezes em Encerrar turno",
      detail: "Passa a vez.",
    },
  ],
};

export default tutorial;
