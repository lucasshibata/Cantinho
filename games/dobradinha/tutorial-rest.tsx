"use client";

import { Actor, CastFace, Finger, Icon, Phone, Tag, cn, type CastId, type TutorialStageProps } from "@party-games/ui";
import { FORGOTTEN_CARD_URL } from "./card-view";
import { FORGOTTEN_PENALTY, HAND_SIZE, MAX_WILD, MIN_WILD, ROUNDS } from "./constants";
import { ART, PhoneButton, TCard, num, special } from "./tutorial-parts";

/* Drawing (and forgetting), the special cards and the end of a round. */

const KEPT = [3, 5, 8, 10, 12];
const DRAWN = 6;

/** After playing, draw before ending the turn; who forgets gets the "Ops! Esqueci!" card. */
export function DrawStage({ beat }: TutorialStageProps) {
  // Beats 0 to 3 do it right; 4 and 5 replay the turn forgetting to draw.
  const replay = beat >= 4;
  const forgot = beat >= 5;
  const drew = beat === 2 || beat === 3 || forgot;
  const x = (i: number) => 10 + i * 16;
  return (
    <>
      <Actor x={33} y={52}>
        <Phone width={60} landscape active>
          <Actor x={50} y={13}>
            <Tag tone={forgot ? "bad" : drew ? "good" : "yellow"} className="text-[1.25em]">
              {forgot ? "Ops!" : replay ? "E sem comprar?" : drew ? `${HAND_SIZE} cartas` : "Você jogou"}
            </Tag>
          </Actor>
          {KEPT.map((value, i) => (
            <Actor key={value} x={x(i)} y={46}>
              <TCard card={num(value)} w={14.5} />
            </Actor>
          ))}
          <Actor x={drew ? x(5) : 92} y={drew ? 46 : -30} ms={700}>
            <TCard card={num(DRAWN)} w={14.5} />
          </Actor>
          <Actor x={25} y={82}>
            <PhoneButton tone="orange" pressed={beat === 1} off={drew} className="flex-col gap-0 text-[1em]">
              <Icon name="warning" className="text-[1.3em]" />
              Comprar
            </PhoneButton>
          </Actor>
          <Actor x={65} y={82}>
            <PhoneButton tone="yellow" pressed={beat === 3 || beat === 4} className="text-[1.2em]">
              Finalizar turno
            </PhoneButton>
          </Actor>
          <Finger x={beat >= 3 ? 74 : beat >= 1 ? 28 : 92} y={beat >= 1 ? 85 : 98} down={beat === 1 || beat === 3 || beat === 4} size={8} />
        </Phone>
      </Actor>
      <Actor x={81} y={40} show={!forgot}>
        <img src={`${ART}/monte.webp`} alt="" style={{ width: "19cqw" }} />
      </Actor>
      <Actor x={81} y={64} show={!forgot}>
        <span className="text-[1.6em] font-black">Monte</span>
      </Actor>
      <Actor x={81} y={49} scale={forgot ? 1 : 0.5} rotate={forgot ? -6 : 20} show={forgot} ease="pop" ms={700}>
        <img src={FORGOTTEN_CARD_URL} alt="" style={{ width: "22cqw" }} />
      </Actor>
      <Actor x={81} y={11} show={forgot} delay={200} ease="pop">
        <Tag className="text-[1.9em]">Esqueceu!</Tag>
      </Actor>
      <Actor x={81} y={89} show={forgot} delay={500} ease="pop" z={4}>
        <Tag tone="bad" className="text-[1.6em]">
          -{FORGOTTEN_PENALTY} no fim da rodada
        </Tag>
      </Actor>
    </>
  );
}

const SPECIALS = [
  { kind: "wild", name: "Curinga", text: ["Vira o número", "que você quiser"] },
  { kind: "skip", name: "Passa a vez", text: ["Passa sem mudar", "o valor em jogo"] },
  { kind: "reverse", name: "Inverte", text: ["Muda o sentido", "da roda"] },
] as const;

