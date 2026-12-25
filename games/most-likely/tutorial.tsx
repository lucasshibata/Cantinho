"use client";

import type { ReactNode } from "react";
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
  type GameTutorial,
  type TutorialStageProps,
} from "@party-games/ui";
import { ART, STAGE_ART, mascotArt, type MascotPose } from "./art";
import { CONFIG } from "./config";
import { MostLikelyStyles } from "./look";
import { SOUNDS } from "./sounds";

/*
 * Tutorial shown before the match (see packages/ui/src/tutorial). Reference for the other games:
 * each stage is a pure function of `beat`; actors stay mounted and glide between beats.
 */

const PROMPT = "…de perder a chave de casa?";
const PEOPLE: readonly CastId[] = ["ana", "beto", "caio", "duda"];
/** Who each one votes for: Beto wins with three votes. */
const VOTES: Readonly<Record<CastId, CastId>> = { ana: "beto", beto: "duda", caio: "beto", duda: "beto" };
const INK = "[text-shadow:0_0.1em_0_#0b0618,0_0_0.25em_#0b0618]";

/** The show's stage, behind every scene (and on the phone's screen). */
function Backdrop({ children }: { children: ReactNode }) {
  return (
    <>
      <MostLikelyStyles />
      <div aria-hidden className="absolute inset-0">
        <img src={STAGE_ART} alt="" draggable={false} className="size-full object-cover" />
        <div className="absolute inset-0 bg-ink/25" />
      </div>
      {children}
    </>
  );
}

/** A picture `width` cqw wide. */
function Pic({ src, width, className }: { src: string; width: number; className?: string }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={cn("block max-w-none select-none", className)}
      style={{ width: `${width}cqw` }}
    />
  );
}

const Mascot = ({ pose, width }: { pose: MascotPose; width: number }) => (
  <Pic src={mascotArt(pose)} width={width} />
);

/** Where each person stands when the mascot takes the left side. */
const spot = (who: CastId) => 37 + PEOPLE.indexOf(who) * 17;

/** The question drops in and everybody wonders. */
function QuestionStage({ beat }: TutorialStageProps) {
  return (
    <Backdrop>
      <Actor x={50} y={beat >= 1 ? 31 : -35} rotate={beat >= 1 ? 0 : -6} ms={700} ease="pop">
        <div className="ml-billboard flex w-[66cqw] flex-col items-center gap-[0.3em] text-center [--f:3.2cqw]">
          <span className="text-[1.5em] text-amber-300">Quem é mais provável…</span>
          <span className="text-balance text-[2.6em] leading-tight">{PROMPT}</span>
        </div>
      </Actor>
      <Actor x={14} y={72}>
        <Mascot pose={beat >= 2 ? "pensa" : "apresenta"} width={24} />
      </Actor>
      {PEOPLE.map((who, i) => (
        <Actor key={who} x={spot(who)} y={80} scale={beat >= 2 ? 1.1 : 1} delay={i * 90} ease="pop">
          <CastFace who={who} size={11} showName className={INK} />
        </Actor>
      ))}
      {PEOPLE.map((who, i) => (
        <Actor key={who} x={spot(who) + 5} y={64} show={beat >= 2} delay={150 + i * 120} ease="pop" z={2}>
          <Tag tone={beat >= 3 && who === "beto" ? "yellow" : "dark"} className="text-[1.6em]">
            {beat >= 3 && who === "beto" ? "Eu?!" : "?"}
          </Tag>
        </Actor>
      ))}
    </Backdrop>
  );
}

