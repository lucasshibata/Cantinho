"use client";

import { Actor, CastFace, Tag, Icon, type CastId, type GameTutorial } from "@party-games/ui";
import { Fragment } from "react";
import { ACTION_ART, ALL_ART, ART, frame } from "./art";
import {
  AID_GAIN,
  COUP_COST,
  FORCED_COUP_COINS,
  HAND_SIZE,
  ODD_JOB_GAIN,
  START_COINS,
  STRIKE_COST,
  TAX_GAIN,
} from "./constants";
import { CharacterTag, Glyph, InfluenceCard, Picture, TutorialHarbor, TutorialMascot } from "./look";
import { ACTION_TEXT, CHARACTER_GUIDE, CHARACTER_NAME } from "./text";
import { CHARACTERS, type ActionKind, type Character } from "./types";

/* Tutorial shown before the match (see packages/ui/src/tutorial/README.md). */

interface StageProps {
  beat: number;
}

function Coins({ count }: { count: number }) {
  return (
    <Tag>
      <Glyph src={ART.coin} /> {count}
    </Tag>
  );
}

/** Two secret influences: lose one, lose both, out. */
function InfluenceStage({ beat }: StageProps) {
  const seen = beat >= 1;
  const out = beat >= 4;
  const hand: readonly Character[] = ["treasurer", "guardian"];
  return (
    <>
      <TutorialHarbor />
      <TutorialMascot pose={out ? "triste" : beat >= 2 ? "susto" : "acena"} x={90} y={82} size={15} />
      <Actor x={18} y={42} opacity={out ? 0.35 : 1}>
        <CastFace who="ana" size={14} showName className="text-[1.8em]" />
      </Actor>
      <Actor x={18} y={74} opacity={out ? 0.35 : 1} className="text-[2em]">
        <Coins count={START_COINS} />
      </Actor>
      {hand.map((character, i) => {
        const lost = beat >= i + 2;
        return (
          <Actor key={character} x={46 + i * 22} y={49} rotate={lost ? (i === 0 ? -6 : 6) : 0} scale={beat === i + 2 ? 1.08 : 1} ease="pop">
            <InfluenceCard character={seen ? character : null} lost={lost} width="17cqw" />
          </Actor>
        );
      })}
      <Actor x={57} y={12} show={beat === 1} ease="pop" className="text-[1.8em]">
        <Tag tone="dark">
          <Icon name="eye" /> Só você vê as suas
        </Tag>
      </Actor>
      <Actor x={57} y={12} show={beat === 2} ease="pop" className="text-[1.8em]">
        <Tag tone="dark">Perdeu uma: você escolhe qual</Tag>
      </Actor>
      <Actor x={57} y={12} show={beat >= 3} ease="pop" className="text-[1.8em]">
        <Tag tone="bad">Perdeu as duas</Tag>
      </Actor>
      <Actor x={57} y={88} show={out} ease="pop" className="text-[2.4em]">
        <Tag tone="bad">
          <Glyph src={ART.skull} /> Fora do jogo
        </Tag>
      </Actor>
    </>
  );
}

const GENERAL: readonly { kind: ActionKind; effect: string }[] = [
  { kind: "odd_job", effect: `+${ODD_JOB_GAIN} moeda` },
  { kind: "aid", effect: `+${AID_GAIN} moedas` },
  { kind: "coup", effect: `Pague ${COUP_COST}` },
];

/** Four turns of Ana: Bico, Ajuda, Ajuda, Golpe. */
const AFTER_ODD_JOB = START_COINS + ODD_JOB_GAIN;
const COINS_BY_BEAT = [
  START_COINS,
  AFTER_ODD_JOB,
  AFTER_ODD_JOB + AID_GAIN,
  AFTER_ODD_JOB + AID_GAIN * 2,
  AFTER_ODD_JOB + AID_GAIN * 2 - COUP_COST,
];
const PICK_BY_BEAT: readonly (ActionKind | null)[] = [null, "odd_job", "aid", "aid", "coup"];

