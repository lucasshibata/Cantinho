"use client";

import { Icon, InlineAvatar, cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { CHARACTERS, CHARACTER_IDS, DIFFICULTIES, DIFFICULTY_IDS } from "./constants";
import type { PanelProps } from "./controller-props";
import { Action } from "./controller-ui";
import { SurvivorArt } from "./glyphs";
import { MAP_IDS, MAPS, MISSION_IDS, MISSIONS } from "./map";
import { MapShape } from "./map-shape";

const ARROW =
  "flex w-11 shrink-0 touch-manipulation items-center justify-center rounded-xl bg-violet-600 text-2xl ring-2 ring-violet-300 active:brightness-75 disabled:opacity-50";

/** One choice at a time, with an arrow to each side. The whole list shows on the TV. */
function Cycler<T extends string>({
  label,
  ids,
  chosen,
  onPick,
  locked,
  children,
}: {
  label: string;
  ids: readonly T[];
  chosen: T;
  onPick(id: T): void;
  locked: boolean;
  children: ReactNode;
}) {
  const step = (by: number) => {
    const next = ids[(ids.indexOf(chosen) + by + ids.length) % ids.length];
    if (next !== undefined) onPick(next);
  };
  return (
    <div role="group" aria-label={label} className="flex min-h-12 shrink-0 items-stretch gap-1">
      <button type="button" aria-label={`${label}: anterior`} disabled={locked} onClick={() => step(-1)} className={ARROW}>
        <Icon name="back" />
      </button>
      <p
        aria-live="polite"
        className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-xl bg-ink-2 px-1 text-center leading-none"
      >
        <span className="text-sm text-white/70">{label}</span>
        <span className="flex items-center gap-1.5 text-lg leading-none text-pop-yellow">{children}</span>
      </p>
      <button type="button" aria-label={`${label}: próximo`} disabled={locked} onClick={() => step(1)} className={ARROW}>
        <Icon name="back" className="rotate-180" />
      </button>
    </div>
  );
}

const shape = "w-7 shrink-0 text-pop-cyan";

/** The VIP chooses (the TV can too); the others only see what was chosen. */
function MatchPicker({ view, send, locked }: Pick<PanelProps, "view" | "send" | "locked">) {
  const mission = MISSIONS[view.mission].name;
  const map = MAPS[view.map].name;
  const difficulty = DIFFICULTIES[view.difficulty].name;
  if (!view.canConfigure)
    return (
      <p className="shrink-0 rounded-xl bg-ink-2 px-2 py-1 text-center text-lg leading-tight">
        <span className="text-pop-yellow">{mission}</span>
        <br />
        {map} · {difficulty}
      </p>
    );
  return (
    <section aria-label="Partida" className="flex shrink-0 flex-col gap-1.5 p-0.5">
      <Cycler
        label="Missão"
        ids={MISSION_IDS}
        chosen={view.mission}
        locked={locked}
        onPick={(id) => send({ type: "mission", mission: id })}
      >
        {mission}
      </Cycler>
      <Cycler
        label="Mapa"
        ids={MAP_IDS}
        chosen={view.map}
        locked={locked}
        onPick={(id) => send({ type: "map", map: id })}
      >
        <MapShape map={view.map} className={shape} />
        {map}
      </Cycler>
      <Cycler
        label="Dificuldade"
        ids={DIFFICULTY_IDS}
        chosen={view.difficulty}
        locked={locked}
        onPick={(id) => send({ type: "difficulty", difficulty: id })}
      >
        {difficulty}
      </Cycler>
    </section>
  );
}

export function Setup({ view, me, players, send, locked, explain }: PanelProps) {
  const vip = players.find((p) => p.isVip);
  const mine = view.picks.find((p) => p.playerId === me.id)?.character ?? null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row">
      {/* Lying down: mission on the left with "Começar" pinned under it; the characters on the right. */}
      <div className="contents landscape:flex landscape:min-h-0 landscape:w-60 landscape:shrink-0 landscape:flex-col landscape:gap-1.5">
        <div className="contents landscape:flex landscape:min-h-0 landscape:flex-col landscape:gap-1.5 landscape:overflow-y-auto">
          <MatchPicker view={view} send={send} locked={locked} />
          <div className="shrink-0 rounded-xl bg-ink-2 px-2 py-1 text-center landscape:hidden">
            <h2 className="text-2xl leading-tight">Escolha seu sobrevivente</h2>
            <p className="text-base leading-tight text-white/80">
              Todos começam sem itens. Quem não escolher recebe um sorteado.
            </p>
          </div>
        </div>
        <div className="order-last shrink-0 p-0.5 landscape:order-none landscape:mt-auto">
          {view.canConfigure ? (
            <Action tone="good" locked={locked} onClick={() => send({ type: "start" })}>
              <span>
                <Icon name="check" /> Começar
              </span>
            </Action>
          ) : (
            <p className="shrink-0 rounded-xl bg-ink-2 px-2 py-1 text-center text-xl leading-tight text-pop-yellow">
              Esperando {vip?.name ?? "o VIP"} começar…
            </p>
          )}
        </div>
      </div>
      <ul className="grid min-h-0 flex-1 auto-rows-max gap-2 overflow-y-auto p-0.5 min-[640px]:landscape:grid-cols-2">
        {CHARACTER_IDS.map((id) => {
          const character = CHARACTERS[id];
          const owner = view.picks.find((p) => p.character === id)?.playerId;
          const player = players.find((p) => p.id === owner);
          const taken = owner !== undefined && owner !== me.id;
          return (
            <li key={id}>
              <button
                type="button"
                disabled={locked}
                aria-pressed={mine === id}
                aria-disabled={taken}
                onClick={() =>
                  taken
                    ? explain(
                        `${character.name} já foi escolhido por ${player?.name ?? "outra pessoa"}.`,
                      )
                    : send({ type: "character", character: mine === id ? null : id })
                }
                className={cn(
                  "flex size-full min-h-16 touch-manipulation select-none items-center gap-2 rounded-2xl px-3 py-2 text-left ring-2 disabled:opacity-50 landscape:items-start landscape:px-2 landscape:py-1",
                  mine === id
                    ? "bg-pop-yellow text-ink ring-white"
                    : taken
                      ? "bg-zinc-700 text-zinc-200 ring-zinc-500"
                      : "bg-ink-2 ring-white/30",
                )}
              >
                <SurvivorArt id={id} className={cn("h-24 w-12 self-center", taken && "grayscale")} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-2xl leading-tight landscape:text-xl">{character.name}</span>
                    {player && (
                      <span className="flex min-w-0 items-center gap-1 text-base leading-none">
                        <InlineAvatar player={player} className="text-xl" />
                        <span className="truncate">{owner === me.id ? "Você" : player.name}</span>
                      </span>
                    )}
                  </span>
                  <span className="block text-base leading-tight">{character.job}</span>
                  <span className="block text-base leading-tight opacity-80">
                    {character.ability}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
