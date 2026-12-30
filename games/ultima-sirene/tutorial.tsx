"use client";

import { StillDie, useDiceThrow } from "@party-games/dice";
import { Actor, CastFace, Icon, Tag, cn, type CastId, type GameTutorial } from "@party-games/ui";
import type { ReactNode } from "react";
import { ItemCard } from "./cards";
import { CityArt, EntranceBlock, GateBlock } from "./city-art";
import {
  ACTION_COST,
  ACTION_NOISE,
  DEADLY_FALL,
  ENERGY_PER_TURN,
  MAX_HEALTH,
  REVIVED_HEALTH,
  WEAPONS,
  type ItemKind,
  type ZombieKind,
} from "./constants";
import { DICE_SKIN } from "./dice-skin";
import { ItemGlyph, ZombieGlyph } from "./glyphs";
import { MAPS, type PlaceId } from "./map";
import { ZOMBIE_COLORS } from "./theme";

/* Tutorial shown before the match (see packages/ui/src/tutorial/README.md). */

interface StageProps {
  beat: number;
}

const { layout, entrances } = MAPS.grid;

/** Which point of the map (in blocks) is at the middle of the screen, and the side of a block in cqw. */
interface Camera {
  x: number;
  y: number;
  block: number;
}

/** From blocks to % of the stage (16:9). */
const onStage = (camera: Camera, x: number, y: number) => ({
  x: 50 + (x - camera.x) * camera.block,
  y: 50 + ((y - camera.y) * camera.block * 16) / 9,
});

/** The middle of a place, moved by some cqw so that several pieces fit there. */
function spot(camera: Camera, place: PlaceId, dx = 0, dy = 0) {
  const [left, top, right, bottom] = layout.areas[place] ?? [0, 0, 0, 0];
  const { x, y } = onStage(camera, (left + right) / 2, (top + bottom) / 2);
  return { x: x + dx, y: y + (dy * 16) / 9 };
}

/** The real board, seen from the camera. `children` go over the art, inside it. */
function City({ camera, children }: { camera: Camera; children?: ReactNode }) {
  return (
    <Actor {...onStage(camera, layout.columns / 2, layout.rows / 2)}>
      <div
        className="relative"
        style={{
          width: `${layout.columns * camera.block}cqw`,
          height: `${layout.rows * camera.block}cqw`,
        }}
      >
        <CityArt layout={layout} />
        {children}
      </div>
    </Actor>
  );
}

function Zombie({ kind = "walker", size }: { kind?: ZombieKind; size: number }) {
  return (
    <div
      className="grid place-items-center rounded-[1cqw] bg-ink"
      style={{
        width: `${size}cqw`,
        height: `${size}cqw`,
        color: ZOMBIE_COLORS[kind],
        fontSize: `${size * 0.8}cqw`,
      }}
    >
      <ZombieGlyph kind={kind} />
    </div>
  );
}

/** Whose turn it is, and the energy left. */
function Energy({ who, left }: { who: CastId; left: number }) {
  return (
    <div className="flex items-center gap-[1cqw] rounded-[1.5cqw] bg-ink px-[1.5cqw] py-[1cqw]">
      <CastFace who={who} size={6} />
      {Array.from({ length: ENERGY_PER_TURN }, (_, i) => (
        <Icon
          key={i}
          name="zap"
          className={cn("text-[2.6em]", i < left ? "text-pop-cyan" : "text-white/20")}
        />
      ))}
    </div>
  );
}

const STREET: Camera = { x: 0.62, y: 0.86, block: 46 };
const MARKET_DOOR = layout.links.find((l) => l.door && l.a === "market")?.door ?? null;

/** Walks one stretch, opens the door of the market and goes in. */
function TurnStage({ beat }: StageProps) {
  const place: PlaceId = beat >= 3 ? "market" : beat >= 1 ? "s1-2" : "s2-2";
  const door = MARKET_DOOR && onStage(STREET, MARKET_DOOR.x, MARKET_DOOR.y);
  return (
    <>
      <City camera={STREET} />
      {door && (
        <Actor {...door} show={beat < 2} ease="pop">
          <span className="grid size-[6cqw] place-items-center rounded-full border-[0.5cqw] border-orange-500 bg-ink text-[3.6cqw]">
            <Icon name="door" />
          </span>
        </Actor>
      )}
      <Actor {...spot(STREET, place, place === "s1-2" ? -3 : 0)} ms={700}>
        <CastFace who="ana" size={9} />
      </Actor>
      <Actor x={80} y={14}>
        <Energy who="ana" left={ENERGY_PER_TURN - Math.min(beat, ENERGY_PER_TURN)} />
      </Actor>
      {["Andar", "Abrir porta", "Entrar"].map((text, i) => (
        <Actor key={text} x={80} y={36} show={beat === i + 1} ease="pop" className="text-[2em]">
          <Tag>{text}</Tag>
        </Actor>
      ))}
      <Actor x={80} y={36} show={beat >= 4} ease="pop" className="text-[2em]">
        <Tag tone="dark">Fim do turno</Tag>
      </Actor>
    </>
  );
}

