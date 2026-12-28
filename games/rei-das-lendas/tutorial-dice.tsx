"use client";
/** Scenes about the dice: rolling and swapping, and what each face does. */
import { useDiceThrow } from "@party-games/dice";
import { Actor, Finger, Icon, Phone, cn, type TutorialStageProps } from "@party-games/ui";
import type { ReactNode } from "react";
import { ART } from "./art";
import { BASE_DICE, BASE_ROLLS, EXTRA_DIE_FAME, TRIPLE_SIZE } from "./constants";
import { numberFame } from "./dice";
import { DICE_SKIN } from "./dice-skin";
import {
  Coin,
  CREATURE,
  Creature,
  Damage,
  Die,
  Fx,
  Pic,
  Plaque,
  Scenery,
  Stand,
  standing,
} from "./tutorial-parts";
import type { Face } from "./types";

const FIRST: readonly Face[] = ["2", "heart", "2", "1", "smash", "3"];
/** Heart, 1 and 3 are swapped; the other three stay. */
const SWAP = [1, 3, 5];
const SECOND: readonly Face[] = ["2", "2", "2", "energy", "smash", "smash"];
const EVERY = FIRST.map((_, i) => i);
const dieX = (i: number) => 13.5 + i * (73 / (BASE_DICE - 1));
const DICE_Y = 41;

export function RollStage({ beat }: TutorialStageProps) {
  const rerolled = beat >= 6;
  const faces = rerolled ? SECOND : FIRST;
  const thrown = rerolled ? SWAP : EVERY;
  const { trayRef, flying } = useDiceThrow({
    rollKey: rerolled ? 2 : beat >= 1 ? 1 : null,
    dice: thrown.map((slot) => ({ slot, face: faces[slot] ?? "1" })),
    skin: DICE_SKIN,
  });
  const shaking = beat === 1 || beat === 6;
  const swapped = beat >= 7;
  const marks = rerolled ? 0 : Math.max(0, Math.min(SWAP.length, beat - 1));
  const marked = SWAP.slice(0, marks);
  const left = BASE_ROLLS - (rerolled ? 2 : beat >= 1 ? 1 : 0);
  const label =
    beat < 1
      ? "Rolar"
      : marks > 0
        ? `Trocar ${marks} ${marks === 1 ? "dado" : "dados"}`
        : "Marque os dados";
  // The fingertip touches the lower edge of the die, so its face stays visible.
  const target =
    beat >= 5
      ? { x: 85, y: 84 }
      : beat >= 2
        ? { x: dieX(SWAP[Math.min(beat - 2, 2)] ?? 1) + 2, y: DICE_Y + 9 }
        : { x: 66, y: 95 };
  return (
    <>
      <Scenery />
      <Actor x={50} y={10.5}>
        <Plaque kind={swapped ? "gold" : "sign"} className="text-[1.7em]">
          {swapped
            ? "Trocou só os marcados!"
            : beat >= 2
              ? "Marque os que quer TROCAR"
              : `Role os ${BASE_DICE} dados`}
        </Plaque>
      </Actor>
      <Actor x={50} y={59}>
        <Phone width={80} landscape active>
          <Scenery film="bg-emerald-900/75" />
          <Actor x={50} y={11}>
            <span className="font-black uppercase text-amber-300">Rolagens restantes: {left}</span>
          </Actor>
          <Actor x={50} y={DICE_Y}>
            <div
              className="rdl-tray relative [--frame:3.4cqw]"
              style={{ width: "95cqw", height: "20cqw" }}
            />
          </Actor>
          <div ref={trayRef}>
            {faces.map((face, i) => (
              <Actor key={i} x={dieX(i)} y={DICE_Y - 1}>
                <Die
                  face={beat >= 1 ? face : null}
                  size={11.2}
                  marked={marked.includes(i)}
                  slot={i}
                  hidden={flying && thrown.includes(i)}
                />
              </Actor>
            ))}
          </div>
          <Actor x={18} y={shaking ? 74 : 80} rotate={shaking ? 24 : 0} ease="pop">
            <Pic src={ART.cup} width={12} />
          </Actor>
          <Actor x={60} y={81} scale={beat === 5 ? 0.92 : 1}>
            <span
              className="flex items-center justify-center gap-[0.4em] whitespace-nowrap rounded-[0.7em] bg-pop-yellow py-[0.45em] text-[1.25em] font-black text-ink shadow-[0_0.2em_0_0_#a37200]"
              style={{ width: "56cqw" }}
            >
              <Icon name="dice" /> {label}
            </span>
          </Actor>
          <Finger
            x={target.x}
            y={target.y}
            down={beat >= 2 && beat <= 5}
            show={beat >= 2 && beat < 6}
            size={8}
            ms={450}
          />
        </Phone>
      </Actor>
    </>
  );
}

