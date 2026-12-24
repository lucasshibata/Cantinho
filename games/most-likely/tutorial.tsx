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
  type GameTutorial,
  type TutorialStageProps,
} from "@party-games/ui";
import { CONFIG } from "./config";

/*
 * Tutorial shown before the match (see packages/ui/src/tutorial). Reference for the other games:
 * each stage is a pure function of `beat`; actors stay mounted and glide between beats.
 */

const PROMPT = "…de perder a chave de casa?";
const PEOPLE: readonly CastId[] = ["ana", "beto", "caio", "duda"];
/** Who each one votes for: Beto wins with three votes. */
const VOTES: Readonly<Record<CastId, CastId>> = { ana: "beto", beto: "duda", caio: "beto", duda: "beto" };

function PromptCard({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-[0.3em] rounded-[1em] bg-violet-600 px-[1.6em] py-[0.9em] text-center ring-[0.2em] ring-white/40",
        className,
      )}
    >
      <span className="text-[1.1em] font-bold text-white/90">Quem é mais provável…</span>
      <span className="text-[1.9em] font-black leading-tight">{PROMPT}</span>
    </div>
  );
}

/** The question drops in and everybody wonders. */
function QuestionStage({ beat }: TutorialStageProps) {
  return (
    <>
      <Actor x={50} y={beat >= 1 ? 30 : -30} rotate={beat >= 1 ? 0 : -8} ms={700} ease="pop">
        <PromptCard />
      </Actor>
      {PEOPLE.map((who, i) => (
        <Actor key={who} x={20 + i * 20} y={74} scale={beat >= 2 ? 1.1 : 1} delay={i * 90} ease="pop">
          <CastFace who={who} size={11} showName />
        </Actor>
      ))}
      {PEOPLE.map((who, i) => (
        <Actor key={who} x={25 + i * 20} y={58} show={beat >= 2} delay={150 + i * 120} ease="pop" z={2}>
          <Tag tone="dark" className="text-[1.4em]">
            {beat >= 3 && who === "beto" ? "Eu?!" : "?"}
          </Tag>
        </Actor>
      ))}
    </>
  );
}

/** Everybody votes in secret, on the phone. */
function VoteStage({ beat }: TutorialStageProps) {
  const voted = beat >= 2;
  return (
    <>
      <Actor x={27} y={50}>
        <Phone width={27} active={!voted}>
          <div className="flex size-full flex-col gap-[4cqw] p-[5cqw]">
            <div className="rounded-[3cqw] bg-violet-600 p-[3cqw] text-center font-black leading-tight">
              {PROMPT}
            </div>
            <div className="grid flex-1 grid-cols-2 gap-[4cqw]">
              {PEOPLE.map((who) => (
                <div
                  key={who}
                  className={cn(
                    "grid place-items-center rounded-[4cqw] ring-[1.2cqw] transition-all duration-300",
                    voted && who === "beto" ? "scale-105 ring-white" : "ring-transparent",
                    voted && who !== "beto" && "opacity-40",
                  )}
                  style={{ backgroundColor: CAST[who].color }}
                >
                  <CastFace who={who} size={30} showName />
                </div>
              ))}
            </div>
            <div
              className={cn(
                "rounded-[3cqw] bg-emerald-400 py-[2cqw] text-center font-black text-ink transition-opacity duration-300",
                voted ? "opacity-100" : "opacity-0",
              )}
            >
              Voto enviado!
            </div>
          </div>
          <Finger x={beat >= 1 ? 78 : 60} y={beat >= 1 ? 42 : 96} down={beat === 2} size={17} />
        </Phone>
      </Actor>
      {PEOPLE.map((who, i) => {
        const done = who === "ana" ? beat >= 2 : beat >= 3;
        return (
          <Actor key={who} x={i % 2 ? 86 : 62} y={i < 2 ? 30 : 72}>
            <div className="relative">
              <CastFace who={who} size={12} showName />
              <span
                className={cn(
                  "absolute -right-[0.4em] -top-[0.2em] grid size-[1.9em] place-items-center rounded-full bg-emerald-400 text-[1.3em] text-ink transition-transform duration-300",
                  done ? "scale-100" : "scale-0",
                )}
                style={{ transitionDelay: `${i * 220}ms` }}
              >
                <Icon name="check" />
              </span>
            </div>
          </Actor>
        );
      })}
    </>
  );
}

/** The votes fly to who got them. */
function RevealStage({ beat }: TutorialStageProps) {
  const spot = (who: CastId) => 20 + PEOPLE.indexOf(who) * 20;
  return (
    <>
      <Actor x={50} y={13}>
        <span className="text-[1.6em] font-black">{PROMPT}</span>
      </Actor>
      {PEOPLE.map((who) => (
        <Actor
          key={who}
          x={spot(who)}
          y={76}
          scale={beat >= 2 && who === "beto" ? 1.3 : 1}
          opacity={beat >= 2 && who !== "beto" ? 0.45 : 1}
          ease="pop"
        >
          <CastFace who={who} size={11} showName />
        </Actor>
      ))}
      {PEOPLE.map((voter, i) => {
        const target = VOTES[voter];
        const row = PEOPLE.filter((p, j) => j < i && VOTES[p] === target).length;
        const landed = beat >= 1;
        return (
          <Actor
            key={voter}
            x={spot(landed ? target : voter)}
            y={landed ? 55 - row * 11 : 62}
            show={landed}
            ms={800}
            delay={i * 300}
            z={3}
          >
            <span
              className="grid h-[2.6em] w-[4.4em] place-items-center rounded-[0.5em] text-[1.1em] font-black text-ink"
              style={{ backgroundColor: CAST[voter].color }}
            >
              <Icon name="check" />
            </span>
          </Actor>
        );
      })}
      <Actor x={spot("beto") + 9} y={64} show={beat >= 2} ease="pop" z={4}>
        <Tag className="text-[1.7em]">3 votos!</Tag>
      </Actor>
    </>
  );
}

/** Who gets points: voters in the majority and the chosen one. */
function PointsStage({ beat }: TutorialStageProps) {
  const inMajority = PEOPLE.filter((who) => VOTES[who] === "beto");
  return (
    <>
      <Actor x={24} y={48} scale={beat >= 2 ? 1.1 : 1} ease="pop">
        <CastFace who="beto" size={17} showName />
      </Actor>
      <Actor x={24} y={14} show={beat >= 2} ease="pop" z={2}>
        <Tag className="text-[2em]">+{CONFIG.electedPoints}</Tag>
      </Actor>
      <Actor x={24} y={86}>
        <span className="text-[1.4em] font-extrabold">Foi o mais votado</span>
      </Actor>
      {inMajority.map((who, i) => (
        <Actor key={who} x={54 + i * 17} y={48} scale={beat >= 1 ? 1.1 : 1} delay={i * 120} ease="pop">
          <CastFace who={who} size={12} showName />
        </Actor>
      ))}
      {inMajority.map((who, i) => (
        <Actor key={who} x={54 + i * 17} y={20} show={beat >= 1} delay={i * 120} ease="pop" z={2}>
          <Tag tone="good" className="text-[1.8em]">
            +{CONFIG.majorityPoints}
          </Tag>
        </Actor>
      ))}
      <Actor x={71} y={86}>
        <span className="text-[1.4em] font-extrabold">Votaram com a maioria</span>
      </Actor>
    </>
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
        { beat: 1, sound: "whoosh" },
        { beat: 2, sound: "turn" },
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
        { beat: 2, sound: "tap" },
        { beat: 3, sound: "match" },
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
        { beat: 2, sound: "point" },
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