const SEARCHERS: readonly { who: CastId; item: ItemKind; x: number }[] = [
  { who: "ana", item: "bat", x: 34 },
  { who: "beto", item: "bandage", x: 66 },
];
/** One room each, big enough for everybody in the scene. */
const POLICE: Camera = { x: 2.5, y: 0.42, block: 80 };
const PLAZA: Camera = { x: 2.5, y: 1.5, block: 80 };

/** Two people search the same room, and each one finds something. */
function SearchStage({ beat }: StageProps) {
  return (
    <>
      <City camera={POLICE} />
      {SEARCHERS.map(({ who, item, x }, i) => {
        const inside = i === 0 || beat >= 2;
        const found = beat >= (i === 0 ? 1 : 3);
        return (
          <div key={who}>
            <Actor
              x={found ? 50 + (x - 50) * 1.9 : i === 0 ? 42 : 58}
              y={found ? 86 : inside ? 50 : 112}
              ms={700}
              z={2}
            >
              <CastFace who={who} size={9} />
            </Actor>
            <Actor x={x} y={found ? 41 : 120} show={found} ms={700} z={1}>
              <ItemCard kind={item} width="27cqw" />
            </Actor>
          </div>
        );
      })}
      <Actor x={50} y={86} show={beat >= 4} ease="pop" className="text-[1.6em]" z={3}>
        <Tag tone="good">Cada um acha o seu</Tag>
      </Actor>
    </>
  );
}

const BAT = WEAPONS.bat;
/** As many as the bat throws: two of them hit. */
const ATTACK = [5, 2, 4].slice(0, BAT.dice);

/** The bat against two walkers. */
function AttackStage({ beat }: StageProps) {
  const { trayRef, flying } = useDiceThrow({
    rollKey: beat >= 1 ? "attack" : null,
    dice: ATTACK.map((die, slot) => ({ slot, face: String(die) })),
    skin: DICE_SKIN,
  });
  const read = beat >= 2;
  const hits = ATTACK.filter((die) => die >= BAT.hits).length;
  return (
    <>
      <City camera={PLAZA} />
      <Actor x={33} y={66}>
        <CastFace who="ana" size={14} />
      </Actor>
      <Actor x={43} y={76} rotate={beat >= 3 ? 35 : 0} ms={250}>
        <span className="grid size-[9cqw] place-items-center rounded-full bg-ink text-[7cqw]">
          <ItemGlyph kind="bat" />
        </span>
      </Actor>
      {[0, 1].map((i) => (
        <Actor key={i} x={58 + i * 14} y={66} show={beat < 3 || i >= hits} delay={i * 250}>
          <Zombie size={13} />
        </Actor>
      ))}
      <Actor x={50} y={22} show={beat >= 1}>
        <div
          ref={trayRef}
          className="flex gap-[2cqw] rounded-[2cqw] bg-ink/90 p-[1.5cqw] text-[10cqw] leading-none"
        >
          {ATTACK.map((die, i) => (
            <StillDie
              key={i}
              skin={DICE_SKIN}
              face={die}
              slot={i}
              hidden={flying}
              className={cn(
                "rounded-[0.16em]",
                read && (die >= BAT.hits ? "ring-[0.08em] ring-pop-lime" : "opacity-40"),
              )}
            />
          ))}
        </div>
      </Actor>
      <Actor x={50} y={45} show={beat === 2} ease="pop" className="text-[1.8em]">
        <Tag tone="good">
          {BAT.hits} ou mais: {hits} acertos
        </Tag>
      </Actor>
      <Actor x={65} y={66} show={beat >= 3} delay={500} ease="pop" className="text-[2em]">
        <Tag>+{hits} de experiência</Tag>
      </Actor>
    </>
  );
}

const CORNER: Camera = { x: 0.92, y: 0.82, block: 46 };

