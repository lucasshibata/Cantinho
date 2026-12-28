"use client";
/** Scenes: others meddle (help or boost the monster), and running away. */
import { StillDie, useDiceThrow } from "@party-games/dice";
import { Actor, CastFace, type TutorialStageProps } from "@party-games/ui";
import { FLEE_TARGET } from "./constants";
import { DICE_SKIN } from "./dice-skin";
import { describeEffects } from "./labels";
import {
  BOOST,
  Badge,
  Box,
  Card,
  Goblin,
  HELPER_LEVEL,
  HELPER_POWER,
  HELPER_WEAPON,
  MONSTER,
  MY_LEVEL,
  MY_POWER,
  Monster,
  Note,
  Score,
  Sign,
  Table,
} from "./tutorial-parts";
import { TV_ART } from "./tv-art";

/** What the helper is offered. */
const SHARE = 1;
const TREASURES = MONSTER.treasures + BOOST.treasureDelta;

/** One hero of the fight: face, level and what the items add. */
function Hero({ who, level, bonus }: { who: "ana" | "beto"; level: number; bonus: string }) {
  return (
    <Box tone={who === "ana" ? "fighting" : "helping"} width={19}>
      <CastFace who={who} size={8} showName />
      <span className="flex items-center gap-[0.5em]">
        <Badge src={TV_ART.medal} size={4.6} dark>
          {level}
        </Badge>
        <span className="whitespace-nowrap text-[1.3em] font-black">{bonus}</span>
      </span>
    </Box>
  );
}

export function MeddleStage({ beat }: TutorialStageProps) {
  const boosted = beat >= 1;
  const helped = beat >= 3;
  return (
    <>
      <Table />
      <Actor x={50} y={12} z={5}>
        <Score
          heroes={MY_POWER + (helped ? HELPER_POWER : 0)}
          monster={MONSTER.level + (boosted ? BOOST.value : 0)}
        />
      </Actor>
      <Actor x={65} y={58}>
        <Monster
          card={MONSTER}
          width={22}
          power={MONSTER.level + (boosted ? BOOST.value : 0)}
          treasures={boosted ? TREASURES : MONSTER.treasures}
        />
      </Actor>
      {/* A rival throws a modifier on the monster. */}
      <Actor x={92} y={35} show={boosted} ease="pop">
        <CastFace who="caio" size={9} showName />
      </Actor>
      <Actor x={boosted ? 88 : 104} y={boosted ? 68 : 30} rotate={boosted ? 8 : 40} show={boosted} ms={700} z={3}>
        <Card id={BOOST.id} width={16} />
      </Actor>
      <Actor x={72} y={92} show={beat === 1 || beat === 2} ease="pop" z={4}>
        <Note className="text-[1.8em]">Monstro +{BOOST.value}!</Note>
      </Actor>
      {/* You, and whoever comes to help. */}
      <Actor x={11} y={55}>
        <Hero who="ana" level={MY_LEVEL} bonus={`+${MY_POWER - MY_LEVEL} itens`} />
      </Actor>
      <Actor x={31} y={helped ? 55 : 72} show={beat >= 2} opacity={helped ? 1 : 0.6} ms={700} ease="pop">
        <Hero who="beto" level={HELPER_LEVEL} bonus={`+${HELPER_POWER - HELPER_LEVEL} arma`} />
      </Actor>
      <Actor x={47} y={67} show={helped} ease="pop">
        <Card id={HELPER_WEAPON.id} width={12} />
      </Actor>
      <Actor x={25.5} y={32} show={beat === 2} ease="pop" z={4}>
        <Note className="text-[1.8em]">
          Me ajuda? Te dou {SHARE} tesouro
        </Note>
      </Actor>
      {[
        { x: 11, count: TREASURES - SHARE },
        { x: 31, count: SHARE },
      ].map((part, i) => (
        <Actor key={part.x} x={part.x} y={83} show={beat >= 4} delay={i * 200} ease="pop">
          <Badge src={TV_ART.chest} size={10}>
            {part.count}
          </Badge>
        </Actor>
      ))}
      <Actor x={62} y={92} show={beat >= 4} delay={300} ease="pop" z={4}>
        <Sign className="text-[1.8em]">Tesouro dividido</Sign>
      </Actor>
    </>
  );
}

function Die({ value, size }: { value: number; size: number }) {
  return (
    <span className="grid leading-none" style={{ fontSize: `${size}cqw` }}>
      <StillDie skin={DICE_SKIN} face={value} />
    </span>
  );
}

/** The die of the escape, thrown in 3D; nothing shows before the throw. */
function FleeDie({ value, size, thrown }: { value: number; size: number; thrown: boolean }) {
  const { trayRef, flying } = useDiceThrow<HTMLSpanElement>({
    rollKey: thrown ? "roll" : null,
    dice: [{ slot: 0, face: String(value) }],
    skin: DICE_SKIN,
  });
  return (
    <span ref={trayRef} className="grid leading-none" style={{ fontSize: `${size}cqw` }}>
      <StillDie skin={DICE_SKIN} face={value} slot={0} hidden={!thrown || flying} />
    </span>
  );
}

const LOW = 2;

export function FleeStage({ beat }: TutorialStageProps) {
  const caught = beat >= 3;
  return (
    <>
      <Table />
      <Actor x={17} y={56}>
        <Monster card={MONSTER} width={24} />
      </Actor>
      <Actor x={50} y={11}>
        <Sign className="text-[2.1em]">Perdeu a briga? Fuja no dado!</Sign>
      </Actor>
      <Actor x={beat >= 1 ? 46 : 38} y={41} show={!caught}>
        <Goblin pose="running" width={19} />
      </Actor>
      <Actor x={46} y={43} show={caught} ease="pop">
        <Goblin pose="beaten" width={20} />
      </Actor>
      <Actor x={65} y={43} opacity={caught ? 0 : 1}>
        <FleeDie value={LOW} size={14} thrown={beat >= 1} />
      </Actor>
      <Actor x={47} y={72} show={beat >= 2} ease="pop">
        <Note className="text-[1.9em]">Tirou {LOW}: pegou!</Note>
      </Actor>
      {/* The "bad stuff" of this monster: cards leave the hand. */}
      {[0, 1].map((i) => (
        <Actor key={i} x={caught ? 39 + i * 22 : 46 + i * 8} y={caught ? 95 : 90} rotate={caught ? (i ? 45 : -45) : i * 10 - 5} show={beat >= 2} opacity={caught ? 0.45 : 1} ms={1100} delay={i * 150} ease="in">
          <Card id={null} width={8} />
        </Actor>
      ))}
      <Actor x={82} y={39} show={caught} ease="pop">
        <Box tone="fighting" width={31}>
          <span className="text-[1.9em] font-black text-rose-300">Coisa Ruim</span>
          <span className="text-[1.5em] font-bold leading-tight">{describeEffects(MONSTER.badStuff)}</span>
        </Box>
      </Actor>
      <Actor x={82} y={77} show={beat >= 4} ease="pop">
        <Box tone="helping" width={31}>
          <span className="flex items-center gap-[1.5cqw]">
            <Die value={FLEE_TARGET} size={8} />
            <span className="text-[1.7em] font-black leading-tight text-emerald-300">
              {FLEE_TARGET} ou mais: escapou!
            </span>
          </span>
        </Box>
      </Actor>
    </>
  );
}
