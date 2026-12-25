"use client";
/** Scenes about the market and about winning. */
import { Actor, CAST, CastFace, Finger, Icon, type TutorialStageProps } from "@party-games/ui";
import { ART } from "./art";
import { CardView } from "./card-view";
import { getCardDef } from "./cards";
import { SWEEP_COST, WIN_FAME } from "./constants";
import { FameColumn, FameGoal } from "./fame-columns";
import {
  Coin,
  CREATURE,
  Creature,
  Fx,
  OWNER,
  Pic,
  Plaque,
  Scenery,
  Stand,
  standing,
} from "./tutorial-parts";

const MARKET = ["canto-do-bardo", "cabeca-extra", "ambrosia"] as const;
const ENERGY = 4;
const BOUGHT = MARKET[0];

export function MarketStage({ beat }: TutorialStageProps) {
  const bought = beat >= 3;
  const energy = bought ? ENERGY - getCardDef(BOUGHT).cost : ENERGY;
  return (
    <>
      <Scenery />
      <Actor x={50} y={8.5} scale={beat === 3 ? 1.12 : 1} ease="pop" z={3}>
        <Plaque kind={beat === 3 ? "gold" : "plate"} className="text-[1.7em]">
          <Coin kind="energy" /> Sua Energia: {energy}
        </Plaque>
      </Actor>
      <Actor x={18} y={50} show={beat === 3} scale={1.2} ease="pop">
        <Fx id="fame" width={36} />
      </Actor>
      {MARKET.map((id, i) => {
        const mine = id === BOUGHT;
        const tooDear = beat >= 1 && getCardDef(id).cost > energy;
        return (
          <Actor
            key={id}
            x={18 + i * 32}
            y={50}
            scale={mine && (beat === 2 || beat === 3) ? 1.06 : 1}
            opacity={tooDear && !(mine && bought) && beat < 4 ? 0.45 : 1}
            delay={i * 100}
            ease="pop"
            z={1}
          >
            <div style={{ width: "27cqw" }}>
              <CardView cardId={id} />
            </div>
          </Actor>
        );
      })}
      <Actor x={50} y={50} show={beat === 1} ease="pop" z={4}>
        <Plaque className="text-[1.6em]">
          <span className="text-rose-300">Cara demais</span>
        </Plaque>
      </Actor>
      <Actor x={18} y={92.5} show={bought} ease="pop" z={4}>
        <Plaque kind={beat === 3 ? "gold" : "sign"} className="text-[1.35em]">
          {beat >= 4 ? (
            "Já: vale na hora"
          ) : (
            <>
              +2 <Coin kind="fame" /> na hora!
            </>
          )}
        </Plaque>
      </Actor>
      <Actor x={50} y={92.5} show={beat >= 4} ease="pop" z={4}>
        <Plaque kind="sign" className="text-[1.35em]">
          Fixo: fica com você
        </Plaque>
      </Actor>
      <Actor x={82} y={92.5} show={beat >= 5} ease="pop" z={4}>
        <Plaque className="text-[1.35em]">
          <Icon name="reroll" /> Trocar as 3: {SWEEP_COST} <Coin kind="energy" />
        </Plaque>
      </Actor>
      <Finger
        x={beat >= 2 ? 25 : 40}
        y={beat >= 2 ? 56 : 105}
        down={beat === 2}
        show={beat === 2 || beat === 3}
      />
    </>
  );
}

/** Fame of each rival in the race (the Fênix climbs with the beats). */
const RIVALS = [
  { id: CREATURE.hidra, fame: 9 },
  { id: CREATURE.minotauro, fame: 13 },
  { id: CREATURE.cerbero, fame: 5 },
];
const SURVIVOR = CREATURE.minotauro;
const GROUND = 72;
const HERO_X = 45;