/** Wild, skip and reverse. */
export function SpecialsStage({ beat }: TutorialStageProps) {
  return (
    <>
      {SPECIALS.map((card, i) => {
        const x = 19 + i * 31;
        const on = beat === i + 1;
        const seen = beat >= i + 1;
        return (
          <div key={card.kind}>
            <Actor x={x} y={36} scale={on ? 1.1 : 1} opacity={seen ? 1 : 0.3} ease="pop" z={on ? 3 : 1}>
              <TCard card={special(card.kind)} w={17} />
            </Actor>
            <Actor x={x} y={71} show={seen} ease="pop">
              <span className="text-[1.7em] font-black text-amber-300">{card.name}</span>
            </Actor>
            <Actor x={x} y={84} show={seen} delay={150}>
              <span className="block text-center text-[1.35em] font-bold leading-tight">
                {card.text[0]}
                <br />
                {card.text[1]}
              </span>
            </Actor>
          </div>
        );
      })}
      <Actor x={31} y={13} show={beat >= 1} delay={300} ease="pop" z={5}>
        <Tag tone="dark" className="text-[1.5em]">
          {MIN_WILD} a {MAX_WILD}
        </Tag>
      </Actor>
      <Actor x={92} y={17} show={beat >= 3} delay={300} rotate={beat >= 3 ? 180 : 0} ms={900} z={5}>
        <img src={`${ART}/sentido.webp`} alt="" style={{ width: "8cqw" }} />
      </Actor>
    </>
  );
}

/** Cards each one took from the table, and what it is worth: fewer cards, more points. */
const TABLE: readonly { who: CastId; cards: number; points: number }[] = [
  { who: "ana", cards: 2, points: 3 },
  { who: "beto", cards: 6, points: 1 },
  { who: "caio", cards: 0, points: 4 },
  { who: "duda", cards: 4, points: 2 },
];

export function ScoreStage({ beat }: TutorialStageProps) {
  return (
    <>
      <Actor x={50} y={9} show={beat < 3} ease="pop">
        <Tag tone="dark" className="text-[1.5em]">
          Acabou o monte e alguém ficou sem cartas
        </Tag>
      </Actor>
      <Actor x={50} y={9} show={beat >= 3} ease="pop">
        <Tag className="text-[1.7em]">{ROUNDS} rodadas: mais pontos vence!</Tag>
      </Actor>
      {TABLE.map(({ who, cards, points }, i) => {
        const x = 17 + i * 22;
        const winner = beat >= 3 && who === "caio";
        return (
          <div key={who}>
            <Actor x={x} y={80} scale={winner ? 1.2 : 1} ease="pop">
              <CastFace who={who} size={9} showName />
            </Actor>
            {Array.from({ length: cards }, (_, k) => (
              <Actor key={k} x={x} y={beat >= 1 ? 58 - k * 4 : -20} delay={i * 80 + k * 90} ms={500} z={k}>
                <TCard card={null} w={7} />
              </Actor>
            ))}
            <Actor x={x} y={95} show={beat >= 1} delay={i * 80}>
              <span className="text-[1.25em] font-bold">
                {cards} {cards === 1 ? "carta" : "cartas"}
              </span>
            </Actor>
            <Actor x={x} y={24} show={beat >= 2} delay={i * 150} scale={winner ? 1.25 : 1} ease="pop" z={9}>
              <Tag tone={points >= 3 ? "good" : "dark"} className={cn("text-[2.1em]")}>
                +{points}
              </Tag>
            </Actor>
          </div>
        );
      })}
      <Actor x={61} y={beat >= 3 ? 66 : 50} show={beat >= 3} ms={700} ease="pop" z={10}>
        <img src={`${ART}/coroa.webp`} alt="" style={{ width: "7cqw" }} />
      </Actor>
    </>
  );
}
