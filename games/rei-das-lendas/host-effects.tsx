"use client";
/** Short effects over a miniature (`efeitos/`). They play once, when mounted, and fade out. */
import { cn } from "@party-games/ui";
import { ART, EFFECT_URL, type EffectId } from "./art";
import type { Resolution } from "./types";

type Hit = Resolution["hits"][number];

export const EFFECTS_CSS = `
@keyframes rdl-burst { 0% { opacity: 0; transform: scale(.3); } 25% { opacity: 1; transform: scale(1.08); } 75% { opacity: 1; transform: scale(1); } 100% { opacity: 0; transform: scale(1.15); } }
@keyframes rdl-rise { 0% { opacity: 0; transform: translateY(30%); } 25% { opacity: 1; } 75% { opacity: 1; } 100% { opacity: 0; transform: translateY(-25%); } }
@keyframes rdl-strike { 0% { opacity: 0; transform: translateY(-40%); } 12%, 60% { opacity: 1; transform: none; } 30% { opacity: .4; } 100% { opacity: 0; } }
@keyframes rdl-spin { to { transform: rotate(360deg); } }
.rdl-burst { animation: rdl-burst 2.2s ease-out both; }
.rdl-rise { animation: rdl-rise 2.2s ease-out both; }
.rdl-strike { animation: rdl-strike 1.4s ease-out both; }
.rdl-land { animation: rdl-burst .8s ease-out .75s both; }
.rdl-rays { animation: rdl-spin 40s linear infinite; }
@media (prefers-reduced-motion: reduce) { .rdl-rays { animation: none; } }
`;

export function Effect({ id, className }: { id: EffectId; className: string }) {
  return (
    <img
      src={EFFECT_URL[id]}
      alt=""
      draggable={false}
      className={cn("pointer-events-none absolute max-w-none", className)}
    />
  );
}

/** What the roller got: drawn behind its miniature (fame, energy) or rising over it (hearts). */
export function GainBehind({ resolution }: { resolution: Resolution }) {
  return (
    <>
      {resolution.fame > 0 && (
        <Effect id="fame" className="rdl-burst -left-[15%] -top-[10%] w-[130%]" />
      )}
      {resolution.energy > 0 && (
        <Effect id="energy" className="rdl-burst -left-[8%] top-[2%] w-[116%]" />
      )}
    </>
  );
}

export function GainOver({ resolution }: { resolution: Resolution }) {
  return resolution.healed > 0 ? (
    <Effect id="heal" className="rdl-rise -right-[5%] top-[5%] w-[50%]" />
  ) : null;
}

/** A blow: claws and the damage inside the burst, the shield if blocked, lightning if knocked out. */
export function HitEffect({ hit }: { hit: Hit }) {
  if (hit.blocked) return <Effect id="shield" className="rdl-burst left-[15%] top-[20%] w-[75%]" />;
  return (
    <>
      <Effect id="claws" className="rdl-burst left-[18%] top-[18%] w-[64%]" />
      {hit.eliminated && <Effect id="bolt" className="rdl-strike -top-[25%] left-[10%] w-[80%]" />}
      <span
        className="animate-pop-in absolute -right-[4cqw] -top-[1.5cqw] grid size-[9cqw] place-items-center bg-contain bg-center bg-no-repeat text-[2.8cqw] font-black text-rose-700"
        style={{ backgroundImage: `url(${EFFECT_URL.impact})` }}
      >
        -{hit.amount}
      </span>
    </>
  );
}

/** Dust when the miniature arrives at a plinth. Mount it with the spot as `key`. */
export function Landing() {
  return <Effect id="dust" className="rdl-land -bottom-[14%] -left-[10%] w-[120%]" />;
}

/** Storm over whoever is choosing to leave or stay. */
export function Deciding() {
  return <Effect id="storm" className="animate-pop-in -right-[22%] -top-[2%] w-[62%]" />;
}

/** Winged hourglass used by the waiting banners. */
export function Hourglass({ className }: { className?: string }) {
  return (
    <img
      src={ART.hourglass}
      alt=""
      draggable={false}
      className={cn("inline-block w-auto shrink-0", className)}
    />
  );
}