/** Somebody shouts in the street: the zombies come, and new ones arrive at the border. */
function HordeStage({ beat }: StageProps) {
  const entrance = entrances[1] ?? "s0-1";
  return (
    <>
      <City camera={CORNER}>
        <div className="absolute inset-0 text-[1.4cqw]">
          <EntranceBlock layout={layout} place={entrance} letter="B" groups={beat >= 3 ? 1 : 0} />
        </div>
      </City>
      <Actor {...spot(CORNER, "s1-2", -4)}>
        <CastFace who="beto" size={9} />
      </Actor>
      <Actor {...spot(CORNER, "s1-2", -4, -7)} show={beat >= 1} ease="pop" className="text-[1.8em]">
        <Tag tone="dark">
          <Icon name="sound" /> {ACTION_NOISE.shout} de barulho
        </Tag>
      </Actor>
      {[0, 1].map((i) => (
        <Actor
          key={i}
          {...spot(
            CORNER,
            beat >= 2 ? "s2-2" : i === 0 ? "s3-2" : "s2-1",
            beat >= 2 ? i * 7 - 3.5 : 0,
          )}
          ms={1100}
          delay={i * 200}
        >
          <Zombie size={6.5} />
        </Actor>
      ))}
      <Actor {...spot(CORNER, entrance, 1.5, 7)} show={beat >= 3} ease="pop">
        <Zombie size={6.5} kind="sniffer" />
      </Actor>
      <Actor x={74} y={13} className="text-[1.9em]">
        <Tag tone={beat >= 2 ? "bad" : "dark"}>{beat >= 2 ? "Vez da horda" : "Vez do grupo"}</Tag>
      </Actor>
    </>
  );
}

/** Falls, and somebody in the same place helps. */
function ReviveStage({ beat }: StageProps) {
  const fallen = beat >= 1 && beat < 3;
  const health = beat === 0 ? 1 : fallen ? 0 : REVIVED_HEALTH;
  return (
    <>
      <City camera={PLAZA} />
      <Actor x={beat >= 2 ? 34 : -12} y={56} ms={800}>
        <CastFace who="ana" size={15} />
      </Actor>
      <Actor x={56} y={fallen ? 62 : 56} rotate={fallen ? 90 : 0} opacity={fallen ? 0.6 : 1}>
        <CastFace who="beto" size={15} />
      </Actor>
      <Actor x={beat === 0 ? 74 : beat === 1 ? 67 : 115} y={56} ms={beat === 1 ? 250 : 900}>
        <Zombie size={13} />
      </Actor>
      <Actor x={56} y={24}>
        <div className="flex gap-[0.8cqw] rounded-[1.5cqw] bg-ink px-[1.5cqw] py-[1cqw]">
          {Array.from({ length: MAX_HEALTH }, (_, i) => (
            <Icon
              key={i}
              name="heart"
              className={cn("text-[2em]", i < health ? "text-rose-500" : "text-white/20")}
            />
          ))}
        </div>
      </Actor>
      <Actor x={34} y={84} show={beat >= 3} ease="pop" className="text-[1.7em]">
        <Tag tone="good">
          <Icon name="zap" /> {ACTION_COST.revive} para levantar
        </Tag>
      </Actor>
      <Actor x={74} y={84} show={beat >= 4} ease="pop" className="text-[1.7em]">
        <Tag tone="bad">{DEADLY_FALL}ª queda: morre</Tag>
      </Actor>
    </>
  );
}

const WHOLE: Camera = { x: 2, y: 1, block: 22 };
const GATE = "s5-4" satisfies PlaceId;
const RADIO = "radio" satisfies PlaceId;
const CARRIERS: readonly { who: CastId; from: PlaceId }[] = [
  { who: "ana", from: "storage" },
  { who: "beto", from: "cells" },
  { who: "caio", from: "garage" },
];