const TRIPLE: readonly Face[] = ["2", "2", "2"];
const BLOWS: readonly Face[] = ["smash", "smash"];

const ROWS: readonly { faces: readonly Face[]; result: ReactNode; note: string }[] = [
  {
    faces: TRIPLE,
    result: (
      <>
        +{numberFame(TRIPLE, 0)} <Coin kind="fame" /> Fama
      </>
    ),
    note: `${TRIPLE_SIZE} iguais. Cada um a mais: +${EXTRA_DIE_FAME}`,
  },
  {
    faces: BLOWS,
    result: (
      <>
        {BLOWS.length} de dano <Icon name="swords" />
      </>
    ),
    note: "Cada pancada tira 1 de Vida",
  },
  {
    faces: ["heart"],
    result: (
      <>
        +1 <Coin kind="hp" /> Vida
      </>
    ),
    note: "Cura, mas não no Olimpo",
  },
  {
    faces: ["energy"],
    result: (
      <>
        +1 <Coin kind="energy" /> Energia
      </>
    ),
    note: "Serve para comprar cartas",
  },
];

const HERO = { x: 81, y: 47, size: 40 };
const RIVAL = { x: 81, y: 90, size: 32 };

/** The dice on the left and, on the right, what each one does to the creatures. */
export function FacesStage({ beat }: TutorialStageProps) {
  const blow = beat === 2;
  return (
    <>
      <Scenery />
      {ROWS.map((row, r) => {
        const on = beat >= r + 1;
        const focus = beat === r + 1;
        const y = 14 + r * 24;
        return (
          <Actor key={r} x={33} y={y} scale={focus ? 1.03 : 1} opacity={on ? 1 : 0.55} ease="pop">
            <div
              className={cn(
                "relative flex items-center gap-[1.4cqw] px-[2.2cqw] [--frame:2cqw]",
                focus ? "rdl-plateTurn" : "rdl-plate",
              )}
              style={{ width: "61cqw", height: "12.4cqw" }}
            >
              <span className="flex shrink-0 justify-center gap-[0.6cqw]" style={{ width: "24cqw" }}>
                {row.faces.map((face, i) => (
                  <Die key={i} face={face} size={7.4} rolling={focus} />
                ))}
              </span>
              <span
                className={cn(
                  "flex min-w-0 flex-1 flex-col gap-[0.25em] transition-opacity duration-300",
                  on ? "opacity-100" : "opacity-0",
                )}
              >
                <span
                  className={cn(
                    "flex items-center gap-[0.3em] whitespace-nowrap text-[2.1em] font-black leading-none",
                    focus && "text-amber-300",
                  )}
                >
                  {row.result}
                </span>
                <span className="whitespace-nowrap text-[1.3em] font-bold leading-none">
                  {row.note}
                </span>
              </span>
            </div>
          </Actor>
        );
      })}
      <Actor x={HERO.x} y={HERO.y + 1}>
        <Stand index={CREATURE.fenix} width={18} kind="turn" />
      </Actor>
      <Actor x={RIVAL.x} y={RIVAL.y + 1}>
        <Stand index={CREATURE.hidra} width={15} />
      </Actor>
      <Actor x={HERO.x} y={standing(HERO.y, HERO.size) + 2} show={beat === 1} ease="pop">
        <Fx id="fame" width={30} />
      </Actor>
      <Actor x={HERO.x} y={standing(HERO.y, HERO.size)} show={beat === 4} ease="pop">
        <Fx id="energy" width={27} />
      </Actor>
      <Actor x={HERO.x} y={standing(HERO.y, HERO.size)}>
        <Creature
          index={CREATURE.fenix}
          size={`${HERO.size}cqh`}
          pose={blow ? "ataca" : null}
        />
      </Actor>
      <Actor x={RIVAL.x} y={standing(RIVAL.y, RIVAL.size)}>
        <Creature
          index={CREATURE.hidra}
          size={`${RIVAL.size}cqh`}
          pose={blow ? "apanha" : null}
          flip
        />
      </Actor>
      <Actor x={RIVAL.x} y={RIVAL.y - 16} show={blow} ease="pop" z={3}>
        <Fx id="claws" width={11} />
      </Actor>
      <Actor x={RIVAL.x + 11} y={RIVAL.y - 27} show={blow} ease="pop" delay={150} z={4}>
        <Damage amount={BLOWS.length} width={12} />
      </Actor>
      <Actor x={HERO.x + 10} y={beat === 3 ? 22 : 36} show={beat === 3} z={3}>
        <Fx id="heal" width={12} />
      </Actor>
    </>
  );
}
