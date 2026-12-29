"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { boxStyle, CityArt } from "./city-art";
import { CHARACTERS, CHARACTER_IDS, ITEMS, isMissionItem } from "./constants";
import { ItemGlyph } from "./glyphs";
import { Face, playerOf } from "./host-common";
import { MISSIONS, RADIO_PLACE, type Mission, type PlaceId } from "./map";
import type { HostView } from "./types";

const MARK = "flex items-center gap-[0.3rem] rounded-md bg-ink px-[0.4rem] text-[1.3rem] leading-tight";

/** The map of the mission, small: where it starts, where the horde comes in and where the parts are. */
function Preview({ mission }: { mission: Mission }) {
  const { layout } = mission;
  const isEntrance = (id: PlaceId) => mission.entrances.some((e) => e === id);
  return (
    <div
      className="relative w-[46rem] shrink-0"
      style={{ aspectRatio: `${layout.columns} / ${layout.rows}` }}
    >
      <CityArt layout={layout} />
      {layout.places.map((id) => {
        const box = layout.areas[id];
        const antenna = mission.items.some((i) => i.place === id && isMissionItem(i.kind));
        const goal = id === RADIO_PLACE;
        if (!box || !(antenna || goal || mission.start === id || isEntrance(id)))
          return null;
        return (
          <div
            key={id}
            className="absolute flex items-center justify-center"
            style={boxStyle(layout, box)}
          >
            {mission.start === id && <span className={cn(MARK, "text-pop-lime")}>Início</span>}
            {goal && (
              <span className={cn(MARK, "text-pop-cyan")}>
                <Icon name="signal" label="Instalar aqui" />
              </span>
            )}
            {isEntrance(id) && (
              <span className={cn(MARK, "text-rose-400")}>
                <Icon name="warning" label="Entrada da horda" />
              </span>
            )}
            {antenna && (
              <span className={cn(MARK, "text-pop-yellow")}>
                <ItemGlyph kind="antenna" className="size-[1.7rem]" />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Setup({ view, players }: { view: HostView; players: readonly PublicPlayer[] }) {
  const mission = MISSIONS[view.mission];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[1rem] text-center">
      <div className="rounded-2xl bg-ink/85 px-[2rem] py-[0.6rem]">
        <h2 className="title-pop text-[2.6rem]">{mission.name}</h2>
        <p className="text-[1.7rem] leading-tight">{mission.goal}</p>
      </div>
      <Preview mission={mission} />
      <ul className="grid w-full max-w-[100rem] grid-cols-6 gap-[0.8rem]">
        {CHARACTER_IDS.map((id) => {
          const character = CHARACTERS[id];
          const pick = view.picks.find((p) => p.character === id);
          const player = pick ? playerOf(players, pick.playerId) : undefined;
          return (
            <li
              key={id}
              className={cn(
                "flex min-w-0 flex-col items-center gap-[0.3rem] rounded-2xl bg-ink/85 p-[0.7rem] ring-4",
                pick ? "ring-pop-yellow" : "ring-white/15",
              )}
            >
              <span className="text-[2.2rem] leading-none text-pop-yellow">{character.name}</span>
              <span className="text-[1.3rem] leading-tight">{character.job}</span>
              <ItemGlyph kind={character.item} className="size-[3.5rem]" />
              <span className="text-[1.3rem] leading-tight text-white/85">
                {ITEMS[character.item].name}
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
        Escolham no celular. Depois, o VIP começa a partida.
      </p>
    </div>
  );
}
