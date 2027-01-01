"use client";

import { Actor, CastFace, Finger, Phone, Tag, cn } from "@party-games/ui";
import { ART, beanArt, frame } from "./art";
import { CardView, SuitIcon, cardName } from "./card-view";
import { FIXED_MANILHAS, MANILHA_SUITS, TARGET, VARIANT_RULES } from "./constants";
import { Picture, TutorialMascot, TutorialRoom } from "./look";
import { RANKS, type Card, type Rank, type Suit } from "./types";

/* Scenes of the tutorial: pure functions of the beat (see packages/ui/src/tutorial/README.md). */

export const card = (rank: Rank, suit: Suit): Card => ({ id: `${rank}-${suit}`, rank, suit });

interface StageProps {
  beat: number;
}

/** The ten ranks, weakest to strongest. */
export function OrderStage({ beat }: StageProps) {
  return (
    <>
      <TutorialRoom />
      <TutorialMascot pose={beat >= 4 ? "bate" : "acena"} x={90} y={17} size={15} />
      {RANKS.map((rank, i) => (
        <Actor key={rank} x={7 + i * 9.55} y={beat >= (i < 5 ? 1 : 2) ? 46 : -30} ease="pop" scale={beat >= 3 && rank === "3" ? 1.25 : 1}>
          <CardView card={card(rank, i % 2 ? "spades" : "hearts")} width="8cqw" />
        </Actor>
      ))}
      <Actor x={14} y={76} className="text-[1.8em]">
        <Tag tone="dark">Mais fraca</Tag>
      </Actor>
      <Actor x={84} y={76} show={beat >= 3} ease="pop" className="text-[1.8em]">
        <Tag>Mais forte</Tag>
      </Actor>
      <Actor x={50} y={16} show={beat >= 4} ease="pop" className="text-[2em]">
        <Tag tone="good">Manilhas ganham de todas</Tag>
      </Actor>
    </>
  );
}

/** Paulista: the turned card picks the manilha. Mineiro: always the same four. */
export function ManilhaStage({ beat }: StageProps) {
  const mineiro = beat >= 3;
  const fixed = [...FIXED_MANILHAS].reverse().map((id) => {
    const [rank, suit] = id.split("-") as [Rank, Suit];
    return card(rank, suit);
  });
  return (
    <>
      <TutorialRoom />
      <Actor x={50} y={12} className="text-[2.2em]">
        <Tag>{mineiro ? VARIANT_RULES.mineiro.label : VARIANT_RULES.paulista.label}</Tag>
      </Actor>
      <Actor x={10} y={38} show={!mineiro}>
        <Picture src={ART.deck} className="w-[13cqw]" />
      </Actor>
      <Actor x={22} y={54} show={!mineiro}>
        <div className="flex flex-col items-center gap-[1cqw]">
          <CardView card={card("7", "hearts")} width="12cqw" />
          <span className="text-[1.8em]">Vira: 7</span>
        </div>
      </Actor>
      {/* Behind the strongest of all, the zap. */}
      <Actor x={mineiro ? 23 : 84} y={52} show={beat >= 2} ease="pop">
        <Picture src={ART.burst} className="w-[28cqw]" />
      </Actor>
      {[...MANILHA_SUITS].map((suit, i) => (
        <Actor key={suit} x={42 + i * 14} y={52} show={!mineiro && beat >= 1} delay={i * 120} ease="pop" scale={beat >= 2 && i === 3 ? 1.18 : 1}>
          <CardView card={card("Q", suit)} width="11cqw" manilha={i + 1} />
        </Actor>
      ))}
      <Actor x={50} y={85} show={!mineiro && beat >= 2} className="text-[1.8em]">
        Depois do 7 vem a Q. Ouros, espadas, copas e paus
      </Actor>
      {fixed.map((c, i) => (
        <Actor key={cardName(c)} x={23 + i * 18} y={52} show={mineiro} delay={i * 150} ease="pop">
          <CardView card={c} width="13cqw" manilha={4 - i} />
        </Actor>
      ))}
      <Actor x={50} y={85} show={mineiro} className="text-[1.8em]">
        Sempre as mesmas, da mais forte para a mais fraca
      </Actor>
    </>
  );
}

/** Three tricks: Ana wins one, Beto one... and a tie goes to whoever won the first. */
export function TricksStage({ beat }: StageProps) {
  const plays = [
    { ana: card("3", "clubs"), beto: card("K", "spades") },
    { ana: card("5", "hearts"), beto: card("A", "clubs") },
    { ana: card("2", "diamonds"), beto: card("2", "spades") },
  ];
  const labels = ["Ana leva", "Beto leva", "Empate!"];
  return (
    <>
      <TutorialRoom table />
      <TutorialMascot pose={beat >= 4 ? "ri" : beat === 3 ? "nervoso" : "blefa"} x={88} y={68} size={18} />
      <Actor x={10} y={28}>
        <CastFace who="ana" size={9} showName />
      </Actor>
      <Actor x={10} y={68}>
        <CastFace who="beto" size={9} showName />
      </Actor>
      {plays.map((p, i) => {
        const x = 29 + i * 20;
        const on = beat >= i + 1;
        return (
          <div key={labels[i]}>
            <Actor x={x} y={on ? 28 : -30}>
              <CardView card={p.ana} width="9cqw" />
            </Actor>
            <Actor x={x} y={on ? 62 : 130}>
              <CardView card={p.beto} width="9cqw" />
            </Actor>
            <Actor x={x} y={87} show={on} delay={350} ease="pop" className="text-[1.7em]">
              <Tag tone={i === 2 ? "dark" : "yellow"}>{labels[i]}</Tag>
            </Actor>
          </div>
        );
      })}
      <Actor x={87} y={38} show={beat >= 4} ease="pop" className="text-[1.7em]">
        <Tag tone="good">Mão da Ana</Tag>
      </Actor>
    </>
  );
}

