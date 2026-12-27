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
import type { ReactNode } from "react";
import { ART, LIBRARY_ART, type MascotPose, mascotArt } from "./art";
import { DEFAULT_POINTS, DEFAULT_SECONDS, READING_MS } from "./constants";
import { Art, OPTION_INDEXES, OPTION_LOOK, OptionShape, TimeTube, TriviaStyles } from "./look";
import { answerPoints } from "./rules";
import type { OptionIndex, OptionTexts } from "./types";

/* Uma pergunta só no tutorial inteiro: aparece, é respondida, vira pontos e muda o placar. */
const QUESTION = "Qual é o maior planeta do Sistema Solar?";
const OPTIONS: OptionTexts = ["Marte", "Júpiter", "Terra", "Saturno"];
const CORRECT: OptionIndex = 1;

function Scene({ children }: { children: ReactNode }) {
  return (
    <>
      <TriviaStyles />
      <img src={LIBRARY_ART} alt="" className="absolute inset-0 size-full object-cover" />
      {children}
    </>
  );
}

function Firefly({ pose, size }: { pose: MascotPose; size: number }) {
  return <img src={mascotArt(pose)} alt="" style={{ width: `${size}cqw` }} />;
}

/** Quadro com um texto; `width` em cqw. */
function Board({ width, className, children }: { width: number; className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "nt-board text-balance px-[4cqw] py-[2.6cqw] text-center font-black leading-[1.15] [--f:3.2cqw]",
        className,
      )}
      style={{ width: `${width}cqw` }}
    >
      {children}
    </div>
  );
}

function OptionPlate({ option, className }: { option: OptionIndex; className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-[1.5cqw] px-[2cqw] py-[1cqw] font-extrabold leading-none [--f:2cqw]",
        OPTION_LOOK[option].frame,
        className,
      )}
      style={{ color: OPTION_LOOK[option].text }}
    >
      <OptionShape option={option} className="size-[6.5cqw]" />
      {OPTIONS[option]}
    </div>
  );
}

function Clock({ seconds, size }: { seconds: number; size: number }) {
  return (
    <div
      className="relative grid place-items-center font-black leading-none tabular-nums"
      style={{ width: `${size}cqw`, height: `${size}cqw`, fontSize: `${size * 0.45}cqw` }}
    >
      <Art src={ART.clock} className="absolute inset-0 size-full" />
      <span className="relative">{seconds}</span>
    </div>
  );
}

/** O arquivo entra no livro e vira o quiz da noite. */
export function LoadStage({ beat }: TutorialStageProps) {
  const loaded = beat >= 2;
  const ready = beat >= 3;
  return (
    <Scene>
      <Actor x={19} y={60}>
        <Firefly pose={loaded ? "comemora" : "acena"} size={24} />
      </Actor>
      <Actor x={60} y={ready ? 66 : 58} scale={beat === 2 ? 1.12 : 1} ease="pop">
        <Art src={ART.openBook} className="w-[34cqw]" />
      </Actor>
      <Actor
        x={beat === 0 ? 86 : 60}
        y={beat === 0 ? 24 : loaded ? 56 : 28}
        rotate={beat === 0 ? 8 : 0}
        scale={loaded ? 0.4 : 1}
        show={!loaded}
        ms={800}
        z={3}
      >
        <div className="flex h-[17cqw] w-[13cqw] flex-col justify-center gap-[1.2cqw] rounded-[1cqw] bg-white px-[1.6cqw] text-ink">
          <span className="text-center text-[2em] font-black leading-none">.txt</span>
          {[100, 80, 100, 60].map((width, i) => (
            <span
              key={i}
              className="h-[0.8cqw] rounded-full bg-slate-400"
              style={{ width: `${width}%` }}
            />
          ))}
        </div>
      </Actor>
      <Actor x={60} y={23} show={ready} ease="pop" z={4}>
        <Board width={54} className="text-[2.8em]">
          Quiz da turma
        </Board>
      </Actor>
      <Actor x={60} y={91} show={!ready}>
        <Tag tone="dark" className="text-[1.6em]">
          Primeira vez? Baixe o modelo na TV
        </Tag>
      </Actor>
      <Actor x={60} y={91} show={ready} delay={300} ease="pop">
        <Tag className="text-[1.6em]">
          <Icon name="eyeOff" /> Ninguém vê as respostas antes
        </Tag>
      </Actor>
    </Scene>
  );
}

