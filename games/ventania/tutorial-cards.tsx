"use client";
/** Scenes off the board: the levels of a base, the trades, and the ways to win. */
import {
  Actor,
  Finger,
  Icon,
  Phone,
  Tag,
  type CastId,
  type TutorialStageProps,
} from "@party-games/ui";
import type { ReactNode } from "react";
import { INVENTION_ART, OBJECT_ART, orderArt } from "./art";
import { BaseIcon } from "./board-map";
import { bundle } from "./bundle";
import { ORDERS } from "./cards";
import {
  BANK_RATE,
  BASE_COST,
  BASE_KINDS,
  BASE_PRESTIGE,
  BASE_YIELD,
  TARGET_PRESTIGE,
} from "./constants";
import { Art, BundleLine, ResourceIcon, SKY } from "./look";
import { BUILD_NAME, INVENTION_TEXT } from "./texts";
import { Person, Prestige, Sheet, Sky } from "./tutorial-parts";
import type { OrderCard } from "./types";

/* ------------------------------------------------------------------ levels */

export function LevelsStage({ beat }: TutorialStageProps) {
  return (
    <>
      <Sky />
      {BASE_KINDS.map((kind, i) => {
        const on = beat >= (i === 0 ? 0 : i + 1);
        const now = beat === i + 1;
        const x = 18 + i * 32;
        return (
          <div key={kind}>
            <Actor x={x} y={50} show={on} scale={now ? 1.05 : 1} ease="pop" z={2}>
              <Sheet
                gold={now}
                className="w-[27cqw] flex-col gap-[0.5em] px-[0.6em]! py-[1.1em] text-[1.5em]"
              >
                <BaseIcon kind={kind} className="h-[13cqw] w-[13cqw]" />
                <span className="text-[1.35em]">{BUILD_NAME[kind]}</span>
                <span>Colhe {BASE_YIELD[kind]} por ilha</span>
                <Prestige value={`${BASE_PRESTIGE[kind]} de Prestígio`} />
                <BundleLine
                  value={BASE_COST[kind]}
                  className="flex-nowrap! gap-x-[0.2em]! text-[0.9em]"
                />
              </Sheet>
            </Actor>
            {i > 0 && (
              <Actor x={x - 16} y={50} show={on} ease="pop" z={3}>
                <span className="block text-[2.6em] font-black leading-none">→</span>
              </Actor>
            )}
          </div>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ trades */

const GIVE = bundle({ cloth: 2 });
const WANT = bundle({ amber: 1 });
const OFFERER_X = 24;
const TAKER_X = 76;

function OfferPhone({
  who,
  active,
  children,
}: {
  who: CastId;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Phone width={25} active={active}>
      <div className="absolute inset-0" style={{ background: SKY.dusk }} />
      <Actor x={50} y={9}>
        <span className="text-[1.5em] font-black">
          <Person who={who} />
        </span>
      </Actor>
      {children}
    </Phone>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex w-[74cqw] items-center justify-between rounded-[0.4em] bg-[#fff3dc] px-[0.6em] py-[0.35em] text-[1.4em] font-black text-[#2a1b3d]">
      {label} {children}
    </div>
  );
}

function PhoneButton({ pressed, children }: { pressed: boolean; children: ReactNode }) {
  return (
    <div
      className="w-[74cqw] rounded-[0.4em] py-[0.45em] text-center text-[1.4em] font-black"
      style={{ background: pressed ? "#ffc93c" : "#4f9d4a", color: pressed ? SKY.ink : "#fff" }}
    >
      {children}
    </div>
  );
}

export function TradeStage({ beat }: TutorialStageProps) {
  const sent = beat >= 2;
  const done = beat >= 4;
  return (
    <>
      <Sky />
      <Actor x={OFFERER_X} y={43}>
        <OfferPhone who="ana" active={beat <= 1}>
          <Actor x={50} y={30}>
            <Row label="Dou">
              <BundleLine value={GIVE} />
            </Row>
          </Actor>
          <Actor x={50} y={46}>
            <Row label="Quero">
              <BundleLine value={WANT} />
            </Row>
          </Actor>
          <Actor x={50} y={70}>
            <PhoneButton pressed={beat === 1}>{sent ? "Enviada!" : "Enviar oferta"}</PhoneButton>
          </Actor>
          <Finger x={62} y={beat >= 1 ? 71 : 110} down={beat === 1} show={beat === 1} size={24} />
        </OfferPhone>
      </Actor>
      <Actor x={TAKER_X} y={43}>
        <OfferPhone who="beto" active={beat === 2 || beat === 3}>
          <Actor x={50} y={30} show={sent} ease="pop">
            <Row label="Recebe">
              <BundleLine value={GIVE} />
            </Row>
          </Actor>
          <Actor x={50} y={46} show={sent} ease="pop">
            <Row label="Dá">
              <BundleLine value={WANT} />
            </Row>
          </Actor>
          <Actor x={50} y={70} show={sent}>
            <PhoneButton pressed={beat === 3}>{done ? "Feito!" : "Aceitar"}</PhoneButton>
          </Actor>
          <Finger x={62} y={beat >= 3 ? 71 : 110} down={beat === 3} show={beat === 3} size={24} />
        </OfferPhone>
      </Actor>
      <Actor x={50} y={45} scale={done ? 1.15 : 1} ease="pop">
        <Art src={OBJECT_ART.trade} className="h-[9cqw] w-[13cqw]" />
      </Actor>
      <Actor x={done ? 58 : 38} y={27} show={beat >= 3} ms={900} z={5}>
        <Tag className="text-[1.9em]">
          <BundleLine value={GIVE} />
        </Tag>
      </Actor>
      <Actor x={done ? 42 : 62} y={63} show={beat >= 3} ms={900} z={5}>
        <Tag className="text-[1.9em]">
          <BundleLine value={WANT} />
        </Tag>
      </Actor>
      <Actor x={50} y={90} show={beat >= 5} ease="pop" z={5}>
        <Sheet gold className="text-[1.7em]">
          <Art src={OBJECT_ART.bank} className="h-[1.7em] w-[1.7em]" /> Ou no banco: {BANK_RATE}{" "}
          <ResourceIcon resource="copper" /> → 1 <ResourceIcon resource="glass" />
        </Sheet>
      </Actor>
    </>
  );
}

/* ------------------------------------------------------------------ winning */

const ORDER = ORDERS.find((o) => o.id === "luneta") as OrderCard;
/** A village that becomes a citadel is worth the difference. */
const UPGRADE = BASE_PRESTIGE.citadel - BASE_PRESTIGE.village;
const START = TARGET_PRESTIGE - ORDER.prestige - UPGRADE;

export function WinStage({ beat }: TutorialStageProps) {
  const upgraded = beat >= 3;
  const won = beat >= 4;
  const prestige = START + (beat >= 1 ? ORDER.prestige : 0) + (upgraded ? UPGRADE : 0);
  return (
    <>
      <Sky />
      <Actor x={19} y={38} scale={beat === 1 ? 1.06 : 1} ease="pop" z={2}>
        <Sheet gold={beat === 1} className="w-[29cqw] flex-col gap-[0.5em] py-[1em] text-[1.45em]">
          <span className="text-[1.15em]">{BUILD_NAME.order}</span>
          <Art src={orderArt(ORDER.id)} className="h-[10cqw] w-[10cqw]" />
          <span>{ORDER.name}</span>
          <BundleLine value={ORDER.cost} />
          <Prestige value={`+${ORDER.prestige}`} />
        </Sheet>
      </Actor>
      <Actor x={50} y={38} show={beat >= 2} scale={beat === 2 ? 1.06 : 1} ease="pop" z={2}>
        <Sheet gold={beat === 2} className="w-[29cqw] flex-col gap-[0.5em] py-[1em] text-[1.45em]">
          <span className="text-[1.15em]">{BUILD_NAME.invention}</span>
          <Art src={INVENTION_ART.bellows} className="h-[10cqw] w-[10cqw]" />
          <span>{INVENTION_TEXT.bellows.name}</span>
          <span className="whitespace-normal text-center leading-snug">
            {INVENTION_TEXT.bellows.effect}
          </span>
        </Sheet>
      </Actor>
      <Actor x={81} y={38} show={upgraded} scale={beat === 3 ? 1.06 : 1} ease="pop" z={2}>
        <Sheet gold={beat === 3} className="w-[29cqw] flex-col gap-[0.5em] py-[1em] text-[1.45em]">
          <span className="text-[1.15em]">{BUILD_NAME.citadel}</span>
          <BaseIcon kind="citadel" className="h-[13cqw] w-[13cqw]" />
          <span>Melhorou a {BUILD_NAME.village}</span>
          <Prestige value={`+${UPGRADE}`} />
        </Sheet>
      </Actor>
      <Actor x={19} y={71} show={beat === 1} ease="pop" z={3}>
        <Tag tone="good" className="text-[1.7em]">
          <Icon name="check" /> Entregue!
        </Tag>
      </Actor>
      <Actor x={50} y={71} show={beat === 2} ease="pop" z={3}>
        <Tag tone="dark" className="text-[1.7em]">
          Carta secreta
        </Tag>
      </Actor>
      <Actor x={50} y={87} scale={won ? 1.1 : 1} ease="pop" z={4}>
        <Sheet gold={won} className="text-[2em]">
          {won && <Art src={OBJECT_ART.trophy} className="h-[1.5em] w-[1.5em]" />}
          <Person who="ana" />
          <Prestige value={`${prestige}/${TARGET_PRESTIGE}`} />
          {won && "Venceu!"}
        </Sheet>
      </Actor>
    </>
  );
}
