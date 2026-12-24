"use client";

import { Actor, Icon, Tag, cn, type TutorialStageProps } from "@party-games/ui";
import { CardGrid } from "./card-grid";
import { cardFromId, winPatterns } from "./cards";
import { MAX_CARDS_PER_PLAYER } from "./constants";
import { stageLabel, WIN_MODE_LABEL } from "./texts";
import type { WinMode } from "./types";
import { BALLS, CARD, looks } from "./tutorial-kit";

const PRIZES: readonly { mode: WinMode; prize: string }[] = [
  { mode: "line", prize: "bolo de pote" },
  { mode: "full", prize: "caixa de bombom" },
];
const LINE = [BALLS.g, BALLS.b, BALLS.i, BALLS.o];
const ALL = winPatterns("full")[0] ?? [];

/** Dois prêmios em sequência, cada um com o seu desenho, sem zerar o globo. */
export function PrizesStage({ beat }: TutorialStageProps) {
  const second = beat >= 2;
  const full = beat >= 3;
  return (
    <>
      {PRIZES.map((stage, i) => {
        const active = i === (second ? 1 : 0);
        return (
          <Actor
            key={stage.mode}
            x={i ? 74 : 26}
            y={50}
            opacity={active ? 1 : 0.4}
            scale={active ? 1.05 : 0.92}
          >
            <div className="flex w-[42cqw] flex-col items-center gap-[0.8cqw]">
              <span className="whitespace-nowrap text-[1.7em] font-black leading-none">
                {stageLabel(i)}: {WIN_MODE_LABEL[stage.mode]}
              </span>
              <div style={{ width: "26cqw", fontSize: "2.6cqw" }}>
                <CardGrid
                  cells={CARD.cells}
                  marker="stamp"
                  winAnimation
                  className="w-full"
                  lookOf={
                    i === 0
                      ? looks(LINE, beat >= 1)
                      : (_n, index) =>
                          full && ALL.includes(index) ? "win" : looks(LINE)(_n, index)
                  }
                />
              </div>
              <Tag tone={active ? "yellow" : "dark"} className="text-[1.5em]">
                <Icon name="trophy" /> {stage.prize}
              </Tag>
            </div>
          </Actor>
        );
      })}
      <Actor x={50} y={50} show={second} ease="pop" z={5}>
        <div className="grid size-[7cqw] place-items-center rounded-full bg-pop-yellow text-[2.6em] text-ink">
          <Icon name="back" className="rotate-180" />
        </div>
      </Actor>
    </>
  );
}

const HAND = ["FESTA", "BOLA2", "PRATA", "MANGA"].slice(0, MAX_CARDS_PER_PLAYER).map(cardFromId);
const PAPER = cardFromId("K7M2P");

/** Várias cartelas no celular, ou cartela de papel conferida pelo código. */
export function CardsStage({ beat }: TutorialStageProps) {
  return (
    <>
      {HAND.map((card, i) => {
        const shown = i === 0 || beat >= 1;
        const x = beat >= 1 ? 14 + (i % 2) * 20 : 24;
        const y = beat >= 1 ? 23 + Math.floor(i / 2) * 39 : 50;
        return (
          <Actor
            key={card.id}
            x={x}
            y={y}
            show={shown}
            delay={i * 100}
            scale={beat >= 1 ? 0.92 : 1.7}
            ease="pop"
          >
            <div style={{ width: "17.5cqw", fontSize: "1.7cqw" }}>
              <CardGrid cells={card.cells} marker="stamp" className="w-full" />
            </div>
          </Actor>
        );
      })}
      <Actor x={24} y={94} show={beat >= 1} ease="pop" z={6}>
        <Tag className="text-[1.6em]">Até {MAX_CARDS_PER_PLAYER} no celular</Tag>
      </Actor>
      <Actor x={72} y={49} rotate={beat >= 2 ? 3 : 14} show={beat >= 2} ease="pop">
        <div className="flex w-[29cqw] flex-col gap-[0.6cqw] rounded-[1cqw] bg-white p-[1.2cqw] text-ink">
          <div style={{ fontSize: "2.6cqw" }}>
            <CardGrid cells={PAPER.cells} print className="w-full" />
          </div>
          <span
            className={cn(
              "rounded-[0.6cqw] text-center text-[1.6em] font-black",
              beat >= 3 && "bg-amber-300",
            )}
          >
            #{PAPER.id}
          </span>
        </div>
      </Actor>
      <Actor x={72} y={8} show={beat >= 2} ease="pop">
        <Tag tone="dark" className="text-[1.6em]">
          Ou de papel
        </Tag>
      </Actor>
      <Actor x={72} y={92} show={beat >= 3} ease="pop" z={6}>
        <Tag tone="good" className="text-[1.6em]">
          A TV confere pelo código
        </Tag>
      </Actor>
    </>
  );
}
