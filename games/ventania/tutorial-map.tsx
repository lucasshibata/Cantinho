"use client";
/** Scenes that happen on the board: the harvest, the way to a new base and the Guardian. */
import { Actor, Icon, Tag, type TutorialStageProps } from "@party-games/ui";
import { GuardianIcon } from "./board-map";
import {
  BASE_COST,
  BASE_DISTANCE,
  BASE_PRESTIGE,
  BASE_YIELD,
  BRIDGE_COST,
  GUARDIAN_ROLL,
  TRIBUTE_ABOVE,
} from "./constants";
import { BundleLine, ResourceIcon } from "./look";
import { BUILD_NAME } from "./texts";
import {
  Board,
  Dice,
  ISLES,
  Person,
  Prestige,
  Sheet,
  Sky,
  cloudOf,
  cloudPoint,
  edgeOf,
  islePoint,
  onStage,
  type Camera,
} from "./tutorial-parts";
import type { Base, Bridge } from "./types";

/** Center of the column on the right, in %. */
const SIDE = 82;

/* Clouds of the scenes, by the 3 isles they touch. */
const HOME = cloudOf("i1-0", "i1-1", "i2-1");
const NEXT = cloudOf("i0-1", "i1-0", "i1-1");
const FAR = cloudOf("i0-1", "i0-2", "i1-1");
const RIVAL = cloudOf("i0-2", "i1-1", "i1-2");

/* ------------------------------------------------------------------ harvest */

const LUCKY = "i1-1";
const ROLL = [5, 3] as const;
const HARVEST_CAMERA: Camera = { center: { x: -98, y: -185 }, x: 33, y: 50, size: 125 };
const HARVEST_BASES: Base[] = [
  { cloudId: HOME, playerId: "ana", kind: "outpost" },
  { cloudId: RIVAL, playerId: "beto", kind: "village" },
];
const GAINS = [
  { who: "ana", cloud: HOME, amount: BASE_YIELD.outpost },
  { who: "beto", cloud: RIVAL, amount: BASE_YIELD.village },
] as const;

export function HarvestStage({ beat }: TutorialStageProps) {
  const resource = ISLES[LUCKY]?.resource ?? "seeds";
  const from = onStage(HARVEST_CAMERA, islePoint(LUCKY));
  return (
    <>
      <Sky />
      <Board
        camera={HARVEST_CAMERA}
        bases={HARVEST_BASES}
        bridges={[]}
        litIsles={beat >= 2 ? [LUCKY] : []}
      />
      <Dice values={ROLL} x={SIDE} y={17} size={9} thrown={beat >= 1} />
      <Actor x={SIDE} y={38} show={beat >= 2} ease="pop" z={4}>
        <Sheet className="text-[2.2em]">
          {ROLL[0]} + {ROLL[1]} = {ROLL[0] + ROLL[1]}
        </Sheet>
      </Actor>
      {GAINS.map(({ who, cloud, amount }, i) => {
        const base = onStage(HARVEST_CAMERA, cloudPoint(cloud));
        const landed = beat >= 4;
        return (
          <div key={who}>
            <Actor x={SIDE} y={60 + i * 16} show={landed} delay={i * 250} ease="pop" z={4}>
              <Sheet gold={who === "ana"} className="text-[1.7em]">
                <Person who={who} /> +{amount} <ResourceIcon resource={resource} />
              </Sheet>
            </Actor>
            <Actor
              x={beat >= 3 ? base.x : from.x}
              y={beat >= 3 ? base.y - 13 : from.y}
              show={beat >= 3}
              delay={i * 250}
              z={6}
            >
              <Tag tone="dark" className="text-[2em]">
                +{amount} <ResourceIcon resource={resource} />
              </Tag>
            </Actor>
          </div>
        );
      })}
    </>
  );
}

/* ------------------------------------------------------------------ a new base */

const WAY_CAMERA: Camera = { center: { x: -150, y: -195 }, x: 32, y: 52, size: 150 };
const mine = (edgeId: string): Bridge => ({ edgeId, playerId: "ana" });

