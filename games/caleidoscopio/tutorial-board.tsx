"use client";

import { Actor, Finger, Phone, Tag, cn, type TutorialStageProps } from "@party-games/ui";
import type { ReactNode } from "react";
import { BONUS_COLOR, BONUS_COLUMN, BONUS_ROW, FLOOR_PENALTIES } from "./constants";
import { COLOR_LABEL } from "./stone-view";
import { Fly, Frame, PHONE_H, PHONE_W, STAGE_H, TBoard, boardSpots, makeBoard } from "./tutorial-parts";
import { wallCol } from "./types";

/* The player board: pattern lines, wall, floor and the end of the match. */

const PS = 5.7;
const PLEFT = 33;
const PTOP = 2.6;
const spots = boardSpots(PS, PLEFT, PTOP, PHONE_H);

/** The phone lying down, as the controller is: what you hold on the left, your board on the right. */
function BoardPhone({ children }: { children: ReactNode }) {
  return (
    <Actor x={50} y={43}>
      <Phone width={PHONE_W} landscape active>
        {children}
      </Phone>
    </Actor>
  );
}

function Label({ x, y, children, show = true, tone }: { x: number; y: number; children: ReactNode; show?: boolean; tone?: "bad" | "good" }) {
  return (
    <Actor x={x} y={y} show={show} ease="pop" z={8}>
      <Tag tone={tone ?? "dark"} className="text-[1.2em]">
        {children}
      </Tag>
    </Actor>
  );
}

/** Lay them on a pattern line: one color per line, never a color the wall row already has. */
export function LineStage({ beat }: TutorialStageProps) {
  const laid = beat >= 2;
  const redRow = 3;
  const board = makeBoard({ lines: { 1: ["blue", 1] }, wall: [[redRow, wallCol(redRow, "red")]] });
  return (
    <>
      <BoardPhone>
        <Label x={21.5} y={13} show={beat < 2}>
          Você pegou {COLOR_LABEL.red}
        </Label>
        <TBoard board={board} s={PS} left={PLEFT} top={PTOP} />
        <Frame a={spots.line(2, 2)} b={spots.line(2, 0)} s={PS} screenH={PHONE_H} show={beat >= 1} />
        {[0, 1].map((k) => (
          <Fly key={k} color="red" s={laid ? PS : 9} spot={laid ? spots.line(2, k) : { x: 11 + k * 11, y: 38 }} delay={k * 120} />
        ))}
        <Finger x={beat >= 1 ? spots.line(2, 1).x : 20} y={beat >= 1 ? spots.line(2, 1).y + 3 : 108} down={beat === 1} show={!laid} size={8} />
        <Label x={17} y={spots.line(2, 0).y} show={laid} tone="good">
          Cabe mais 1
        </Label>
        <Frame a={spots.line(1, 1)} b={spots.line(1, 0)} s={PS} screenH={PHONE_H} show={beat >= 3} tone="bad" />
        <Label x={17} y={spots.line(1, 0).y} show={beat >= 3} tone="bad">
          Só {COLOR_LABEL.blue}
        </Label>
        <Frame a={spots.line(redRow, 3)} b={spots.line(redRow, 0)} s={PS} screenH={PHONE_H} show={beat >= 4} tone="bad" />
        <Frame a={spots.wall(redRow, 0)} b={spots.wall(redRow, 0)} s={PS} screenH={PHONE_H} show={beat >= 4} tone="bad" />
        <Label x={17} y={spots.line(redRow, 0).y} show={beat >= 4} tone="bad">
          Já tem {COLOR_LABEL.red}
        </Label>
      </BoardPhone>
    </>
  );
}

/** What does not fit breaks: every shard costs points. */
export function FloorStage({ beat }: TutorialStageProps) {
  const board = makeBoard({});
  const lined = beat >= 1;
  const fell = beat >= 2;
  const lost = (FLOOR_PENALTIES[0] ?? 0) + (FLOOR_PENALTIES[1] ?? 0);
  return (
    <>
      <BoardPhone>
        <Label x={17} y={13}>
          Cabem só 2
        </Label>
        <TBoard board={board} s={PS} left={PLEFT} top={PTOP} />
        <Frame a={spots.line(1, 1)} b={spots.line(1, 0)} s={PS} screenH={PHONE_H} show={beat < 2} />
        {[0, 1, 2, 3].map((i) => {
          const held = { x: 11 + (i % 2) * 11, y: i < 2 ? 36 : 58 };
          const inLine = i < 2;
          const spot = inLine ? (lined ? spots.line(1, i) : held) : fell ? spots.floor(i - 2) : held;
          return <Fly key={i} color="yellow" spot={spot} s={(inLine ? lined : fell) ? PS : 9} delay={(i % 2) * 150} />;
        })}
        <Finger x={spots.line(1, 0).x} y={spots.line(1, 0).y + 3} show={beat === 0} size={8} />
        <Frame a={spots.floor(0)} b={spots.floor(1)} s={PS} screenH={PHONE_H} show={beat >= 3} tone="bad" />
        <Label x={16} y={spots.floor(0).y} show={fell} tone="bad">
          Cacos!
        </Label>
      </BoardPhone>
      <Actor x={50} y={91} show={beat >= 3} ease="pop" z={9}>
        <Tag tone="bad" className="text-[1.8em]">
          {lost} pontos no fim da rodada
        </Tag>
      </Actor>
    </>
  );
}

