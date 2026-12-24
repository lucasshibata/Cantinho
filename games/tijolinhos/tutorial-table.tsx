"use client";

import { Actor, CastFace, Tag, type TutorialStageProps } from "@party-games/ui";
import { BURST_ART, mascotArt } from "./art";
import { rackPoints } from "./tiles";
import { Mesa, Suporte, Tile } from "./tutorial-kit";

/* Cenas vistas de cima da mesa: conjuntos, reorganizar, curinga e vitória. */

const T = 7.6;
/** Passo entre peças vizinhas, em % da largura. */
const STEP = 8.2;

/** Grupo e sequência nascem de peças soltas. */
export function MeldsStage({ beat }: TutorialStageProps) {
  const group = ["r7a", "b7a", "k7a"];
  const run = ["y4a", "y5a", "y6a"];
  // Onde cada peça começa, espalhada.
  const loose: Record<string, readonly [number, number, number]> = {
    r7a: [14, 30, -14],
    b7a: [62, 22, 11],
    k7a: [38, 72, 8],
    y4a: [78, 68, -9],
    y5a: [24, 68, 17],
    y6a: [50, 56, -6],
  };
  const spot = (ids: string[], id: string, ready: boolean, rowY: number) => {
    const [x, y, r] = loose[id] ?? [50, 50, 0];
    return ready
      ? { x: 14 + ids.indexOf(id) * STEP * 1.05, y: rowY, rotate: 0 }
      : { x, y, rotate: r };
  };
  return (
    <>
      {group.map((id, i) => (
        <Tile key={id} id={id} size={T} delay={i * 90} {...spot(group, id, beat >= 1, 30)} />
      ))}
      {run.map((id, i) => (
        <Tile key={id} id={id} size={T} delay={i * 90} {...spot(run, id, beat >= 2, 74)} />
      ))}
      <Actor x={68} y={23} show={beat >= 1} delay={300} ease="pop">
        <Tag className="text-[2.2em]">Grupo</Tag>
      </Actor>
      <Actor x={68} y={37} show={beat >= 1} delay={400}>
        <span className="text-[1.6em] font-extrabold">Mesmo número, cores diferentes</span>
      </Actor>
      <Actor x={68} y={67} show={beat >= 2} delay={300} ease="pop">
        <Tag tone="good" className="text-[2.2em]">
          Sequência
        </Tag>
      </Actor>
      <Actor x={68} y={81} show={beat >= 2} delay={400}>
        <span className="text-[1.6em] font-extrabold">Mesma cor, números seguidos</span>
      </Actor>
      <Actor x={50} y={52} show={beat >= 3} ease="pop" z={5}>
        <Tag tone="dark" className="text-[2em]">
          Sempre 3 peças ou mais
        </Tag>
      </Actor>
    </>
  );
}

/** Depois de abrir: tira uma peça de um conjunto da mesa para montar outro. */
export function RearrangeStage({ beat }: TutorialStageProps) {
  const run = ["b4a", "b5a", "b6a", "b7a"];
  const mine = ["r4a", "y4a"];
  const grouped = beat >= 2;
  return (
    <>
      <Actor x={50} y={38}>
        <Mesa width={92} height={32} />
      </Actor>
      <Actor x={50} y={83}>
        <Suporte width={34} height={14} />
      </Actor>
      <Actor x={23} y={83}>
        <span className="text-[1.5em] font-extrabold">Seu suporte</span>
      </Actor>
      {run.map((id, i) => {
        const leaves = id === "b4a";
        return (
          <Tile
            key={id}
            id={id}
            size={T}
            // O azul 4 entra no grupo (vermelho, azul, amarelo).
            x={grouped && leaves ? 68 + STEP : 13 + i * STEP}
            y={38}
            selected={leaves && beat === 1}
            z={leaves ? 4 : 2}
          />
        );
      })}
      {mine.map((id, i) => (
        <Tile
          key={id}
          id={id}
          size={T}
          x={grouped ? 68 + i * STEP * 2 : 46 + i * STEP}
          y={grouped ? 38 : 83}
          selected={beat === 1}
          placed={grouped}
        />
      ))}
      <Actor x={29} y={11} show={beat >= 1} ease="pop">
        <Tag tone={grouped ? "good" : "dark"} className="text-[1.6em]">
          {grouped ? "5, 6, 7 continua válido" : "O 4 azul pode sair"}
        </Tag>
      </Actor>
      <Actor x={68 + STEP} y={11} show={grouped} delay={300} ease="pop">
        <Tag tone="good" className="text-[1.6em]">
          Novo grupo: 4, 4, 4
        </Tag>
      </Actor>
      <Actor x={50} y={55} show={beat >= 3} ease="pop" z={6}>
        <Tag className="text-[1.9em]">No fim, tudo na mesa tem que valer</Tag>
      </Actor>
    </>
  );
}