const READING_S = READING_MS / 1000;

/** Só a pergunta por alguns segundos; depois as quatro opções. */
export function ReadStage({ beat }: TutorialStageProps) {
  const reading = beat >= 1 && beat < 1 + READING_S;
  const open = beat >= 1 + READING_S;
  return (
    <Scene>
      <Actor x={50} y={open ? 23 : 38} show={beat >= 1} scale={open ? 0.85 : 1} ease="pop">
        <Board width={84} className="text-[3em]">
          {QUESTION}
        </Board>
      </Actor>
      <Actor x={reading ? 38 : beat === 0 ? 50 : 10} y={beat === 0 ? 50 : 78} show={!open}>
        <Firefly pose="le" size={18} />
      </Actor>
      <Actor x={60} y={78} show={reading} ease="pop">
        <Clock seconds={Math.max(1, READING_S + 1 - beat)} size={15} />
      </Actor>
      {OPTION_INDEXES.map((i) => (
        <Actor
          key={i}
          x={i % 2 ? 73 : 27}
          y={(i < 2 ? 55 : 77) + (open ? 0 : 12)}
          show={open}
          delay={open ? i * 150 : 0}
          ease="pop"
        >
          <OptionPlate option={i} className="w-[42cqw] text-[2.4em]" />
        </Actor>
      ))}
      <Actor x={50} y={94} show={beat > 1 + READING_S} ease="pop" z={5}>
        <Tag className="text-[1.5em]">Agora pode responder!</Tag>
      </Actor>
    </Scene>
  );
}

/** Centro de cada opção na tela do celular, em %. */
const PHONE_Y: Readonly<Record<OptionIndex, number>> = { 0: 14, 1: 38, 2: 62, 3: 86 };

/** A pergunta fica na TV; no celular, um toque e pronto. */
export function AnswerStage({ beat }: TutorialStageProps) {
  const sent = beat >= 3;
  return (
    <Scene>
      <Actor x={31} y={27}>
        <Board width={52} className="text-[2.1em]">
          {QUESTION}
        </Board>
      </Actor>
      <Actor x={16} y={72}>
        <Firefly pose={sent ? "aplaude" : "pensa"} size={20} />
      </Actor>
      <Actor x={74} y={50}>
        <Phone width={28} active>
          {OPTION_INDEXES.map((i) => (
            <Actor
              key={i}
              x={50}
              y={PHONE_Y[i]}
              show={!sent}
              scale={beat === 2 && i === CORRECT ? 0.93 : 1}
              ms={250}
            >
              <div
                className={cn(
                  "flex h-[37cqw] w-[94cqw] items-center gap-[4cqw] px-[7cqw] text-[2em] font-extrabold leading-none [--f:8cqw]",
                  OPTION_LOOK[i].frame,
                )}
                style={{ color: OPTION_LOOK[i].text }}
              >
                <OptionShape option={i} className="size-[24cqw]" />
                {OPTIONS[i]}
              </div>
            </Actor>
          ))}
          <Actor x={50} y={50} show={sent} ease="pop">
            <div
              className={cn(
                "flex h-[160cqw] w-[94cqw] flex-col items-center justify-center gap-[7cqw] text-center font-black leading-tight [--f:8cqw]",
                OPTION_LOOK[CORRECT].frame,
              )}
              style={{ color: OPTION_LOOK[CORRECT].text }}
            >
              <OptionShape option={CORRECT} className="size-[46cqw]" />
              <span className="text-[2.1em]">{OPTIONS[CORRECT]}</span>
              <span className="text-[1.7em]">
                Resposta
                <br />
                registrada
              </span>
            </div>
          </Actor>
          <Finger
            x={beat === 0 ? 80 : 66}
            y={beat === 0 ? 95 : PHONE_Y[CORRECT] + 3}
            down={beat === 2}
            show={beat >= 1 && !sent}
            size={24}
          />
        </Phone>
      </Actor>
      <Actor x={41} y={74} show={beat >= 4} ease="pop" z={5}>
        <Tag className="whitespace-normal rounded-[1.5cqw] text-center text-[1.9em]">
          Só vale o
          <br />
          primeiro toque
        </Tag>
      </Actor>
    </Scene>
  );
}