/** My cards on the phone: drag one up to play. */
export function HandStage({ beat }: StageProps) {
  const dragging = beat >= 2;
  const played = beat >= 3;
  const hand = [card("4", "clubs"), card("A", "hearts"), card("7", "spades")];
  return (
    <>
      <TutorialRoom table />
      <TutorialMascot pose={played ? "bate" : "blefa"} x={90} y={34} size={16} />
      <Actor x={32} y={50}>
        <Phone width={30} active={beat < 3}>
          <div className="absolute inset-0 bg-cover bg-center opacity-40" style={{ backgroundImage: `url(${ART.phoneScenery})` }} />
          {hand.map((c, i) => {
            const chosen = i === 1;
            const y = chosen && played ? -20 : chosen && dragging ? 46 : 74;
            return (
              <Actor key={c.id} x={20 + i * 30} y={y} z={chosen ? 2 : 1}>
                <CardView card={c} width="27cqw" />
              </Actor>
            );
          })}
          <Finger x={50} y={dragging ? (played ? 30 : 46) : 74} down={beat === 1 || beat === 2} show={beat >= 1 && beat < 3} size={24} />
        </Phone>
      </Actor>
      <Actor x={72} y={34} show={played} ease="pop">
        <CardView card={card("A", "hearts")} width="12cqw" />
      </Actor>
      <Actor x={72} y={72} show={beat === 1} ease="pop" className="text-[2em]">
        <Tag>Escolha a carta</Tag>
      </Actor>
      <Actor x={72} y={72} show={beat === 2} ease="pop" className="text-[2em]">
        <Tag>Arraste para cima</Tag>
      </Actor>
      <Actor x={72} y={72} show={played} ease="pop" className="text-[2em]">
        <Tag tone="good">Solte para jogar</Tag>
      </Actor>
    </>
  );
}

function Call({ children, tone, className }: { children: string; tone: "green" | "orange" | "red"; className?: string }) {
  return <span className={cn("block whitespace-nowrap px-[0.9em] py-[0.25em]", className)} style={frame(tone, "0.6em")}>{children}</span>;
}

/** Ana asks truco; Beto accepts, runs or raises. */
export function TrucoStage({ beat }: StageProps) {
  const [truco = 0, seis = 0] = VARIANT_RULES.paulista.raises.map((r) => r.value);
  const answering = beat >= 2;
  return (
    <>
      <TutorialRoom />
      <Actor x={18} y={40}>
        <CastFace who="ana" size={13} showName />
      </Actor>
      <Actor x={82} y={40}>
        <CastFace who="beto" size={13} showName />
      </Actor>
      <Actor x={39} y={34} show={beat >= 1} ease="pop" className="text-[3.4em]">
        <Tag>Truco!</Tag>
      </Actor>
      <TutorialMascot pose={beat === 0 ? "blefa" : beat >= 3 ? "aceita" : "grita"} x={62} y={34} size={16} />
      <Actor x={50} y={60} show={answering} ease="pop" scale={beat === 3 ? 1.15 : 1} className="text-[2em]">
        <Call tone="green">{`Aceitar: vale ${truco}`}</Call>
      </Actor>
      <Actor x={50} y={75} show={answering} delay={120} ease="pop" className="text-[2em]">
        <Call tone="orange" className="text-ink">{`Aumentar: Seis, vale ${seis}`}</Call>
      </Actor>
      <Actor x={50} y={90} show={answering} delay={240} ease="pop" className="text-[2em]">
        <Call tone="red">{`Correr: Ana ganha ${VARIANT_RULES.paulista.base}`}</Call>
      </Actor>
      <Actor x={50} y={11} show={beat >= 4} ease="pop" className="text-[1.8em]">
        <Tag tone="dark">O mesmo time não aumenta duas vezes seguidas</Tag>
      </Actor>
    </>
  );
}

/** Up to 12; one step away, the team sees the partners' cards and decides. */
export function ScoreStage({ beat }: StageProps) {
  const rows = [VARIANT_RULES.paulista, VARIANT_RULES.mineiro];
  // The score each row talks about.
  const points = beat === 0 ? 0 : (rows[Math.min(beat, rows.length) - 1]?.specialAt ?? 0);
  return (
    <>
      <TutorialRoom />
      <TutorialMascot pose={beat >= 3 ? "blefa" : "nervoso"} x={91} y={82} size={16} />
      {Array.from({ length: TARGET }, (_, i) => (
        <Actor key={i} x={20 + (i * 60) / (TARGET - 1)} y={30} opacity={i < points ? 1 : 0.25} delay={beat === 1 ? i * 50 : 0}>
          <Picture src={beanArt(0)} className="w-[4.6cqw]" />
        </Actor>
      ))}
      <Actor x={50} y={12} className="text-[3em]">
        <Tag>{`Vai até ${TARGET} tentos`}</Tag>
      </Actor>
      {rows.map((r, i) => (
        <Actor key={r.label} x={50} y={48 + i * 18} show={beat >= i + 1} ease="pop" className="text-[2em]">
          <Tag tone="dark">
            <SuitIcon suit={i ? "diamonds" : "hearts"} className="size-[0.9em]" />
            {`${r.specialLabel}: jogar vale ${r.specialValue}, correr dá ${r.specialRun}`}
          </Tag>
        </Actor>
      ))}
      <Actor x={45} y={85} show={beat >= 3} ease="pop" className="text-[1.9em]">
        <Tag tone="good">O time vê as cartas dos parceiros e decide</Tag>
      </Actor>
    </>
  );
}
