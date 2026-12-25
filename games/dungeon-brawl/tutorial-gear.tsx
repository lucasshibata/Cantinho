"use client";
/** Scenes: equipping and selling, and the race to the top level. */
import { Actor, CastFace, Finger, Phone, type CastId, type TutorialStageProps } from "@party-games/ui";
import { MAX_BUY_LEVEL, SELL_GOLD_PER_LEVEL, WIN_LEVEL } from "./constants";
import { DOLL_IMAGE } from "./equipment-doll";
import { MAP_HEIGHT, MAP_IMAGE, MAP_WIDTH, TILE_SPOT } from "./level-board";
import {
  ARMOR,
  Badge,
  Card,
  Goblin,
  Level,
  MY_LEVEL,
  MY_POWER,
  Monster,
  Note,
  Pic,
  Sign,
  Table,
  WEAPON,
  itemCard,
  monsterOf,
} from "./tutorial-parts";
import { TV_ART } from "./tv-art";

const SOLD = [itemCard("geladeira-nas-costas"), itemCard("capacete-de-panela")];
const GOLD = SOLD.reduce((sum, item) => sum + item.gold, 0);
const LEVELS = Math.floor(GOLD / SELL_GOLD_PER_LEVEL);

export function GearStage({ beat }: TutorialStageProps) {
  const equipped = beat >= 1;
  const picked = beat >= 2;
  const sold = beat >= 3;
  const finger = [
    { x: 30, y: 42 },
    { x: 30, y: 27 },
    { x: 72, y: 62 },
    { x: 77, y: 90 },
  ][Math.min(beat, 3)] ?? { x: 50, y: 90 };
  const level = MY_LEVEL + (beat >= 4 ? LEVELS : 0);
  return (
    <>
      <Table />
      <Actor x={17} y={51}>
        <Phone width={28} active>
          <Actor x={50} y={6}>
            <span className="text-[1.2em] font-black">Suas cartas</span>
          </Actor>
          <Actor x={28} y={26} show={!equipped}>
            <Card id={WEAPON.id} width={44} />
          </Actor>
          {SOLD.map((item, i) => (
            <Actor key={item.id} x={28 + i * 44} y={64} show={!sold}>
              <Card id={item.id} width={42} selected={picked} />
            </Actor>
          ))}
          <Actor x={50} y={89} show={picked} scale={beat === 3 ? 0.93 : 1}>
            <span className="grid place-items-center rounded-[4cqw] bg-violet-500 py-[0.7em] text-[1.4em] font-black text-white" style={{ width: "86cqw" }}>
              {sold ? "Vendido!" : `Vender ${SOLD.length} itens`}
            </span>
          </Actor>
          <Finger x={finger.x} y={finger.y} down={beat >= 1 && beat <= 3} show={beat <= 3 && beat !== 1} size={17} />
        </Phone>
      </Actor>
      <Actor x={50} y={53}>
        <img src={DOLL_IMAGE} alt="" draggable={false} className="block max-w-none" style={{ width: "27cqw" }} />
      </Actor>
      <Actor x={39} y={62}>
        <Card id={ARMOR.id} width={9} />
      </Actor>
      <Actor x={equipped ? 61 : 17} y={equipped ? 57 : 28} show={equipped} ms={800} z={3}>
        <Card id={WEAPON.id} width={11} />
      </Actor>
      <Actor x={50} y={12} scale={beat === 1 ? 1.15 : 1} ease="pop" z={4}>
        <Badge src={TV_ART.heroShield} size={11}>
          {equipped ? MY_POWER + (beat >= 4 ? LEVELS : 0) : MY_POWER - WEAPON.bonus}
        </Badge>
      </Actor>
      <Actor x={84} y={19} scale={beat >= 4 ? 1.15 : 1} ease="pop">
        <Level level={level} size={12} />
      </Actor>
      <Actor x={84} y={50} show={sold} scale={beat === 3 ? 1.1 : 1} ease="pop">
        <Pic src={TV_ART.chest} width={15} />
      </Actor>
      <Actor x={84} y={70} show={sold} ease="pop" z={2}>
        <Sign className="text-[1.9em]">{GOLD} de ouro</Sign>
      </Actor>
      <Actor x={67} y={16} show={beat >= 4} ease="pop">
        <Note className="text-[1.8em]">+{LEVELS} nível!</Note>
      </Actor>
      <Actor x={50} y={92} show={equipped && !sold} ease="pop">
        <Note className="text-[1.8em]">Equipou: +{WEAPON.bonus} de força</Note>
      </Actor>
      <Actor x={64} y={92} show={sold} ease="pop">
        <Note className="text-[1.8em]">Cada {SELL_GOLD_PER_LEVEL} de ouro = 1 nível</Note>
      </Actor>
    </>
  );
}