/** Quem respondeu o quê, com quantos segundos passados. */
const ANSWERS: readonly { who: CastId; option: OptionIndex; atS: number; beat: number }[] = [
  { who: "ana", option: CORRECT, atS: DEFAULT_SECONDS / 4, beat: 1 },
  { who: "beto", option: CORRECT, atS: (DEFAULT_SECONDS * 3) / 4, beat: 2 },
  { who: "caio", option: 3, atS: (DEFAULT_SECONDS * 3) / 4, beat: 2 },
];
const gainOf = ({ option, atS }: (typeof ANSWERS)[number]): number =>
  option === CORRECT ? answerPoints(DEFAULT_POINTS, atS, DEFAULT_SECONDS) : 0;

/** O tempo escorre: a mesma resposta certa vale menos para quem demora. */
export function SpeedStage({ beat }: TutorialStageProps) {
  const elapsed = ANSWERS.reduce((max, a) => (beat >= a.beat ? Math.max(max, a.atS) : max), 0);
  const left = DEFAULT_SECONDS - elapsed;
  const revealed = beat >= 3;
  return (
    <Scene>
      <Actor x={13} y={18}>
        <Clock seconds={left} size={14} />
      </Actor>
      <Actor x={58} y={18}>
        <TimeTube
          pct={(left / DEFAULT_SECONDS) * 100}
          urgent={left <= DEFAULT_SECONDS / 4}
          fillMs={900}
          className="w-[72cqw] [--h:8cqw]"
        />
      </Actor>
      {ANSWERS.map((a, i) => {
        const right = a.option === CORRECT;
        const x = 20 + i * 30;
        const answered = beat >= a.beat;
        return (
          <div key={a.who}>
            <Actor x={x} y={59}>
              <div className="nt-panel h-[31cqw] w-[27cqw] [--f:2.4cqw]" />
            </Actor>
            <Actor x={x} y={48} opacity={answered ? 1 : 0.5} scale={answered ? 1 : 0.9} ease="pop">
              <div className="text-[1.7em]">
                <CastFace who={a.who} size={12} showName />
              </div>
            </Actor>
            <Actor x={x} y={74} show={answered && !revealed} ease="pop">
              <Tag tone="dark" className="text-[1.6em]">
                <Icon name="timer" /> {a.atS} s
              </Tag>
            </Actor>
            <Actor x={x} y={74} show={revealed} delay={i * 250} ease="pop">
              <div className="flex items-center gap-[1cqw] text-[2.7em] font-black leading-none">
                <Art src={right ? ART.right : ART.wrong} className="size-[6cqw]" />
                <span className={right ? "text-amber-300" : "text-white"}>+{gainOf(a)}</span>
              </div>
            </Actor>
          </div>
        );
      })}
      <Actor x={50} y={94} show={beat >= 4} ease="pop" z={5}>
        <Tag className="text-[1.6em]">Errar não tira pontos</Tag>
      </Actor>
    </Scene>
  );
}

