"use client";

import type { ComponentType } from "react";
import {
  Actor,
  CAST,
  CastFace,
  Finger,
  Icon,
  Phone,
  Tag,
  cn,
  type CastId,
  type GameTutorial,
  type TutorialStageProps,
} from "@party-games/ui";
import { CardView } from "./card-view";
import { HIGH_CARD_VALUE, makeCard } from "./rules";
import { DEFAULT_SETTINGS, winsNeeded } from "./settings";
import { SOUNDS } from "./sounds";
import { CalmHit, impactSound } from "./tutorial-effects";
import { CHARGE_TIMELINE, ChargeStage, ROUNDS_TIMELINE, RoundsStage } from "./tutorial-finale";
import { TOURNAMENT_BEATS, TournamentStage } from "./tutorial-tournament";
import { TutorialTable } from "./table-backdrop";
import { BEATEN_FILTER, TutorialCard } from "./tutorial-card";
import type { Card } from "./types";

/*
 * Tutorial shown before the duel (see packages/ui/src/tutorial). Each stage is a pure function of
 * `beat`; actors stay mounted and glide between beats. Scenes 4 and 5 are in
 * `tutorial-finale.tsx`, scene 6 in `tutorial-tournament.tsx` and the attacks in `tutorial-effects.tsx`.
 */

/** Every scene happens on the stone table. */
function onTable(Scene: ComponentType<TutorialStageProps>) {
  return function TableScene(props: TutorialStageProps) {
    return (
      <>
        <TutorialTable />
        <Scene {...props} />
      </>
    );
  };
}

const WATER = makeCard("water", 7);
const FIRE = makeCard("fire", 7);
const ICE = makeCard("ice", 7);

/** An arrow from the winner to the loser; `length` in cqw. */
function Arrow({ length }: { length: number }) {
  return (
    <svg
      viewBox={`0 0 ${length} 5`}
      aria-hidden="true"
      className="block text-pop-yellow"
      style={{ width: `${length}cqw`, height: "5cqw" }}
    >
      <path
        d={`M0.6 2.5 H${length - 3}`}
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path d={`M${length} 2.5 L${length - 4} 0.2 V4.8 Z`} fill="currentColor" />
    </svg>
  );
}

/** Water beats fire, fire beats ice, ice beats water. */
function TriangleStage({ beat }: TutorialStageProps) {
  // Each card attacks the next one; `kind` is how it beats it.
  const cards = [
    { card: WATER, x: 50, y: 24, kind: "water-fire" },
    { card: FIRE, x: 74, y: 71, kind: "fire-ice" },
    { card: ICE, x: 26, y: 71, kind: "ice-water" },
  ] as const;
  /** Attack that is hitting card `i` in this beat, if any. */
  const hitOn = (i: number) =>
    beat >= 1 && i === beat % 3 ? (cards[beat - 1]?.kind ?? null) : null;
  const arrows = [
    { x: 62, y: 48, rotate: 46, length: 11, label: "Água vence Fogo", tx: 82, ty: 38 },
    { x: 50, y: 70, rotate: 180, length: 22, label: "Fogo vence Gelo", tx: 50, ty: 87 },
    { x: 38, y: 48, rotate: -46, length: 11, label: "Gelo vence Água", tx: 18, ty: 38 },
  ];
  return (
    <>
      {cards.map((item, i) => (
        <Actor
          key={item.card.id}
          x={item.x}
          y={item.y}
          // The pair being explained grows: winner (i) and loser (i + 1).
          scale={beat >= 1 && (i === beat - 1 || i === beat % 3) ? 1.08 : 1}
          delay={beat === 0 ? i * 150 : 0}
          ease="pop"
          z={2}
        >
          <TutorialCard card={item.card} width={16} beaten={hitOn(i)} />
        </Actor>
      ))}
      {cards.map((from, i) => (
        <CalmHit
          key={from.kind}
          kind={from.kind}
          from={from}
          to={cards[(i + 1) % cards.length] ?? from}
          width={16}
          show={beat === i + 1}
        />
      ))}
      {arrows.map((arrow, i) => (
        <Actor
          key={arrow.label}
          x={arrow.x}
          y={arrow.y}
          rotate={arrow.rotate}
          show={beat >= i + 1}
          ease="pop"
          z={1}
        >
          <Arrow length={arrow.length} />
        </Actor>
      ))}
      {arrows.map((arrow, i) => (
        <Actor
          key={arrow.label}
          x={arrow.tx}
          y={arrow.ty}
          show={beat >= i + 1}
          delay={200}
          ease="pop"
          z={7}
        >
          <Tag tone={beat === i + 1 ? "yellow" : "dark"} className="text-[1.6em]">
            {arrow.label}
          </Tag>
        </Actor>
      ))}
    </>
  );
}

