"use client";

import {
  Actor,
  CAST,
  CastFace,
  Finger,
  Icon,
  Phone,
  Tag,
  cn,
  type CastId,
  type TutorialStageProps,
} from "@party-games/ui";
import { TutorialTable } from "./table-backdrop";

/* Scene 6: a tournament of four, seen by Duda, who guesses while waiting to fight. */

export const TOURNAMENT_BEATS = [0, 1300, 2700, 4300, 5900] as const;

const FACE = 9;
/** First fights: Ana x Beto, then Caio x Duda. */
const SEATS = [
  { who: "ana", y: 20 },
  { who: "beto", y: 41 },
  { who: "caio", y: 62 },
  { who: "duda", y: 83 },
] as const satisfies readonly { who: CastId; y: number }[];
const SEAT_X = 14;
/** Where the lines leave the faces. */
const LINE_X = SEAT_X + FACE / 2;
const FINAL_X = 35;
const CHAMPION = { x: 57, y: 51.5 };
const FINALISTS = [
  { who: "ana", from: 20, y: 30.5, beat: 2 },
  { who: "duda", from: 83, y: 72.5, beat: 3 },
] as const satisfies readonly { who: CastId; from: number; y: number; beat: number }[];

/** Lines from two fighters to the place of the winner; coordinates in % of the stage. */
function Lines({ on, d }: { on: boolean; d: string }) {
  return (
    <path
      d={d}
      fill="none"
      strokeWidth={on ? 7 : 4}
      vectorEffect="non-scaling-stroke"
      className={cn("transition-colors duration-300", on ? "stroke-pop-yellow" : "stroke-white/50")}
    />
  );
}

function EmptySlot({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <Actor x={x} y={y} z={1}>
      <div
        className="rounded-full bg-ink ring-[0.3cqw] ring-white/50"
        style={{ width: `${size}cqw`, height: `${size}cqw` }}
      />
    </Actor>
  );
}

/** Duda's phone: the guess while the others fight. */
function GuessPhone({ beat }: { beat: number }) {
  const guessed = beat >= 1;
  const watching = beat < 3;
  return (
    <Phone width={27} active={beat <= 1}>
      <TutorialTable tall />
      <Actor x={50} y={20}>
        <span
          className="rounded-full bg-ink-2/85 px-[4cqw] text-[1.5em] font-black"
          style={{ color: CAST.duda.color }}
        >
          {CAST.duda.name}
        </span>
      </Actor>
      <Actor x={50} y={36} show={watching}>
        <span className="whitespace-nowrap text-[1.7em] font-black">Quem vai vencer?</span>
      </Actor>
      {(["ana", "beto"] as const).map((who, i) => {
        const mine = guessed && who === "ana";
        return (
          <Actor key={who} x={i === 0 ? 27 : 73} y={58} show={watching}>
            <div
              className={cn(
                "grid place-items-center rounded-[5cqw] ring-[1.4cqw] transition-colors duration-300",
                mine ? "bg-violet-700 ring-pop-yellow" : "bg-ink-2/85 ring-white/30",
              )}
              style={{ width: "40cqw", height: "46cqw" }}
            >
              <CastFace who={who} size={24} showName className="text-[1.4em]" />
            </div>
          </Actor>
        );
      })}
      <Actor x={50} y={82} show={beat === 2} ease="pop" z={3}>
        <Tag tone="good" className="text-[1.8em]">
          <Icon name="target" /> Acertou!
        </Tag>
      </Actor>
      <Actor x={50} y={55} show={!watching} ease="pop" z={3}>
        <span className="block w-[80cqw] text-center text-[2em] font-black leading-tight">
          {beat === 3 ? "Você venceu a sua luta!" : "Quase! Você foi até a final"}
        </span>
      </Actor>
      <Finger
        x={guessed ? 30 : 72}
        y={guessed ? 64 : 100}
        down={beat === 1}
        show={beat <= 1}
        size={17}
      />
    </Phone>
  );
}

/** One fight at a time; the winners advance and whoever waits guesses on the phone. */
export function TournamentStage({ beat }: TutorialStageProps) {
  const over = beat >= 4;
  return (
    <>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
        <Lines
          on={beat <= 2}
          d={`M${LINE_X} 20 H24 V41 H${LINE_X} M24 30.5 H${FINAL_X - FACE / 2}`}
        />
        <Lines
          on={beat === 3}
          d={`M${LINE_X} 62 H24 V83 H${LINE_X} M24 72.5 H${FINAL_X - FACE / 2}`}
        />
        <Lines
          on={over}
          d={`M${FINAL_X + FACE / 2} 30.5 H45 V72.5 H${FINAL_X + FACE / 2} M45 ${CHAMPION.y} H${CHAMPION.x}`}
        />
      </svg>
      {SEATS.map(({ who, y }, i) => (
        <Actor
          key={who}
          x={SEAT_X}
          y={y}
          opacity={(who === "beto" && beat >= 2) || (who === "caio" && beat >= 3) ? 0.4 : 1}
          scale={(beat === 1 && i < 2) || (beat === 2 && i >= 2) ? 1.12 : 1}
          z={2}
        >
          <CastFace who={who} size={FACE} />
        </Actor>
      ))}
      {FINALISTS.map(({ who, from, y, beat: when }) => (
        <div key={who}>
          <EmptySlot x={FINAL_X} y={y} size={FACE} />
          <Actor
            x={beat >= when ? FINAL_X : SEAT_X}
            y={beat >= when ? y : from}
            show={beat >= when}
            opacity={over && who !== "ana" ? 0.4 : 1}
            z={3}
          >
            <CastFace who={who} size={FACE} />
          </Actor>
        </div>
      ))}
      <EmptySlot {...CHAMPION} size={13} />
      <Actor x={over ? CHAMPION.x : FINAL_X} y={over ? CHAMPION.y : 30.5} show={over} z={4}>
        <CastFace who="ana" size={13} />
      </Actor>
      <Actor x={CHAMPION.x} y={30} show={over} delay={300} ease="pop" z={4}>
        <span className="text-[4em] leading-none text-pop-yellow">
          <Icon name="crown" />
        </span>
      </Actor>
      <Actor x={CHAMPION.x} y={72} show={over} delay={300} ease="pop" z={5}>
        <Tag tone="good" className="text-[1.8em]">
          <Icon name="trophy" /> Campeã!
        </Tag>
      </Actor>
      <Actor x={83} y={50}>
        <GuessPhone beat={beat} />
      </Actor>
    </>
  );
}