/** Pontos antes da pergunta; os ganhos são os da cena anterior, e a Ana passa o Beto. */
const BEFORE: Readonly<Record<string, number>> = { ana: 1700, beto: 1900, caio: 900 };
const STANDINGS = ANSWERS.map((a) => {
  const before = BEFORE[a.who] ?? 0;
  return { who: a.who, before, gained: gainOf(a), after: before + gainOf(a) };
});
const rankBy = (key: "before" | "after", who: CastId): number =>
  [...STANDINGS].sort((a, b) => b[key] - a[key]).findIndex((s) => s.who === who);

const PODIUM = [
  { x: 50, height: 19, frame: "nt-gold" },
  { x: 24, height: 15.5, frame: "nt-silver" },
  { x: 76, height: 13, frame: "nt-bronze" },
] as const;

/** O placar muda a cada pergunta e a partida termina no pódio. */
export function PodiumStage({ beat }: TutorialStageProps) {
  const updated = beat >= 2;
  const final = beat >= 3;
  return (
    <Scene>
      <Actor x={50} y={15} show={!final}>
        <Board width={36} className="py-[1.8cqw] text-[2.6em]">
          Placar
        </Board>
      </Actor>
      {STANDINGS.map((s) => {
        const rank = rankBy(updated ? "after" : "before", s.who);
        return (
          <Actor key={s.who} x={50} y={42 + rank * 21} show={!final} ms={800} z={3 - rank}>
            <div
              className={cn(
                "flex w-[78cqw] items-center gap-[2cqw] px-[5.5cqw] text-[2.2em] font-black [--h:10cqw]",
                rank === 0 ? "nt-gold-row" : "nt-row",
              )}
            >
              <span className="w-[1.6em]">{rank + 1}º</span>
              <CastFace who={s.who} size={7} />
              <span className="flex-1">{CAST[s.who].name}</span>
              <span
                className={cn(
                  "text-emerald-300 transition-opacity duration-300",
                  beat >= 1 && s.gained > 0 ? "opacity-100" : "opacity-0",
                )}
              >
                +{s.gained}
              </span>
              <span className="w-[2.6em] text-right tabular-nums">{updated ? s.after : s.before}</span>
            </div>
          </Actor>
        );
      })}
      {STANDINGS.map((s) => {
        const rank = rankBy("after", s.who);
        const place = PODIUM[rank];
        if (!place) return null;
        // Os degraus assentam na mesma linha: 96% da altura (54cqw).
        const top = 54 - place.height;
        const atY = (cqw: number) => (cqw / 56.25) * 100;
        return (
          <div key={s.who}>
            {rank === 0 && (
              <Actor x={place.x} y={atY(top - 9)} show={beat >= 4} ease="pop" z={1}>
                <Art src={ART.burst} className="size-[26cqw]" />
              </Actor>
            )}
            <Actor x={place.x} y={atY(54 - place.height / 2) + (final ? 0 : 60)} show={final} z={2}>
              <div
                className={cn(
                  "flex w-[25cqw] items-center justify-center pt-[3cqw] text-[3.4em] font-black leading-none text-ink [--p:1.3cqw]",
                  place.frame,
                )}
                style={{ height: `${place.height}cqw` }}
              >
                {rank + 1}º
              </div>
            </Actor>
            <Actor
              x={place.x}
              y={atY(top - 7)}
              show={final}
              delay={final ? 300 : 0}
              ease="pop"
              z={3}
            >
              <CastFace who={s.who} size={rank === 0 ? 13 : 11} />
            </Actor>
            {rank === 0 && (
              <Actor
                x={place.x}
                y={atY(top - (beat >= 4 ? 17 : 26))}
                show={beat >= 4}
                ease="pop"
                z={4}
              >
                <Art src={ART.crown} className="w-[8cqw]" />
              </Actor>
            )}
          </div>
        );
      })}
      <Actor x={11} y={24} show={beat >= 4} ease="pop">
        <Firefly pose="campeao" size={17} />
      </Actor>
    </Scene>
  );
}
