"use client";

import { Actor, Finger, Phone, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { CardGrid, type CellLook } from "./card-grid";
import { cardFromId } from "./cards";
import { CARD_SIZE, FREE_CELL } from "./constants";
import { Ball } from "./look";

/*
 * Peças das cenas do tutorial. A cartela é a de verdade (`cardFromId`), e as bolinhas do tutorial
 * completam a linha do meio dela, na ordem em que aparecem nas cenas.
 */

export const CARD = cardFromId("FESTA");

const MIDDLE_ROW = 2;
export const WIN_CELLS = Array.from({ length: CARD_SIZE }, (_, c) => MIDDLE_ROW * CARD_SIZE + c);
const at = (col: number) => CARD.cells[MIDDLE_ROW * CARD_SIZE + col] ?? 0;
/** Bolinhas na ordem do sorteio: G, B, I e O (o N da linha do meio é a casa LIVRE). */
export const BALLS = { g: at(3), b: at(0), i: at(1), o: at(4) };

/** Aparência das casas: `marked` ganha o carimbo; `win` pinta a linha de verde. */
export function looks(marked: readonly number[], win = false) {
  return (n: number, index: number): CellLook => {
    if (win && WIN_CELLS.includes(index)) return "win";
    if (index === FREE_CELL) return "marked";
    return marked.includes(n) ? "marked" : "plain";
  };
}

/* Geometria da tela do celular em pé, em cqw dele (a mão precisa apontar no lugar certo). */
const PHONE_W = 30;
const SCREEN_RATIO = ((PHONE_W * 17) / 9.5 - 1.4) / (PHONE_W - 1.4);
/** cqw do celular -> % da altura da tela dele. */
export const toY = (cqw: number) => cqw / SCREEN_RATIO;

const CARD_X = 4;
const CARD_Y = 47;
const CARD_W = 92;
const FONT = 9.2;
const PAD = 0.2 * FONT;
const GAP = 0.15 * FONT;
const CELL = (CARD_W - 2 * PAD - 4 * GAP) / 5;
/** Cabeçalho B I N G O: letra 1,1em com o `py` e a altura de linha. */
const HEADER = 1.87 * FONT;

/** Centro da casa (linha, coluna), em % da tela do celular. */
export function cellSpot(row: number, col: number): { x: number; y: number } {
  return {
    x: CARD_X + PAD + col * (CELL + GAP) + CELL / 2,
    y: toY(CARD_Y + PAD + HEADER + GAP + row * (CELL + GAP) + CELL * 0.8),
  };
}

export const BUTTON_Y = 91;

/** O celular durante o sorteio: a última bolinha, a cartela e o botão. */
export function BingoPhone({
  x,
  last,
  marked,
  win,
  button,
  pressed,
  finger,
  children,
}: {
  x: number;
  last: number;
  marked: readonly number[];
  win?: boolean;
  button?: string;
  pressed?: boolean;
  finger?: { x: number; y: number; down?: boolean; show?: boolean };
  children?: ReactNode;
}) {
  return (
    <Actor x={x} y={50}>
      <Phone width={PHONE_W}>
        <Actor x={50} y={toY(22)}>
          <Ball n={last} size="32cqw" />
        </Actor>
        <div
          className="absolute"
          style={{
            left: `${CARD_X}cqw`,
            top: `${CARD_Y}cqw`,
            width: `${CARD_W}cqw`,
            fontSize: `${FONT}cqw`,
          }}
        >
          <CardGrid
            cells={CARD.cells}
            marker="stamp"
            winAnimation
            lookOf={looks(marked, win)}
            className="w-full"
          />
        </div>
        <Actor x={50} y={BUTTON_Y} scale={pressed ? 0.92 : 1} ms={200}>
          <div
            className={cn(
              "w-[88cqw] rounded-[5cqw] py-[3cqw] text-center text-[2em] font-black leading-tight",
              button && button !== "BINGO!" ? "bg-ink-3 text-white/70" : "bg-amber-400 text-ink",
            )}
          >
            {button ?? "BINGO!"}
          </div>
        </Actor>
        {children}
        {finger && <Finger size={18} {...finger} />}
      </Phone>
    </Actor>
  );
}
