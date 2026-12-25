"use client";
/** Scenes: kicking the door, and the arithmetic of a fight. */
import { Actor, Finger, Phone, type TutorialStageProps } from "@party-games/ui";
import {
  ARMOR,
  Card,
  Goblin,
  Level,
  MONSTER,
  MY_LEVEL,
  MY_POWER,
  Monster,
  Note,
  Pic,
  Score,
  Sign,
  Table,
  WEAPON,
} from "./tutorial-parts";
import { TV_ART } from "./tv-art";

const CURSE = "maldicao-wifi-caiu";
const OTHER = "classe-camelo";
const DOOR_WIDTH = 42;

export function DoorStage({ beat }: TutorialStageProps) {
  const kicked = beat >= 2;
  const split = beat >= 4;
  return (
    <>
      <Table />
      <Actor x={15} y={52}>
        <Phone width={26} active={beat < 2}>
          <div className="flex size-full flex-col items-center justify-center gap-[6cqw] p-[6cqw] pb-[30cqw] text-center">
            <span className="text-[2.2em] font-black text-pop-yellow">Sua vez</span>
            <Level level={MY_LEVEL} size={44} />
          </div>
          <Actor x={50} y={82} scale={beat === 1 ? 0.93 : 1}>
            <span className="grid place-items-center rounded-[4cqw] bg-violet-500 py-[0.8em] text-[1.6em] font-black text-white" style={{ width: "90cqw" }}>
              Chutar a porta!
            </span>
          </Actor>
          <Finger x={beat >= 1 ? 55 : 70} y={beat >= 1 ? 83 : 108} down={beat === 1} show={beat <= 1} size={20} />
        </Phone>
      </Actor>
      {/* The kick: the same pieces as on the TV during the match. */}
      <Actor x={63} y={50} show={!split} ms={400}>
        <Pic src={TV_ART.arch} width={DOOR_WIDTH} />
      </Actor>
      <Actor x={63} y={50} show={!kicked} ms={80}>
        <Pic src={TV_ART.door} width={DOOR_WIDTH} />
      </Actor>
      <Actor x={63} y={62} scale={beat >= 3 ? 1.4 : beat === 2 ? 1.1 : 0.4} show={beat === 2} ms={600} z={2}>
        <Pic src={TV_ART.dust} width={30} />
      </Actor>
      <Actor x={kicked ? 92 : 63} y={kicked ? 8 : 52} rotate={kicked ? 75 : 0} show={beat === 2} ms={900} z={3}>
        <Pic src={TV_ART.flyingDoor} width={27} />
      </Actor>
      <Actor x={beat >= 2 ? 43 : beat === 1 ? 40 : 32} y={66} rotate={beat >= 2 ? -10 : 20} show={beat === 1 || beat === 2} ms={400} z={4}>
        <Pic src={TV_ART.boot} width={22} />
      </Actor>
      <Actor x={62} y={40} show={beat === 2} ease="pop" z={5}>
        <span className="grid place-items-center">
          <Pic src={TV_ART.burst} width={25} />
          <span className="absolute text-[3.4em] font-black italic text-[#7c2d12]">PÁ!</span>
        </span>
      </Actor>
      <Actor x={split ? 41 : 63} y={split ? 43 : 48} show={beat >= 3} scale={split ? 0.76 : 1} ease="pop" z={1}>
        <Monster card={MONSTER} width={27} />
      </Actor>
      <Actor x={split ? 65 : 63} y={43} show={split} ms={700} delay={150}>
        <Card id={CURSE} width={20.5} />
      </Actor>
      <Actor x={split ? 88 : 63} y={43} show={split} ms={700} delay={300}>
        <Card id={OTHER} width={20.5} />
      </Actor>
      <Actor x={63} y={91} show={beat === 3} ease="pop" z={2}>
        <Note className="text-[2em]">Um monstro!</Note>
      </Actor>
      {[
        { x: 41, text: "Brigue!" },
        { x: 65, text: "Te atinge" },
        { x: 88, text: "Vai pra mão" },
      ].map((item, i) => (
        <Actor key={item.x} x={item.x} y={86} show={split} delay={300 + i * 150} ease="pop">
          <Note className="text-[1.6em]">{item.text}</Note>
        </Actor>
      ))}
    </>
  );
}

export function FightStage({ beat }: TutorialStageProps) {
  const power = beat >= 3 ? MY_POWER : beat >= 2 ? MY_LEVEL + ARMOR.bonus : MY_LEVEL;
  const won = beat >= 4;
  const last = beat >= 5;
  return (
    <>
      <Table />
      <Actor x={50} y={12} z={3}>
        <Score heroes={power} monster={MONSTER.level} />
      </Actor>
      <Actor x={83} y={60} scale={won ? 0.92 : 1} opacity={won ? 0.45 : 1}>
        <Monster card={MONSTER} width={25} />
      </Actor>
      <Actor x={10} y={48} scale={beat === 1 || last ? 1.12 : 1} ease="pop">
        <Level level={last ? MY_LEVEL + MONSTER.levels : MY_LEVEL} size={13} />
      </Actor>
      {[ARMOR, WEAPON].map((item, i) => {
        const on = beat >= 2 + i;
        return (
          <Actor key={item.id} x={29 + i * 22} y={on ? 51 : 64} show={on} ease="pop">
            <Card id={item.id} width={18} />
          </Actor>
        );
      })}
      {[ARMOR, WEAPON].map((item, i) => (
        <Actor key={`p-${item.id}`} x={29 + i * 22} y={76} show={beat >= 2 + i} ease="pop" z={2}>
          <Sign className="text-[2em]">+{item.bonus}</Sign>
        </Actor>
      ))}
      <Actor x={10} y={79} show={won} ease="pop">
        <Goblin pose="cheering" width={16} />
      </Actor>
      <Actor x={40} y={92} show={beat >= 1 && beat < 5}>
        <Note className="text-[1.7em]">{won ? "Você venceu a briga!" : "Seu nível + seus itens"}</Note>
      </Actor>
      <Actor x={83} y={42} show={won} ease="pop" z={4}>
        <Sign className="text-[2em]">
          +{MONSTER.levels} nível
        </Sign>
      </Actor>
      <Actor x={83} y={64} show={won} delay={200} ease="pop" z={4}>
        <span className="flex flex-col items-center">
          <Pic src={TV_ART.chest} width={12} />
          <Sign className="text-[2em]">
            +{MONSTER.treasures} tesouros
          </Sign>
        </span>
      </Actor>
      <Actor x={40} y={92} show={last} ease="pop">
        <Note className="text-[1.7em]">Empate? O monstro leva</Note>
      </Actor>
    </>
  );
}
