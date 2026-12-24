"use client";

import { Actor, Finger, Phone, Tag, type TutorialStageProps } from "@party-games/ui";
import { ART, Felt, PhoneButton, Sign, TCard, num } from "./tutorial-parts";

/* Scenes of one turn: play equal or higher, double, take the pile. */

const IN_PLAY = 7;
const HAND = [3, 4, 5, 9, 11, 12];
const CHOSEN = 9;

/** Where card `i` of a 6 card hand sits inside a phone, in % of its width. */
const handX = (i: number) => 10 + i * 16;

/** Play a card that is equal or higher than the value in play. */
export function HigherStage({ beat }: TutorialStageProps) {
  const phoneWidth = 58;
  const chosenAt = HAND.indexOf(CHOSEN);
  const played = beat >= 3;
  return (
    <>
      <Sign x={15} y={25} value={played ? CHOSEN : IN_PLAY} pop={played} />
      <Felt x={63} y={25} w={60} h={24} />
      <Actor x={55} y={25} rotate={-6}>
        <TCard card={num(IN_PLAY)} w={11} />
      </Actor>
      <Actor x={50} y={73.5}>
        <Phone width={phoneWidth} landscape active>
          <Actor x={50} y={13}>
            <Tag tone={beat >= 1 ? "good" : "yellow"} className="text-[1.15em]">
              {beat >= 1 ? `${IN_PLAY} ou mais!` : "Sua vez"}
            </Tag>
          </Actor>
          {HAND.map((value, i) => (
            <Actor
              key={value}
              x={handX(i)}
              y={value === CHOSEN && beat >= 2 ? 47 : 53}
              show={!(value === CHOSEN && played)}
            >
              <TCard card={num(value)} w={14} dimmed={beat >= 1 && value < IN_PLAY} selected={value === CHOSEN && beat >= 2} />
            </Actor>
          ))}
          <Actor x={50} y={87}>
            <PhoneButton tone="yellow" off={beat < 2} className="text-[1.25em]">
              Jogar
            </PhoneButton>
          </Actor>
          <Finger x={beat >= 2 ? handX(chosenAt) + 3 : 92} y={beat >= 2 ? 64 : 96} down={beat === 2} size={8} />
        </Phone>
      </Actor>
      {/* The chosen card leaves the hand and lands on the table. */}
      <Actor
        x={played ? 71 : 50 + ((handX(chosenAt) - 50) * (phoneWidth - 1.4)) / 100}
        y={played ? 25 : 72}
        show={played}
        scale={played ? 1 : 0.7}
        rotate={played ? 5 : 0}
        ms={800}
        z={5}
      >
        <TCard card={num(CHOSEN)} w={11} />
      </Actor>
    </>
  );
}

/** Match the value exactly (here with a pair) and it doubles. */
export function DoubleStage({ beat }: TutorialStageProps) {
  const arrived = beat >= 1;
  return (
    <>
      <Sign x={16} y={26} value={beat >= 3 ? 16 : 8} pop={beat >= 3} />
      <Felt x={63} y={30} w={60} h={28} />
      <Actor x={45} y={30} rotate={-6}>
        <TCard card={num(8)} w={12} />
      </Actor>
      {[0, 1].map((i) => (
        <Actor key={i} x={66 + i * 13} y={arrived ? 30 : 118} rotate={i ? 7 : -3} delay={i * 120} ms={700} z={2}>
          <TCard card={num(4)} w={12} />
        </Actor>
      ))}
      <Actor x={72.5} y={58} show={arrived && beat < 3} ease="pop" z={4}>
        <Tag tone="dark" className="text-[2.2em]">
          4 + 4 = 8
        </Tag>
      </Actor>

      <Actor x={27} y={74} show={beat >= 2} ease="pop" z={4}>
        <div className="relative grid place-items-center" style={{ width: "30cqw", aspectRatio: "241 / 224" }}>
          <img src={`${ART}/explosao.webp`} alt="" className="absolute inset-0 size-full" />
          <span className="relative -rotate-6 font-pixel text-[1.15em] font-normal uppercase leading-none text-violet-950">
            Dobrou!
          </span>
        </div>
      </Actor>
      <Actor x={50} y={78} show={beat >= 2} ease="pop">
        <img src={`${ART}/bobo-comemora.webp`} alt="" style={{ height: "21cqw" }} />
      </Actor>
      <Actor x={76} y={76} show={beat >= 3} ease="pop" z={4}>
        <Tag className="text-[3em]">8 × 2 = 16</Tag>
      </Actor>
    </>
  );
}

const PILE = [5, 8, 11] as const;
const STUCK = [3, 4, 6, 7, 9, 10];

/** No good card: take the pile; it counts against you. */
export function PileStage({ beat }: TutorialStageProps) {
  const taken = beat >= 3;
  return (
    <>
      <Sign x={14} y={25} value={taken ? null : PILE[2]} />
      <Felt x={48} y={25} w={42} h={23} />
      <Actor x={85} y={45} show={!taken}>
        <span className="text-[1.5em] font-black">Sua pilha</span>
      </Actor>
      <Actor x={85} y={26} opacity={taken ? 0 : 0.3}>
        <div className="rounded-[1cqw] border-[0.4cqw] border-dashed border-white" style={{ width: "13cqw", height: "15cqw" }} />
      </Actor>
      {PILE.map((value, i) => (
        <Actor
          key={value}
          x={taken ? 82 + i * 3 : 39 + i * 9}
          y={taken ? 26 : 25}
          rotate={taken ? -14 + i * 14 : -6 + i * 6}
          delay={taken ? i * 150 : 0}
          ms={700}
          z={2 + i}
        >
          <TCard card={num(value)} w={9} />
        </Actor>
      ))}
      <Actor x={85} y={44} show={taken} delay={500} ease="pop" z={8}>
        <Tag tone="bad" className="text-[1.7em]">
          +{PILE.length} contra você
        </Tag>
      </Actor>
      <Actor x={50} y={74}>
        <Phone width={53} landscape active>
          <Actor x={50} y={14}>
            <Tag tone={beat === 1 || beat === 2 ? "bad" : "yellow"} className="text-[1.15em]">
              {taken ? "Abra com qualquer número" : beat >= 1 ? `Nada chega a ${PILE[2]}` : "Sua vez"}
            </Tag>
          </Actor>
          {STUCK.map((value, i) => (
            <Actor key={value} x={handX(i)} y={50}>
              <TCard card={num(value)} w={13.5} dimmed={beat >= 1 && !taken} />
            </Actor>
          ))}
          <Actor x={50} y={85}>
            <PhoneButton tone="slate" off={taken} pressed={beat === 2} className="text-[1.25em]">
              Pegar pilha
            </PhoneButton>
          </Actor>
          <Finger x={beat >= 2 ? 61 : 92} y={beat >= 2 ? 87 : 98} down={beat === 2} show={!taken} size={8} />
        </Phone>
      </Actor>
      <Actor x={87} y={78} show={taken} delay={700} ease="pop">
        <img src={`${ART}/bobo-pilha.webp`} alt="" style={{ height: "18cqw" }} />
      </Actor>
      <Actor x={13} y={78} show={taken} delay={900} ease="pop">
        <span className="block text-center text-[1.5em] font-black leading-tight">
          E você abre
          <br />
          de novo
        </span>
      </Actor>
    </>
  );
}