/** Everybody votes in secret, on the phone. */
function VoteStage({ beat }: TutorialStageProps) {
  const voted = beat >= 2;
  return (
    <Backdrop>
      <Actor x={27} y={50}>
        <Phone width={27} active={!voted}>
          <img src={STAGE_ART} alt="" className="absolute inset-0 size-full object-cover" />
          <div className="relative flex size-full flex-col gap-[4cqw] p-[5cqw]">
            <div className="ml-card text-balance px-[12cqw] py-[5cqw] text-center text-[1.25em] leading-tight text-ink [--f:8cqw]">
              {PROMPT}
            </div>
            <div className="grid flex-1 grid-cols-2 gap-[4cqw]">
              {PEOPLE.map((who) => (
                <div
                  key={who}
                  className={cn(
                    "grid place-items-center rounded-[4cqw] ring-[1.2cqw] transition-all duration-300",
                    voted && who === "beto" ? "scale-105 ring-amber-300" : "ring-ink/60",
                    voted && who !== "beto" && "opacity-40",
                  )}
                  style={{ backgroundColor: CAST[who].color }}
                >
                  <CastFace who={who} size={28} showName className={cn("text-[1.25em]", INK)} />
                </div>
              ))}
            </div>
            <div
              className={cn(
                "text-center text-[1.4em] leading-none transition-opacity duration-300",
                INK,
                voted ? "opacity-100" : "opacity-0",
              )}
            >
              Voto enviado!
            </div>
          </div>
          <Actor x={88} y={32} show={voted} scale={voted ? 1 : 3} rotate={-10} ms={300} ease="in" z={3}>
            <Pic src={ART.stamp} width={24} />
          </Actor>
          <Finger x={beat >= 1 ? 78 : 60} y={beat >= 1 ? 48 : 96} down={beat === 2} size={17} />
        </Phone>
      </Actor>
      {PEOPLE.map((who, i) => {
        const done = who === "ana" ? beat >= 2 : beat >= 3;
        const x = i % 2 ? 86 : 62;
        const y = i < 2 ? 28 : 72;
        return (
          <div key={who}>
            <Actor x={x} y={y}>
              <CastFace who={who} size={13} showName className={INK} />
            </Actor>
            <Actor x={x + 6} y={y - 13} show={done} rotate={-10} delay={i * 220} ms={350} ease="pop" z={2}>
              <Pic src={ART.stamp} width={6.5} />
            </Actor>
          </div>
        );
      })}
    </Backdrop>
  );
}

/** The votes fly to who got them. */
function RevealStage({ beat }: TutorialStageProps) {
  const over = beat >= 2;
  return (
    <Backdrop>
      <Actor x={50} y={12}>
        <span className={cn("text-[2em]", INK)}>{PROMPT}</span>
      </Actor>
      <Actor x={14} y={68}>
        <Mascot pose={over ? "aponta-lado" : "pensa"} width={25} />
      </Actor>
      <Actor x={spot("beto")} y={73} show={over} ease="pop">
        <Pic src={ART.burst} width={30} />
      </Actor>
      {PEOPLE.map((who) => (
        <Actor
          key={who}
          x={spot(who)}
          y={76}
          scale={over && who === "beto" ? 1.2 : 1}
          opacity={over && who !== "beto" ? 0.45 : 1}
          ease="pop"
          z={1}
        >
          <CastFace who={who} size={11} showName={!over || who !== "beto"} className={INK} />
        </Actor>
      ))}
      <Actor x={spot("beto")} y={over ? 59 : 40} show={over} ease="pop" z={2}>
        <Pic src={ART.crown} width={8} />
      </Actor>
      {PEOPLE.map((voter, i) => {
        const target = VOTES[voter];
        const row = PEOPLE.filter((p, j) => j < i && VOTES[p] === target).length;
        const landed = beat >= 1;
        return (
          <Actor
            key={voter}
            x={spot(landed ? target : voter)}
            y={landed ? 50 - row * 10 : 66}
            show={landed}
            opacity={over && target !== "beto" ? 0.45 : 1}
            ms={800}
            delay={over ? 0 : i * 300}
            z={3 + row}
          >
            <Pic src={ART.ballot} width={8} />
          </Actor>
        );
      })}
      <Actor x={spot("beto") + 15} y={38} show={over} ease="pop" z={9}>
        <Tag className="text-[2em]">3 votos!</Tag>
      </Actor>
    </Backdrop>
  );
}

