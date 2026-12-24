"use client";
/** Scenes: others meddle (help or boost the monster), and running away. */
import { Actor, CastFace, Icon, Tag, type TutorialStageProps } from "@party-games/ui";
import { FLEE_TARGET } from "./constants";
import { describeEffects } from "./labels";
import {
  BOOST,
  Card,
  HELPER_LEVEL,
  HELPER_POWER,
  HELPER_WEAPON,
  Level,
  MONSTER,
  MY_LEVEL,
  MY_POWER,
  Score,
} from "./tutorial-parts";

/** What the helper is offered. */
const SHARE = 1;
const TREASURES = MONSTER.treasures + BOOST.treasureDelta;

export function MeddleStage({ beat }: TutorialStageProps) {
  const boosted = beat >= 1;
  const helped = beat >= 3;
  return (
    <>
      <Actor x={50} y={9} z={5}>
        <span className="text-[1.5em]">
          <Score
            heroes={MY_POWER + (helped ? HELPER_POWER : 0)}
            monster={MONSTER.level + (boosted ? BOOST.value : 0)}
          />
        </span>
      </Actor>
      <Actor x={63} y={55}>
        <Card id={MONSTER.id} width={24} />
      </Actor>
      {/* A rival throws a modifier on the monster. */}
      <Actor x={93} y={30} show={boosted} ease="pop">
        <CastFace who="caio" size={9} showName />
      </Actor>
      <Actor x={boosted ? 84 : 100} y={boosted ? 63 : 30} rotate={boosted ? 8 : 40} show={boosted} ms={700} z={3}>
        <Card id={BOOST.id} width={17} />
      </Actor>
      <Actor x={84} y={93} show={beat === 1 || beat === 2} ease="pop" z={4}>
        <Tag tone="bad" className="text-[1.5em]">
          Monstro +{BOOST.value}!
        </Tag>
      </Actor>
      {/* You, and whoever comes to help. */}
      <Actor x={13} y={38}>
        <CastFace who="ana" size={11} showName />
      </Actor>
      <Actor x={13} y={61}>
        <Level level={MY_LEVEL} className="text-[1.3em]" />
      </Actor>
      <Actor x={13} y={72}>
        <span className="text-[1.3em] font-black">+{MY_POWER - MY_LEVEL} dos itens</span>
      </Actor>
      <Actor x={helped ? 31 : 36} y={helped ? 38 : 80} show={beat >= 2} ms={700} ease="pop">
        <CastFace who="beto" size={11} showName />
      </Actor>
      <Actor x={31} y={61} show={helped} ease="pop">
        <Level level={HELPER_LEVEL} className="text-[1.3em]" />
      </Actor>
      <Actor x={31} y={72} show={helped}>
        <span className="text-[1.3em] font-black">+{HELPER_POWER - HELPER_LEVEL} da arma</span>
      </Actor>
      <Actor x={45} y={56} show={helped} ease="pop">
        <Card id={HELPER_WEAPON.id} width={13} />
      </Actor>
      <Actor x={28} y={21} show={beat === 2} ease="pop" z={4}>
        <Tag className="text-[1.6em]">
          Me ajuda? <Icon name="chest" /> {SHARE} tesouro
        </Tag>
      </Actor>
      <Actor x={13} y={83} show={beat >= 4} ease="pop">
        <Tag tone="good" className="text-[1.6em]">
          <Icon name="chest" /> {TREASURES - SHARE}
        </Tag>
      </Actor>
      <Actor x={31} y={83} show={beat >= 4} delay={200} ease="pop">
        <Tag tone="good" className="text-[1.6em]">
          <Icon name="chest" /> {SHARE}
        </Tag>
      </Actor>
      <Actor x={48} y={93} show={beat >= 4} delay={300} ease="pop">
        <Tag tone="dark" className="text-[1.3em]">
          Tesouro dividido
        </Tag>
      </Actor>
    </>
  );
}

const DIE = ["die1", "die2", "die3", "die4", "die5", "die6"] as const;

function Die({ value, size }: { value: number; size: number }) {
  return (
    <span className="grid place-items-center rounded-[18%] bg-white text-ink shadow-xl" style={{ width: `${size}cqw`, height: `${size}cqw` }}>
      <span className="leading-none" style={{ fontSize: `${size * 0.8}cqw` }}>
        <Icon name={DIE[value - 1] ?? "die1"} />
      </span>
    </span>
  );
}

const LOW = 2;

export function FleeStage({ beat }: TutorialStageProps) {
  const caught = beat >= 3;
  return (
    <>
      <Actor x={18} y={53}>
        <Card id={MONSTER.id} width={25} />
      </Actor>
      <Actor x={58} y={11}>
        <Tag tone="bad" className="text-[1.8em]">
          Perdeu a briga? Fuja no dado!
        </Tag>
      </Actor>
      <Actor x={50} y={42} rotate={beat >= 1 ? 720 : 0} scale={beat === 1 ? 1.15 : 1} ms={900}>
        <Die value={beat >= 2 ? LOW : 6} size={15} />
      </Actor>
      <Actor x={47} y={69} show={beat >= 2} ease="pop">
        <Tag tone="bad" className="text-[1.7em]">
          Tirou {LOW}: pegou!
        </Tag>
      </Actor>
      {/* The "bad stuff" of this monster: cards leave the hand. */}
      {[0, 1].map((i) => (
        <Actor key={i} x={caught ? 36 + i * 22 : 42 + i * 8} y={caught ? 93 : 87} rotate={caught ? (i ? 45 : -45) : i * 10 - 5} show={beat >= 2} opacity={caught ? 0.4 : 1} ms={1100} delay={i * 150} ease="in">
          <Card id={null} width={9} />
        </Actor>
      ))}
      <Actor x={81} y={31} show={caught} ease="pop">
        <div className="flex flex-col items-center gap-[0.3em] rounded-[0.8em] bg-rose-900 px-[1em] py-[0.6em] text-center ring-[0.2em] ring-rose-400" style={{ width: "31cqw" }}>
          <span className="text-[1.7em] font-black">Coisa Ruim</span>
          <span className="text-[1.4em] font-bold leading-tight">{describeEffects(MONSTER.badStuff)}</span>
        </div>
      </Actor>
      <Actor x={81} y={72} show={beat >= 4} ease="pop">
        <div className="flex items-center gap-[1cqw] rounded-[0.8em] bg-emerald-500 px-[1cqw] py-[1cqw] text-ink" style={{ width: "31cqw" }}>
          <Die value={FLEE_TARGET} size={9} />
          <span className="flex-1 text-center text-[1.6em] font-black leading-tight">
            {FLEE_TARGET} ou mais: escapou!
          </span>
        </div>
      </Actor>
    </>
  );
}
