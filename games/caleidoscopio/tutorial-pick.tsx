"use client";

import { Actor, Finger, Tag, type TutorialStageProps } from "@party-games/ui";
import { FLOOR_PENALTIES } from "./constants";
import { COLOR_LABEL } from "./stone-view";
import { Fly, FloorStrip, Furnace, STAGE_H, Tray, type Spot } from "./tutorial-parts";
import type { Color } from "./types";

/* Taking stones: from a furnace, and from the center (with the start marker). */

const MIDDLE = ["red", "blue", "red", "yellow"] as const;
const FURNACES: readonly (readonly Color[])[] = [
  ["black", "white", "blue", "black"],
  MIDDLE,
  ["yellow", "white", "red", "white"],
];
const FURNACE_X = [19, 50, 81] as const;
const FURNACE_Y = 26;
const S = 7;
const PICKED: Color = "red";

function inFurnace(f: 0 | 1 | 2, i: number): Spot {
  const dy = (3.9 / STAGE_H) * 100;
  return { x: FURNACE_X[f] + (i % 2 ? 3.9 : -3.9), y: FURNACE_Y + (i < 2 ? -dy : dy) };
}

/** Choose a furnace and take every stone of one color; the rest goes to the center. */
export function TakeStage({ beat }: TutorialStageProps) {
  const gone = beat >= 3;
  return (
    <>
      {FURNACES.map((_, f) => (
        <Furnace key={f} x={FURNACE_X[f] ?? 50} y={FURNACE_Y} size={22} />
      ))}
      <Tray x={27} y={76} w={32} h={17} title="Você leva" />
      <Tray x={72} y={76} w={32} h={17} title="Meio" tone="green" />
      {FURNACES.map((stones, f) =>
        stones.map((color, i) => {
          let spot = inFurnace(f as 0 | 1 | 2, i);
          const mine = f === 1 && color === PICKED;
          if (f === 1 && gone) {
            const same = MIDDLE.filter((c, j) => j < i && (c === PICKED) === mine).length;
            spot = { x: (mine ? 22.5 : 67.5) + same * 9, y: 80 };
          }
          return (
            <Fly
              key={`${f}-${i}`}
              color={color}
              spot={spot}
              s={S}
              highlight={mine && beat >= 2}
              dim={(f === 1 && !mine && beat === 2) || (f !== 1 && beat >= 2)}
              delay={gone && !mine ? 250 : 0}
            />
          );
        }),
      )}
      <Finger x={beat >= 1 ? inFurnace(1, 0).x + 1.5 : 60} y={beat >= 1 ? inFurnace(1, 0).y + 4 : 108} down={beat === 2} show={!gone} />
      <Actor x={50} y={55} show={beat >= 2} ease="pop" z={8}>
        <Tag className="text-[1.6em]">TODOS os {COLOR_LABEL[PICKED]}</Tag>
      </Actor>
    </>
  );
}

const CENTER: readonly Color[] = ["blue", "yellow", "blue", "black"];
const STRIP = { left: 19, top: 36, s: 8 };

/** The first to take from the center gets the marker: penalty now, starts the next round. */
export function MarkerStage({ beat }: TutorialStageProps) {
  const taken = beat >= 2;
  const floorX = STRIP.left + STRIP.s / 2;
  const floorY = ((STRIP.top + STRIP.s / 2) / STAGE_H) * 100;
  const centerX = (i: number) => 32 + i * 9;
  return (
    <>
      <Tray x={50} y={22} w={56} h={17} title="Meio" tone="green" />
      <Tray x={90.5} y={55} w={16} h={17} title="Na mão" />
      <FloorStrip {...STRIP} />
      <Actor x={8} y={floorY - 1}>
        <span className="text-[1.6em] font-black">Cacos</span>
      </Actor>
      <Fly color="marker" spot={taken ? { x: floorX, y: floorY } : { x: centerX(0), y: 25 }} s={S} delay={taken ? 200 : 0} />
      {CENTER.map((color, i) => {
        const mine = color === "blue";
        const nth = CENTER.filter((c, j) => j < i && c === "blue").length;
        return (
          <Fly
            key={i}
            color={color}
            spot={taken && mine ? { x: 86.8 + nth * 7.4, y: 58 } : { x: centerX(i + 1), y: 25 }}
            s={S}
            highlight={mine && beat === 1}
            dim={!mine && beat >= 1}
          />
        );
      })}
      <Finger x={beat >= 1 ? centerX(1) + 1 : 70} y={beat >= 1 ? 31 : 108} down={beat === 1} show={!taken} />
      <Actor x={23} y={93} show={beat >= 3} ease="pop">
        <Tag tone="bad" className="text-[1.8em]">
          {FLOOR_PENALTIES[0]} ponto
        </Tag>
      </Actor>
      <Actor x={66} y={93} show={beat >= 3} delay={350} ease="pop">
        <Tag tone="good" className="text-[1.8em]">
          Mas você começa a próxima!
        </Tag>
      </Actor>
    </>
  );
}