const HAND: readonly Card[] = [
  makeCard("fire", 6),
  makeCard("water", 4),
  makeCard("ice", 8),
  makeCard("fire", 11),
  makeCard("ice", 2),
];
const MINE = makeCard("water", 4);
const THEIRS = makeCard("fire", 9);
const PICKED = HAND.findIndex((card) => card.id === MINE.id);
const handX = (i: number) => 12 + i * 19;

/** A card that turns over; face down until `open`. */
function FlipCard({ card, width, open }: { card: Card; width: number; open: boolean }) {
  return (
    <div className="relative aspect-[3/4]" style={{ width: `${width}cqw`, perspective: "60cqw" }}>
      {[null, card].map((face, i) => (
        <div
          key={face ? "face" : "back"}
          className="absolute inset-0"
          style={{
            backfaceVisibility: "hidden",
            transform: `rotateY(${(open ? 180 : 0) + (i === 1 ? 180 : 0)}deg)`,
            transition: "transform 600ms cubic-bezier(0.3, 0.8, 0.3, 1)",
          }}
        >
          <CardView card={face} size="fill" />
        </div>
      ))}
    </div>
  );
}

function Owner({ who, label }: { who: CastId; label: string }) {
  return (
    <div className="flex items-center gap-[0.5em]">
      <CastFace who={who} size={6} />
      <span className="text-[1.6em] font-black">{label}</span>
    </div>
  );
}

/** Each one picks in secret on the phone, and both cards turn over together. */
function SecretStage({ beat }: TutorialStageProps) {
  const sent = beat >= 2;
  const open = beat >= 3;
  const hit = beat >= 4;
  const result = beat >= 5;
  return (
    <>
      <Actor x={17} y={50}>
        <Phone width={30} active={!sent}>
          <TutorialTable tall />
          <div className="relative flex size-full flex-col items-center pt-[10cqw] text-center text-[1.35em]">
            <span
              className="rounded-full bg-ink-2/85 px-[4cqw] font-black"
              style={{ color: CAST.ana.color }}
            >
              {CAST.ana.name}
            </span>
            <span className="mt-[14cqw] px-[6cqw] text-[1.1em] font-black leading-tight">
              {sent ? "Carta jogada!" : "Escolha uma carta"}
            </span>
          </div>
          {HAND.map((card, i) => (
            <Actor
              key={card.id}
              x={i === PICKED && beat >= 1 ? 35 : handX(i)}
              y={i === PICKED && beat >= 1 ? 59 : 82}
              scale={i === PICKED && beat >= 1 ? 2.1 : 1}
              z={i === PICKED ? 2 : 1}
              show={!(i === PICKED && sent)}
              opacity={sent ? 0.45 : 1}
            >
              <div
                className={cn(
                  "rounded-[2cqw] ring-[1.4cqw]",
                  i === PICKED && beat >= 1 ? "ring-pop-yellow" : "ring-transparent",
                )}
              >
                <TutorialCard card={card} width={17.5} />
              </div>
            </Actor>
          ))}
          <Finger
            x={beat >= 1 ? 40 : 70}
            y={beat >= 1 ? 63 : 101}
            down={beat === 1}
            show={!sent}
            size={17}
          />
        </Phone>
      </Actor>

      <Actor x={50} y={15}>
        <Owner who="ana" label="Ana" />
      </Actor>
      <Actor x={80} y={15}>
        <Owner who="beto" label="Beto" />
      </Actor>

      <Actor
        x={sent ? 50 : 20}
        y={sent ? 53 : 75}
        scale={sent ? (result ? 1.1 : 1) : 0.25}
        show={sent}
        ms={700}
        z={2}
      >
        <FlipCard card={MINE} width={18} open={open} />
      </Actor>
      <Actor
        x={80}
        y={beat >= 2 ? 53 : -30}
        scale={result ? 0.9 : 1}
        ms={700}
        delay={beat === 2 ? 400 : 0}
      >
        <div
          style={{
            filter: hit ? BEATEN_FILTER["water-fire"] : "none",
            transition: "filter 600ms ease-out 400ms",
          }}
        >
          <FlipCard card={THEIRS} width={18} open={open} />
        </div>
      </Actor>
      <CalmHit
        kind="water-fire"
        from={{ x: 50, y: 53 }}
        to={{ x: 80, y: 53 }}
        width={18}
        show={hit}
      />

      <Actor x={50} y={80} show={result} ease="pop" z={7}>
        <Tag tone="good" className="text-[1.8em]">
          Ana vence!
        </Tag>
      </Actor>
      <Actor x={65} y={92} show={result} delay={250} ease="pop" z={7}>
        <Tag tone="dark" className="text-[1.5em]">
          Água vence Fogo, mesmo sendo 4 contra 9
        </Tag>
      </Actor>
    </>
  );
}

const LOW = makeCard("fire", 5);
const HIGH = makeCard("fire", 9);

