"use client";
/** Scenes: kicking the door, and the arithmetic of a fight. */
import { Actor, Finger, Icon, Phone, Tag, type TutorialStageProps } from "@party-games/ui";
import { ARMOR, Card, Level, MONSTER, MY_LEVEL, MY_POWER, Score, WEAPON } from "./tutorial-parts";

const CURSE = "maldicao-wifi-caiu";
const OTHER = "nivel-promocao";

export function DoorStage({ beat }: TutorialStageProps) {
  const open = beat >= 2;
  const split = beat >= 4;
  return (
    <>
      <Actor x={15} y={52}>
        <Phone width={26} active={beat < 2}>
          <div className="flex size-full flex-col items-center justify-center gap-[6cqw] p-[6cqw] text-center">
            <span className="text-[2.2em] font-black text-pop-yellow">Sua vez</span>
            <Level level={MY_LEVEL} className="text-[2.4em]" />
          </div>
          <Actor x={50} y={80} scale={beat === 1 ? 0.93 : 1}>
            <span className="grid place-items-center rounded-full bg-pop-yellow py-[0.8em] text-[1.6em] font-black text-ink" style={{ width: "90cqw" }}>
              Chutar a porta!
            </span>
          </Actor>
          <Finger x={beat >= 1 ? 55 : 70} y={beat >= 1 ? 81 : 108} down={beat === 1} show={beat === 1 || beat === 0} size={20} />
        </Phone>
      </Actor>
      {/* The door flies off when it is kicked. */}
      <Actor x={open ? 96 : 60} y={open ? -20 : 50} rotate={open ? 70 : 0} scale={open ? 0.5 : 1} show={beat < 3} ms={700} ease="in" z={2}>
        <div className="grid place-items-center rounded-[1cqw] bg-amber-800 text-amber-200 ring-[0.8cqw] ring-amber-950" style={{ width: "24cqw", height: "32cqw" }}>
          <Icon name="doorGate" className="text-[9em]" />
        </div>
      </Actor>
      <Actor x={beat >= 2 ? 47 : 34} y={60} rotate={beat >= 2 ? -10 : -35} show={beat === 1 || beat === 2} ms={400} z={3}>
        <span className="text-[6em] leading-none text-amber-100">
          <Icon name="boots" />
        </span>
      </Actor>
      <Actor x={60} y={30} show={beat === 2} ease="pop" z={4}>
        <Tag className="text-[3em]">PÁ!</Tag>
      </Actor>
      <Actor x={split ? 41 : 60} y={split ? 45 : 50} show={beat >= 3} scale={split ? 0.76 : 1} ease="pop">
        <Card id={MONSTER.id} width={27} />
      </Actor>
      <Actor x={split ? 64 : 60} y={45} show={split} ms={700} delay={150}>
        <Card id={CURSE} width={20.5} />
      </Actor>
      <Actor x={split ? 87 : 60} y={45} show={split} ms={700} delay={300}>
        <Card id={OTHER} width={20.5} />
      </Actor>
      <Actor x={60} y={91} show={beat === 3} ease="pop">
        <Tag tone="bad" className="text-[1.8em]">
          Um monstro!
        </Tag>
      </Actor>
      {[
        { x: 41, tone: "bad" as const, text: "Brigue!" },
        { x: 64, tone: "dark" as const, text: "Te atinge" },
        { x: 87, tone: "good" as const, text: "Fica na mão" },
      ].map((item, i) => (
        <Actor key={item.x} x={item.x} y={86} show={split} delay={300 + i * 150} ease="pop">
          <Tag tone={item.tone} className="text-[1.45em]">
            {item.text}
          </Tag>
        </Actor>
      ))}
    </>
  );
}

export function FightStage({ beat }: TutorialStageProps) {
  const power = beat >= 3 ? MY_POWER : beat >= 2 ? MY_LEVEL + ARMOR.bonus : MY_LEVEL;
  return (
    <>
      <Actor x={50} y={9} z={3}>
        <span className="text-[1.5em]">
          <Score heroes={power} monster={MONSTER.level} />
        </span>
      </Actor>
      <Actor x={82} y={56} scale={beat >= 4 ? 0.9 : 1} opacity={beat >= 5 ? 0.35 : 1}>
        <Card id={MONSTER.id} width={28} />
      </Actor>
      <Actor x={9} y={50} scale={beat === 1 ? 1.15 : 1} ease="pop">
        <Level level={beat >= 5 ? MY_LEVEL + MONSTER.levels : MY_LEVEL} className="text-[2em]" />
      </Actor>
      {[ARMOR, WEAPON].map((item, i) => {
        const on = beat >= 2 + i;
        return (
          <Actor key={item.id} x={26 + i * 22} y={on ? 49 : 62} show={on} ease="pop">
            <Card id={item.id} width={18} />
          </Actor>
        );
      })}
      {[ARMOR, WEAPON].map((item, i) => (
        <Actor key={`p-${item.id}`} x={26 + i * 22} y={80} show={beat >= 2 + i} ease="pop">
          <Tag tone="good" className="text-[1.6em]">
            +{item.bonus}
          </Tag>
        </Actor>
      ))}
      <Actor x={29} y={92} show={beat >= 1 && beat < 5}>
        <span className="text-[1.5em] font-black">
          {beat >= 4 ? "Você venceu a briga!" : "Seu nível + seus itens"}
        </span>
      </Actor>
      <Actor x={82} y={36} show={beat >= 4} ease="pop" z={4}>
        <Tag tone="good" className="text-[1.8em]">
          <Icon name="star" /> +{MONSTER.levels} nível
        </Tag>
      </Actor>
      <Actor x={82} y={62} show={beat >= 4} delay={200} ease="pop" z={4}>
        <Tag className="text-[1.8em]">
          <Icon name="chest" /> +{MONSTER.treasures} tesouros
        </Tag>
      </Actor>
      <Actor x={35} y={92} show={beat >= 5} ease="pop">
        <Tag tone="dark" className="text-[1.6em]">
          Empate? O monstro leva
        </Tag>
      </Actor>
    </>
  );
}