const LAST_MONSTER = monsterOf("pombo-de-praca");
const RACE: readonly { who: CastId; level: number }[] = [
  { who: "ana", level: MAX_BUY_LEVEL },
  { who: "beto", level: 6 },
  { who: "caio", level: 4 },
  { who: "duda", level: 7 },
];
/** Map height in % of the stage; the width follows from the art. */
const MAP_H = 96;
const MAP_W = (MAP_H * (9 / 16) * MAP_WIDTH) / MAP_HEIGHT;
const MAP_X = 21;

function spotOnStage(level: number) {
  const spot = TILE_SPOT[level] ?? { x: 0, y: 0 };
  return {
    x: MAP_X + (spot.x / MAP_WIDTH - 0.5) * MAP_W,
    y: 50 + (spot.y / MAP_HEIGHT - 0.5) * MAP_H,
  };
}

export function WinStage({ beat }: TutorialStageProps) {
  const won = beat >= 3;
  return (
    <>
      <Table />
      <Actor x={MAP_X} y={50}>
        <img src={MAP_IMAGE} alt="" draggable={false} className="block max-w-none" style={{ width: `${MAP_W}cqw` }} />
      </Actor>
      {RACE.map((racer) => {
        const level = racer.who === "ana" && won ? WIN_LEVEL : racer.level;
        const spot = spotOnStage(level);
        return (
          <Actor key={racer.who} x={spot.x} y={spot.y} scale={racer.who === "ana" && beat >= 1 ? 1.35 : 1} ms={900} ease="pop" z={racer.who === "ana" ? 3 : 2}>
            <span className="relative block">
              {racer.who === "ana" && (
                <span className="absolute -top-[2.7cqw] left-1/2 z-10 -translate-x-1/2">
                  <Pic src={TV_ART.crown} width={4.4} />
                </span>
              )}
              <CastFace who={racer.who} size={6} />
            </span>
          </Actor>
        );
      })}
      <Actor x={69} y={12}>
        <Sign className="text-[2.2em]">
          {won ? `Nível ${WIN_LEVEL}: venceu!` : `Ana está no nível ${MAX_BUY_LEVEL}`}
        </Sign>
      </Actor>
      <Actor x={beat >= 2 ? (won ? 57 : 69) : 112} y={52} rotate={won ? -8 : 0} scale={won ? 0.85 : 1} opacity={won ? 0.5 : 1} show={beat >= 2} ms={700}>
        <Monster card={LAST_MONSTER} width={23} />
      </Actor>
      <Actor x={57} y={54} rotate={-8} show={won} ease="pop" z={4}>
        <Note className="text-[2.2em]">Derrotado!</Note>
      </Actor>
      <Actor x={84} y={52} show={won} delay={200} ease="pop">
        <Goblin pose="cheering" width={25} />
      </Actor>
      <Actor x={69} y={91} show={beat >= 1} ease="pop">
        <Note className="text-[1.65em]">O nível {WIN_LEVEL} só vem matando monstro</Note>
      </Actor>
    </>
  );
}
