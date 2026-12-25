"use client";
/** Scenes on the board: holding the Olimpo, and the secret leave-or-stay choice. */
import { Actor, Finger, Icon, Phone, cn, type TutorialStageProps } from "@party-games/ui";
import { ENTER_SPOT_FAME, MAX_HP, START_IN_SPOT_FAME } from "./constants";
import {
  Board,
  Coin,
  CREATURE,
  Creature,
  Damage,
  Die,
  Fx,
  OLIMPO,
  Plaque,
  Scenery,
  Stand,
  standing,
} from "./tutorial-parts";

/** Feet of each seat, in % of the board. */
const SEATS = [
  { id: CREATURE.hidra, x: 13, y: 44, flip: false },
  { id: CREATURE.minotauro, x: 15, y: 84, flip: false },
  { id: CREATURE.cerbero, x: 87, y: 44, flip: true },
];
const HOME = { x: 85, y: 84 };
const SEAT_SIZE = 29;
/** The Fênix shrinks from the plinth to its seat. */
const HOME_SCALE = 0.75;
const homeY = (y: number) => standing(y, SEAT_SIZE);

export function OlimpoStage({ beat }: TutorialStageProps) {
  const inside = beat >= 1;
  const attacking = beat === 3;
  const attacked = beat === 4;
  const gaining = beat === 1 || beat === 2;
  return (
    <>
      <Board crown={inside} />
      <Actor x={HOME.x} y={HOME.y + 1}>
        <Stand index={CREATURE.fenix} width={14} kind="turn" />
      </Actor>
      <Actor x={OLIMPO.x} y={OLIMPO.y} show={gaining} scale={beat === 2 ? 1.2 : 1} ease="pop" z={1}>
        <Fx id="fame" width={31} />
      </Actor>
      <Actor
        x={inside ? OLIMPO.x : HOME.x}
        y={inside ? OLIMPO.y : homeY(HOME.y)}
        scale={inside ? 1 : HOME_SCALE}
        ms={800}
        z={2}
      >
        <Creature
          index={CREATURE.fenix}
          size={OLIMPO.size}
          pose={attacking ? "ataca" : attacked ? "apanha" : null}
        />
      </Actor>
      {SEATS.map((s, i) => (
        <div key={s.id}>
          <Actor x={s.x} y={s.y + 1}>
            <Stand index={s.id} width={14} />
          </Actor>
          <Actor x={s.x} y={homeY(s.y)} scale={attacked ? 1.1 : 1} delay={i * 80} ease="pop" z={2}>
            <Creature
              index={s.id}
              size={`${SEAT_SIZE}cqh`}
              flip={s.flip}
              pose={attacking ? "apanha" : attacked ? "ataca" : null}
            />
          </Actor>
          {/* The Olimpo hits everybody outside... */}
          <Actor x={s.x} y={homeY(s.y)} show={attacking} delay={i * 120} ease="pop" z={4}>
            <Fx id="claws" width={9} />
          </Actor>
          <Actor
            x={s.x + (s.flip ? -8 : 8)}
            y={homeY(s.y) - 9}
            show={attacking}
            delay={150 + i * 120}
            ease="pop"
            z={5}
          >
            <Damage amount={1} width={10} />
          </Actor>
          {/* ...and everybody outside hits the Olimpo. */}
          <Actor
            x={attacked ? OLIMPO.x + (i - 1) * 10 : s.x}
            y={attacked ? OLIMPO.y + 4 : homeY(s.y)}
            show={attacked}
            ms={650}
            delay={i * 150}
            z={5}
          >
            <Damage amount={1} width={11} />
          </Actor>
        </div>
      ))}
      {/* Fame: entering, then starting a turn there. */}
      <Actor x={71} y={beat >= 1 ? 16 : 30} show={gaining} ease="pop" z={4}>
        <Plaque kind="gold" className="text-[2em]">
          +{beat >= 2 ? START_IN_SPOT_FAME : ENTER_SPOT_FAME} <Coin kind="fame" />
        </Plaque>
      </Actor>
      {/* No healing inside. The sign is bigger than the die: a grid would push it off center. */}
      <Actor x={50} y={55} show={beat >= 5} ease="pop" z={5}>
        <div className="relative">
          <Die face="heart" size={10} />
          <span className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 text-[6em] text-rose-600">
            <Icon name="cross" />
          </span>
        </div>
      </Actor>
      <Actor x={50} y={87} z={6}>
        <Plaque kind="scroll" className="text-[1.55em]">
          {
            [
              "O Olimpo está vazio...",
              `Quem joga entra: +${ENTER_SPOT_FAME} de Fama`,
              `Começou a vez lá: +${START_IN_SPOT_FAME} de Fama`,
              "Você acerta TODOS de fora",
              "E todos de fora acertam você",
              "Lá dentro, coração não cura",
            ][beat]
          }
        </Plaque>
      </Actor>
    </>
  );
}

