"use client";

import {
  Actor,
  CAST,
  CastFace,
  Icon,
  Tag,
  cn,
  type TutorialScene,
  type TutorialStageProps,
} from "@party-games/ui";
import { ATTACK_ART } from "./attack-stage";
import { ATTACKS, SPECIAL_TIMING, type CalmAttackKind, type SpecialAttackKind } from "./attacks";
import { HIGH_CARD_VALUE, makeCard } from "./rules";
import { CHARGE_SOUNDS, SOUNDS } from "./sounds";
import { TutorialCard } from "./tutorial-card";
import { FireWall, Frame, impactSound } from "./tutorial-effects";
import type { Card } from "./types";

/* Scenes 4 (special attacks) and 5 (rounds) of the tutorial. */

type Timeline = Pick<TutorialScene, "beats" | "durationMs"> & {
  sounds: NonNullable<TutorialScene["sounds"]>;
};

interface Special {
  kind: SpecialAttackKind;
  card: Card;
  loser: Card;
  beaten: CalmAttackKind;
  /** Place in the opening and closing line. */
  x: number;
}

const SPECIALS: readonly Special[] = [
  {
    kind: "fire-special",
    card: makeCard("fire", 11),
    loser: makeCard("ice", 7),
    beaten: "fire-fire",
    x: 20,
  },
  {
    kind: "water-special",
    card: makeCard("water", 10),
    loser: makeCard("fire", 9),
    beaten: "water-fire",
    x: 50,
  },
  {
    kind: "ice-special",
    card: makeCard("ice", 12),
    loser: makeCard("water", 8),
    beaten: "ice-water",
    x: 80,
  },
];

/** Each special takes two beats: it charges, then hits. */
const chargeBeat = (i: number) => 1 + i * 2;
const hitBeat = (i: number) => 2 + i * 2;
const CHARGE_MS = 1_200;
const SPECIAL_MS = 3_100;
const FIRST_CHARGE_MS = 700;
/** The attack art crosses the stage in this time; the impact sound waits for it. */
const STRIKE_MS = 350;

/** The end of the charge sound, so it peaks right before the impact as in the game. */
function chargeSound(kind: SpecialAttackKind) {
  const clip = CHARGE_SOUNDS[kind];
  const skipped = (SPECIAL_TIMING.impactAt - SPECIAL_TIMING.readyAt - CHARGE_MS) / 1000;
  return { ...clip, offset: (clip.offset ?? 0) + skipped };
}

export const CHARGE_TIMELINE: Timeline = {
  beats: [
    0,
    ...SPECIALS.flatMap((_, i) => {
      const start = FIRST_CHARGE_MS + i * SPECIAL_MS;
      return [start, start + CHARGE_MS];
    }),
    FIRST_CHARGE_MS + SPECIALS.length * SPECIAL_MS,
  ],
  durationMs: 12_000,
  sounds: SPECIALS.flatMap(({ kind }, i) => [
    { beat: chargeBeat(i), sound: chargeSound(kind) },
    { beat: hitBeat(i), sound: impactSound(kind, STRIKE_MS) },
  ]),
};

const WINNER = { x: 27, y: 56 };
const LOSER = { x: 73, y: 56 };
const SPECIAL_CARD = 21;

/** The art of the special attack, striking the beaten card. */
function Strike({ kind, hit }: { kind: SpecialAttackKind; hit: boolean }) {
  const x = hit ? LOSER.x : WINNER.x;
  switch (kind) {
    case "fire-special":
      return (
        <>
          <Actor
            x={hit ? LOSER.x - 6 : WINNER.x}
            y={LOSER.y}
            show={hit}
            ms={STRIKE_MS}
            ease="in"
            z={6}
          >
            <Frame src={ATTACK_ART.fireball} frames={4} frame={0} width={26} aspect={600 / 312} />
          </Actor>
          <FireWall at={LOSER} width={SPECIAL_CARD} show={hit} />
        </>
      );
    case "water-special":
      return (
        <Actor x={x} y={LOSER.y - 2} show={hit} ms={STRIKE_MS * 2} z={6}>
          <Frame src={ATTACK_ART.wave} frames={3} frame={2} width={44} aspect={900 / 606} />
        </Actor>
      );
    case "ice-special":
      return (
        <Actor
          x={LOSER.x}
          y={LOSER.y}
          scale={hit ? 1 : 2.4}
          show={hit}
          ms={STRIKE_MS}
          ease="pop"
          z={6}
        >
          <img
            src={ATTACK_ART.iceBlock}
            alt=""
            draggable={false}
            className="block max-w-none"
            style={{ width: `${SPECIAL_CARD * 1.3}cqw` }}
          />
        </Actor>
      );
  }
}

