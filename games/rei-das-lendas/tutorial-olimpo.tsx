"use client";
/** Scenes on the board: holding the Olimpo, and the secret leave-or-stay choice. */
import { Actor, Finger, Icon, Phone, Tag, cn, type TutorialStageProps } from "@party-games/ui";
import { ENTER_SPOT_FAME, MAX_HP, START_IN_SPOT_FAME } from "./constants";
import { Board, Coin, CREATURE, Creature, Die, OLIMPO } from "./tutorial-parts";

const OUTSIDE = [
  { id: CREATURE.hidra, x: 13, y: 65, flip: false },
  { id: CREATURE.minotauro, x: 34, y: 82, flip: false },
  { id: CREATURE.cerbero, x: 86, y: 66, flip: true },
];

export function OlimpoStage({ beat }: TutorialStageProps) {
  const inside = beat >= 1;
  const attacking = beat === 3;
  const attacked = beat === 4;
  return (
    <>
      <Board crown={inside} />
      <Actor x={inside ? OLIMPO.x : 63} y={inside ? OLIMPO.y : 80} scale={inside ? 1 : 0.68} ms={800} z={2}>
        <Creature index={CREATURE.fenix} size={OLIMPO.size} />
      </Actor>
      {OUTSIDE.map((o) => (
        <Actor key={o.id} x={o.x} y={o.y} scale={attacked ? 1.1 : 1} ease="pop">
          <Creature index={o.id} size="30cqh" flip={o.flip} />
        </Actor>
      ))}
      {/* Fame: entering, then starting a turn there. */}
      <Actor x={70} y={beat >= 1 ? 16 : 30} show={beat === 1 || beat === 2} ease="pop" z={4}>
        <Tag className="text-[1.8em]">
          +{beat >= 2 ? START_IN_SPOT_FAME : ENTER_SPOT_FAME} <Coin kind="fame" />
        </Tag>
      </Actor>
      {/* The Olimpo hits everybody outside... */}
      {OUTSIDE.map((o, i) => (
        <Actor
          key={`out-${o.id}`}
          x={beat >= 3 ? o.x : OLIMPO.x}
          y={beat >= 3 ? o.y - 6 : OLIMPO.y}
          show={attacking}
          ms={600}
          delay={i * 100}
          z={5}
        >
          <Die face="smash" size={7} />
        </Actor>
      ))}
      {/* ...and everybody outside hits the Olimpo. */}
      {OUTSIDE.map((o, i) => (
        <Actor
          key={`in-${o.id}`}
          x={attacked ? OLIMPO.x + (i - 1) * 9 : o.x}
          y={attacked ? OLIMPO.y + 7 : o.y}
          show={attacked}
          ms={650}
          delay={i * 150}
          z={5}
        >
          <Die face="smash" size={7} />
        </Actor>
      ))}
      {/* No healing inside. */}
      <Actor x={72} y={28} show={beat >= 5} ease="pop" z={5}>
        <div className="relative">
          <Die face="heart" size={10} />
          <span className="absolute inset-0 grid place-items-center text-[6em] text-rose-600">
            <Icon name="cross" />
          </span>
        </div>
      </Actor>
      <Actor x={50} y={93} z={6}>
        <Tag tone="dark" className="text-[1.6em]">
          {
            [
              "O Olimpo está vazio...",
              `Quem joga entra: +${ENTER_SPOT_FAME} de Fama`,
              `Começou a vez lá dentro: +${START_IN_SPOT_FAME} de Fama`,
              "Sua pancada acerta TODOS de fora",
              "E todos de fora acertam você",
              "Lá dentro, coração não cura",
            ][beat]
          }
        </Tag>
      </Actor>
    </>
  );
}

export function YieldStage({ beat }: TutorialStageProps) {
  const fled = beat >= 3;
  return (
    <>
      <Actor x={75.5} y={50}>
        {/* A smaller copy of the board: the positions inside it are the same as on the big one. */}
        <div
          className="relative overflow-hidden rounded-[1cqw] ring-[0.3cqw] ring-white/40 [container-type:size]"
          style={{ width: "46cqw", height: "25.875cqw" }}
        >
          <Board crown />
          <Actor x={fled ? 16 : OLIMPO.x} y={fled ? 76 : OLIMPO.y} scale={fled ? 0.8 : 1} ms={800} z={2}>
            <Creature index={CREATURE.fenix} size={OLIMPO.size} />
          </Actor>
          <Actor x={fled ? OLIMPO.x : 85} y={fled ? OLIMPO.y : 70} scale={fled ? 1 : 0.9} ms={800} delay={fled ? 250 : 0} z={2}>
            <Creature index={CREATURE.minotauro} size={OLIMPO.size} flip={!fled} />
          </Actor>
          <Actor x={beat >= 1 ? 56 : 82} y={beat >= 1 ? 30 : 62} show={beat === 1} ms={600} z={4}>
            <Die face="smash" size={14} />
          </Actor>
          <Actor x={28} y={16} show={beat === 1 || beat === 2} ease="pop" z={4}>
            <Tag tone="bad" className="text-[1.8em]">
              -1 <Coin kind="hp" />
            </Tag>
          </Actor>
        </div>
      </Actor>
      <Actor x={26} y={50}>
        <Phone width={50} landscape active={beat >= 1 && !fled}>
          <div className={cn("flex size-full flex-col items-center justify-center gap-[0.5em] transition-colors duration-300", beat >= 1 ? "bg-rose-950" : "bg-ink")}>
            <span className="text-[2em] font-black">{beat >= 1 ? "Você apanhou!" : "Você está no Olimpo"}</span>
            <span className="flex items-center gap-[0.3em] text-[1.6em] font-black">
              <Coin kind="hp" /> {beat >= 1 ? MAX_HP - 1 : MAX_HP}/{MAX_HP}
            </span>
            <div className={cn("flex w-full justify-center gap-[5cqw] transition-opacity duration-300", beat >= 1 ? "opacity-100" : "opacity-0")}>
              <span className={cn("grid place-items-center rounded-full bg-white py-[0.5em] text-[1.6em] font-black text-ink transition-transform duration-200", beat >= 2 && "scale-105 ring-[0.25em] ring-pop-yellow")} style={{ width: "38cqw" }}>
                <span className="flex items-center gap-[0.3em]"><Icon name="run" /> Fugir</span>
              </span>
              <span className={cn("grid place-items-center rounded-full bg-rose-500 py-[0.5em] text-[1.6em] font-black text-white transition-opacity duration-300", beat >= 2 && "opacity-40")} style={{ width: "38cqw" }}>
                <span className="flex items-center gap-[0.3em]"><Icon name="swords" /> Ficar</span>
              </span>
            </div>
          </div>
          <Finger x={beat >= 2 ? 29 : 50} y={beat >= 2 ? 80 : 110} down={beat === 2} show={beat >= 2 && beat < 4} size={10} />
        </Phone>
      </Actor>
      <Actor x={30} y={13} show={beat >= 1}>
        <Tag tone="dark" className="text-[1.5em]">
          <Icon name="eyeOff" /> Escolha em segredo
        </Tag>
      </Actor>
      <Actor x={75.5} y={82} show={beat >= 3} ease="pop">
        <Tag tone="good" className="text-[1.6em]">
          Quem bateu toma o lugar
        </Tag>
      </Actor>
      <Actor x={30} y={87} show={beat >= 4} ease="pop">
        <Tag className="text-[1.6em]">Ficou? Continua lá</Tag>
      </Actor>
    </>
  );
}
