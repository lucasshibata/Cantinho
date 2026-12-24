"use client";
/** Scenes: equipping and selling, and the race to the top level. */
import { Actor, CastFace, Finger, Icon, Phone, Tag, type CastId, type TutorialStageProps } from "@party-games/ui";
import { MAX_BUY_LEVEL, SELL_GOLD_PER_LEVEL, WIN_LEVEL } from "./constants";
import { DOLL_IMAGE } from "./equipment-doll";
import { MAP_HEIGHT, MAP_IMAGE, MAP_WIDTH, TILE_SPOT } from "./level-board";
import { ARMOR, Card, itemCard, Level, monsterOf, MY_LEVEL, MY_POWER, WEAPON } from "./tutorial-parts";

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
      <Actor x={17} y={51}>
        <Phone width={28} active>
          <Actor x={50} y={6}>
            <span className="text-[1.2em] font-black">Suas cartas</span>
          </Actor>
          <Actor x={28} y={28} show={!equipped}>
            <Card id={WEAPON.id} width={44} />
          </Actor>
          {SOLD.map((item, i) => (
            <Actor key={item.id} x={28 + i * 44} y={62} show={!sold}>
              <Card id={item.id} width={42} selected={picked} />
            </Actor>
          ))}
          <Actor x={50} y={89} show={picked} scale={beat === 3 ? 0.93 : 1}>
            <span className="grid place-items-center rounded-full bg-pop-yellow py-[0.6em] text-[1.3em] font-black text-ink" style={{ width: "86cqw" }}>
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
      <Actor x={50} y={10} scale={beat === 1 ? 1.2 : 1} ease="pop">
        <Tag className="text-[2em]">
          <Icon name="swords" /> {equipped ? MY_POWER + (beat >= 4 ? LEVELS : 0) : MY_POWER - WEAPON.bonus}
        </Tag>
      </Actor>
      <Actor x={83} y={37} scale={beat === 3 ? 1.15 : 1} show={sold} ease="pop">
        <Tag tone="dark" className="text-[2em]">
          <Icon name="coins" /> {GOLD}
        </Tag>
      </Actor>
      <Actor x={83} y={16} scale={beat >= 4 ? 1.25 : 1} ease="pop">
        <Level level={level} className="text-[1.7em]" />
      </Actor>
      <Actor x={83} y={58} show={beat >= 4} ease="pop">
        <Tag tone="good" className="text-[1.5em]">
          +{LEVELS} nível!
        </Tag>
      </Actor>
      <Actor x={50} y={91} show={equipped && beat < 3} ease="pop">
        <Tag tone="good" className="text-[1.5em]">
          Equipou: +{WEAPON.bonus}
        </Tag>
      </Actor>
      <Actor x={64} y={91} show={beat >= 3} ease="pop">
        <Tag tone="dark" className="text-[1.5em]">
          Cada {SELL_GOLD_PER_LEVEL} de ouro = 1 nível
        </Tag>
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
      <Actor x={MAP_X} y={50}>
        <img src={MAP_IMAGE} alt="" draggable={false} className="block max-w-none" style={{ width: `${MAP_W}cqw` }} />
      </Actor>
      {RACE.map((racer) => {
        const level = racer.who === "ana" && won ? WIN_LEVEL : racer.level;
        const spot = spotOnStage(level);
        return (
          <Actor key={racer.who} x={spot.x} y={spot.y} scale={racer.who === "ana" && beat >= 1 ? 1.35 : 1} ms={900} ease="pop" z={racer.who === "ana" ? 3 : 2}>
            <CastFace who={racer.who} size={6} />
          </Actor>
        );
      })}
      <Actor x={70} y={13}>
        <Tag tone={won ? "yellow" : "dark"} className="text-[2em]">
          {won ? (
            <>
              <Icon name="trophy" /> Nível {WIN_LEVEL}: venceu!
            </>
          ) : (
            <>Ana está no nível {MAX_BUY_LEVEL}</>
          )}
        </Tag>
      </Actor>
      <Actor x={beat >= 2 ? 70 : 108} y={52} scale={won ? 0.85 : 1} opacity={won ? 0.45 : 1} show={beat >= 2} ms={700}>
        <Card id={LAST_MONSTER.id} width={24} />
      </Actor>
      <Actor x={70} y={52} rotate={-10} show={won} ease="pop" z={4}>
        <Tag tone="bad" className="text-[2.4em]">
          Derrotado!
        </Tag>
      </Actor>
      <Actor x={70} y={90} show={beat >= 1} ease="pop">
        <Tag tone="good" className="text-[1.5em]">
          O nível {WIN_LEVEL} só vem matando monstro
        </Tag>
      </Actor>
    </>
  );
}