/** Strong cards glow and, when they win, play the special attack of their element. */
export function ChargeStage({ beat }: TutorialStageProps) {
  const lined = beat === 0 || beat > hitBeat(SPECIALS.length - 1);
  return (
    <>
      {SPECIALS.map(({ kind, card, loser, beaten, x }, i) => {
        const on = beat === chargeBeat(i) || beat === hitBeat(i);
        const hit = beat === hitBeat(i);
        return (
          <div key={kind}>
            <Actor
              x={lined ? x : WINNER.x}
              y={lined ? 48 : WINNER.y}
              scale={on ? (hit ? 1.05 : 1.18) : 0.9}
              show={lined || on}
              ease="pop"
              z={3}
            >
              <TutorialCard card={card} width={SPECIAL_CARD} />
            </Actor>
            <Actor x={on ? LOSER.x : 120} y={LOSER.y} show={on} scale={hit ? 0.92 : 1} z={2}>
              <TutorialCard card={loser} width={SPECIAL_CARD} beaten={hit ? beaten : null} />
            </Actor>
            <Strike kind={kind} hit={hit} />
            <Actor x={50} y={13} show={on} ease="pop" z={8}>
              <span className="whitespace-nowrap text-[4em] font-black leading-none text-pop-yellow">
                {ATTACKS[kind].title}
              </span>
            </Actor>
          </div>
        );
      })}
      <Actor x={50} y={89} show={lined && beat > 0} ease="pop" z={8}>
        <Tag className="text-[1.8em]">
          <Icon name="zap" /> Só quando a carta de {HIGH_CARD_VALUE}+ vence
        </Tag>
      </Actor>
    </>
  );
}

/** Winner of each pretend round. */
const ROUND_WINNERS = ["ana", "beto", "ana", "beto", "ana"] as const;
const slotX = (i: number) => 50 + (i - (ROUND_WINNERS.length - 1) / 2) * 13;

const ROUND_MS = 950;
const DUEL_WON_MS = 700 + ROUND_WINNERS.length * ROUND_MS + 300;

export const ROUNDS_TIMELINE: Timeline = {
  beats: [0, ...ROUND_WINNERS.map((_, i) => 700 + i * ROUND_MS), DUEL_WON_MS],
  durationMs: DUEL_WON_MS + 3_200,
  sounds: [
    // One channel: each round cuts the tail of the one before.
    ...ROUND_WINNERS.map((_, i) => ({
      beat: i + 1,
      sound: { ...SOUNDS.roundWon, channel: "elemental-rounds" },
    })),
    {
      beat: ROUND_WINNERS.length + 1,
      sound: { ...SOUNDS.gameOver, channel: "elemental-rounds" },
    },
  ],
};
/** Round by round, then whoever won more takes the duel. */
export function RoundsStage({ beat }: TutorialStageProps) {
  const done = beat > ROUND_WINNERS.length;
  const played = ROUND_WINNERS.slice(0, beat);
  return (
    <>
      {(["ana", "beto"] as const).map((who) => {
        const x = who === "ana" ? 28 : 72;
        return (
          <Actor
            key={who}
            x={x}
            y={32}
            scale={done && who === "ana" ? 1.2 : 1}
            opacity={done && who !== "ana" ? 0.45 : 1}
            ease="pop"
          >
            <div className="flex items-center gap-[1em]">
              <CastFace who={who} size={13} showName className="text-[1.4em]" />
              <span className="text-[5em] font-black tabular-nums leading-none">
                {played.filter((winner) => winner === who).length}
              </span>
            </div>
          </Actor>
        );
      })}
      <Actor x={23} y={7} show={done} ease="pop" z={2}>
        <span className="text-[4em] leading-none text-pop-yellow">
          <Icon name="crown" />
        </span>
      </Actor>
      {ROUND_WINNERS.map((winner, i) => {
        const filled = beat > i;
        return (
          <Actor key={i} x={slotX(i)} y={65}>
            <div
              className={cn(
                "grid place-items-center rounded-full ring-[0.3cqw]",
                filled ? "ring-transparent" : "bg-ink ring-white/40",
              )}
              style={{ width: "10cqw", height: "10cqw" }}
            >
              <div
                className={cn(
                  "transition-transform duration-300",
                  filled ? "scale-100" : "scale-0",
                )}
              >
                <CastFace who={winner} size={10} />
              </div>
            </div>
          </Actor>
        );
      })}
      <Actor x={50} y={80} show={!done}>
        <span className="text-[1.5em] font-extrabold">Vencedor de cada rodada</span>
      </Actor>
      <Actor x={50} y={87} show={done} ease="pop">
        <Tag tone="good" className="text-[2em]">
          <Icon name="trophy" /> {CAST.ana.name} vence o duelo!
        </Tag>
      </Actor>
    </>
  );
}
