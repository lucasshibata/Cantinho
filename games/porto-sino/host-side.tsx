"use client";

import { cn } from "@party-games/ui";
import { ART, frame, portraitArt, poseFor } from "./art";
import { CharacterTag, Mascot, Picture } from "./look";
import { CHARACTER_GUIDE, describeEvent, type NameOf } from "./text";
import { CHARACTERS, type HostView } from "./types";

const HISTORY_SIZE = 5;

/** Wooden sign over a panel. */
function Sign({ children }: { children: string }) {
  return (
    <h2 className="px-[0.8em] py-[0.35em] text-center text-[1.6em] leading-tight text-[#fff6e0]" style={frame("wood", "0.8em")}>
      {children}
    </h2>
  );
}

/** Latest plays (newest on top) and the deck. */
export function History({ view, nameOf }: { view: HostView; nameOf: NameOf }) {
  const lines = view.log
    .flatMap(({ seq, event }) => {
      const text = describeEvent(event, nameOf);
      return text ? [{ seq, text }] : [];
    })
    .slice(-HISTORY_SIZE)
    .reverse();
  return (
    <div className="flex h-full flex-col gap-[0.5em] py-[0.5em]">
      <Sign>Últimas jogadas</Sign>
      <section className="min-h-0 flex-1 overflow-hidden p-[1em]" style={frame("panel", "1.3em")}>
        <ol className="flex flex-col gap-[0.6em]">
          {lines.map((line, i) => (
            <li
              key={line.seq}
              className={cn(
                "line-clamp-3 rounded-[0.5em] px-[0.5em] py-[0.2em] leading-[1.15]",
                i === 0 ? "animate-pop-in bg-pop-yellow text-[1.6em] text-ink" : "text-[1.5em] text-white/80",
              )}
            >
              {line.text}
            </li>
          ))}
        </ol>
      </section>
      <div className="flex items-end justify-between">
        <Mascot pose={poseFor(view)} className="h-[9.5em] w-[10.5em]" />
        <div className="flex w-[8.5em] flex-col items-center px-[0.6em] py-[0.7em]" style={frame("plate", "1.1em")}>
          <Picture src={ART.deck} className="h-[4.2em]" />
          <p className="whitespace-nowrap text-center text-[1.3em] leading-tight">
            <span className="text-[1.5em] tabular-nums">{view.deckCount}</span> cartas
          </p>
        </div>
      </div>
    </div>
  );
}

export function Guide() {
  return (
    <section className="flex h-full flex-col justify-center gap-[0.4em] py-[0.2em]">
      <Sign>Personagens</Sign>
      {CHARACTERS.map((character) => {
        const { action, blocks } = CHARACTER_GUIDE[character];
        return (
          <div key={character} className="relative flex flex-1 flex-col justify-center px-[1em]" style={frame("panel", "1.3em")}>
            <Picture src={portraitArt(character)} className="absolute bottom-[0.35em] right-[0.5em] w-[5.3em]" />
            <div className="text-[1.5em] leading-none">
              <CharacterTag character={character} />
            </div>
            {action && <p className="mt-[0.15em] w-[8.9em] text-[1.45em] leading-[1.1]">{action}</p>}
            {blocks && <p className="w-[8.9em] text-[1.45em] leading-[1.1] text-pop-yellow">{blocks}</p>}
          </div>
        );
      })}
    </section>
  );
}
