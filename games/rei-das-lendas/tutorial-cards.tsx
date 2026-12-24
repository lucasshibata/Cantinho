"use client";
/** Scenes about the market and about winning. */
import { Actor, Finger, Icon, Tag, cn, type TutorialStageProps } from "@party-games/ui";
import { CardView } from "./card-view";
import { getCardDef } from "./cards";
import { SWEEP_COST, WIN_FAME } from "./constants";
import { Coin, CREATURE, Creature } from "./tutorial-parts";

const MARKET = ["canto-do-bardo", "cabeca-extra", "ambrosia"] as const;
const ENERGY = 4;
const BOUGHT = MARKET[0];

export function MarketStage({ beat }: TutorialStageProps) {
  const bought = beat >= 3;
  const energy = bought ? ENERGY - getCardDef(BOUGHT).cost : ENERGY;
  return (
    <>
      <Actor x={50} y={8} scale={beat === 3 ? 1.15 : 1} ease="pop">
        <Tag tone="dark" className="text-[1.8em]">
          <Coin kind="energy" /> Sua Energia: {energy}
        </Tag>
      </Actor>
      {MARKET.map((id, i) => {
        const mine = id === BOUGHT;
        const tooDear = beat >= 1 && getCardDef(id).cost > energy;
        return (
          <Actor
            key={id}
            x={18 + i * 32}
            y={49}
            scale={mine && beat >= 2 ? 1.05 : 1}
            opacity={tooDear && !(mine && bought) && beat < 4 ? 0.4 : 1}
            delay={i * 100}
            ease="pop"
          >
            <div style={{ width: "26cqw" }}>
              <CardView cardId={id} />
            </div>
          </Actor>
        );
      })}
      <Actor x={50} y={50} show={beat === 1} ease="pop" z={4}>
        <Tag tone="bad" className="text-[1.5em]">
          Cara demais
        </Tag>
      </Actor>
      <Actor x={18} y={91} show={bought} ease="pop" z={4}>
        <Tag tone="good" className="text-[1.3em]">
          {beat >= 4 ? "Já: vale na hora" : <>+2 <Coin kind="fame" /> na hora!</>}
        </Tag>
      </Actor>
      <Actor x={50} y={91} show={beat >= 4} ease="pop" z={4}>
        <Tag className="text-[1.3em]">Fixo: fica com você</Tag>
      </Actor>
      <Actor x={82} y={91} show={beat >= 5} ease="pop" z={4}>
        <Tag tone="dark" className="text-[1.25em]">
          <Icon name="reroll" /> Trocar as 3: {SWEEP_COST} <Coin kind="energy" />
        </Tag>
      </Actor>
      <Finger x={beat >= 2 ? 21 : 40} y={beat >= 2 ? 44 : 105} down={beat === 2} show={beat === 2 || beat === 3} />
    </>
  );
}

export function WinStage({ beat }: TutorialStageProps) {
  const fame = [WIN_FAME - 6, WIN_FAME - 3, WIN_FAME, WIN_FAME, WIN_FAME][beat] ?? WIN_FAME;
  const others = [CREATURE.hidra, CREATURE.minotauro, CREATURE.cerbero];
  return (
    <>
      <Actor x={25} y={39} scale={beat >= 2 ? 1.12 : 1} ease="pop">
        <Creature index={CREATURE.fenix} size="24cqw" />
      </Actor>
      <Actor x={25} y={73}>
        <div className="relative overflow-hidden rounded-full bg-ink ring-[0.2em] ring-white/40" style={{ width: "38cqw", height: "5cqw" }}>
          <div className="h-full bg-amber-400 transition-[width] duration-700" style={{ width: `${(fame / WIN_FAME) * 100}%` }} />
        </div>
      </Actor>
      <Actor x={25} y={88} scale={beat >= 2 ? 1.15 : 1} ease="pop">
        <Tag tone={beat >= 2 ? "yellow" : "dark"} className="text-[1.8em]">
          <Coin kind="fame" /> {fame}/{WIN_FAME} Fama
        </Tag>
      </Actor>
      <Actor x={51} y={47} show={beat >= 3} ease="pop">
        <Tag tone="dark" className="text-[2em]">
          ou
        </Tag>
      </Actor>
      {others.map((id, i) => {
        const stays = i === 1;
        const down = beat >= 4 && !stays;
        return (
          <Actor key={id} x={64.5 + i * 13.5} y={down ? 55 : 46} rotate={down ? (i ? 80 : -80) : 0} scale={beat >= 4 && stays ? 1.45 : 1} show={beat >= 3} opacity={down ? 0.5 : 1} delay={i * 90} ease="pop" z={stays ? 2 : 1}>
            <Creature index={id} size="15cqw" className={cn(down && "grayscale")} />
          </Actor>
        );
      })}
      <Actor x={77} y={88} show={beat >= 4} ease="pop">
        <Tag tone="good" className="text-[1.6em]">
          <Icon name="trophy" /> Última lenda de pé
        </Tag>
      </Actor>
      <Actor x={25} y={9} show={beat >= 2} ease="pop">
        <Tag className="text-[1.8em]">
          <Icon name="crown" /> Venceu!
        </Tag>
      </Actor>
    </>
  );
}
