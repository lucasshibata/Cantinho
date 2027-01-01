"use client";

import { cn } from "@party-games/ui";
import { CharacterTag, InfluenceCard } from "./look";
import { CHARACTER_GUIDE, describeEvent, type NameOf } from "./text";
import { CHARACTERS, type HostView } from "./types";

const HISTORY_SIZE = 6;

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
    <div className="flex h-full flex-col gap-[1em] py-[0.5em]">
      <section className="min-h-0 flex-1 overflow-hidden rounded-[1.2em] bg-ink-2/90 p-[0.8em]">
        <h2 className="text-[1.6em] leading-tight text-pop-cyan">Últimas jogadas</h2>
        <ol className="mt-[0.6em] flex flex-col gap-[0.6em]">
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
      <div className="flex items-center justify-center gap-[1em] rounded-[1.2em] bg-ink-2/90 p-[0.8em]">
        <InfluenceCard character={null} width="3.6em" />
        <p className="leading-tight">
          <span className="block text-[2.4em] tabular-nums">{view.deckCount}</span>
          <span className="text-[1.3em]">no baralho</span>
        </p>
      </div>
    </div>
  );
}

export function Guide() {
  return (
    <section className="flex h-full flex-col justify-center gap-[0.7em] py-[0.5em]">
      <h2 className="text-center text-[1.6em] leading-tight text-pop-cyan">Personagens</h2>
      {CHARACTERS.map((character) => {
        const { action, blocks } = CHARACTER_GUIDE[character];
        return (
          <div key={character} className="rounded-[1.2em] bg-ink-2/90 px-[0.8em] py-[0.6em]">
            <div className="text-[1.75em]">
              <CharacterTag character={character} />
            </div>
            {action && <p className="mt-[0.2em] text-[1.55em] leading-[1.15]">{action}</p>}
            {blocks && <p className="text-[1.55em] leading-[1.15] text-pop-yellow">{blocks}</p>}
          </div>
        );
      })}
    </section>
  );
}
