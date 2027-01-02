"use client";

import { Actor, type TutorialStageProps } from "@party-games/ui";
import { DOUBLE_MIN_PLAYERS, MAX_PLAYERS, RICE_COINS, type SpaceKind } from "./config";
import { CoinIcon, INK } from "./look";
import { Note, Paper, Stop, Walker } from "./tutorial-kit";

/* The two scenes about the road: who plays and the occupied stops. */

const ROAD: readonly SpaceKind[] = ["market", "rice", "bamboo", "temple", "sea", "encounter"];
const roadX = (i: number) => 11 + i * 15.6;
const ROAD_Y = 66;
const WALKER_Y = 43;

/** Ana starts last, steps to the next stop (still last), then jumps far ahead. */
const ANA_AT = [0, 0, 1, 5, 5];
/** Stops free and ahead of Ana in the second beat. */
const FREE = [1, 4, 5];

export function TurnStage({ beat }: TutorialStageProps) {
  const ana = ANA_AT[beat] ?? 0;
  return (
    <Paper>
      <Actor x={50} y={ROAD_Y}>
        <div className="h-[0.9cqw] w-[80cqw] rounded-full" style={{ background: INK, opacity: 0.2 }} />
      </Actor>
      {ROAD.map((kind, i) => (
        <Stop key={kind} kind={kind} x={roadX(i)} y={ROAD_Y} lit={beat === 1 && FREE.includes(i)} dim={beat >= 3 && i >= 2 && i <= 4} />
      ))}
      <Walker who="ana" x={roadX(ana)} y={WALKER_Y} active={beat < 4} ms={beat === 3 ? 1300 : 700} />
      <Walker who="beto" x={roadX(2)} y={WALKER_Y} active={beat === 4} />
      <Walker who="caio" x={roadX(3)} y={WALKER_Y} />
      <Note x={50} y={12} show={beat === 0} tone="yellow">
        Ana está mais atrás: é a vez de Ana
      </Note>
      <Note x={50} y={12} show={beat === 1}>
        Vale qualquer parada livre à frente
      </Note>
      <Note x={50} y={12} show={beat === 2} tone="yellow">
        Ana ainda é a última: joga de novo
      </Note>
      <Note x={26} y={93} show={beat === 2} delay={400} tone="good">
        Arrozal: +{RICE_COINS} <CoinIcon />
      </Note>
      <Note x={50} y={12} show={beat === 3}>
        Pulou longe: as paradas puladas ficam para trás
      </Note>
      <Note x={50} y={12} show={beat >= 4} tone="yellow">
        Agora quem está mais atrás é Beto
      </Note>
    </Paper>
  );
}

const SINGLE_X = 24;
const DOUBLE_X = 70;

export function PlacesStage({ beat }: TutorialStageProps) {
  const moved = beat >= 2;
  return (
    <Paper>
      <Stop kind="sea" x={SINGLE_X} y={62} size={14} />
      <Stop kind="temple" x={DOUBLE_X} y={62} size={14} />
      {/* The two places of the double stop. */}
      {[75, 63].map((x, i) => (
        <Actor key={x} x={x} y={49}>
          <div className="h-[2.4cqw] w-[8cqw] rounded-[50%] border-[0.35cqw] border-dashed" style={{ borderColor: INK, opacity: i === 1 && !moved ? 1 : 0.35 }} />
        </Actor>
      ))}
      <Walker who="caio" x={SINGLE_X} y={38} />
      <Walker who="beto" x={beat >= 3 ? 90 : 75} y={38} active={beat >= 3} />
      <Walker who="ana" x={moved ? 63 : beat === 1 ? 38 : 46} y={38} active={beat === 1 || beat === 2} />
      <Note x={50} y={12} show={beat === 0} tone="yellow">
        Em geral cada parada tem uma vaga só
      </Note>
      <Note x={24} y={12} show={beat === 1} tone="bad">
        Ocupada: não dá para parar
      </Note>
      <Note x={50} y={12} show={beat === 2}>
        Algumas paradas têm uma segunda vaga
      </Note>
      <Note x={50} y={12} show={beat >= 3} tone="yellow">
        Beto chegou primeiro: sai primeiro
      </Note>
      <Note x={50} y={93} show={beat >= 2} tone="good">
        A segunda vaga só vale com {DOUBLE_MIN_PLAYERS} ou {MAX_PLAYERS} jogadores
      </Note>
    </Paper>
  );
}