/** Same element: the bigger number wins. */
function ValueStage({ beat }: TutorialStageProps) {
  const compared = beat >= 2;
  const hit = beat >= 3;
  const decided = beat >= 4;
  return (
    <>
      <Actor x={26} y={13}>
        <Owner who="ana" label={CAST.ana.name} />
      </Actor>
      <Actor x={74} y={13}>
        <Owner who="beto" label={CAST.beto.name} />
      </Actor>
      <Actor x={26} y={beat >= 1 ? 57 : -40} scale={hit ? 0.9 : 1} z={2}>
        <TutorialCard card={LOW} width={21} beaten={hit ? "fire-fire" : null} />
      </Actor>
      <CalmHit
        kind="fire-fire"
        from={{ x: 74, y: 57 }}
        to={{ x: 26, y: 57 }}
        width={19}
        // The fire goes out in the end, so the beaten number can be read.
        show={hit && !decided}
      />
      <Actor
        x={74}
        y={beat >= 1 ? 57 : -40}
        scale={decided ? 1.12 : 1}
        delay={150}
        ease="pop"
        z={2}
      >
        <TutorialCard card={HIGH} width={21} />
      </Actor>
      <Actor x={50} y={52} show={compared} ease="pop">
        <span className="whitespace-nowrap text-[4.2em] font-black leading-none">
          {LOW.value} &lt; {HIGH.value}
        </span>
      </Actor>
      <Actor x={74} y={91} show={decided} ease="pop" z={7}>
        <Tag tone="good" className="text-[1.8em]">
          Vence a rodada!
        </Tag>
      </Actor>
    </>
  );
}

const tutorial: GameTutorial = {
  goal: "Vença a maioria das rodadas, uma carta de cada vez. Dá para jogar em Duelo ou em Torneio.",
  scenes: [
    {
      id: "triangle",
      title: "Quem vence quem",
      caption: "Água vence fogo, fogo vence gelo e gelo vence água.",
      beats: [0, 900, 2900, 4900],
      durationMs: 7400,
      Stage: onTable(TriangleStage),
      sounds: [
        { beat: 1, sound: impactSound("water-fire") },
        { beat: 2, sound: impactSound("fire-ice") },
        { beat: 3, sound: impactSound("ice-water") },
      ],
    },
    {
      id: "secret",
      title: "Escolha em segredo",
      caption: "Cada um escolhe uma carta no celular. As duas viram juntas na TV.",
      beats: [0, 900, 1800, 3200, 4300, 6100],
      durationMs: 8600,
      Stage: onTable(SecretStage),
      sounds: [
        { beat: 2, sound: SOUNDS.cardPlayed },
        { beat: 3, sound: SOUNDS.reveal },
        { beat: 4, sound: impactSound("water-fire") },
        { beat: 5, sound: SOUNDS.roundWon },
      ],
    },
    {
      id: "value",
      title: "Mesmo elemento?",
      caption: "Aí vence o maior número. Elemento e número iguais dão empate.",
      beats: [0, 500, 1600, 2700, 4400],
      durationMs: 6700,
      Stage: onTable(ValueStage),
      sounds: [
        { beat: 1, sound: SOUNDS.reveal },
        { beat: 3, sound: impactSound("fire-fire") },
        { beat: 4, sound: SOUNDS.roundWon },
      ],
    },
    {
      id: "special",
      title: `Golpe especial: ${HIGH_CARD_VALUE} ou mais`,
      caption:
        "Quando uma carta forte vence, sai um golpe na TV e no celular. A regra de quem vence não muda.",
      ...CHARGE_TIMELINE,
      Stage: onTable(ChargeStage),
    },
    {
      id: "rounds",
      title: `Melhor de ${DEFAULT_SETTINGS.bestOf}`,
      caption: `Quem vencer ${winsNeeded(DEFAULT_SETTINGS.bestOf)} rodadas primeiro ganha a luta. Empate não conta.`,
      ...ROUNDS_TIMELINE,
      Stage: onTable(RoundsStage),
    },
    {
      id: "tournament",
      title: "Torneio",
      caption: "Uma luta por vez na TV. Quem espera a sua dá palpite no celular.",
      beats: TOURNAMENT_BEATS,
      durationMs: 9000,
      Stage: onTable(TournamentStage),
      sounds: [
        { beat: 1, sound: SOUNDS.cardPlayed },
        { beat: 2, sound: SOUNDS.roundWon },
        { beat: 3, sound: SOUNDS.roundWon },
        { beat: 4, sound: SOUNDS.gameOver },
      ],
    },
  ],
  controls: [
    {
      icon: <Icon name="hand" />,
      label: "Toque numa carta",
      detail: "Um toque já joga, em segredo. Não dá para trocar.",
    },
    {
      icon: <Icon name="timer" />,
      label: "Fique de olho no tempo",
      detail: "Se ele acabar, uma carta da sua mão é sorteada.",
    },
    {
      icon: <Icon name="cards" />,
      label: "Sua mão se completa",
      detail: "No lugar da carta jogada entra uma nova do seu baralho.",
    },
  ],
};

export default tutorial;
