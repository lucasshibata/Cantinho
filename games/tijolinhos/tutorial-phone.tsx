"use client";

import { Actor, Finger, Phone, Tag, type TutorialStageProps } from "@party-games/ui";
import { DEFAULT_OPTIONS, PENALTY_TILES } from "./constants";
import { POOL_ART } from "./art";
import { Button, Suporte, Tile } from "./tutorial-kit";

/*
 * Cenas que acontecem no celular (deitado): abrir e comprar. A mesa fica em cima, o suporte
 * embaixo à esquerda e os botões à direita, como no controle de verdade.
 * Tela do celular: ~74,6 x 36,6 cqw do palco, então 1% de altura vale ~0,49 cqw do celular.
 */

const PHONE_W = 84;
const T = 7.4;
const RACK_Y = 79;

/** x da peça `i` no suporte (centro, em % da tela do celular). */
const rackX = (i: number) => 8 + i * 8.2;

function RackBack() {
  return (
    <>
      <Actor x={37} y={RACK_Y}>
        <Suporte width={72} height={14} />
      </Actor>
      <Actor x={14} y={61}>
        <span className="font-black uppercase">Seu suporte</span>
      </Actor>
    </>
  );
}

/** Toque nas peças, toque no lugar, confirme: a abertura. */
export function OpenStage({ beat }: TutorialStageProps) {
  const rack = ["r2a", "b9a", "b10a", "b11a", "k5a", "y12a"];
  const picked = ["b9a", "b10a", "b11a"];
  const onTable = beat >= 5;
  // Quantas das três já foram tocadas.
  const taps = Math.min(beat, 3);
  const spots: ReadonlyArray<readonly [number, number]> = [
    [rackX(5), 112],
    [rackX(1), RACK_Y + 7],
    [rackX(2), RACK_Y + 7],
    [rackX(3), RACK_Y + 7],
    [27, 36], // "Novo conjunto"
    [87, 27], // Confirmar
    [87, 27],
    [96, 66],
  ];
  const [fx, fy] = spots[beat] ?? [96, 66];
  return (
    <>
      <Actor x={50} y={50}>
        <Phone width={PHONE_W} landscape>
          <Actor x={27} y={8}>
            <span className="font-black uppercase">Mesa</span>
          </Actor>
          <Actor x={27} y={30} show={beat >= 3 && !onTable}>
            <div className="grid h-[11cqw] w-[24cqw] place-items-center rounded-[1.5cqw] bg-sky-950 text-center font-black uppercase text-sky-200 ring-[0.5cqw] ring-sky-400">
              Novo conjunto
            </div>
          </Actor>
          <Actor x={27} y={30} show={onTable}>
            <div className="h-[13cqw] w-[28cqw] rounded-[1.5cqw] bg-emerald-950 ring-[0.5cqw] ring-emerald-400" />
          </Actor>
          <RackBack />
          {rack.map((id, i) => {
            const k = picked.indexOf(id);
            const moved = onTable && k >= 0;
            // Quem ficou fecha só os buracos deixados à esquerda dele.
            const gone = onTable ? rack.slice(0, i).filter((r) => picked.includes(r)).length : 0;
            return (
              <Tile
                key={id}
                id={id}
                size={T}
                x={moved ? 18.5 + k * 8.4 : rackX(i - gone)}
                y={moved ? 30 : RACK_Y}
                selected={k >= 0 && k < taps && !moved}
                placed={moved}
              />
            );
          })}
          <Actor x={87} y={27}>
            <Button width={21} off={!onTable} pressed={beat === 6}>
              Confirmar
            </Button>
          </Actor>
          <Actor x={87} y={48}>
            <Button width={21} tone="dark" off={onTable}>
              Comprar
            </Button>
          </Actor>
          <Actor x={42} y={50} show={beat >= 7} ease="pop" z={20}>
            <Tag tone="good" className="text-[1.7em]">
              Você abriu!
            </Tag>
          </Actor>
          <Finger
            x={fx}
            y={fy}
            down={(beat >= 1 && beat <= 4) || beat === 6}
            show={beat < 7}
            size={9}
          />
        </Phone>
      </Actor>
      <Actor x={50} y={6} show={taps > 0 && beat < 5} ease="pop">
        <Tag className="text-[1.5em]">1. Toque nas peças</Tag>
      </Actor>
      <Actor x={50} y={94} show={beat >= 3 && beat < 6} ease="pop">
        <Tag className="text-[1.5em]">2. Toque no lugar</Tag>
      </Actor>
      <Actor x={50} y={6} show={beat >= 6} ease="pop">
        <Tag className="text-[1.5em]">3. Confirme</Tag>
      </Actor>
    </>
  );
}

