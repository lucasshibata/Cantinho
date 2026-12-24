"use client";

import { CharacterPortrait } from "@party-games/characters";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "../cn";
import { avatarDiscStyle } from "../player-avatar";

/*
 * Building blocks of the tutorial scenes. Everything is measured in container units, so a scene
 * looks the same on a 720p TV, on a 4K one and in the small previews of /dev/tutoriais:
 *  - `cqw` / `cqh`: % of the nearest screen (the stage or a `Phone`);
 *  - `em`: text (the stage sets 1em = 2cqw; a phone sets its own).
 * Never use rem or px inside a scene.
 */

/** The 16:9 screen where a scene happens. Fills the largest 16:9 box of its parent. */
export function TutorialStage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("grid size-full place-items-center [container-type:size]", className)}>
      <div
        className="relative overflow-hidden rounded-[1.5cqw] bg-ink-2/90 ring-[0.35cqw] ring-white/20 [container-type:size]"
        style={{ width: "min(100cqw, 177.78cqh)", height: "min(56.25cqw, 100cqh)" }}
      >
        <div className="absolute inset-0 text-white" style={{ fontSize: "2cqw" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

const EASES = {
  /** Default: leaves fast, lands softly. */
  out: "cubic-bezier(0.2, 0.8, 0.3, 1)",
  /** Overshoots a little: things that pop. */
  pop: "cubic-bezier(0.2, 1.5, 0.4, 1)",
  in: "cubic-bezier(0.6, 0, 0.9, 0.4)",
  linear: "linear",
} as const;

export interface ActorProps {
  /** Center of the actor, in % of the screen it is in (0 to 100; outside = off screen). */
  x: number;
  y: number;
  scale?: number;
  /** Degrees. */
  rotate?: number;
  /** Hidden actors fade out and shrink a bit, but stay mounted (that is what lets them glide in). */
  show?: boolean;
  /** 0 to 1, when shown. */
  opacity?: number;
  /** How long it takes to reach the new place when something changes. */
  ms?: number;
  /** Waits before moving (to stagger several actors in one beat). */
  delay?: number;
  ease?: keyof typeof EASES;
  z?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

/**
 * Anything that moves. Keep it mounted for the whole scene and change its props with the beat:
 * it glides from where it was to where it should be.
 */
export function Actor({
  x,
  y,
  scale = 1,
  rotate = 0,
  show = true,
  opacity = 1,
  ms = 600,
  delay = 0,
  ease = "out",
  z,
  className,
  style,
  children,
}: ActorProps) {
  const size = show ? scale : scale * 0.6;
  return (
    <div
      className={cn("absolute left-0 top-0 w-max", className)}
      style={{
        transform: `translate(calc(${x} * 1cqw), calc(${y} * 1cqh)) translate(-50%, -50%) rotate(${rotate}deg) scale(${size})`,
        opacity: show ? opacity : 0,
        zIndex: z,
        transition: `transform ${ms}ms ${EASES[ease]} ${delay}ms, opacity ${Math.min(ms, 350)}ms linear ${delay}ms`,
        willChange: "transform, opacity",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * A phone, with its own screen: inside it, `Actor` positions and `cqw` are relative to the phone.
 * `width` is in cqw of the outer stage. Text: 1em = 6cqw upright, 3.6cqw lying down.
 */
export function Phone({
  width,
  landscape = false,
  active = false,
  className,
  children,
}: {
  width: number;
  landscape?: boolean;
  /** Lights the frame up: whose turn it is. */
  active?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "rounded-[1.8cqw] p-[0.7cqw] transition-colors duration-300",
        active ? "bg-pop-yellow" : "bg-slate-500",
      )}
      style={{ width: `${width}cqw`, aspectRatio: landscape ? "19 / 9.5" : "9.5 / 17" }}
    >
      <div
        className={cn(
          "relative size-full overflow-hidden rounded-[1.2cqw] bg-ink [container-type:size]",
          className,
        )}
      >
        <div className="absolute inset-0" style={{ fontSize: landscape ? "3.6cqw" : "6cqw" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/**
 * The hand that shows a tap: (x, y) is the fingertip, in % of the screen it is in. `down` presses.
 * Draw it after (above) what it touches.
 */
export function Finger({
  x,
  y,
  down = false,
  show = true,
  ms = 600,
  delay = 0,
  size = 6,
}: {
  x: number;
  y: number;
  down?: boolean;
  show?: boolean;
  ms?: number;
  delay?: number;
  /** Width in cqw of the screen it is in. */
  size?: number;
}) {
  return (
    <Actor x={x} y={y} show={show} ms={ms} delay={delay} z={50}>
      <div className="relative size-0">
        <span
          className={cn(
            "absolute rounded-full bg-pop-yellow/50 ring-[0.3em] ring-pop-yellow transition-all duration-300",
            down ? "scale-100 opacity-100" : "scale-0 opacity-0",
          )}
          style={{ width: `${size}cqw`, height: `${size}cqw`, left: `${-size / 2}cqw`, top: `${-size / 2}cqw` }}
        />
        <svg
          viewBox="0 0 48 60"
          aria-hidden="true"
          className="absolute max-w-none transition-transform duration-200"
          style={{
            width: `${size}cqw`,
            // The fingertip (17, 2 in the drawing) sits on the origin.
            left: `${(-size * 17) / 48}cqw`,
            top: `${(-size * 2) / 48}cqw`,
            transform: down ? "scale(0.85)" : "scale(1)",
            transformOrigin: "35% 3%",
          }}
        >
          <path
            d="M12 7a5 5 0 0 1 10 0v18l1-.2a4.5 4.5 0 0 1 7.5 2 4.5 4.5 0 0 1 7 2.2 4.5 4.5 0 0 1 7.5 3.5V42c0 9-6 16-15 16h-5c-6 0-9-3-12-8L4 37c-2-4 3-7 6-4l2 2z"
            fill="#fff"
            stroke="#0b0618"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </Actor>
  );
}

const TONES = {
  yellow: "bg-pop-yellow text-ink",
  good: "bg-emerald-400 text-ink",
  bad: "bg-rose-500 text-white",
  dark: "bg-ink/90 text-white ring-[0.12em] ring-white/40",
} as const;

/** A pill with a word or a number that pops up: "+2", "Dobrou!". Put it inside an `Actor`. */
export function Tag({
  tone = "yellow",
  className,
  children,
}: {
  tone?: keyof typeof TONES;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-[0.3em] whitespace-nowrap rounded-full px-[0.7em] py-[0.15em] font-black leading-tight",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Pretend players, the same in every tutorial. */
export const CAST = {
  ana: { name: "Ana", avatar: "🦊", color: "#f97316" },
  beto: { name: "Beto", avatar: "🐸", color: "#22c55e" },
  caio: { name: "Caio", avatar: "🐼", color: "#3b82f6" },
  duda: { name: "Duda", avatar: "🐱", color: "#ec4899" },
} as const;
export type CastId = keyof typeof CAST;

/** Face of a pretend player. `size` in cqw of the screen it is in. */
export function CastFace({
  who,
  size,
  showName = false,
  className,
}: {
  who: CastId;
  size: number;
  showName?: boolean;
  className?: string;
}) {
  const person = CAST[who];
  return (
    <div className={cn("flex flex-col items-center gap-[0.2em]", className)}>
      <div
        className="overflow-hidden rounded-full"
        style={{
          ...avatarDiscStyle(person.color),
          width: `${size}cqw`,
          height: `${size}cqw`,
          border: `${size * 0.07}cqw solid ${person.color}`,
        }}
      >
        <CharacterPortrait avatar={person.avatar} className="size-full object-cover" />
      </div>
      {showName && <span className="font-extrabold leading-none">{person.name}</span>}
    </div>
  );
}
