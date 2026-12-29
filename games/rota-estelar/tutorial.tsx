"use client";

import { StillDie, useDiceThrow } from "@party-games/dice";
import { Actor, Icon, Tag, type GameTutorial } from "@party-games/ui";
import { ART } from "./art";
import { PLANET, PORTAL, spotOf } from "./board";
import { Board, type BoardSeat } from "./board-view";
import { ACTION_MS, SHIPS } from "./constants";
import { DICE_SKIN } from "./dice";
import { ShipArt } from "./ship";
import { SOUNDS } from "./sounds";

/* Tutorial shown before the match (see packages/ui/src/tutorial/README.md). */

interface StageProps {
  beat: number;
}

const HOME = PLANET;

/** The real board, bigger than the stage: `row` is the one at the middle of the screen. */
function Map({ row, seats, moving, burst }: { row: number; seats: BoardSeat[]; moving?: boolean; burst?: string | false }) {
  // 100cqw wide: one square is 100 / 15 cqw, and 1cqw = 16 / 9 cqh.
  const y = 50 + ((7.5 - row) * (100 / 15) * 16) / 9;
  const red = spotOf(0, seats[0]?.ships[0] ?? 0, 0);
  return (
    <Actor x={50} y={y}>
      <div style={{ width: "100cqw" }}>
        <Board seats={seats} moving={moving ? { position: 0, ship: 0 } : null} burst={burst ? { key: burst, src: burst, ...red } : null} />
      </div>
    </Actor>
  );
}

/** Red (planet on the left) against blue (planet on the right). */
const duo = (red: number, blue: number): BoardSeat[] => [
  { position: 0, ships: [red, HOME, HOME, HOME] },
  { position: 1, ships: [blue, HOME, HOME, HOME] },
];

/** A 6 is thrown and the first ship leaves the planet. */
function LaunchStage({ beat }: StageProps) {
  const { trayRef, flying } = useDiceThrow({
    rollKey: beat >= 1 ? "roll" : null,
    dice: [{ slot: 0, face: "6" }],
    skin: DICE_SKIN,
  });
  return (
    <>
      <Map row={4} seats={duo(beat >= 2 ? 0 : HOME, HOME)} burst={beat >= 2 && ART.smoke} />
      <Actor x={50} y={26} show={beat >= 1}>
        <div ref={trayRef} className="text-[11cqw] leading-none">
          <StillDie skin={DICE_SKIN} face={6} slot={0} hidden={flying} />
        </div>
      </Actor>
      <Actor x={24} y={91} show={beat >= 2} delay={500} ease="pop" className="text-[2em]">
        <Tag>
          <Icon name="flag" /> Lançamento!
        </Tag>
      </Actor>
    </>
  );
}

/** Red walks 3 squares and lands on blue, who goes back to the planet. */
function CaptureStage({ beat }: StageProps) {
  const walked = Math.min(beat, 3);
  return (
    <>
      <Map row={4} seats={duo(1 + walked, beat >= 4 ? HOME : 43)} moving={beat >= 1 && beat <= 3} burst={beat >= 4 && ART.explosion} />
      <Actor x={50} y={26}>
        <div className="text-[9cqw] leading-none">
          <StillDie skin={DICE_SKIN} face={3} />
        </div>
      </Actor>
      <Actor x={33} y={91} show={beat >= 4} ease="pop" className="text-[2em]">
        <Tag tone="bad">Captura!</Tag>
      </Actor>
      <Actor x={80} y={91} show={beat >= 4} delay={700} ease="pop" className="text-[1.6em]">
        <Tag tone="dark">Volta ao planeta</Tag>
      </Actor>
    </>
  );
}

/** Both on the station of square 8. */
function SafeStage({ beat }: StageProps) {
  return (
    <>
      <Map row={4} seats={duo(5 + Math.min(beat, 3), 47)} moving={beat >= 1 && beat <= 2} />
      <Actor x={50} y={70} show={beat >= 4} ease="pop" className="text-[1.8em]">
        <Tag tone="good">
          <Icon name="check" /> Casa segura: ficam as duas
        </Tag>
      </Actor>
    </>
  );
}

/** Two squares away: a 4 is too much, a 2 is exact. */
function PortalStage({ beat }: StageProps) {
  const second = beat >= 2;
  const red = beat >= 4 ? PORTAL : beat === 3 ? 55 : 54;
  return (
    <>
      <Map row={7.5} seats={duo(red, HOME)} moving={beat === 3} burst={beat >= 4 && ART.flash} />
      <Actor x={20} y={16} show={!second}>
        <div className="text-[9cqw] leading-none">
          <StillDie skin={DICE_SKIN} face={4} />
        </div>
      </Actor>
      <Actor x={20} y={16} show={second}>
        <div className="text-[9cqw] leading-none">
          <StillDie skin={DICE_SKIN} face={2} />
        </div>
      </Actor>
      <Actor x={24} y={84} show={beat === 1} ease="pop" className="text-[1.8em]">
        <Tag tone="bad">Passou: não anda</Tag>
      </Actor>
      <Actor x={24} y={84} show={beat >= 4} ease="pop" className="text-[1.8em]">
        <Tag tone="good">Número exato!</Tag>
      </Actor>
    </>
  );
}