function TurnStage({ beat }: StageProps) {
  const coup = beat >= 4;
  return (
    <>
      <TutorialHarbor />
      <Actor x={13} y={24}>
        <CastFace who="ana" size={11} showName className="text-[1.6em]" />
      </Actor>
      <Actor x={13} y={50} scale={beat > 0 ? 1.1 : 1} className="text-[2.6em]">
        <Coins count={COINS_BY_BEAT[beat] ?? START_COINS} />
      </Actor>
      <Actor x={13} y={68} className="text-[1.7em]">
        <Tag tone="dark">{Math.max(beat, 1)}ª vez</Tag>
      </Actor>
      {GENERAL.map(({ kind, effect }, i) => {
        const picked = PICK_BY_BEAT[beat] === kind;
        return (
          <Actor key={kind} x={38 + i * 23} y={28} scale={picked ? 1.1 : 1} opacity={beat === 0 || picked ? 1 : 0.4} ease="pop">
            <div
              className="flex w-[21cqw] flex-col items-center gap-[0.6cqw] py-[1.6cqw]"
              style={frame(picked ? "turn" : "plate", "1.6cqw")}
            >
              <Picture src={ACTION_ART[kind]} className="size-[8cqw]" />
              <span className="whitespace-nowrap text-[1.45em] leading-none">{ACTION_TEXT[kind].name}</span>
              <span className="text-[1.5em] leading-none text-pop-yellow">{effect}</span>
            </div>
          </Actor>
        );
      })}
      <Actor x={38} y={76} opacity={coup ? 1 : 0.5}>
        <CastFace who="beto" size={10} showName className="text-[1.6em]" />
      </Actor>
      <Actor x={53} y={76} opacity={coup ? 1 : 0.5}>
        <InfluenceCard character={coup ? "smuggler" : null} lost={coup} width="10cqw" />
      </Actor>
      <Actor x={65} y={76} opacity={coup ? 1 : 0.5}>
        <InfluenceCard character={null} width="10cqw" />
      </Actor>
      <Actor x={85} y={76} show={coup} delay={300} ease="pop" className="text-[1.8em]">
        <Tag tone="bad">Beto perde 1</Tag>
      </Actor>
    </>
  );
}

function CharactersStage({ beat }: StageProps) {
  const bluffing = beat >= 3;
  const paid = beat >= 4;
  return (
    <>
      <TutorialHarbor />
      {CHARACTERS.map((character, i) => {
        const guide = CHARACTER_GUIDE[character];
        const dim = bluffing && character !== "treasurer" ? 0.3 : 1;
        return (
          <Fragment key={character}>
            <Actor x={10 + i * 20} y={22} delay={i * 80} opacity={dim} scale={bluffing && character === "treasurer" ? 1.1 : 1}>
              <InfluenceCard character={character} width="12cqw" />
            </Actor>
            <Actor x={10 + i * 20} y={47} show={beat >= 1} opacity={dim} delay={i * 80}>
              <p className="w-[18cqw] text-center text-[1.4em] leading-none">{guide.action ?? "Sem ação"}</p>
            </Actor>
            <Actor x={10 + i * 20} y={61} show={beat >= 2} opacity={dim} delay={i * 80}>
              <p className="w-[18cqw] text-center text-[1.4em] leading-none text-pop-yellow">{guide.blocks}</p>
            </Actor>
          </Fragment>
        );
      })}
      <Actor x={9} y={80} show={bluffing}>
        <CastFace who="ana" size={9} showName className="text-[1.5em]" />
      </Actor>
      <Actor x={21} y={80} show={bluffing}>
        <InfluenceCard character="smuggler" width="8cqw" />
      </Actor>
      <Actor x={31} y={80} show={bluffing}>
        <InfluenceCard character="spy" width="8cqw" />
      </Actor>
      <Actor x={56} y={73} show={bluffing} ease="pop" className="text-[1.8em]">
        <Tag tone="dark">Tenho o {CHARACTER_NAME.treasurer}!</Tag>
      </Actor>
      <Actor x={56} y={88} show={paid} ease="pop" className="text-[1.6em]">
        <Tag>Ninguém contestou</Tag>
      </Actor>
      <Actor x={85} y={80} show={paid} delay={300} ease="pop" className="text-[2.4em]">
        <Tag tone="good">
          +{TAX_GAIN} <Glyph src={ART.coin} />
        </Tag>
      </Actor>
    </>
  );
}

