"use client";

import { useEffect, type CSSProperties, type ReactNode } from "react";
import { cn, playCue } from "@party-games/ui";
import { ATTACK_CSS, STYLE_HREF } from "./attack-styles";
import {
  ATTACKS,
  ATTACK_TIMING,
  PLAIN_RESULT_AT,
  isSpecialAttack,
  timingFor,
  type AttackKind,
  type SpecialAttackKind,
} from "./attacks";

export type { AttackKind } from "./attacks";
import { CardView } from "./card-view";
import type { Card } from "./types";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** x of the card centers in the stage (cards are 16rem wide on a 40rem stage), and their y. */
const LEFT_X = "20%";
const RIGHT_X = "80%";
const CARD_CY = "10.67rem";

/** Same numbers on every render (no Math.random): a stable hash in [0, 1). */
function rand(i: number, salt: number): number {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
const span = (i: number, salt: number, min: number, max: number) =>
  min + rand(i, salt) * (max - min);
const times = <T,>(n: number, fn: (i: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => fn(i));
const ms = (n: number) => `${Math.round(n)}ms`;
const rem = (n: number) => `${n.toFixed(2)}rem`;
const pct = (n: number) => `${n.toFixed(1)}%`;
/** Inline animation without the shorthand, so the delay still comes from the classes. */
const anim = (name: string, duration: string, easing: string): CSSProperties => ({
  animationName: name,
  animationDuration: duration,
  animationTimingFunction: easing,
  animationFillMode: "both",
});

/* ------------------------------------------------------------------ shapes */

function Wave() {
  return (
    <svg viewBox="0 0 110 80" className="h-full w-full" style={{ transform: "scaleX(var(--dir))" }}>
      <path
        d="M0 80 L0 52 C14 44 28 34 48 35 C72 36 88 20 80 6 C100 10 113 36 106 62 L110 80 Z"
        fill="#0ea5e9"
        stroke="#e0f2fe"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M6 80 L6 62 C22 54 38 48 56 50 C76 52 92 40 96 26 C104 40 104 58 98 80 Z"
        fill="#38bdf8"
      />
      <path
        d="M58 40 C70 38 82 28 84 16"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Snowflake() {
  return (
    <svg
      viewBox="-10 -10 20 20"
      className="h-full w-full"
      stroke="#ffffff"
      strokeWidth="1.6"
      strokeLinecap="round"
    >
      {[0, 60, 120].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <line x1="0" y1="-9" x2="0" y2="9" />
          <line x1="0" y1="-6" x2="-2.5" y2="-8" />
          <line x1="0" y1="-6" x2="2.5" y2="-8" />
          <line x1="0" y1="6" x2="-2.5" y2="8" />
          <line x1="0" y1="6" x2="2.5" y2="8" />
        </g>
      ))}
    </svg>
  );
}

function Sparkle({ color = "#ffffff" }: { color?: string }) {
  return (
    <svg viewBox="-10 -10 20 20" className="h-full w-full">
      <path d="M0 -10 L2 -2 L10 0 L2 2 L0 10 L-2 2 L-10 0 L-2 -2 Z" fill={color} />
    </svg>
  );
}

/** Frost branches growing from the top-left corner of a 100x100 box. */
function Frost() {
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" fill="none" strokeLinecap="round">
      <g stroke="#1e3a5f" strokeWidth="4" opacity=".35">
        <path d="M0 0 L70 70 M20 20 L42 6 M20 20 L6 42 M42 42 L66 30 M42 42 L30 66 M58 58 L74 52 M58 58 L52 74" />
      </g>
      <g stroke="#f0f9ff" strokeWidth="2.4">
        <path d="M0 0 L70 70 M20 20 L42 6 M20 20 L6 42 M42 42 L66 30 M42 42 L30 66 M58 58 L74 52 M58 58 L52 74" />
        <path d="M31 13 L36 2 M13 31 L2 36 M54 36 L62 24 M36 54 L24 62" strokeWidth="1.6" />
      </g>
    </svg>
  );
}

/** Crack lines from the impact point, over the whole card (100x133 = 3:4). */
function Cracks() {
  const lines = [
    "M50 55 L38 40 L33 22 L24 10",
    "M50 55 L64 44 L72 30 L84 22",
    "M50 55 L58 70 L55 88 L63 104",
    "M50 55 L36 66 L22 70 L10 84",
    "M50 55 L70 62 L86 74",
    "M38 40 L26 44",
    "M58 70 L70 80",
  ];
  return (
    <svg
      viewBox="0 0 100 133"
      className="h-full w-full"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {lines.map((d, i) => (
        <g key={d}>
          <path
            d={d}
            pathLength={1}
            stroke="#0c2a44"
            strokeWidth="3.2"
            strokeDasharray="1"
            className="ec-at-impact"
            style={{ ...anim("ec-draw", ".35s", "ease-out"), "--d": ms(i * 40) } as Vars}
          />
          <path
            d={d}
            pathLength={1}
            stroke="#ffffff"
            strokeWidth="1.4"
            strokeDasharray="1"
            className="ec-at-impact"
            style={{ ...anim("ec-draw", ".35s", "ease-out"), "--d": ms(i * 40) } as Vars}
          />
        </g>
      ))}
    </svg>
  );
}

/* ---------------------------------------------------------- effect layers */

interface Layers {
  /** Over the whole stage (things that travel between the cards). */
  travel?: ReactNode;
  /** Inside the loser card box, moving with it. */
  loser?: ReactNode;
  /** Inside the winner card box. */
  winner?: ReactNode;
  /** Behind the winner card. */
  behind?: ReactNode;
  /** Behind the loser card. */
  loserBehind?: ReactNode;
}

/** Particles flying winner -> loser (reverse: loser -> winner). */
function travelers(
  n: number,
  salt: number,
  render: (i: number) => ReactNode,
  opts: {
    size: [number, number];
    arc: [number, number];
    spread: number;
    gap: number;
    dur: string;
    spin?: string;
  },
  reverse = false,
): ReactNode {
  return times(n, (i) => {
    const size = span(i, salt, opts.size[0], opts.size[1]);
    const style: Vars = {
      width: rem(size),
      height: rem(size),
      "--arc": rem(-span(i, salt + 1, opts.arc[0], opts.arc[1])),
      "--dy": rem(span(i, salt + 2, -opts.spread, opts.spread)),
      "--d": ms(i * opts.gap),
      "--dur": opts.dur,
      ...(opts.spin ? { "--spin": opts.spin } : {}),
      ...(reverse ? { "--from": "var(--loser-x)", "--to": "var(--winner-x)" } : {}),
    };
    return (
      <div key={`t${salt}-${i}`} className="ec-travel" style={style}>
        {render(i)}
      </div>
    );
  });
}

/** Puffs that rise from the loser card (steam, smoke). */
function puffs(
  n: number,
  salt: number,
  color: string,
  top: [number, number],
  delay: number,
  opacity: number,
): ReactNode {
  return times(n, (i) => {
    const size = span(i, salt, 2.5, 4.2);
    return (
      <div
        key={`p${salt}-${i}`}
        className="ec-at-impact rounded-full"
        style={
          {
            left: pct(span(i, salt + 1, 25, 75)),
            top: pct(span(i, salt + 2, top[0], top[1])),
            width: rem(size),
            height: rem(size),
            background: color,
            filter: "blur(7px)",
            ...anim("ec-rise", "1.5s", "ease-out"),
            "--x": rem(span(i, salt + 3, -1.5, 1.5)),
            "--y": rem(-span(i, salt + 4, 6, 9)),
            "--o": opacity,
            "--d": ms(delay + i * 110),
          } as Vars
        }
      />
    );
  });
}

function sparkles(
  n: number,
  salt: number,
  delayVar: string,
  delay: number,
  color?: string,
): ReactNode {
  return times(n, (i) => {
    const size = span(i, salt, 1, 1.8);
    return (
      <div
        key={`s${salt}-${i}`}
        style={{
          left: pct(span(i, salt + 1, 12, 88)),
          top: pct(span(i, salt + 2, 10, 85)),
          width: rem(size),
          height: rem(size),
          ...anim("ec-twinkle", ".9s", "ease-in-out"),
          animationDelay: `calc(var(${delayVar}) + ${ms(delay + i * 140)})`,
        }}
      >
        <Sparkle color={color} />
      </div>
    );
  });
}

function waterBeatsFire(): Layers {
  return {
    travel: (
      <>
        <div className="ec-wave" style={{ width: "14rem", height: "10rem" }}>
          <Wave />
        </div>
        {travelers(
          6,
          11,
          () => (
            <div className="h-full w-full rounded-full bg-sky-200 ring-2 ring-white" />
          ),
          { size: [0.5, 0.8], arc: [3, 5], spread: 2.5, gap: 70, dur: ".85s" },
        )}
      </>
    ),
    loser: (
      <>
        <div
          className="ec-at-impact inset-0 rounded-[8%] bg-sky-400"
          style={{ ...anim("ec-flash", ".9s", "ease-out"), "--d": "-100ms" } as Vars}
        />
        {times(16, (i) => {
          const angle = (i / 16) * Math.PI * 2;
          const dist = span(i, 21, 5, 9);
          return (
            <div
              key={`d${i}`}
              className="ec-at-impact rounded-full bg-sky-200 ring-2 ring-sky-500"
              style={
                {
                  left: "50%",
                  top: "45%",
                  width: rem(span(i, 22, 0.9, 1.4)),
                  height: rem(span(i, 23, 1.1, 1.7)),
                  ...anim("ec-burst", ".9s", "ease-out"),
                  "--x": rem(Math.cos(angle) * dist),
                  "--y": rem(Math.sin(angle) * dist * 0.8 - 2),
                  "--d": ms(i * 15),
                } as Vars
              }
            />
          );
        })}
        {puffs(7, 31, "#f1f5f9", [20, 45], 200, 0.85)}
      </>
    ),
  };
}

function fireBeatsIce(): Layers {
  const colors = ["#f97316", "#fde047", "#fb923c", "#ef4444"];
  return {
    loserBehind: (
      <div
        className="ec-at-impact rounded-[10%]"
        style={{
          position: "absolute",
          inset: "-5%",
          background: "#f97316",
          filter: "blur(1.2rem)",
          ...anim("ec-pulse-glow", "1.6s", "ease-out"),
        }}
      />
    ),
    travel: travelers(
      18,
      41,
      (i) => (
        <div
          className="h-full w-full rounded-full"
          style={{
            background: colors[i % colors.length],
            boxShadow: `0 0 .7rem ${colors[i % colors.length]}`,
          }}
        />
      ),
      { size: [0.7, 1.3], arc: [2, 5.5], spread: 2.5, gap: 45, dur: ".8s" },
    ),
    loser: (
      <>
        <div
          className="ec-at-impact inset-0 rounded-[8%]"
          style={{ background: "#fdba74", ...anim("ec-flash", "1s", "ease-out") }}
        />
        {times(9, (i) => (
          <div
            key={`drip${i}`}
            className="ec-at-impact"
            style={
              {
                left: pct(span(i, 51, 12, 85)),
                top: pct(span(i, 53, 82, 92)),
                width: "0.95rem",
                height: "1.35rem",
                borderRadius: "50% 50% 50% 50% / 35% 35% 65% 65%",
                background: "#7dd3fc",
                boxShadow: "0 0 0 2px #e0f2fe",
                ...anim("ec-fall", "1s", "ease-in"),
                "--x": "0rem",
                "--y": rem(span(i, 52, 3, 4.5)),
                "--d": ms(200 + i * 110),
              } as Vars
            }
          />
        ))}
        <div
          className="ec-at-impact rounded-full"
          style={
            {
              left: "8%",
              right: "8%",
              top: "97%",
              height: "1.1rem",
              background: "#7dd3fc",
              opacity: 0.75,
              ...anim("ec-grow", ".9s", "ease-out"),
              "--d": "450ms",
            } as Vars
          }
        />
      </>
    ),
  };
}

/** Frost clusters, a little inside the frame so the branches don't stick out of the card. */
const CORNERS = [
  { left: "6%", top: "5%", flip: "none", origin: "0 0" },
  { right: "6%", top: "5%", flip: "scaleX(-1)", origin: "0 0" },
  { left: "6%", bottom: "5%", flip: "scaleY(-1)", origin: "0 0" },
  { right: "6%", bottom: "5%", flip: "scale(-1, -1)", origin: "0 0" },
] as const;

function iceBeatsWater(): Layers {
  return {
    travel: travelers(14, 61, () => <Snowflake />, {
      size: [1.4, 2.4],
      arc: [1, 3.5],
      spread: 3,
      gap: 60,
      dur: "1.1s",
      spin: "200deg",
    }),
    loser: (
      <>
        <div
          className="ec-at-impact inset-[2%] rounded-[8%] bg-sky-100"
          style={{ ...anim("ec-tint", ".9s", "ease-out"), "--o": 0.4 } as Vars}
        />
        {CORNERS.map(({ flip, origin, ...pos }, i) => (
          <div key={`f${i}`} style={{ ...pos, width: "42%", height: "34%", transform: flip }}>
            <div
              className="ec-at-impact h-full w-full"
              style={
                {
                  transformOrigin: origin,
                  ...anim("ec-grow", ".8s", "ease-out"),
                  "--d": ms(i * 120),
                } as Vars
              }
            >
              <Frost />
            </div>
          </div>
        ))}
        {sparkles(6, 71, "--t-impact", 700)}
      </>
    ),
  };
}

function fireBeatsFire(): Layers {
  const colors = ["#f97316", "#fbbf24", "#ef4444"];
  return {
    behind: (
      <div
        className="rounded-[10%]"
        style={{
          position: "absolute",
          inset: "-6%",
          background: "#f97316",
          filter: "blur(1.4rem)",
          ...anim("ec-pulse-glow", "1.6s", "ease-out"),
          animationDelay: "calc(var(--t-impact) - 200ms)",
        }}
      />
    ),
    travel: travelers(
      16,
      81,
      (i) => (
        <div
          className="h-full w-full"
          style={{
            borderRadius: "50% 50% 50% 50% / 65% 65% 35% 35%",
            background: colors[i % colors.length],
            boxShadow: `0 0 .6rem ${colors[i % colors.length]}`,
          }}
        />
      ),
      { size: [0.9, 1.6], arc: [3, 6], spread: 2.5, gap: 50, dur: ".9s" },
      true,
    ),
    loser: puffs(5, 91, "#6b7280", [15, 40], 300, 0.6),
  };
}

function waterBeatsWater(): Layers {
  return {
    travel: (
      <>
        {travelers(
          22,
          95,
          (i) => (
            <div
              className={cn("h-full w-full rounded-full", i % 3 === 0 ? "bg-white" : "bg-sky-300")}
              style={{ boxShadow: "0 0 0 2px #0ea5e9" }}
            />
          ),
          { size: [0.5, 1.1], arc: [-1.5, 1.5], spread: 1.8, gap: 30, dur: ".75s" },
        )}
        {times(3, (i) => (
          <div
            key={`r${i}`}
            className="ec-at-effect rounded-full border-[6px] border-sky-200"
            style={
              {
                left: "var(--winner-x)",
                top: "var(--cy)",
                width: "9rem",
                height: "9rem",
                ...anim("ec-ripple", "1.4s", "ease-out"),
                "--d": ms(i * 280),
              } as Vars
            }
          />
        ))}
        {times(2, (i) => (
          <div
            key={`r2${i}`}
            className="ec-at-impact rounded-full border-4 border-sky-200"
            style={
              {
                left: "var(--loser-x)",
                top: "var(--cy)",
                width: "7rem",
                height: "7rem",
                ...anim("ec-ripple", "1.2s", "ease-out"),
                "--d": ms(i * 250),
              } as Vars
            }
          />
        ))}
      </>
    ),
    loser: times(10, (i) => {
      const size = span(i, 101, 0.5, 1.2);
      return (
        <div
          key={`b${i}`}
          className="ec-at-impact rounded-full border-2 border-white/85"
          style={
            {
              left: pct(span(i, 102, 15, 85)),
              top: pct(span(i, 103, 55, 90)),
              width: rem(size),
              height: rem(size),
              ...anim("ec-rise", "1.3s", "ease-out"),
              "--x": rem(span(i, 104, -1, 1)),
              "--y": rem(-span(i, 105, 6, 9)),
              "--s0": 0.5,
              "--s1": 1,
              "--o": 0.9,
              "--d": ms(i * 90),
            } as Vars
          }
        />
      );
    }),
  };
}

function iceBeatsIce(): Layers {
  return {
    winner: sparkles(5, 111, "--t-ready", 0, "#e0f2fe"),
    travel: (
      <div
        className="ec-travel"
        style={
          {
            width: "4.2rem",
            height: "1.6rem",
            "--arc": "0rem",
            "--d": "100ms",
            "--dur": ".7s",
            filter: "drop-shadow(0 0 2px #0c4a6e) drop-shadow(0 0 .5rem #ffffff)",
          } as Vars
        }
      >
        <div
          className="h-full w-full bg-cyan-200"
          style={{ clipPath: "polygon(0 50%, 60% 0, 100% 50%, 60% 100%)", scale: "var(--dir) 1" }}
        />
      </div>
    ),
    loser: (
      <>
        <div className="inset-0">
          <Cracks />
        </div>
        <div className="inset-0" style={{ filter: "drop-shadow(0 0 1.5px #0c4a6e)" }}>
          {times(10, (i) => {
            const size = span(i, 121, 1.2, 2.4);
            const a = Math.round(span(i, 122, 0, 40));
            const b = Math.round(span(i, 123, 60, 100));
            return (
              <div
                key={`sh${i}`}
                className="ec-at-impact absolute"
                style={
                  {
                    left: pct(span(i, 124, 30, 65)),
                    top: pct(span(i, 125, 35, 60)),
                    width: rem(size),
                    height: rem(size * 1.3),
                    clipPath: `polygon(${a}% 0, 100% ${b}%, 0 100%)`,
                    background: i % 2 ? "#a5f3fc" : "#e0f2fe",
                    ...anim("ec-fall", "1.2s", "ease-in"),
                    "--x": rem(span(i, 126, -3, 3)),
                    "--y": rem(span(i, 127, 6, 9)),
                    "--r": `${Math.round(span(i, 128, -220, 220))}deg`,
                    "--d": ms(500 + i * 60),
                  } as Vars
                }
              />
            );
          })}
        </div>
      </>
    ),
  };
}

/* ------------------------------------------------- special attacks (10+) */

/** Spinning rays and a growing glow behind the winner while it charges. */
function charge(color: string): ReactNode {
  return (
    <>
      <div className="ec-rays">
        <svg viewBox="-50 -50 100 100" className="h-full w-full">
          {times(12, (i) => (
            <path
              key={i}
              d="M0 0 L-5 -50 L5 -50 Z"
              fill={color}
              opacity={i % 2 ? 0.45 : 0.85}
              transform={`rotate(${i * 30})`}
            />
          ))}
        </svg>
      </div>
      <div
        className="rounded-[12%]"
        style={{
          position: "absolute",
          inset: "-8%",
          background: color,
          filter: "blur(1.8rem)",
          ...anim("ec-charge-glow", "2.6s", "ease-out"),
          animationDelay: "var(--t-ready)",
        }}
      />
    </>
  );
}

/** Particles rising around the winner card while it charges (flames, bubbles). */
function chargeRisers(n: number, salt: number, render: (i: number) => ReactNode): ReactNode {
  return times(n, (i) => {
    const size = span(i, salt, 0.8, 1.6);
    return (
      <div
        key={`cr${salt}-${i}`}
        style={
          {
            left: pct(span(i, salt + 1, 5, 95)),
            top: pct(span(i, salt + 2, 70, 100)),
            width: rem(size),
            height: rem(size),
            ...anim("ec-rise", "1s", "ease-out"),
            animationDelay: `calc(var(--t-ready) + ${ms(200 + span(i, salt + 3, 0, 900))})`,
            "--x": rem(span(i, salt + 4, -1, 1)),
            "--y": rem(-span(i, salt + 5, 6, 11)),
            "--s0": 1,
            "--s1": 0.4,
            "--o": 1,
          } as Vars
        }
      >
        {render(i)}
      </div>
    );
  });
}

function Flame({ color }: { color: string }) {
  return (
    <div
      className="h-full w-full"
      style={{
        borderRadius: "50% 50% 50% 50% / 65% 65% 35% 35%",
        background: color,
        boxShadow: `0 0 .6rem ${color}`,
      }}
    />
  );
}

function fireSpecial(): Layers {
  const colors = ["#f97316", "#fbbf24", "#ef4444", "#fde047"];
  return {
    behind: charge("#f97316"),
    winner: chargeRisers(14, 201, (i) => <Flame color={colors[i % colors.length] ?? "#f97316"} />),
    loserBehind: (
      <div
        className="ec-at-impact rounded-[10%]"
        style={{
          position: "absolute",
          inset: "-14%",
          background: "#f97316",
          filter: "blur(2rem)",
          ...anim("ec-pulse-glow", "1.8s", "ease-out"),
        }}
      />
    ),
    travel: (
      <>
        {travelers(
          16,
          211,
          (i) => (
            <Flame color={colors[i % colors.length] ?? "#f97316"} />
          ),
          { size: [0.8, 1.6], arc: [2, 5], spread: 1.6, gap: 22, dur: ".85s" },
        )}
        <div
          className="ec-travel"
          style={
            {
              width: "7rem",
              height: "7rem",
              "--arc": "3rem",
              "--d": "0ms",
              "--dur": ".9s",
            } as Vars
          }
        >
          <div className="relative h-full w-full">
            <div
              className="absolute inset-0 rounded-full bg-red-500"
              style={{ filter: "blur(.6rem)" }}
            />
            <div className="absolute inset-[14%] rounded-full bg-orange-500" />
            <div className="absolute inset-[30%] rounded-full bg-yellow-300" />
            <div className="absolute inset-[42%] rounded-full bg-white" />
          </div>
        </div>
        {times(7, (i) => {
          const x = span(i, 221, -9, 9);
          const angle = (Math.atan2(0.85 * x, 24.7) * 180) / Math.PI;
          return (
            <div
              key={`m${i}`}
              className="ec-meteor"
              style={
                {
                  width: rem(span(i, 222, 1.4, 2.2)),
                  height: rem(span(i, 223, 3.4, 4.8)),
                  "--x": rem(x),
                  "--r": `${angle.toFixed(1)}deg`,
                  "--dy": rem(span(i, 224, -4, 4)),
                  "--d": ms(250 + i * 110),
                  "--dur": ".5s",
                  filter: "drop-shadow(0 0 .5rem #fbbf24)",
                } as Vars
              }
            >
              <div
                className="h-full w-full"
                style={{
                  borderRadius: "50% 50% 50% 50% / 30% 30% 70% 70%",
                  background: i % 2 ? "#f97316" : "#ef4444",
                  boxShadow: "inset 0 -.6rem 0 #fde047",
                }}
              />
            </div>
          );
        })}
        {[
          { size: 22, border: "#fde047", d: 0 },
          { size: 30, border: "#f97316", d: 100 },
          { size: 38, border: "#ef4444", d: 220 },
        ].map((ring) => (
          <div
            key={`ring${ring.d}`}
            className="ec-at-impact rounded-full"
            style={
              {
                left: "var(--loser-x)",
                top: "var(--cy)",
                width: rem(ring.size),
                height: rem(ring.size),
                border: `1.6rem solid ${ring.border}`,
                ...anim("ec-boom", ".8s", "ease-out"),
                "--d": ms(ring.d),
              } as Vars
            }
          />
        ))}
        <div
          className="ec-at-impact rounded-full bg-yellow-200"
          style={
            {
              left: "var(--loser-x)",
              top: "var(--cy)",
              width: "22rem",
              height: "22rem",
              filter: "blur(1rem)",
              ...anim("ec-boom", ".7s", "ease-out"),
            } as Vars
          }
        />
        {times(26, (i) => {
          const a = (i / 26) * Math.PI * 2 + span(i, 231, -0.15, 0.15);
          const dist = span(i, 232, 10, 17);
          return (
            <div
              key={`e${i}`}
              className="ec-at-impact"
              style={
                {
                  left: "var(--loser-x)",
                  top: "var(--cy)",
                  width: rem(span(i, 233, 1.3, 2.3)),
                  height: rem(span(i, 233, 1.3, 2.3)),
                  ...anim("ec-burst", "1.1s", "ease-out"),
                  "--x": rem(Math.cos(a) * dist),
                  "--y": rem(Math.sin(a) * dist * 0.8 - 2),
                  "--d": ms(i * 8),
                } as Vars
              }
            >
              <Flame color={colors[i % colors.length] ?? "#f97316"} />
            </div>
          );
        })}
      </>
    ),
    loser: <>{puffs(8, 241, "#3f3f46", [10, 45], 350, 0.75)}</>,
  };
}

function BigWave() {
  return (
    <svg
      viewBox="0 0 140 120"
      className="h-full w-full"
      style={{ transform: "scaleX(var(--dir))" }}
    >
      <path
        d="M0 110 L0 70 C20 60 40 40 62 40 C88 40 104 18 96 4 C122 8 142 40 132 78 L140 110 Z"
        fill="#0369a1"
      />
      <path
        d="M0 70 C20 60 40 40 62 40 C88 40 104 18 96 4 C122 8 142 40 132 78 L140 110"
        fill="none"
        stroke="#e0f2fe"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M6 110 L6 80 C28 70 50 58 72 60 C96 62 114 46 118 28 C130 50 128 82 122 110 Z"
        fill="#0ea5e9"
      />
      <path d="M12 110 L12 92 C36 84 60 76 84 80 C100 82 112 74 116 64 L118 110 Z" fill="#38bdf8" />
      <path
        d="M66 52 C86 50 100 40 106 26"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {[
        [96, 4, 5],
        [105, 7, 4.5],
        [113, 13, 4],
        [120, 21, 3.5],
        [88, 8, 3.5],
      ].map(([x, y, r]) => (
        <circle key={`${x}`} cx={x} cy={y} r={r} fill="#ffffff" />
      ))}
      {/* Foam along the base, so the wave has no straight bottom edge. */}
      {times(13, (i) => (
        <circle
          key={`foam${i}`}
          cx={i * 11.5}
          cy={104 + (i % 2) * 3}
          r={7 + (i % 3) * 1.5}
          fill={i % 3 === 1 ? "#e0f2fe" : "#ffffff"}
        />
      ))}
    </svg>
  );
}

function waterSpecial(): Layers {
  return {
    behind: charge("#38bdf8"),
    winner: chargeRisers(14, 301, () => (
      <div className="h-full w-full rounded-full border-2 border-white bg-sky-300/70" />
    )),
    travel: (
      <>
        <div className="ec-tsunami" style={{ width: "34rem", height: "29rem" }}>
          <BigWave />
        </div>
        {times(3, (i) => (
          <div
            key={`r${i}`}
            className="ec-at-impact rounded-full border-[8px] border-sky-100"
            style={
              {
                left: "var(--loser-x)",
                top: "var(--cy)",
                width: "11rem",
                height: "11rem",
                ...anim("ec-ripple", "1.3s", "ease-out"),
                "--d": ms(i * 220),
              } as Vars
            }
          />
        ))}
      </>
    ),
    loser: (
      <>
        <div
          className="ec-at-impact inset-0 rounded-[8%] bg-sky-400"
          style={{ ...anim("ec-flash", "1.2s", "ease-out"), "--d": "-100ms" } as Vars}
        />
        {times(26, (i) => {
          const a = -Math.PI / 2 + span(i, 311, -1.3, 1.3);
          const dist = span(i, 312, 7, 13);
          return (
            <div
              key={`d${i}`}
              className="ec-at-impact rounded-full bg-sky-200 ring-2 ring-sky-500"
              style={
                {
                  left: "50%",
                  top: "40%",
                  width: rem(span(i, 313, 0.9, 1.6)),
                  height: rem(span(i, 314, 1.1, 1.9)),
                  ...anim("ec-burst", "1.1s", "ease-out"),
                  "--x": rem(Math.cos(a) * dist),
                  "--y": rem(Math.sin(a) * dist),
                  "--d": ms(i * 10),
                } as Vars
              }
            />
          );
        })}
        {times(12, (i) => {
          const size = span(i, 321, 0.6, 1.4);
          return (
            <div
              key={`b${i}`}
              className="ec-at-impact rounded-full border-2 border-white/85"
              style={
                {
                  left: pct(span(i, 322, 10, 90)),
                  top: pct(span(i, 323, 50, 95)),
                  width: rem(size),
                  height: rem(size),
                  ...anim("ec-rise", "1.4s", "ease-out"),
                  "--x": rem(span(i, 324, -1, 1)),
                  "--y": rem(-span(i, 325, 7, 11)),
                  "--s0": 0.5,
                  "--s1": 1,
                  "--o": 0.9,
                  "--d": ms(300 + i * 80),
                } as Vars
              }
            />
          );
        })}
      </>
    ),
  };
}

/** A row of ice spikes, base at the bottom of a 200x100 box. */
function Spikes() {
  const spikes = [
    [10, 40, 14],
    [30, 70, 18],
    [55, 100, 22],
    [80, 60, 16],
    [100, 92, 20],
    [122, 55, 15],
    [145, 96, 22],
    [170, 66, 17],
    [190, 38, 13],
  ] as const;
  return (
    <svg viewBox="0 0 200 100" className="h-full w-full" preserveAspectRatio="none">
      {spikes.map(([x, h, w], i) => (
        <g key={x}>
          <path
            d={`M${x - w / 2} 100 L${x + (i % 2 ? 3 : -3)} ${100 - h} L${x + w / 2} 100 Z`}
            fill={i % 2 ? "#a5f3fc" : "#cffafe"}
            stroke="#0c4a6e"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d={`M${x + (i % 2 ? 3 : -3)} ${100 - h} L${x} 100`}
            stroke="#ffffff"
            strokeWidth="1.2"
            opacity=".8"
          />
        </g>
      ))}
    </svg>
  );
}

function iceSpecial(): Layers {
  return {
    behind: charge("#a5f3fc"),
    winner: sparkles(9, 401, "--t-ready", 200, "#e0f2fe"),
    travel: (
      <>
        {times(30, (i) => (
          <div
            key={`st${i}`}
            className="ec-streak rounded-full bg-white"
            style={
              {
                width: rem(span(i, 411, 4, 9)),
                height: rem(span(i, 412, 0.18, 0.36)),
                "--dy": rem(span(i, 413, -10, 10)),
                "--d": ms(i * 22),
                "--dur": ms(span(i, 414, 420, 620)),
                boxShadow: "0 0 .4rem #e0f2fe",
              } as Vars
            }
          />
        ))}
        {travelers(
          12,
          421,
          () => (
            <Snowflake />
          ),
          {
            size: [1.6, 2.8],
            arc: [-2, 2],
            spread: 7,
            gap: 50,
            dur: ".8s",
            spin: "300deg",
          },
        )}
      </>
    ),
    loser: (
      <>
        <div
          className="ec-at-impact rounded-[7%]"
          style={
            {
              inset: "-5% -6%",
              background: "rgb(165 243 252 / .5)",
              border: "0.3rem solid #f0f9ff",
              boxShadow: "0 0 0 .2rem #0e7490, 0 0 2rem #a5f3fc",
              overflow: "hidden",
              ...anim("ec-encase", ".6s", "ease-out"),
              "--d": "150ms",
            } as Vars
          }
        >
          <div
            className="absolute bg-white/70"
            style={{ left: "12%", top: "-10%", width: "9%", height: "130%", rotate: "28deg" }}
          />
          <div
            className="absolute bg-white/45"
            style={{ left: "30%", top: "-10%", width: "4%", height: "130%", rotate: "28deg" }}
          />
        </div>
        {CORNERS.map(({ flip, origin, ...pos }, i) => (
          <div key={`f${i}`} style={{ ...pos, width: "42%", height: "34%", transform: flip }}>
            <div
              className="ec-at-impact h-full w-full"
              style={
                {
                  transformOrigin: origin,
                  ...anim("ec-grow", ".6s", "ease-out"),
                  "--d": ms(300 + i * 80),
                } as Vars
              }
            >
              <Frost />
            </div>
          </div>
        ))}
        <div style={{ left: "-22%", right: "-22%", bottom: "-6%", height: "42%" }}>
          <div
            className="ec-at-impact h-full w-full"
            style={{ transformOrigin: "50% 100%", ...anim("ec-spike", ".45s", "ease-out") }}
          >
            <Spikes />
          </div>
        </div>
        {sparkles(8, 431, "--t-impact", 700)}
      </>
    ),
  };
}

const LAYERS: Record<AttackKind, () => Layers> = {
  "water-fire": waterBeatsFire,
  "fire-ice": fireBeatsIce,
  "ice-water": iceBeatsWater,
  "fire-fire": fireBeatsFire,
  "water-water": waterBeatsWater,
  "ice-ice": iceBeatsIce,
  "fire-special": fireSpecial,
  "water-special": waterSpecial,
  "ice-special": iceSpecial,
};

/** Color of the move name of each special attack. */
const TITLE_COLOR: Record<SpecialAttackKind, string> = {
  "fire-special": "#fbbf24",
  "water-special": "#7dd3fc",
  "ice-special": "#e0f2fe",
};

/* ------------------------------------------------------------------- stage */

export interface StagePlay {
  card: Card;
  /** Shown under the card (player name...). */
  label?: ReactNode;
}

export interface AttackStageProps {
  /** Exactly two plays, rendered left then right. */
  plays: readonly [StagePlay, StagePlay];
  /** Index of the winner in `plays`; null on a draw. */
  winnerIndex: 0 | 1 | null;
  /** Attack to play (calm or special); null shows the plain reveal. */
  kind: AttackKind | null;
  /** Shown under the cards when the result comes in. */
  footer?: ReactNode;
  /** Plays the impact and result sounds (default true). */
  sound?: boolean;
}

/**
 * The reveal of a round on the TV: both cards enter and, when there is an attack,
 * the winner's element hits the loser card. Remount it (React key) to replay.
 */
export function AttackStage({ plays, winnerIndex, kind, footer, sound = true }: AttackStageProps) {
  const timing = kind ? timingFor(kind) : ATTACK_TIMING;
  const special = kind !== null && isSpecialAttack(kind);
  const resultAt = kind ? timing.resultAt : PLAIN_RESULT_AT;

  useEffect(() => {
    if (!sound) return;
    const timers = [
      window.setTimeout(() => playCue(winnerIndex === null ? "tap" : "match"), resultAt),
    ];
    if (kind) {
      timers.push(window.setTimeout(() => playCue(ATTACKS[kind].impactCue), timing.impactAt));
    }
    if (special) timers.push(window.setTimeout(() => playCue("charge"), timing.readyAt));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [kind, special, winnerIndex, resultAt, timing, sound]);

  const layers = kind ? LAYERS[kind]() : {};
  const loserIndex = winnerIndex === null ? null : winnerIndex === 0 ? 1 : 0;
  const winnerX = winnerIndex === 1 ? RIGHT_X : LEFT_X;
  const loserX = winnerIndex === 1 ? LEFT_X : RIGHT_X;
  const vars: Vars = {
    "--t-ready": ms(kind ? timing.readyAt : PLAIN_RESULT_AT),
    "--t-effect": ms(timing.effectAt),
    "--t-impact": ms(timing.impactAt),
    "--t-result": ms(resultAt),
    "--winner-x": winnerX,
    "--loser-x": loserX,
    "--from": winnerX,
    "--to": loserX,
    "--cy": CARD_CY,
    "--dir": winnerIndex === 1 ? -1 : 1,
  };

  return (
    <div
      className={cn("ec-stage flex flex-col items-center gap-[1.75rem]", special && "ec-special")}
      style={vars}
    >
      <style href={STYLE_HREF} precedence="default">
        {ATTACK_CSS}
      </style>
      {special && <div className="ec-backdrop" />}
      <div className="relative w-[40rem]">
        <div className={cn("flex items-start justify-between", special && "ec-shake")}>
          {plays.map((play, i) => {
            const isWinner = i === winnerIndex;
            const isLoser = i === loserIndex;
            return (
              <div
                key={i}
                className="ec-enter flex w-[16rem] flex-col items-center gap-4"
                style={{ "--d": ms(i * 120) } as Vars}
              >
                <div
                  className={cn(
                    isWinner && (special ? "ec-winner-special" : "ec-winner"),
                    isLoser && (kind ? `ec-lose-${kind}` : "ec-loser-plain"),
                  )}
                >
                  <div className="relative">
                    {isWinner && layers.behind}
                    {isLoser && layers.loserBehind}
                    <CardView card={play.card} size="xl" />
                    {isLoser && layers.loser && <div className="ec-over">{layers.loser}</div>}
                    {isWinner && layers.winner && <div className="ec-over">{layers.winner}</div>}
                  </div>
                </div>
                {play.label}
              </div>
            );
          })}
        </div>
        {(layers.travel || special) && (
          <div className="ec-fx">
            {layers.travel}
            {special && (
              <div className="ec-title" style={{ color: TITLE_COLOR[kind] }}>
                {ATTACKS[kind].title}
              </div>
            )}
          </div>
        )}
      </div>
      {footer && (
        <div className="ec-result flex flex-col items-center gap-2 text-center">{footer}</div>
      )}
    </div>
  );
}