const S = 6;
const LEFT = 3;
const TOP = 4;
const tv = boardSpots(S, LEFT, TOP, STAGE_H);

/** End of the round: a full line sends one stone to the wall, scoring with its neighbors. */
export function WallStage({ beat }: TutorialStageProps) {
  const row = 2;
  const col = wallCol(row, "red");
  const moved = beat >= 1;
  const board = makeBoard({
    lines: moved ? {} : { [row]: ["red", row + 1] },
    wall: [
      [row, col - 1],
      [row - 1, col],
    ],
  });
  return (
    <>
      <TBoard board={board} s={S} left={LEFT} top={TOP} />
      {[0, 1, 2].map((k) => (
        <Fly
          key={k}
          color="red"
          s={S}
          spot={k === 0 ? (moved ? tv.wall(row, col) : tv.line(row, 0)) : moved ? { x: tv.line(row, k).x, y: 112 } : tv.line(row, k)}
          show={k === 0 || !moved}
          highlight={k === 0 && beat >= 2}
          ms={900}
        />
      ))}
      <Frame a={tv.wall(row, col - 1)} b={tv.wall(row, col)} s={S} screenH={STAGE_H} show={beat >= 2} />
      <Frame a={tv.wall(row - 1, col)} b={tv.wall(row, col)} s={S * 0.94} screenH={STAGE_H} show={beat >= 3} tone="good" />
      <Actor x={86} y={18} show={beat < 2} ease="pop">
        <span className="block text-center text-[1.7em] font-black leading-tight">
          Fileira
          <br />
          cheia!
        </span>
      </Actor>
      <Actor x={86} y={20} show={beat >= 2} ease="pop">
        <Tag className="text-[1.8em]">Linha: 2</Tag>
      </Actor>
      <Actor x={86} y={40} show={beat >= 3} ease="pop">
        <Tag tone="good" className="text-[1.8em]">
          Coluna: 2
        </Tag>
      </Actor>
      <Actor x={86} y={66} show={beat >= 4} ease="pop">
        <Tag className="text-[2.8em]">+4</Tag>
      </Actor>
      <Actor x={86} y={81} show={beat >= 4} delay={150}>
        <span className="text-[1.6em] font-black">pontos</span>
      </Actor>
    </>
  );
}

const BEFORE: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, 1],
  [0, 3],
  [0, 4],
  [1, 4],
  [2, 4],
  [3, 4],
  [4, 4],
  [1, 3],
  [3, 0],
  [4, 1],
];

/** A full row ends the match; then the bonuses for rows, columns and colors. */
export function EndStage({ beat }: TutorialStageProps) {
  const done = beat >= 1;
  const col = wallCol(0, "red");
  const board = makeBoard({ lines: done ? {} : { 0: ["red", 1] }, wall: BEFORE });
  const bonus = (on: boolean, y: number, text: string, value: number, tone: string) => (
    <Actor x={86} y={y} show={on} ease="pop">
      <span className={cn("flex w-[22cqw] items-center justify-between rounded-[1cqw] border-[0.5cqw] bg-ink px-[1cqw] py-[0.5cqw] text-[1.6em] font-black", tone)}>
        <span>{text}</span>
        <span className="text-amber-300">+{value}</span>
      </span>
    </Actor>
  );
  return (
    <>
      <TBoard board={board} s={S} left={LEFT} top={TOP} />
      <Fly color="red" s={S} spot={done ? tv.wall(0, col) : tv.line(0, 0)} ms={900} />
      <Frame a={tv.wall(0, 0)} b={tv.wall(0, 4)} s={S} screenH={STAGE_H} show={beat === 2} />
      <Frame a={tv.wall(0, 4)} b={tv.wall(4, 4)} s={S} screenH={STAGE_H} show={beat === 3} tone="good" />
      {[0, 1, 2, 3, 4].map((r) => (
        <Frame key={r} a={tv.wall(r, wallCol(r, "red"))} b={tv.wall(r, wallCol(r, "red"))} s={S} screenH={STAGE_H} show={beat === 4} />
      ))}
      <Actor x={86.5} y={14} show={done} delay={500} ease="pop">
        <Tag tone="bad" className="text-[1.6em]">
          Fim de jogo!
        </Tag>
      </Actor>
      {bonus(beat >= 2, 37, "Linha", BONUS_ROW, "border-amber-300")}
      {bonus(beat >= 3, 56, "Coluna", BONUS_COLUMN, "border-emerald-400")}
      {bonus(beat >= 4, 75, "Cor", BONUS_COLOR, "border-rose-400")}
    </>
  );
}