/** One side of the challenge scene: who claims, who doubts and the two cards of the claimant. */
function Duel({
  x,
  claimant,
  challenger,
  show,
  claimed,
  challenged,
  cards,
}: {
  x: number;
  claimant: CastId;
  challenger: CastId;
  show: boolean;
  claimed: boolean;
  challenged: boolean;
  cards: readonly { character: Character | null; lost?: boolean }[];
}) {
  return (
    <>
      <Actor x={x - 13} y={18} show={show}>
        <CastFace who={claimant} size={8} showName className="text-[1.5em]" />
      </Actor>
      <Actor x={x + 13} y={18} show={show} opacity={challenged ? 1 : 0.4}>
        <CastFace who={challenger} size={8} showName className="text-[1.5em]" />
      </Actor>
      <Actor x={x - 6} y={39} show={show && claimed} ease="pop" className="text-[1.6em]">
        <Tag tone="dark">Tenho o {CHARACTER_NAME.treasurer}!</Tag>
      </Actor>
      <Actor x={x + 8} y={50} show={show && challenged} ease="pop" className="text-[1.6em]">
        <Tag tone="bad">Contesto!</Tag>
      </Actor>
      {cards.map((card, i) => (
        <Actor key={i} x={x - 6 + i * 12} y={70} show={show} scale={card.lost ? 0.94 : 1}>
          <InfluenceCard character={card.character} lost={card.lost} width="10cqw" />
        </Actor>
      ))}
    </>
  );
}

function ChallengeStage({ beat }: StageProps) {
  const caught = beat >= 2;
  const right = beat >= 3;
  const proven = beat >= 4;
  const swapped = beat >= 5;
  return (
    <>
      <TutorialHarbor />
      <Actor x={50} y={50}>
        <div className="h-[46cqw] w-[0.3cqw] bg-white/20" />
      </Actor>
      <Duel
        x={25}
        claimant="ana"
        challenger="beto"
        show
        claimed
        challenged={beat >= 1}
        cards={[
          // Only the lost one is turned over.
          { character: null },
          { character: caught ? "spy" : null, lost: caught },
        ]}
      />
      <Duel
        x={75}
        claimant="caio"
        challenger="duda"
        show={right}
        claimed={right}
        challenged={right}
        cards={[{ character: proven && !swapped ? "treasurer" : null }, { character: null }]}
      />
      <Actor x={25} y={91} show={caught} ease="pop" className="text-[1.7em]">
        <Tag tone="bad">Blefe! Ana perde 1</Tag>
      </Actor>
      <Actor x={75} y={91} show={proven && !swapped} ease="pop" className="text-[1.7em]">
        <Tag tone="good">Verdade! Duda perde 1</Tag>
      </Actor>
      <Actor x={75} y={91} show={swapped} ease="pop" className="text-[1.7em]">
        <Tag tone="good">Carta nova e +{TAX_GAIN} moedas</Tag>
      </Actor>
    </>
  );
}

/** Ana attacks with the Sombra, Beto bluffs the Guardiã and loses both influences. */
const ANA_COINS = STRIKE_COST + 1;

function BlockStage({ beat }: StageProps) {
  const attacked = beat >= 1;
  const blocked = beat >= 2;
  const doubted = beat >= 3;
  const caught = beat >= 4;
  const hit = beat >= 5;
  return (
    <>
      <TutorialHarbor />
      <TutorialMascot pose={hit ? "susto" : caught ? "ri" : doubted ? "acusa" : blocked ? "nervoso" : "desconfia"} x={12} y={82} size={16} />
      <Actor x={12} y={26}>
        <CastFace who="ana" size={11} showName className="text-[1.6em]" />
      </Actor>
      <Actor x={12} y={54} className="text-[2.2em]">
        <Coins count={attacked ? ANA_COINS - STRIKE_COST : ANA_COINS} />
      </Actor>
      <Actor x={82} y={24} opacity={hit ? 0.4 : 1}>
        <CastFace who="beto" size={11} showName className="text-[1.6em]" />
      </Actor>
      <Actor x={75} y={68}>
        <InfluenceCard character={caught ? "spy" : null} lost={caught} width="11cqw" />
      </Actor>
      <Actor x={89} y={68}>
        <InfluenceCard character={hit ? "treasurer" : null} lost={hit} width="11cqw" />
      </Actor>
      <Actor x={42} y={16} show={attacked} ease="pop" className="text-[1.7em]">
        <CharacterTag character="shadow" /> <Tag tone="dark">Ataco Beto!</Tag>
      </Actor>
      <Actor x={48} y={35} show={blocked} opacity={caught ? 0.35 : 1} ease="pop" className="text-[1.7em]">
        <CharacterTag character="guardian" /> <Tag tone="dark">Bloqueio!</Tag>
      </Actor>
      <Actor x={40} y={54} show={doubted} ease="pop" className="text-[1.7em]">
        <Tag tone="bad">Contesto o bloqueio!</Tag>
      </Actor>
      <Actor x={38} y={90} show={beat === 2} ease="pop" className="text-[1.6em]">
        <Tag>Se ficar assim, as {STRIKE_COST} moedas se perdem</Tag>
      </Actor>
      <Actor x={42} y={74} show={caught} ease="pop" className="text-[1.6em]">
        <Tag tone="bad">Era blefe: perde 1</Tag>
      </Actor>
      <Actor x={42} y={88} show={hit} ease="pop" className="text-[1.6em]">
        <Tag tone="bad">E a Sombra acerta: perde a outra</Tag>
      </Actor>
    </>
  );
}

