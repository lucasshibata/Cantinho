"use client";

import { Actor, CastFace, Finger, Icon, Phone, Tag, cn, type CastId, type GameTutorial } from "@party-games/ui";
import { ALL_ART, ART, chipArt, frame, potArt } from "./art";
import { CardView } from "./card-view";
import { DEFAULT_CONFIG } from "./constants";
import { chips } from "./format";
import { Picture, TutorialMascot, TutorialRoom } from "./look";
import { SOUNDS } from "./sounds";
import type { Card } from "./types";

/* Tutorial shown before the match (see packages/ui/src/tutorial/README.md). */

interface StageProps {
  beat: number;
}

const BIG = DEFAULT_CONFIG.smallBlind * 2;

/** Hold the cards to peek, let go to hide. */
function PeekStage({ beat }: StageProps) {
  const open = beat === 1 || beat === 2;
  return (
    <>
      <TutorialRoom />
      <TutorialMascot pose={open ? "blefe" : beat === 3 ? "comemora" : "acena"} x={17} y={62} size={22} />
      <Actor x={50} y={50}>
        <Phone width={30} active>
          <div className="absolute inset-0 bg-cover bg-center opacity-40" style={{ backgroundImage: `url(${ART.phoneScenery})` }} />
          {(["As", "Kd"] as const).map((card, i) => (
            <Actor key={card} x={30 + i * 40} y={42} rotate={i === 0 ? -5 : 5}>
              <CardView card={open ? card : null} width="36cqw" />
            </Actor>
          ))}
          <Actor x={50} y={78} className="text-[1.5em] font-black">
            {open ? "Ás e rei" : "Segure para ver"}
          </Actor>
          <Finger x={50} y={50} down={open} show size={26} />
        </Phone>
      </Actor>
      <Actor x={82} y={46} show={beat === 2} ease="pop" className="text-[1.8em]">
        <Tag>Só você vê</Tag>
      </Actor>
      <Actor x={82} y={46} show={beat === 3} ease="pop" className="text-[1.8em]">
        <Tag tone="good">Soltou, escondeu</Tag>
      </Actor>
    </>
  );
}

const BOARD: readonly Card[] = ["Ah", "7c", "2d", "Ks", "9h"];
/** Beat in which each board card turns over: flop, turn and river. */
const BOARD_BEAT = [1, 1, 1, 2, 3];
/** Two pair, aces and kings, with the nine. */
const BEST: ReadonlySet<Card> = new Set<Card>(["Ah", "Ks", "9h", "As", "Kd"]);

function BoardStage({ beat }: StageProps) {
  const done = beat >= 4;
  const names = ["", "Flop", "Turn", "River", "Dois pares!"];
  return (
    <>
      <TutorialRoom table />
      <TutorialMascot pose={done ? "comemora" : beat === 0 ? "pensa" : "distribui"} x={82} y={76} size={19} />
      <Actor x={50} y={9} show={beat >= 1} className="text-[2.2em]">
        <Tag tone={done ? "good" : "dark"}>{names[beat] ?? ""}</Tag>
      </Actor>
      {BOARD.map((card, i) => (
        <Actor key={card} x={22 + i * 14} y={38}>
          <CardView card={beat >= (BOARD_BEAT[i] ?? 0) ? card : null} width="12cqw" highlight={done && BEST.has(card)} dim={done && !BEST.has(card)} />
        </Actor>
      ))}
      {(["As", "Kd"] as const).map((card, i) => (
        <Actor key={card} x={43 + i * 14} y={80}>
          <CardView card={card} width="12cqw" highlight={done} />
        </Actor>
      ))}
      <Actor x={20} y={80} className="text-[1.7em] font-black">
        Suas cartas
      </Actor>
    </>
  );
}

const MOVES: readonly { who: CastId; label: string; tone: "dark" | "good" | "bad"; bet: number }[] = [
  { who: "ana", label: "Aposta", tone: "good", bet: BIG * 2 },
  { who: "beto", label: "Paga", tone: "good", bet: BIG * 2 },
  { who: "caio", label: "Desiste", tone: "bad", bet: 0 },
];