/** Who gets points: voters in the majority and the chosen one. */
function PointsStage({ beat }: TutorialStageProps) {
  const inMajority = PEOPLE.filter((who) => VOTES[who] === "beto");
  return (
    <Backdrop>
      <Actor x={71} y={24}>
        <Pic src={ART.highFive} width={13} />
      </Actor>
      <Actor x={24} y={52} scale={beat >= 2 ? 1.1 : 1} ease="pop">
        <CastFace who="beto" size={16} showName className={INK} />
      </Actor>
      <Actor x={24} y={33}>
        <Pic src={ART.crown} width={11} />
      </Actor>
      <Actor x={36} y={36} show={beat >= 2} ease="pop" z={2}>
        <Tag className="text-[2.2em]">+{CONFIG.electedPoints}</Tag>
      </Actor>
      {inMajority.map((who, i) => (
        <Actor key={who} x={54 + i * 17} y={58} scale={beat >= 1 ? 1.1 : 1} delay={i * 120} ease="pop">
          <CastFace who={who} size={12} showName className={INK} />
        </Actor>
      ))}
      {inMajority.map((who, i) => (
        <Actor key={who} x={54 + i * 17} y={40} show={beat >= 1} delay={i * 120} ease="pop" z={2}>
          <Tag tone="good" className="text-[1.8em]">
            +{CONFIG.majorityPoints}
          </Tag>
        </Actor>
      ))}
      <Actor x={24} y={87}>
        <span className={cn("text-[1.6em]", INK)}>Foi o mais votado</span>
      </Actor>
      <Actor x={71} y={87}>
        <span className={cn("text-[1.6em]", INK)}>Votaram com a maioria</span>
      </Actor>
    </Backdrop>
  );
}

const tutorial: GameTutorial = {
  goal: `Descubra em quem a turma vai votar. Quem tem mais pontos em ${CONFIG.rounds} rodadas vence.`,
  scenes: [
    {
      id: "question",
      title: "Sai uma pergunta",
      caption: "A TV mostra uma situação. Quem da turma combina com ela?",
      beats: [0, 400, 1700, 3200],
      durationMs: 6000,
      Stage: QuestionStage,
      sounds: [
        { beat: 1, sound: SOUNDS.question },
      ],
    },
    {
      id: "vote",
      title: "Vote em segredo",
      caption: "Toque em alguém no celular. Vale votar em você também!",
      beats: [0, 700, 1700, 2700],
      durationMs: 6500,
      Stage: VoteStage,
      sounds: [
        { beat: 2, sound: SOUNDS.vote },
        { beat: 3, sound: SOUNDS.vote },
      ],
    },
    {
      id: "reveal",
      title: "Quem foi o mais votado?",
      caption: "Os votos aparecem na TV, e alguém vai ter que se explicar.",
      beats: [0, 700, 2700],
      durationMs: 6500,
      Stage: RevealStage,
      sounds: [
        { beat: 1, sound: "whoosh" },
        { beat: 2, sound: SOUNDS.reveal },
      ],
    },
    {
      id: "points",
      title: "Vote com a maioria",
      caption: "Ganha pontos quem votou igual à maioria e também quem foi eleito.",
      beats: [0, 800, 2400],
      durationMs: 6500,
      Stage: PointsStage,
      sounds: [
        { beat: 1, sound: "coin" },
        { beat: 2, sound: "coin" },
      ],
    },
  ],
  controls: [
    { icon: <Icon name="hand" />, label: "Toque em um jogador", detail: "É o seu voto. Não dá para trocar depois." },
    {
      icon: <Icon name="timer" />,
      label: "Fique de olho no tempo",
      detail: `Você tem ${CONFIG.votingMs / 1000} segundos para votar em cada rodada.`,
    },
  ],
};

export default tutorial;
