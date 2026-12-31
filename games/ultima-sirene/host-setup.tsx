"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import type { ReactNode } from "react";
import { boxStyle, Bus, CityArt, EntranceBlock } from "./city-art";
import { CHARACTERS, CHARACTER_IDS, DIFFICULTIES, DIFFICULTY_IDS } from "./constants";
import { ItemGlyph, ObjectiveGlyph, SurvivorArt } from "./glyphs";
import { entranceLetter } from "./host-logic";
import { Face, playerOf } from "./host-common";
import { MAP_IDS, MAPS, MISSION_IDS, MISSIONS } from "./map";
import { MapShape } from "./map-shape";
import type { HostView, Input } from "./types";

const MARK = "flex items-center gap-[0.3rem] rounded-md bg-ink px-[0.4rem] text-[1.3rem] leading-tight";

/** The height of the choice of the map, whatever its shape. */
const PREVIEW_HEIGHT = 18;

/** The chosen map, small: where the horde comes in, where the mission items are and where they go. */
function Preview({ view }: { view: HostView }) {
  const { layout, entrances } = MAPS[view.map];
  const { items, objective } = MISSIONS[view.mission];
  const ratio = layout.columns / layout.rows;
  return (
    <div
      className="relative shrink-0"
      style={{ aspectRatio: ratio, height: `${PREVIEW_HEIGHT}rem` }}
    >
      <CityArt layout={layout} />
      {view.mission === "bus" && <Bus layout={layout} />}
      <div className="absolute inset-0 text-[0.6rem]">
        {entrances.map((place) => (
          <EntranceBlock
            key={place}
            layout={layout}
            place={place}
            letter={entranceLetter(entrances, place)}
            groups={0}
          />
        ))}
      </div>
      {layout.places.map((id) => {
        const box = layout.areas[id];
        const item = items.find((i) => i.place === id);
        if (!box || !(item || id === objective)) return null;
        return (
          <div
            key={id}
            className="absolute flex items-center justify-center"
            style={boxStyle(layout, box)}
          >
            {id === objective && (
              <span className={cn(MARK, "text-pop-cyan")}>
                <ObjectiveGlyph mission={view.mission} className="size-[1.7rem]" />
              </span>
            )}
            {item && (
              <span className={cn(MARK, "text-pop-yellow")}>
                <ItemGlyph kind={item.kind} className="size-[1.7rem]" />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

const CARD =
  "flex items-center justify-center gap-[0.2rem] rounded-2xl bg-ink/85 px-[1rem] py-[0.5rem] ring-4";

/** Chosen here, with the mouse, or by the VIP on the phone. */
function Pick({
  chosen,
  onClick,
  className,
  children,
}: {
  chosen: boolean;
  onClick(): void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onClick}
      className={cn(CARD, chosen ? "ring-pop-yellow" : "ring-white/30", className)}
    >
      {children}
    </button>
  );
}

interface SetupProps {
  view: HostView;
  players: readonly PublicPlayer[];
  sendInput(input: Input): void;
}

/** Mission, map and difficulty: any of them goes with any other. */
function Choices({ view, sendInput }: Pick<SetupProps, "view" | "sendInput">) {
  return (
    <>
      <div className="grid w-full max-w-[100rem] grid-cols-3 gap-[0.8rem]">
        {MISSION_IDS.map((id) => (
          <Pick
            key={id}
            chosen={view.mission === id}
            onClick={() => sendInput({ type: "mission", mission: id })}
            className="flex-col justify-start"
          >
            <span className="text-[2.2rem] leading-none text-pop-yellow">{MISSIONS[id].name}</span>
            <span className="text-[1.3rem] leading-tight">{MISSIONS[id].goal}</span>
          </Pick>
        ))}
      </div>
      <div className="flex w-full max-w-[100rem] items-center justify-between gap-[2rem]">
        <div className="flex w-[22rem] flex-col gap-[0.6rem]">
          {MAP_IDS.map((id) => (
            <Pick
              key={id}
              chosen={view.map === id}
              onClick={() => sendInput({ type: "map", map: id })}
              className="justify-start gap-[1rem] py-[0.35rem]"
            >
              <span className="flex w-[3.4rem] shrink-0 items-center justify-center">
                <MapShape map={id} className="w-full text-pop-cyan" />
              </span>
              <span className="text-[1.8rem] leading-none text-pop-yellow">{MAPS[id].name}</span>
            </Pick>
          ))}
        </div>
        <Preview view={view} />
        <div className="flex w-[22rem] flex-col gap-[0.6rem]">
          {DIFFICULTY_IDS.map((id) => (
            <Pick
              key={id}
              chosen={view.difficulty === id}
              onClick={() => sendInput({ type: "difficulty", difficulty: id })}
              className="flex-col"
            >
              <span className="text-[1.8rem] leading-none text-pop-yellow">{DIFFICULTIES[id].name}</span>
              <span className="text-[1.2rem] leading-tight">{DIFFICULTIES[id].text}</span>
            </Pick>
          ))}
        </div>
      </div>
    </>
  );
}

export function Setup({ view, players, sendInput }: SetupProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[0.7rem] text-center">
      <h2 className="title-pop text-[2.2rem]">Escolham a missão e o mapa</h2>
      <Choices view={view} sendInput={sendInput} />
      <ul className="grid w-full max-w-[100rem] grid-cols-6 gap-[0.8rem]">
        {CHARACTER_IDS.map((id) => {
          const character = CHARACTERS[id];
          const pick = view.picks.find((p) => p.character === id);
          const player = pick ? playerOf(players, pick.playerId) : undefined;
          return (
            <li
              key={id}
              className={cn(
                "flex min-w-0 flex-col items-center gap-[0.2rem] rounded-2xl bg-ink/85 p-[0.6rem] ring-4",
                pick ? "ring-pop-yellow" : "ring-white/15",
              )}
            >
              <span className="flex w-full flex-1 items-center gap-[0.6rem]">
                <SurvivorArt id={id} className="h-[9rem] w-[4.6rem]" />
                <span className="flex min-w-0 flex-1 flex-col gap-[0.2rem]">
                  <span className="text-[2.2rem] leading-none text-pop-yellow">{character.name}</span>
                  <span className="text-[1.3rem] leading-none text-pop-cyan">{character.job}</span>
                  <span className="text-[1.2rem] leading-none">{character.ability}</span>
                </span>
              </span>
              <span className="flex h-[2.4rem] max-w-full items-center gap-[0.4rem] text-[1.6rem]">
                {pick ? (
                  <>
                    <Face player={player} />
                    <span className="truncate">{player?.name ?? "Jogador"}</span>
                  </>
                ) : (
                  <span className="text-white/45">Livre</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="rounded-2xl bg-ink/85 px-[1.5rem] py-[0.4rem] text-[1.8rem] leading-tight">
        Escolham o sobrevivente no celular. Todos começam sem itens, num ponto sorteado da borda da
        cidade.
      </p>
    </div>
  );
}