/** Ana bets, Beto calls, Caio folds; the bets become the pot. */
function BetStage({ beat }: StageProps) {
  const collected = beat >= 4;
  return (
    <>
      <TutorialRoom table />
      {MOVES.map(({ who, label, tone, bet }, i) => {
        const x = 20 + i * 30;
        const acted = beat > i;
        const out = acted && bet === 0;
        return [
          <Actor key={who} x={x} y={72} opacity={out ? 0.4 : 1} scale={beat === i + 1 ? 1.12 : 1}>
            <CastFace who={who} size={11} showName />
          </Actor>,
          <Actor key={`${who}-label`} x={x} y={49} show={beat === i + 1} ease="pop" className="text-[1.8em]">
            <Tag tone={tone}>{label}</Tag>
          </Actor>,
          bet > 0 && (
            <Actor key={`${who}-bet`} x={collected ? 50 : x} y={collected ? 22 : acted ? 36 : 64} show={acted && !collected} className="text-[1.9em] font-black">
              <span className="flex items-center gap-[0.3em] rounded-full bg-ink-2 px-[0.6em] py-[0.15em]">
                <Picture src={chipArt(bet, BIG)} className="size-[1.2em]" /> {chips(bet)}
              </span>
            </Actor>
          ),
        ];
      })}
      <Actor x={50} y={16} scale={collected ? 1.2 : 1} className="text-[2.2em]">
        <Tag>
          {collected && <Picture src={potArt(BIG * 40, BIG)} className="h-[1.3em]" />} Pote {chips(collected ? BIG * 4 : 0)}
        </Tag>
      </Actor>
    </>
  );
}

const LADDER: readonly { name: string; cards: readonly Card[]; used: number }[] = [
  { name: "Par", cards: ["Qs", "Qh", "9d", "6c", "2s"], used: 2 },
  { name: "Trinca", cards: ["7s", "7h", "7d", "Kc", "4s"], used: 3 },
  { name: "Sequência", cards: ["5h", "6s", "7c", "8d", "9h"], used: 5 },
  { name: "Flush", cards: ["Ah", "Jh", "8h", "5h", "2h"], used: 5 },
];

function RankingStage({ beat }: StageProps) {
  return (
    <>
      <TutorialRoom />
      <TutorialMascot pose={beat >= 4 ? "all-in" : "pensa"} x={9} y={78} size={15} />
      {LADDER.map(({ name, cards, used }, row) => (
        <Actor key={name} x={beat > row ? 50 : -60} y={14 + row * 24} scale={beat === row + 1 ? 1.05 : 1}>
          <div
            className={cn("flex w-[66cqw] items-center justify-between px-[2.5cqw] py-[0.8cqw]", beat === row + 1 && "text-ink")}
            style={frame(beat === row + 1 ? "turn" : "plate", "1.6cqw")}
          >
            <span className="text-[2em] font-black">{name}</span>
            <span className="flex gap-[0.8cqw]">
              {cards.map((card, i) => (
                <CardView key={card} card={card} width="6.2cqw" dim={i >= used} />
              ))}
            </span>
          </div>
        </Actor>
      ))}
    </>
  );
}

/** Two pair beats a pair; the pot goes to Ana. */
function ShowdownStage({ beat }: StageProps) {
  const hands: readonly { who: CastId; x: number; cards: readonly Card[]; name: string; wins: boolean }[] = [
    { who: "ana", x: 26, cards: ["As", "Kd"], name: "Dois pares", wins: true },
    { who: "beto", x: 74, cards: ["Ad", "Qc"], name: "Par de ases", wins: false },
  ];
  const decided = beat >= 3;
  return (
    <>
      <TutorialRoom table />
      <TutorialMascot pose={decided ? "comemora" : beat === 0 ? "pensa" : "susto"} x={50} y={80} size={17} />
      {hands.map(({ who, x, cards, name, wins }, i) => (
        <Actor key={who} x={x} y={50} opacity={decided && !wins ? 0.5 : 1} scale={decided && wins ? 1.1 : 1}>
          <div className="flex flex-col items-center gap-[1.5cqw]">
            <CastFace who={who} size={9} showName />
            <span className="flex gap-[1cqw]">
              {cards.map((card) => (
                <CardView key={card} card={beat > i ? card : null} width="11cqw" highlight={decided && wins} />
              ))}
            </span>
            <span className={cn("text-[1.7em] font-black", beat <= i && "opacity-0")}>{name}</span>
          </div>
        </Actor>
      ))}
      <Actor x={decided ? 26 : 50} y={decided ? 8 : 50} className="text-[2em]" z={2}>
        <Tag tone={decided ? "good" : "dark"}>
          <Picture src={potArt(BIG * 40, BIG)} className="h-[1.3em]" /> {decided ? "+" : ""}
          {chips(BIG * 4)}
        </Tag>
      </Actor>
    </>
  );
}