const control = (src: string) => <Glyph src={src} className="text-[1.4em]" />;

const tutorial: GameTutorial = {
  goal: `Blefe e desconfie. Quem perde as ${HAND_SIZE} influências sai, e vence quem sobrar.`,
  art: ALL_ART,
  scenes: [
    {
      id: "influences",
      title: `${HAND_SIZE} influências secretas`,
      caption: "Suas cartas são suas vidas. Carta perdida fica aberta na mesa até o fim.",
      beats: [0, 1300, 3200, 5000, 6200],
      durationMs: 8800,
      Stage: InfluenceStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 2, sound: "hit" },
        { beat: 3, sound: "hit" },
        { beat: 4, sound: "death" },
      ],
    },
    {
      id: "turn",
      title: "Sua vez: junte moedas",
      caption: `Golpe custa ${COUP_COST} e não tem defesa. Com ${FORCED_COUP_COINS} moedas ou mais, é obrigatório.`,
      beats: [0, 1200, 2800, 4400, 6200],
      durationMs: 9200,
      Stage: TurnStage,
      sounds: [
        { beat: 1, sound: "coin" },
        { beat: 2, sound: "coin" },
        { beat: 3, sound: "coin" },
        { beat: 4, sound: "hit" },
      ],
    },
    {
      id: "characters",
      title: "Personagens e blefe",
      caption: "Você pode declarar qualquer personagem, mesmo sem ter a carta.",
      beats: [0, 800, 2800, 5000, 7000],
      durationMs: 10000,
      Stage: CharactersStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 3, sound: "card" },
        { beat: 4, sound: "coin" },
      ],
    },
    {
      id: "challenge",
      title: "Duvidou? Conteste",
      caption: "Qualquer um contesta. Quem estiver errado perde uma influência.",
      beats: [0, 1300, 2700, 5000, 6600, 8600],
      durationMs: 11000,
      Stage: ChallengeStage,
      sounds: [
        { beat: 1, sound: "roll" },
        { beat: 2, sound: "wrong" },
        { beat: 3, sound: "roll" },
        { beat: 4, sound: "match" },
        { beat: 5, sound: "coin" },
      ],
    },
    {
      id: "block",
      title: "Bloqueio também é blefe",
      caption: "Só o alvo barra a Sombra ou o roubo. E o bloqueio pode ser contestado.",
      beats: [0, 1000, 2800, 5000, 6600, 8400],
      durationMs: 11000,
      Stage: BlockStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 2, sound: "bounce" },
        { beat: 3, sound: "roll" },
        { beat: 4, sound: "wrong" },
        { beat: 5, sound: "death" },
      ],
    },
  ],
  controls: [
    { icon: control(ART.cardBack), label: "Segure para espiar", detail: "Suas cartas ficam escondidas até você segurar." },
    { icon: control(ACTION_ART.odd_job), label: "Toque numa ação", detail: "Só aparece o que vale agora. Depois escolha o alvo, se precisar." },
    { icon: control(ART.challenge), label: "Toque em Contestar", detail: "Quando achar que a pessoa está blefando." },
    { icon: control(ART.block), label: "Toque em Bloquear", detail: "Escolha o personagem que você diz ter." },
    { icon: <Icon name="check" />, label: "Toque em Deixar passar", detail: "Se o tempo acabar, você passa sozinho." },
  ],
};

export default tutorial;