/** O curinga toma o lugar de qualquer peça. */
export function JokerStage({ beat }: TutorialStageProps) {
  const x = (i: number) => 17 + i * STEP * 1.1;
  return (
    <>
      <Tile id="r9a" size={T} x={x(0)} y={29} />
      <Tile id="r11a" size={T} x={x(2)} y={29} />
      <Actor x={x(1)} y={29} show={beat < 1}>
        <div className="grid h-[10.3cqw] w-[7.6cqw] place-items-center rounded-[1cqw] border-[0.4cqw] border-dashed border-white/80 text-[2.4em] font-black">
          ?
        </div>
      </Actor>
      <Tile id="j1" size={T} x={beat >= 1 ? x(1) : 50} y={beat >= 1 ? 29 : -30} />
      <Actor x={69} y={29} show={beat >= 2} ease="pop">
        <Tag className="text-[1.7em]">Aqui ele vale o 10 vermelho</Tag>
      </Actor>
      <Tile id="b3a" size={T} x={x(0)} y={73} show={beat >= 3} />
      <Tile id="y3a" size={T} x={x(1)} y={73} show={beat >= 3} delay={100} />
      <Tile id="j2" size={T} x={x(2)} y={73} show={beat >= 3} delay={200} />
      <Actor x={69} y={73} show={beat >= 3} delay={500} ease="pop">
        <Tag tone="good" className="text-[2em]">
          E aqui, um 3
        </Tag>
      </Actor>
    </>
  );
}

const LEFT_BEHIND = ["r12a", "y5a", "j1"];
const POINTS = rackPoints(LEFT_BEHIND);

/** Esvaziou o suporte: a rodada é sua, e as peças dos outros viram seus pontos. */
export function WinStage({ beat }: TutorialStageProps) {
  const run = ["k5a", "k6a", "k7a"];
  const mine = ["k8a", "k9a"];
  const done = beat >= 1;
  return (
    <>
      <Actor x={50} y={34}>
        <Mesa width={70} height={26} />
      </Actor>
      <Actor x={28} y={78} opacity={beat >= 3 ? 0 : 1}>
        <Suporte width={26} height={14} />
      </Actor>
      <Actor x={28} y={94} show={beat < 2}>
        <span className="text-[1.5em] font-extrabold">
          {done ? "Suporte vazio!" : "Suas últimas peças"}
        </span>
      </Actor>
      {run.map((id, i) => (
        <Tile key={id} id={id} size={T} x={30 + i * STEP} y={34} />
      ))}
      {mine.map((id, i) => (
        <Tile
          key={id}
          id={id}
          size={T}
          x={done ? 30 + (run.length + i) * STEP : 24 + i * STEP}
          y={done ? 34 : 78}
          placed={done}
          delay={i * 150}
        />
      ))}
      <Actor x={82} y={31} show={beat >= 2} ease="pop" z={8}>
        <div className="relative grid w-[30cqw] place-items-center">
          <img src={BURST_ART} alt="" className="w-full" />
          <span className="absolute -rotate-6 text-[1.7em] font-black text-ink">Tijolinhos!</span>
        </div>
      </Actor>
      <Actor x={8} y={78} show={beat >= 2} ease="pop">
        <img src={mascotArt("comemora")} alt="" className="w-[14cqw]" />
      </Actor>
      <Actor x={26} y={78} show={beat >= 3}>
        <CastFace who="beto" size={9} showName />
      </Actor>
      {LEFT_BEHIND.map((id, i) => (
        <Tile key={id} id={id} size={6} x={36 + i * 7} y={78} show={beat >= 3} delay={i * 100} />
      ))}
      <Actor x={66} y={78} show={beat >= 3} delay={400} ease="pop">
        <Tag tone="bad" className="text-[1.7em]">
          Beto −{POINTS}
        </Tag>
      </Actor>
      <Actor x={87.5} y={78} show={beat >= 3} delay={700} ease="pop">
        <Tag tone="good" className="text-[1.7em]">
          Você +{POINTS}
        </Tag>
      </Actor>
    </>
  );
}
