"use client";

import { cn } from "@party-games/ui";
import { ART, frame } from "./art";
import { CARD_RATIO, InfluenceCard, Picture } from "./look";
import { CHARACTER_WITH_ARTICLE, type NameOf } from "./text";
import type { RevealInfo } from "./types";

const FACE = "absolute inset-0 transition-transform duration-500 [backface-visibility:hidden]";

/** The suspense of a challenge: a face-down card that only turns if the claim was true. */
export function Reveal({ reveal, nameOf }: { reveal: RevealInfo; nameOf: NameOf }) {
  const { honest, character } = reveal;
  const turned = honest === true;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-[0.7em] text-center">
      <p className="relative z-10 text-balance text-[2.1em] leading-[1.1]">
        {nameOf(reveal.challengerId)} contesta {nameOf(reveal.claimantId)}: tem mesmo {CHARACTER_WITH_ARTICLE[character]}?
      </p>
      <div className={cn("relative w-[8em] [perspective:60em]", honest === null && "cv-suspense")} style={{ height: `${8 * CARD_RATIO}em` }}>
        {honest === false && <Picture src={ART.burst} className="absolute left-1/2 top-1/2 size-[15em] -translate-x-1/2 -translate-y-1/2" />}
        <div className={FACE} style={{ transform: turned ? "rotateY(180deg)" : "rotateY(0deg)" }}>
          <InfluenceCard character={null} width="8em" />
        </div>
        <div className={FACE} style={{ transform: turned ? "rotateY(360deg)" : "rotateY(180deg)" }}>
          <InfluenceCard character={character} width="8em" />
        </div>
        {honest === false && (
          <span className="cv-stamp absolute -left-[0.8em] -right-[0.8em] top-[1.1em] text-[3em] leading-[1.5]" style={frame("red", "0.4em")}>
            Blefe!
          </span>
        )}
        {honest !== null && (
          <Picture src={honest ? ART.truth : ART.bluff} className="absolute -bottom-[0.8em] -right-[4em] size-[5.5em] animate-pop-in" />
        )}
      </div>
      <p
        className={cn("relative z-10 h-[1.2em] text-[2.4em] leading-[1.2]", turned ? "text-pop-lime" : "text-rose-300")}
        role="status"
      >
        {honest === null ? "" : honest ? "Era verdade!" : `${nameOf(reveal.claimantId)} blefou`}
      </p>
    </div>
  );
}