export function WayStage({ beat }: TutorialStageProps) {
  const extended = beat >= 2;
  const built = beat >= 4;
  const near = onStage(WAY_CAMERA, cloudPoint(NEXT));
  const far = onStage(WAY_CAMERA, cloudPoint(FAR));
  return (
    <>
      <Sky />
      <Board
        camera={WAY_CAMERA}
        bases={[
          { cloudId: HOME, playerId: "ana", kind: "outpost" },
          ...(built ? [{ cloudId: FAR, playerId: "ana", kind: "outpost" } as const] : []),
        ]}
        bridges={[mine(edgeOf(HOME, NEXT)), ...(extended ? [mine(edgeOf(NEXT, FAR))] : [])]}
        freshEdge={extended ? edgeOf(NEXT, FAR) : null}
        freshCloud={built ? FAR : null}
        selectedCloud={beat === 3 ? FAR : null}
        validClouds={beat === 3 ? [FAR] : []}
      />
      <Actor x={near.x} y={near.y} show={beat === 1} ease="pop" z={4}>
        <span className="block text-[4.5em] leading-none text-rose-500">
          <Icon name="close" />
        </span>
      </Actor>
      <Actor x={near.x - 1} y={near.y - 15} show={beat === 1} ease="pop" z={5}>
        <Tag tone="bad" className="text-[1.7em]">
          Só 1 ponte: perto demais
        </Tag>
      </Actor>
      <Actor x={far.x + 1} y={far.y - 14} show={beat === 3} ease="pop" z={5}>
        <Tag tone="good" className="text-[1.7em]">
          {BASE_DISTANCE} pontes: aqui pode!
        </Tag>
      </Actor>
      <Actor x={far.x + 1} y={far.y - 16} show={beat >= 5} ease="pop" z={5}>
        <Tag className="text-[2em]">
          <Prestige value={`+${BASE_PRESTIGE.outpost}`} />
        </Tag>
      </Actor>
      <Actor x={SIDE} y={34} show={extended} scale={beat === 2 ? 1.08 : 1} ease="pop" z={4}>
        <Sheet gold={beat === 2} className="flex-col text-[1.4em]">
          {BUILD_NAME.bridge}
          <BundleLine value={BRIDGE_COST} />
        </Sheet>
      </Actor>
      <Actor x={SIDE} y={64} show={built} scale={beat === 4 ? 1.08 : 1} ease="pop" z={4}>
        <Sheet gold={beat === 4} className="flex-col text-[1.4em]">
          {BUILD_NAME.outpost}
          <BundleLine value={BASE_COST.outpost} />
        </Sheet>
      </Actor>
    </>
  );
}

/* ------------------------------------------------------------------ the Guardian */

const SEVEN = [3, 4] as const;
/** What Caio holds when the 7 comes up. */
const RICH = 9;
const PAID = Math.floor(RICH / 2);
const GUARDIAN_CAMERA: Camera = { center: { x: -50, y: -80 }, x: 31, y: 52, size: 122 };
const SAFE = cloudOf("i2-1", "i2-2", "i3-1");
const GUARDIAN_BASES: Base[] = [
  { cloudId: SAFE, playerId: "ana", kind: "outpost" },
  { cloudId: RIVAL, playerId: "beto", kind: "village" },
];

export function GuardianStage({ beat }: TutorialStageProps) {
  const moved = beat >= 4;
  const robbed = beat >= 5;
  const target = onStage(GUARDIAN_CAMERA, islePoint(LUCKY));
  const victim = onStage(GUARDIAN_CAMERA, cloudPoint(RIVAL));
  const thief = onStage(GUARDIAN_CAMERA, cloudPoint(SAFE));
  return (
    <>
      <Sky />
      <Board
        camera={GUARDIAN_CAMERA}
        bases={GUARDIAN_BASES}
        bridges={[]}
        {...(moved ? { guardian: LUCKY } : {})}
      />
      <Dice values={SEVEN} x={SIDE} y={15} size={7.5} thrown={beat >= 1} />
      <Actor x={SIDE} y={48} show={beat === 2} ease="pop" z={4}>
        <GuardianIcon pose="roar" className="h-[20cqw] w-[24cqw]" />
      </Actor>
      <Actor x={SIDE} y={83} show={beat === 2} ease="pop" z={5}>
        <Tag className="text-[2em]">{GUARDIAN_ROLL}: ele acordou!</Tag>
      </Actor>
      <Actor x={SIDE} y={40} show={beat >= 3} ease="pop" z={4}>
        <Sheet gold={beat === 3} className="flex-col text-[1.55em]">
          <span>Mais de {TRIBUTE_ABOVE} recursos?</span>
          <span>Paga metade</span>
        </Sheet>
      </Actor>
      <Actor x={SIDE} y={63} show={beat >= 3} delay={500} ease="pop" z={4}>
        <Sheet className="text-[1.55em]">
          <Person who="caio" /> {RICH} → {RICH - PAID}
        </Sheet>
      </Actor>
      <Actor x={target.x} y={target.y + 11} show={moved} delay={700} ease="pop" z={5}>
        <Tag tone="bad" className="text-[1.7em]">
          Ilha parada
        </Tag>
      </Actor>
      <Actor
        x={robbed ? thief.x : victim.x}
        y={robbed ? thief.y - 13 : victim.y}
        show={robbed}
        ms={1100}
        z={6}
      >
        <Tag className="text-[1.8em]">
          +1 <ResourceIcon resource="amber" />
        </Tag>
      </Actor>
      <Actor x={SIDE} y={84} show={robbed} ease="pop" z={4}>
        <Sheet gold className="text-[1.55em]">
          <Person who="ana" /> rouba 1
        </Sheet>
      </Actor>
    </>
  );
}