/** Mission "radio", in short: the three parts go to the studio and everybody leaves. */
function MissionStage({ beat }: StageProps) {
  const leaving = beat >= 3;
  return (
    <>
      <City camera={WHOLE}>
        <div className="absolute inset-0 text-[1.1cqw]">
          <GateBlock layout={layout} place={GATE} escape={leaving} />
        </div>
      </City>
      <Actor {...spot(WHOLE, RADIO)} show={!leaving} ease="pop">
        <span className="grid size-[6cqw] place-items-center rounded-[1cqw] bg-pop-cyan text-[4cqw] text-ink">
          <Icon name="signal" />
        </span>
      </Actor>
      {CARRIERS.map(({ who, from }, i) => {
        const at = leaving
          ? spot(WHOLE, GATE, (i - 1) * 6, -2.2)
          : beat >= 2
            ? spot(WHOLE, RADIO, (i - 1) * 4, 6)
            : spot(WHOLE, from, 0, 1.5);
        return (
          <div key={who}>
            <Actor {...at} ms={1200} delay={i * 200} show={beat >= 1} z={1}>
              <CastFace who={who} size={6} />
            </Actor>
            <Actor
              {...(beat >= 2
                ? spot(WHOLE, RADIO, (i - 1) * 4)
                : spot(WHOLE, from, 0, beat >= 1 ? -3 : 0))}
              ms={1200}
              delay={i * 200}
              show={!leaving}
              z={2}
            >
              <span className="grid size-[5cqw] place-items-center rounded-[1cqw] border-[0.4cqw] border-ink bg-pop-yellow text-[3.4cqw] text-ink">
                <ItemGlyph kind="antenna" />
              </span>
            </Actor>
          </div>
        );
      })}
      <Actor x={24} y={50} show={beat >= 4} ease="pop" className="text-[2.2em]" z={3}>
        <Tag tone="good">Todos vencem!</Tag>
      </Actor>
    </>
  );
}

const tutorial: GameTutorial = {
  goal: "Cumpram a missão e escapem juntos: todos vencem ou todos perdem.",
  scenes: [
    {
      id: "turn",
      title: `${ENERGY_PER_TURN} de energia por turno`,
      caption:
        "Quase tudo gasta energia: andar, abrir portas, vasculhar e atacar. Não há limite de tempo.",
      beats: [0, 1000, 2600, 4200, 5600],
      durationMs: 8000,
      Stage: TurnStage,
      sounds: [
        { beat: 1, sound: "bounce" },
        { beat: 2, sound: "whoosh" },
        { beat: 3, sound: "bounce" },
      ],
    },
    {
      id: "search",
      title: "Vasculhe prédios e carros",
      caption:
        "Ninguém começa com itens. Você vasculha cada lugar uma vez só, mas os outros também podem.",
      beats: [0, 900, 2900, 3900, 5400],
      durationMs: 8500,
      Stage: SearchStage,
      sounds: [
        { beat: 1, sound: "card" },
        { beat: 3, sound: "card" },
        { beat: 4, sound: "coin" },
      ],
    },
    {
      id: "attack",
      title: "Ataque com os dados",
      caption:
        "A carta da arma diz quantos dados e que número acerta. Zumbis eliminados fazem subir de nível.",
      beats: [0, 1000, 2800, 4800],
      durationMs: 8000,
      Stage: AttackStage,
      sounds: [
        { beat: 1, sound: "roll" },
        { beat: 3, sound: "hit" },
      ],
    },
    {
      id: "horde",
      title: "Barulho atrai a horda",
      caption:
        "Depois do último turno, os zumbis vão atrás do barulho e chegam mais pelas entradas.",
      beats: [0, 1200, 3000, 5200],
      durationMs: 8500,
      Stage: HordeStage,
      sounds: [
        { beat: 1, sound: "serve" },
        { beat: 3, sound: "wrong" },
      ],
    },
    {
      id: "revive",
      title: "Levante quem cair",
      caption:
        "Sem vida, você cai. Se ninguém levantar você até o fim da próxima rodada, você morre.",
      beats: [0, 1000, 2500, 4000, 5500],
      durationMs: 8500,
      Stage: ReviveStage,
      sounds: [
        { beat: 1, sound: "death" },
        { beat: 3, sound: "plim" },
      ],
    },
    {
      id: "mission",
      title: "Cumpram a missão e fujam",
      caption: "Cada missão pede uma coisa. Nesta, levem as 3 peças à rádio e voltem à saída.",
      beats: [0, 1000, 2800, 5400, 7400],
      durationMs: 10000,
      Stage: MissionStage,
      sounds: [
        { beat: 2, sound: "coin" },
        { beat: 4, sound: "win" },
      ],
    },
  ],
  controls: [
    {
      icon: <Icon name="walk" />,
      label: "Toque numa seta",
      detail: "Você anda para aquele lado ou abre a porta que estiver no caminho.",
    },
    {
      icon: <Icon name="eye" />,
      label: "Toque numa ação",
      detail: "Cada botão mostra quanta energia gasta e quanto barulho faz.",
    },
    {
      icon: <Icon name="backpack" />,
      label: "Toque numa carta da mão",
      detail: "Leia o que ela faz e use, ofereça ou largue.",
    },
    {
      icon: <Icon name="check" />,
      label: "Encerrar turno",
      detail: "Quando não quiser fazer mais nada, passe a vez.",
    },
  ],
};

export default tutorial;