const tutorial: GameTutorial = {
  goal: "Ganhe fichas com a melhor mão de 5 cartas, ou fazendo todos os outros desistirem.",
  scenes: [
    {
      id: "peek",
      title: "Suas duas cartas",
      caption: "Elas ficam viradas no celular. Segure para espiar e solte para esconder.",
      beats: [0, 1200, 2600, 4600],
      durationMs: 7500,
      Stage: PeekStage,
      sounds: [
        { beat: 0, sound: SOUNDS.deal },
        { beat: 1, sound: SOUNDS.flip },
        { beat: 3, sound: SOUNDS.flip },
      ],
    },
    {
      id: "board",
      title: "Cinco cartas na mesa",
      caption: "Elas são de todos. Vale a melhor mão de 5 entre as 7 cartas.",
      beats: [0, 1200, 3000, 4500, 6000],
      durationMs: 9500,
      Stage: BoardStage,
      sounds: [
        { beat: 0, sound: SOUNDS.shuffle },
        { beat: 1, sound: SOUNDS.flip },
        { beat: 2, sound: SOUNDS.flip },
        { beat: 3, sound: SOUNDS.flip },
        { beat: 4, sound: SOUNDS.turn },
      ],
    },
    {
      id: "bet",
      title: "Aposte a cada rodada",
      caption: "Para continuar, pague a aposta. Sem aposta na mesa, você pode só passar.",
      beats: [0, 1000, 2700, 4400, 6100],
      durationMs: 9000,
      Stage: BetStage,
      sounds: [
        { beat: 0, sound: SOUNDS.turn },
        { beat: 1, sound: SOUNDS.chips },
        { beat: 2, sound: SOUNDS.chips },
        { beat: 3, sound: SOUNDS.fold },
        { beat: 4, sound: SOUNDS.collect },
      ],
    },
    {
      id: "ranking",
      title: "Qual mão ganha?",
      caption: "Da mais fraca para a mais forte. A lista completa fica no seu celular.",
      beats: [0, 500, 2000, 3500, 5000],
      durationMs: 9000,
      Stage: RankingStage,
      sounds: [
        { beat: 1, sound: SOUNDS.deal },
        { beat: 2, sound: SOUNDS.deal },
        { beat: 3, sound: SOUNDS.deal },
        { beat: 4, sound: SOUNDS.deal },
      ],
    },
    {
      id: "showdown",
      title: "Quem fica mostra as cartas",
      caption: "A melhor mão leva o pote. Mãos iguais dividem.",
      beats: [0, 1000, 2500, 4200],
      durationMs: 8000,
      Stage: ShowdownStage,
      sounds: [
        { beat: 1, sound: SOUNDS.flip },
        { beat: 2, sound: SOUNDS.flip },
        { beat: 3, sound: SOUNDS.win },
      ],
    },
  ],
  controls: [
    { icon: <Icon name="eye" />, label: "Segure as cartas para ver", detail: "Solte e elas se escondem na hora." },
    { icon: <Icon name="hand" />, label: "Passar, Pagar ou Desistir", detail: "Só aparecem os botões que valem na sua vez." },
    { icon: <Icon name="coins" />, label: "Aposte com a barra", detail: "Ou use os atalhos: mínimo, meio pote, pote e all-in." },
    { icon: <Icon name="zap" />, label: "Escolha antes da sua vez", detail: "Deixe marcado desistir, passar ou pagar qualquer aposta." },
  ],
  art: ALL_ART,
};

export default tutorial;