const REASONS = ["Tirou 6", "Capturou", "Chegou ao Portal"] as const;

function ExtraStage({ beat }: StageProps) {
  const last = beat >= 4;
  return (
    <>
      {REASONS.map((text, i) => (
        <Actor key={text} x={20 + i * 30} y={last ? 22 : 40} show={beat > i} scale={last ? 0.8 : 1} ease="pop">
          <div className="flex w-[26cqw] flex-col items-center gap-[1.5cqw]">
            <span className="grid h-[13cqw] place-items-center text-[11cqw] leading-none">
              {i === 0 ? (
                <StillDie skin={DICE_SKIN} face={6} />
              ) : (
                <span className="relative block size-[12cqw]">
                  <ShipArt position={i === 1 ? 1 : 0} />
                  <img src={i === 1 ? ART.explosion : ART.portal} alt="" className="absolute -right-[4cqw] -top-[1cqw] size-[7cqw] max-w-none object-contain" />
                </span>
              )}
            </span>
            <span className="text-[1.7em] leading-none">{text}</span>
          </div>
        </Actor>
      ))}
      <Actor x={50} y={82} show={beat === 3} ease="pop" className="text-[2.4em]">
        <Tag>
          <Icon name="dice" /> Lança de novo!
        </Tag>
      </Actor>
      {[0, 1, 2].map((i) => (
        <Actor key={i} x={38 + i * 12} y={62} show={last} delay={i * 250} ease="pop">
          <div className="text-[9cqw] leading-none">
            <StillDie skin={DICE_SKIN} face={6} />
          </div>
        </Actor>
      ))}
      <Actor x={50} y={87} show={beat >= 5} ease="pop" className="text-[2em]">
        <Tag tone="bad">Três 6 seguidos: perde a vez</Tag>
      </Actor>
    </>
  );
}

const tutorial: GameTutorial = {
  goal: `Leve suas ${SHIPS} naves do planeta ao Portal, no centro, antes dos outros.`,
  scenes: [
    {
      id: "launch",
      title: "Tire 6 para lançar",
      caption: "Só o 6 tira uma nave do planeta e põe na plataforma de lançamento.",
      beats: [0, 900, 2700],
      durationMs: 6500,
      Stage: LaunchStage,
      sounds: [
        { beat: 1, sound: SOUNDS.roll },
        { beat: 2, sound: SOUNDS.launch },
      ],
    },
    {
      id: "capture",
      title: "Caia em cima e capture",
      caption: "Pare na casa de um adversário e ele volta ao planeta. Passar por cima não captura.",
      beats: [0, 1200, 1500, 1800, 2200],
      durationMs: 7000,
      Stage: CaptureStage,
      sounds: [
        { beat: 1, sound: SOUNDS.step },
        { beat: 2, sound: SOUNDS.step },
        { beat: 3, sound: SOUNDS.step },
        { beat: 4, sound: SOUNDS.capture },
      ],
    },
    {
      id: "safe",
      title: "Casas seguras",
      caption: "Nas estações espaciais e nas plataformas de lançamento ninguém é capturado.",
      beats: [0, 1000, 1300, 1600, 2100],
      durationMs: 6500,
      Stage: SafeStage,
      sounds: [
        { beat: 1, sound: SOUNDS.step },
        { beat: 2, sound: SOUNDS.step },
        { beat: 3, sound: SOUNDS.step },
        { beat: 4, sound: SOUNDS.safe },
      ],
    },
    {
      id: "portal",
      title: "Número exato no Portal",
      caption: "Depois da volta, a nave entra no túnel da sua cor. Se o número passar do Portal, ela não anda.",
      beats: [0, 900, 3200, 4300, 4600],
      durationMs: 8000,
      Stage: PortalStage,
      sounds: [
        { beat: 1, sound: SOUNDS.stuck },
        { beat: 3, sound: SOUNDS.step },
        { beat: 4, sound: SOUNDS.portal },
      ],
    },
    {
      id: "extra",
      title: "Lance de novo",
      caption: "Tirar 6, capturar ou chegar ao Portal dá mais um lançamento. Mas cuidado com o terceiro 6!",
      beats: [0, 500, 1300, 2100, 4700, 5900],
      durationMs: 9000,
      Stage: ExtraStage,
      sounds: [
        { beat: 3, sound: SOUNDS.again },
        { beat: 5, sound: SOUNDS.thirdSix },
      ],
    },
  ],
  controls: [
    { icon: <Icon name="dice" />, label: "Toque em Lançar o dado", detail: `Você tem ${ACTION_MS / 1000} segundos. Se o tempo acabar, o jogo lança por você.` },
    { icon: <Icon name="hand" />, label: "Escolha a nave", detail: "Toque na nave numerada, no destino dela ou no botão com o mesmo número." },
    { icon: <Icon name="check" />, label: "Só uma pode andar?", detail: "Então ela anda sozinha, sem você tocar em nada." },
  ],
};

export default tutorial;