export function WinStage({ beat }: TutorialStageProps) {
  const won = beat >= 2;
  const knockedOut = beat >= 4;
  const fame = [WIN_FAME - 8, WIN_FAME - 4][beat] ?? WIN_FAME;
  const racers = [{ id: CREATURE.fenix, fame }, ...RIVALS];
  return (
    <>
      <Scenery />
      {/* The same columns the TV shows during the match. */}
      <Actor x={16} y={50}>
        <div className="rdl-plate relative flex flex-col items-center gap-[0.8cqw] px-[2cqw] py-[2cqw] font-black [--frame:2.2cqw]">
          <span className="text-[2em]">
            <FameGoal />
          </span>
          <div className="flex gap-[0.5cqw] text-[1.6em]">
            {racers.map((r) => {
              const who = OWNER[r.id] ?? "ana";
              return (
                <FameColumn key={r.id} fame={r.fame} color={CAST[who].color} height="22cqw">
                  <CastFace who={who} size={4.2} />
                </FameColumn>
              );
            })}
          </div>
        </div>
      </Actor>
      <Actor x={HERO_X} y={GROUND + 1}>
        <Stand index={CREATURE.fenix} width={17} kind="turn" />
      </Actor>
      <Actor x={HERO_X} y={46} show={won} scale={1.1} ease="pop">
        <Fx id="rays" width={27} />
      </Actor>
      <Actor x={HERO_X} y={standing(GROUND, 38)} scale={won ? 1.1 : 1} ease="pop" z={2}>
        <Creature index={CREATURE.fenix} size="38cqh" />
      </Actor>
      <Actor x={HERO_X + 8} y={GROUND - 4} show={won} ease="pop" z={3}>
        <Pic src={ART.trophy} width={7} />
      </Actor>
      <Actor x={HERO_X} y={13} show={won} ease="pop" z={3}>
        <Pic src={ART.crown} width={8} />
      </Actor>
      <Actor x={HERO_X} y={90}>
        <Plaque kind={won ? "gold" : "plate"} className="text-[1.5em]">
          {won ? `Venceu com ${WIN_FAME}!` : `Rumo aos ${WIN_FAME}`}
        </Plaque>
      </Actor>
      <Actor x={60} y={34} show={beat >= 3} ease="pop" z={4}>
        <Plaque kind="sign" className="text-[1.7em]">
          ou
        </Plaque>
      </Actor>
      {[CREATURE.hidra, SURVIVOR, CREATURE.cerbero].map((id, i) => {
        const stays = id === SURVIVOR;
        const down = knockedOut && !stays;
        const x = 68.5 + i * 11.5;
        // The survivor stands in front, a little lower than the other two.
        const y = stays ? GROUND + 2 : GROUND - 10;
        const show = beat >= 3;
        return (
          <div key={id}>
            <Actor x={x} y={y + 1} show={show} z={stays ? 2 : 1}>
              <Stand
                index={id}
                width={13}
                kind={down ? "out" : knockedOut ? "turn" : "normal"}
              />
            </Actor>
            <Actor
              x={x}
              y={standing(y, 28)}
              scale={knockedOut && stays ? 1.15 : 1}
              show={show}
              delay={i * 90}
              ease="pop"
              z={stays ? 3 : 1}
            >
              <Creature
                index={id}
                size="28cqh"
                flip={i === 2}
                pose={down ? "derrotada" : null}
                className={down ? "brightness-75 grayscale-[60%]" : undefined}
              />
            </Actor>
            <Actor
              x={x + (i === 0 ? -3 : 3)}
              y={y - 15}
              show={down}
              delay={i * 90}
              ease="pop"
              z={0}
            >
              <Pic src={ART.tombstone} width={6} />
            </Actor>
          </div>
        );
      })}
      <Actor x={80} y={90} show={knockedOut} ease="pop" z={4}>
        <Plaque kind="gold" className="text-[1.5em]">
          <Icon name="trophy" /> Última lenda de pé
        </Plaque>
      </Actor>
    </>
  );
}
