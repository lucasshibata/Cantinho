"use client";

import { Actor, CastFace, Tag, type TutorialStageProps } from "@party-games/ui";
import { ART, GLOBE_FRAMES, parrotArt } from "./art";
import { FALSE_CLAIM_COOLDOWN_MS } from "./constants";
import { evaluateCard } from "./cards";
import { Ball } from "./look";
import { getLetra } from "./numbers";
import { missingText, placeLabel } from "./texts";
import { BALLS, BUTTON_Y, BingoPhone, CARD, cellSpot } from "./tutorial-kit";

const ball = (n: number) => `${getLetra(n)}-${n}`;

/** A TV gira o globo, a bolinha desce pela calha e o papagaio anuncia. */
export function GlobeStage({ beat }: TutorialStageProps) {
  const out = beat >= 5;
  // Poses do globo: parado, alternando enquanto gira, parado de novo.
  const frame = out || beat === 0 ? 0 : beat % 2 ? 1 : 2;
  return (
    <>
      <Actor
        x={22}
        y={45}
        scale={!out && beat > 0 ? 1.06 : 1}
        rotate={!out && beat > 0 ? (beat % 2 ? 3 : -3) : 0}
        ms={250}
      >
        <img src={GLOBE_FRAMES[frame]} alt="" className="w-[36cqw]" />
      </Actor>
      <Actor x={45} y={66}>
        <img src={ART.chute} alt="" className="w-[18cqw]" />
      </Actor>
      <Actor
        x={out ? 62 : 39}
        y={out ? 56 : 52}
        scale={out ? 1 : 0.2}
        show={out}
        ms={800}
        ease="pop"
        z={3}
      >
        <Ball n={BALLS.g} size="20cqw" />
      </Actor>
      <Actor x={85} y={64}>
        <img
          src={parrotArt(beat === 0 ? "parado" : out ? "anuncia" : "manivela")}
          alt=""
          className="w-[22cqw]"
        />
      </Actor>
      <Actor x={76} y={21} show={beat >= 6} ease="pop">
        <Tag className="text-[2.6em]">{ball(BALLS.g)}!</Tag>
      </Actor>
      <Actor x={50} y={92} show={beat >= 6} delay={300} ease="pop">
        <Tag tone="dark" className="text-[1.8em]">
          A TV sorteia, uma de cada vez
        </Tag>
      </Actor>
    </>
  );
}

/** Saiu na TV, toque no número da sua cartela. */
export function MarkStage({ beat }: TutorialStageProps) {
  const cell = cellSpot(2, 0);
  const marked = beat >= 2 ? [BALLS.g, BALLS.b] : [BALLS.g];
  return (
    <>
      <Actor x={23} y={13}>
        <span className="text-[2em] font-black">Na TV</span>
      </Actor>
      <Actor x={23} y={48} scale={beat >= 1 ? 1 : 0.9} ease="pop">
        <Ball n={BALLS.b} size="22cqw" />
      </Actor>
      <Actor x={23} y={82} show={beat >= 1} ease="pop">
        <Tag className="text-[2.2em]">Saiu {ball(BALLS.b)}</Tag>
      </Actor>
      <BingoPhone
        x={62}
        last={BALLS.b}
        marked={marked}
        finger={{
          ...(beat >= 1 ? cell : { x: 75, y: 85 }),
          down: beat === 2,
          show: beat >= 1 && beat <= 3,
        }}
      />
      <Actor x={89} y={52} show={beat >= 3} ease="pop">
        <Tag tone="good" className="text-[1.7em]">
          Marcou!
        </Tag>
      </Actor>
    </>
  );
}

/** Completou a linha: marca a última e grita. */
export function ClaimStage({ beat }: TutorialStageProps) {
  const cell = cellSpot(2, 4);
  const marked = beat >= 2 ? [BALLS.g, BALLS.b, BALLS.i, BALLS.o] : [BALLS.g, BALLS.b, BALLS.i];
  const won = beat >= 5;
  const hand = beat >= 3 ? { x: 68, y: BUTTON_Y } : beat >= 1 ? cell : { x: 80, y: 85 };
  return (
    <>
      <Actor x={25} y={45} show={!won}>
        <Ball n={BALLS.o} size="22cqw" />
      </Actor>
      <Actor x={25} y={80} show={!won}>
        <Tag className="text-[2.2em]">Saiu {ball(BALLS.o)}</Tag>
      </Actor>
      <BingoPhone
        x={60}
        last={BALLS.o}
        marked={marked}
        win={won}
        pressed={beat === 4}
        finger={{ ...hand, down: beat === 2 || beat === 4, show: beat >= 1 && beat <= 4 }}
      />
      <Actor x={24} y={38} show={won} ease="pop" z={5}>
        <div className="relative grid w-[38cqw] place-items-center">
          <img src={ART.burst} alt="" className="w-full" />
          <span className="absolute -rotate-6 text-[3.4em] font-black text-ink">BINGO!</span>
        </div>
      </Actor>
      <Actor x={14} y={79} show={won} delay={200} ease="pop">
        <img src={parrotArt("bingo")} alt="" className="w-[15cqw]" />
      </Actor>
      <Actor x={33} y={80} show={won} delay={400} ease="pop">
        <div className="flex items-center gap-[1cqw]">
          <CastFace who="ana" size={8} />
          <Tag tone="good" className="text-[1.4em]">
            {placeLabel(1)}
          </Tag>
        </div>
      </Actor>
      <Actor x={86} y={50} show={won} delay={700} ease="pop">
        <span className="block w-[22cqw] text-center text-[1.9em] font-black leading-tight">
          Linha completa!
        </span>
      </Actor>
    </>
  );
}

const FALSE_MARKS = [BALLS.g, BALLS.b];
const MISSING = evaluateCard(CARD.cells, new Set(FALSE_MARKS), "line").missing;
const COOLDOWN_S = FALSE_CLAIM_COOLDOWN_MS / 1000;

/** Grito em falso: espera antes de tentar de novo. */
export function FalseStage({ beat }: TutorialStageProps) {
  const no = beat >= 2;
  return (
    <>
      <Actor x={24} y={30} show={no} ease="pop" z={4}>
        <Tag tone="bad" className="text-[3em]">
          Ainda não!
        </Tag>
      </Actor>
      <Actor x={24} y={46} show={no} delay={200}>
        <span className="text-[1.9em] font-extrabold">{missingText(MISSING)}.</span>
      </Actor>
      <Actor x={24} y={73}>
        <img src={parrotArt(no ? "ainda-nao" : "suspense")} alt="" className="w-[22cqw]" />
      </Actor>
      <BingoPhone
        x={60}
        last={BALLS.b}
        marked={FALSE_MARKS}
        pressed={beat === 1}
        button={no ? `Espere ${COOLDOWN_S - (beat - 2)} s` : undefined}
        finger={{ x: 68, y: beat >= 1 ? BUTTON_Y : 70, down: beat === 1, show: beat === 1 }}
      />
      <Actor x={86} y={50} show={beat >= 3} ease="pop">
        <span className="block w-[21cqw] text-center text-[1.9em] font-black leading-tight">
          Só grite com o desenho completo
        </span>
      </Actor>
    </>
  );
}
