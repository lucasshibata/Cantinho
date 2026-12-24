"use client";

import { Actor, Finger, Phone, Tag, cn, type TutorialStageProps } from "@party-games/ui";
import { ART } from "./art";
import { PENALTY_MS } from "./rules";
import { DeckCard, SymbolPicture, sharedSymbol, symbolName, symbolSpot } from "./tutorial-parts";

/* Scenes that happen on the phone: finding the pair and missing it. */

const TABLE = 0;
const MINE = 6;
const PAIR = sharedSymbol(TABLE, MINE);
const WRONG = 13;

const PHONE_WIDTH = 30;
/** Height of the phone screen in its own cqw (see the aspect of `Phone`). */
const SCREEN_RATIO = 17 / 9.5;
const MINE_WIDTH = 86;
const MINE_Y = 72;

/** Fingertip position (% of the phone screen) over a symbol of the own card. */
function touchPoint(symbol: number) {
  const spot = symbolSpot(MINE, symbol);
  return {
    x: 50 + ((spot.x - 50) / 100) * MINE_WIDTH,
    y: MINE_Y + (((spot.y - 50) / 100) * MINE_WIDTH) / SCREEN_RATIO,
  };
}

function ControllerPhone({
  ring,
  ringTone,
  wrong = false,
  finger,
  down,
  showFinger,
}: {
  ring?: number;
  ringTone?: "yellow" | "red";
  wrong?: boolean;
  finger: { x: number; y: number };
  down: boolean;
  showFinger: boolean;
}) {
  return (
    <Phone width={PHONE_WIDTH} active={!wrong}>
      <Actor x={50} y={3.5}>
        <span className="font-black uppercase tracking-widest text-emerald-200">Mesa</span>
      </Actor>
      <Actor x={50} y={23}>
        <DeckCard id={TABLE} width={60} ring={ringTone === "red" ? undefined : ring} />
      </Actor>
      <Actor x={50} y={43.8}>
        <span className="font-black uppercase tracking-widest">Sua carta</span>
      </Actor>
      <Actor x={50} y={MINE_Y} opacity={wrong ? 0.5 : 1}>
        <DeckCard id={MINE} width={MINE_WIDTH} ring={ring} ringTone={ringTone} />
      </Actor>
      <Actor x={50} y={MINE_Y} show={wrong} ease="pop" z={4}>
        <img src={ART.wrong} alt="" draggable={false} className="block" style={{ width: "46cqw" }} />
      </Actor>
      <Finger x={finger.x} y={finger.y} down={down} show={showFinger} size={18} />
    </Phone>
  );
}

/** The same drawing is on the table and on your card: tap it. */
export function TapStage({ beat }: TutorialStageProps) {
  const target = touchPoint(PAIR);
  return (
    <>
      <Actor x={22} y={50}>
        <ControllerPhone
          ring={beat >= 1 ? PAIR : undefined}
          finger={beat >= 2 ? target : { x: 85, y: 96 }}
          down={beat === 3}
          showFinger={beat >= 2}
        />
      </Actor>
      <Actor x={68} y={47} show={beat >= 1} scale={beat >= 3 ? 1.12 : 1} ease="pop">
        <SymbolPicture symbol={PAIR} width={24} />
      </Actor>
      <Actor x={68} y={13} show={beat >= 1} delay={150} ease="pop">
        <span className="whitespace-nowrap text-[2.4em] font-black">Está nas duas!</span>
      </Actor>
      <Actor x={68} y={84} show={beat >= 2} ease="pop">
        <Tag tone={beat >= 3 ? "good" : "yellow"} className="text-[2em]">
          {beat >= 3 ? "Achou!" : `Toque no ${symbolName(PAIR)}`}
        </Tag>
      </Actor>
    </>
  );
}

/** A wrong tap locks the player for a moment. */
export function WrongStage({ beat }: TutorialStageProps) {
  const locked = beat === 2 || beat === 3;
  const after = beat >= 4;
  const target = touchPoint(after ? PAIR : WRONG);
  return (
    <>
      <Actor x={22} y={50}>
        <ControllerPhone
          ring={locked ? WRONG : after ? PAIR : undefined}
          ringTone={locked ? "red" : "yellow"}
          wrong={locked}
          finger={beat >= 1 ? target : { x: 85, y: 96 }}
          down={beat === 2}
          showFinger={beat >= 1}
        />
      </Actor>
      <Actor x={68} y={23} show={beat >= 1 && !after} ease="pop">
        <SymbolPicture symbol={WRONG} width={15} />
      </Actor>
      <Actor x={68} y={46} show={beat >= 2 && !after} ease="pop">
        <Tag tone="bad" className="text-[1.8em]">
          Não está na mesa!
        </Tag>
      </Actor>
      <Actor x={68} y={65} show={beat >= 2 && !after}>
        <div
          className="overflow-hidden rounded-full bg-ink ring-[0.25cqw] ring-white/50"
          style={{ width: "40cqw", height: "3.2cqw" }}
        >
          <div
            className={cn("h-full bg-rose-500", beat >= 3 ? "w-0" : "w-full")}
            style={{ transition: `width ${beat === 3 ? PENALTY_MS : 0}ms linear` }}
          />
        </div>
      </Actor>
      <Actor x={68} y={36} show={after} ease="pop">
        <SymbolPicture symbol={PAIR} width={18} />
      </Actor>
      <Actor x={68} y={after ? 68 : 80} show={beat >= 2}>
        <span className="whitespace-nowrap text-[1.8em] font-black">
          {after
            ? "Pode tocar de novo"
            : `Travado por ${(PENALTY_MS / 1000).toLocaleString("pt-BR")} segundo`}
        </span>
      </Actor>
    </>
  );
}
