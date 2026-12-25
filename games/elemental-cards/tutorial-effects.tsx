"use client";

import { Actor, type SoundClip } from "@party-games/ui";
import type { CSSProperties } from "react";
import { ATTACK_ART, Sprite } from "./attack-stage";
import type { AttackKind, CalmAttackKind } from "./attacks";
import { IMPACT_SOUNDS } from "./sounds";

/*
 * The attacks of the game redrawn for the tutorial: same art, but moved by the beat (see `Actor`)
 * and measured in cqw, because the real `AttackStage` runs on its own keyframes and uses rem.
 */

/** Center of a card, in % of the stage. */
interface Point {
  x: number;
  y: number;
}

/** Particles take this long to reach the beaten card; the impact sound waits for them. */
const TRAVEL_MS = 450;

/** Sound of an attack that starts with the beat and lands `delayMs` later. */
export function impactSound(kind: AttackKind, delayMs = TRAVEL_MS): SoundClip {
  return { ...IMPACT_SOUNDS[kind], delay: delayMs / 1000 };
}

/** 1cqw in cqh, on the 16:9 stage. */
const CQH = 16 / 9;

/** One frame of an art strip (`frames` side by side), `width` in cqw. */
export function Frame({
  src,
  frames,
  frame,
  width,
  aspect,
}: {
  src: string;
  frames: number;
  frame: number;
  width: number;
  aspect: number;
}) {
  return (
    <div
      style={{
        width: `${width}cqw`,
        aspectRatio: aspect,
        backgroundImage: `url(${src})`,
        backgroundSize: `${frames * 100}% 100%`,
        backgroundPosition: `${frames > 1 ? (frame / (frames - 1)) * 100 : 0}% 0`,
        backgroundRepeat: "no-repeat",
      }}
    />
  );
}

function Art({ src, width, style }: { src: string; width: number; style?: CSSProperties }) {
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className="block max-w-none"
      style={{ width: `${width}cqw`, ...style }}
    />
  );
}

/** What flies from the winner, by attack. */
const PARTICLE = {
  "water-fire": "drop",
  "fire-ice": "flame",
  "ice-water": "snowflake",
  "fire-fire": "flame",
} as const;

/** Where the particles land around the beaten card, in card widths from its center. */
const LANDINGS = [
  [-0.46, -0.42],
  [0.42, -0.5],
  [-0.12, -0.6],
  [0.5, 0.02],
  [-0.52, 0.1],
  [0.3, 0.5],
  [-0.3, 0.55],
  [0.12, -0.38],
] as const;

/** Pillars of the fire wall: x offset and height in card widths, and their delay. */
const PILLARS = [
  { x: 0, h: 1.5, delay: 0 },
  { x: -0.36, h: 1.1, delay: 90 },
  { x: 0.36, h: 1.15, delay: 60 },
] as const;
const PILLAR_ASPECT = 291 / 640;

/** Fire rising over a card. */
export function FireWall({ at, width, show }: { at: Point; width: number; show: boolean }) {
  return PILLARS.map(({ x, h, delay }, i) => {
    const height = h * width;
    // Every pillar stands on the bottom of the card.
    const bottom = at.y + (width * 2 * CQH) / 3 + 2;
    return (
      <Actor
        key={`pillar${x}`}
        x={at.x + x * width}
        y={show ? bottom - (height * CQH) / 2 : bottom}
        show={show}
        ms={400}
        delay={show ? TRAVEL_MS + delay : 0}
        z={5}
      >
        <Frame
          src={ATTACK_ART.firePillar}
          frames={3}
          frame={i}
          width={height * PILLAR_ASPECT}
          aspect={PILLAR_ASPECT}
        />
      </Actor>
    );
  });
}

/** Frost growing from the four corners of the card. */
const CORNERS = [
  { left: "0", top: "0", transform: "none" },
  { right: "0", top: "0", transform: "scaleX(-1)" },
  { left: "0", bottom: "0", transform: "scaleY(-1)" },
  { right: "0", bottom: "0", transform: "scale(-1, -1)" },
] as const;

function Frost({ width }: { width: number }) {
  return (
    <div className="relative" style={{ width: `${width}cqw`, aspectRatio: "3 / 4" }}>
      {CORNERS.map((corner) => (
        <img
          key={corner.transform}
          src={ATTACK_ART.frost}
          alt=""
          draggable={false}
          className="absolute"
          style={{ width: "58%", height: "43.5%", ...corner }}
        />
      ))}
    </div>
  );
}

/** A calm attack: particles fly from the winner and leave their mark on the beaten card. */
export function CalmHit({
  kind,
  from,
  to,
  width,
  show,
}: {
  kind: Extract<CalmAttackKind, keyof typeof PARTICLE>;
  from: Point;
  to: Point;
  /** Card width, in cqw. */
  width: number;
  show: boolean;
}) {
  const steams = kind === "water-fire" || kind === "fire-ice";
  return (
    <>
      {LANDINGS.map(([dx, dy], i) => (
        <Actor
          key={`p${i}`}
          x={show ? to.x + dx * width : from.x}
          y={show ? to.y + dy * width * CQH : from.y}
          show={show}
          ms={TRAVEL_MS}
          delay={show ? i * 35 : 0}
          z={6}
        >
          <div style={{ width: `${width * 0.24}cqw`, height: `${width * 0.24}cqw` }}>
            <Sprite set={PARTICLE[kind]} i={i} />
          </div>
        </Actor>
      ))}
      {kind === "fire-ice" && (
        <Actor x={to.x} y={to.y + width * 0.68 * CQH} show={show} delay={show ? 500 : 0} z={1}>
          <Art src={ATTACK_ART.puddle} width={width * 1.3} />
        </Actor>
      )}
      {steams && (
        <Actor
          x={to.x}
          y={to.y - width * (show ? 0.62 : 0.2) * CQH}
          show={show}
          ms={900}
          delay={show ? TRAVEL_MS : 0}
          z={5}
        >
          <Art src={ATTACK_ART.steam} width={width * 0.6} />
        </Actor>
      )}
      {kind === "ice-water" && (
        <Actor x={to.x} y={to.y} show={show} delay={show ? TRAVEL_MS : 0} z={5}>
          <Frost width={width} />
        </Actor>
      )}
      {kind === "fire-fire" && <FireWall at={to} width={width} show={show} />}
    </>
  );
}