const RUNNER_HOME = { x: 87, y: 86 };
const ATTACKER_HOME = { x: 14, y: 40 };

export function YieldStage({ beat }: TutorialStageProps) {
  const hurt = beat >= 1;
  const fled = beat >= 3;
  return (
    <>
      <Board crown />
      <Actor x={RUNNER_HOME.x} y={RUNNER_HOME.y + 1}>
        <Stand index={CREATURE.fenix} width={14} />
      </Actor>
      <Actor x={ATTACKER_HOME.x} y={ATTACKER_HOME.y + 1}>
        <Stand index={CREATURE.minotauro} width={14} kind="turn" />
      </Actor>
      <Actor
        x={fled ? RUNNER_HOME.x : OLIMPO.x}
        y={fled ? homeY(RUNNER_HOME.y) : OLIMPO.y}
        scale={fled ? HOME_SCALE : 1}
        ms={800}
        z={2}
      >
        <Creature
          index={CREATURE.fenix}
          size={OLIMPO.size}
          pose={beat === 1 ? "apanha" : null}
          flip={fled}
        />
      </Actor>
      <Actor
        x={fled ? OLIMPO.x : ATTACKER_HOME.x}
        y={fled ? OLIMPO.y : homeY(ATTACKER_HOME.y)}
        scale={fled ? 1 : HOME_SCALE}
        ms={800}
        delay={fled ? 250 : 0}
        z={2}
      >
        <Creature
          index={CREATURE.minotauro}
          size={OLIMPO.size}
          pose={beat === 1 ? "ataca" : null}
        />
      </Actor>
      <Actor x={OLIMPO.x} y={OLIMPO.y} show={beat === 1} ease="pop" z={4}>
        <Fx id="claws" width={13} />
      </Actor>
      <Actor x={62} y={14} show={beat === 1} ease="pop" delay={150} z={5}>
        <Damage amount={1} width={13} />
      </Actor>
      {/* The storm of whoever is deciding, as on the TV. */}
      <Actor x={62} y={14} show={beat === 2} ease="pop" z={4}>
        <Fx id="storm" width={15} />
      </Actor>
      <Actor x={27} y={74} z={6}>
        <Phone width={46} landscape active={hurt && !fled}>
          <Scenery film={hurt ? "bg-rose-950/85" : "bg-ink-2/65"} />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-[0.55em]">
            <span className="text-[1.9em] font-black leading-none">
              {hurt ? "Você apanhou!" : "Você está no Olimpo"}
            </span>
            <span className="flex items-center gap-[0.3em] text-[1.6em] font-black leading-none">
              <Coin kind="hp" /> {hurt ? MAX_HP - 1 : MAX_HP}/{MAX_HP}
            </span>
            <div
              className={cn(
                "flex w-full justify-center gap-[5cqw] transition-opacity duration-300",
                hurt ? "opacity-100" : "opacity-0",
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-center gap-[0.3em] rounded-[0.6em] bg-white py-[0.5em] text-[1.6em] font-black text-ink transition-transform duration-200",
                  beat >= 2 && "scale-105 ring-[0.25em] ring-pop-yellow",
                )}
                style={{ width: "39cqw" }}
              >
                <Icon name="run" /> Fugir
              </span>
              <span
                className={cn(
                  "flex items-center justify-center gap-[0.3em] rounded-[0.6em] bg-rose-500 py-[0.5em] text-[1.6em] font-black text-white transition-opacity duration-300",
                  beat >= 2 && "opacity-40",
                )}
                style={{ width: "39cqw" }}
              >
                <Icon name="swords" /> Ficar
              </span>
            </div>
          </div>
          <Finger
            x={beat >= 2 ? 38 : 50}
            y={beat >= 2 ? 84 : 110}
            down={beat === 2}
            show={beat >= 2 && beat < 4}
            size={10}
          />
        </Phone>
      </Actor>
      <Actor x={65.5} y={89} show={hurt} z={5}>
        <Plaque kind="scroll" className="text-[1.3em]">
          {beat >= 4 ? (
            "Se ficar, continua lá"
          ) : beat >= 3 ? (
            "Quem bateu toma o lugar"
          ) : (
            <>
              <Icon name="eyeOff" /> Escolha em segredo
            </>
          )}
        </Plaque>
      </Actor>
    </>
  );
}
