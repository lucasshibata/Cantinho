"use client";
/** Scenes about the dice: rolling and swapping, and what each face does. */
import { Actor, Finger, Icon, Phone, Tag, type TutorialStageProps } from "@party-games/ui";
import { ART } from "./art";
import { BASE_DICE, BASE_ROLLS, EXTRA_DIE_FAME, TRIPLE_SIZE } from "./constants";
import { numberFame } from "./dice";
import { Coin, Die } from "./tutorial-parts";
import type { Face } from "./types";

const FIRST: readonly Face[] = ["2", "heart", "2", "1", "smash", "3"];
/** Heart, 1 and 3 are swapped; the other three stay. */
const SWAP = [1, 3, 5];
const SECOND: readonly Face[] = ["2", "2", "2", "energy", "smash", "smash"];
const dieX = (i: number) => 10 + i * (80 / (BASE_DICE - 1));

export function RollStage({ beat }: TutorialStageProps) {
  const rerolled = beat >= 6;
  const faces = rerolled ? SECOND : FIRST;
  const marks = rerolled ? 0 : Math.max(0, Math.min(SWAP.length, beat - 1));
  const marked = SWAP.slice(0, marks);
  const left = BASE_ROLLS - (rerolled ? 2 : beat >= 1 ? 1 : 0);
  const label = beat < 1 || rerolled ? "Rolar" : marks > 0 ? `Trocar ${marks} ${marks === 1 ? "dado" : "dados"}` : "Marque os dados";
  const target = beat >= 5 ? { x: 79, y: 80 } : beat >= 2 ? { x: dieX(SWAP[Math.min(beat - 2, 2)] ?? 1), y: 47 } : { x: 66, y: 85 };
  return (
    <>
      <Actor x={50} y={10}>
        <Tag tone={beat >= 6 ? "good" : "dark"} className="text-[1.7em]">
          {beat >= 6 ? "Trocou só os marcados!" : beat >= 2 ? "Marque o que quer TROCAR" : `Role os ${BASE_DICE} dados`}
        </Tag>
      </Actor>
      <Actor x={50} y={58}>
        <Phone width={84} landscape active>
          <Actor x={50} y={11}>
            <span className="font-black uppercase text-amber-300">Rolagens restantes: {left}</span>
          </Actor>
          {faces.map((face, i) => (
            <Actor key={i} x={dieX(i)} y={42}>
              <Die
                face={beat >= 1 ? face : null}
                size={12.5}
                marked={marked.includes(i)}
                rolling={beat === 1 || (beat === 6 && SWAP.includes(i))}
              />
            </Actor>
          ))}
          <Actor x={20} y={78} rotate={beat === 1 ? -14 : 0}>
            <img src={ART.cup} alt="" draggable={false} className="block max-w-none" style={{ width: "13cqw" }} />
          </Actor>
          <Actor x={60} y={78} scale={beat === 5 ? 0.92 : 1}>
            <span className="flex items-center justify-center gap-[0.4em] whitespace-nowrap rounded-full bg-pop-yellow py-[0.5em] text-[1.2em] font-black text-ink" style={{ width: "54cqw" }}>
              <Icon name="dice" /> {label}
            </span>
          </Actor>
          <Finger x={target.x} y={target.y} down={(beat >= 2 && beat <= 5)} show={beat >= 2 && beat < 6} size={9} ms={450} />
        </Phone>
      </Actor>
    </>
  );
}

const TRIPLE: readonly Face[] = ["2", "2", "2"];

const ROWS: readonly { faces: readonly Face[]; y: number; result: React.ReactNode }[] = [
  {
    faces: TRIPLE,
    y: 14,
    result: (
      <>
        +{numberFame(TRIPLE, 0)} <Coin kind="fame" /> Fama
      </>
    ),
  },
  { faces: ["smash", "smash"], y: 38, result: <>2 de dano <Icon name="swords" /></> },
  {
    faces: ["heart"],
    y: 62,
    result: (
      <>
        +1 <Coin kind="hp" /> Vida
      </>
    ),
  },
  {
    faces: ["energy"],
    y: 86,
    result: (
      <>
        +1 <Coin kind="energy" /> Energia
      </>
    ),
  },
];

const NOTES = [
  `${TRIPLE_SIZE} números iguais (cada um a mais: +${EXTRA_DIE_FAME})`,
  "Cada pancada tira 1 de Vida",
  "Cura, mas não no Olimpo",
  "Serve para comprar cartas",
];

export function FacesStage({ beat }: TutorialStageProps) {
  return (
    <>
      {ROWS.map((row, r) => {
        const on = beat >= r + 1;
        const focus = beat === r + 1;
        return (
          <div key={r}>
            {row.faces.map((face, i) => (
              <Actor key={i} x={8 + i * 10} y={row.y} scale={focus ? 1.08 : 1} opacity={on ? 1 : 0.3} delay={i * 80} ease="pop">
                <Die face={face} size={9.2} rolling={focus} />
              </Actor>
            ))}
            <Actor x={48} y={row.y} show={on} ease="pop">
              <Tag tone={focus ? "yellow" : "dark"} className="justify-center text-[2em]">
                {row.result}
              </Tag>
            </Actor>
            <Actor x={on ? 80 : 86} y={row.y} show={on}>
              <span className="block text-center text-[1.6em] font-extrabold leading-tight" style={{ width: "32cqw" }}>
                {NOTES[r]}
              </span>
            </Actor>
          </div>
        );
      })}
    </>
  );
}