/** Sem jogada, compre uma. Tempo esgotado com a mesa errada custa três. */
export function DrawStage({ beat }: TutorialStageProps) {
  const base = ["r9a", "b5a", "y12a", "k2a"];
  const drawn = "y8a";
  const late = beat >= 3;
  const punished = beat >= 4;
  const extra = ["r1a", "k11a", "b2a"].slice(0, PENALTY_TILES);
  const clock = DEFAULT_OPTIONS.turnSeconds ?? 90;
  const mmss = `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, "0")}`;
  return (
    <>
      <Actor x={50} y={53}>
        <Phone width={PHONE_W} landscape>
          {/* Na outra vez: um par na mesa (não vale) enquanto o relógio zera. */}
          <Actor x={27} y={30} show={late && !punished}>
            <div className="h-[13cqw] w-[20cqw] rounded-[1.5cqw] bg-rose-950 ring-[0.6cqw] ring-rose-500" />
          </Actor>
          <RackBack />
          {base.map((id, i) => {
            const onTable = late && !punished && (id === "r9a" || id === "b5a");
            const k = id === "r9a" ? 0 : 1;
            return (
              <Tile
                key={id}
                id={id}
                size={T}
                x={onTable ? 22.8 + k * 8.4 : rackX(i)}
                y={onTable ? 30 : RACK_Y}
              />
            );
          })}
          <Actor x={87} y={82}>
            <div className="flex flex-col items-center">
              <img src={POOL_ART} alt="" className="w-[14cqw]" />
              <span className="font-black">Monte</span>
            </div>
          </Actor>
          <Tile
            id={drawn}
            size={T}
            x={beat >= 2 ? rackX(4) : 87}
            y={beat >= 2 ? RACK_Y : 82}
            show={beat >= 2}
            selected={beat === 2}
            z={5}
          />
          {extra.map((id, i) => (
            <Tile
              key={id}
              id={id}
              size={T}
              x={punished ? rackX(5 + i) : 87}
              y={punished ? RACK_Y : 82}
              show={punished}
              delay={i * 200}
              selected={punished}
              z={6}
            />
          ))}
          <Actor x={87} y={48}>
            <Button width={21} tone="yellow" pressed={beat === 1} off={late}>
              Comprar
            </Button>
          </Actor>
          <Actor x={87} y={14} scale={late ? 1.15 : 1} ease="pop">
            <Tag tone={late ? "bad" : "dark"} className="text-[1.5em] tabular-nums">
              {punished ? "0:00" : late ? "0:03" : mmss}
            </Tag>
          </Actor>
          <Actor x={42} y={30} show={punished} ease="pop" z={10}>
            <Tag tone="bad" className="text-[2em]">
              Tempo! +{PENALTY_TILES} peças
            </Tag>
          </Actor>
          <Finger
            x={beat >= 1 ? 89 : 70}
            y={beat >= 1 ? 51 : 60}
            down={beat === 1}
            show={beat >= 1 && beat <= 2}
            size={9}
          />
        </Phone>
      </Actor>
      <Actor x={50} y={7} show={beat >= 1 && !late} ease="pop">
        <Tag className="text-[1.6em]">Sem jogada? Compre 1</Tag>
      </Actor>
      <Actor x={50} y={7} show={late} ease="pop">
        <Tag tone="bad" className="text-[1.6em]">
          Em outra vez: o tempo acabando…
        </Tag>
      </Actor>
    </>
  );
}
