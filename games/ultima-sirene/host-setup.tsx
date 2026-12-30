"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, cn } from "@party-games/ui";
import { boxStyle, CityArt, EntranceBlock } from "./city-art";
import { CHARACTERS, CHARACTER_IDS, isMissionItem } from "./constants";
import { ItemGlyph } from "./glyphs";
import { entranceLetter } from "./host-logic";
import { Face, playerOf } from "./host-common";
import { COMING_MISSIONS, MISSION_IDS, MISSIONS, RADIO_PLACE, type Mission } from "./map";
import type { HostView, Input } from "./types";

const MARK =
  "flex items-center gap-[0.3rem] rounded-md bg-ink px-[0.4rem] text-[1.3rem] leading-tight";

/** The map of the mission, small: where the horde comes in and where the parts are. */
function Preview({ mission }: { mission: Mission }) {
  const { layout } = mission;
  return (
    <div
      className="relative w-[34rem] shrink-0"
      style={{ aspectRatio: `${layout.columns} / ${layout.rows}` }}
    >
      <CityArt layout={layout} />
      <div className="absolute inset-0 text-[0.6rem]">
        {mission.entrances.map((place) => (
          <EntranceBlock
            key={place}
            layout={layout}
            place={place}
            letter={entranceLetter(mission.entrances, place)}
            groups={0}
          />
        ))}
      </div>
      {layout.places.map((id) => {
        const box = layout.areas[id];
        const antenna = mission.items.some((i) => i.place === id && isMissionItem(i.kind));
        const goal = id === RADIO_PLACE;
        if (!box || !(antenna || goal)) return null;
        return (
          <div
            key={id}
            className="absolute flex items-center justify-center"
            style={boxStyle(layout, box)}
          >
            {goal && (
              <span className={cn(MARK, "text-pop-cyan")}>
                <Icon name="signal" label="Instalar aqui" />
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

const CARD =
  "flex flex-col items-center justify-center gap-[0.2rem] rounded-2xl px-[1rem] py-[0.5rem] ring-4";

/** Chosen here, with the mouse, or by the VIP on the phone. */
function MissionPicker({ view, sendInput }: { view: HostView; sendInput(input: Input): void }) {
  return (
    <div className="grid w-full max-w-[100rem] grid-cols-3 gap-[0.8rem]">
      {MISSION_IDS.map((id) => {
        const chosen = view.mission === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={chosen}
            onClick={() => sendInput({ type: "mission", mission: id })}
            className={cn(CARD, "bg-ink/85", chosen ? "ring-pop-yellow" : "ring-white/30")}
          >
            <span className="text-[2.2rem] leading-none text-pop-yellow">{MISSIONS[id].name}</span>
            <span className="text-[1.3rem] leading-tight">{MISSIONS[id].goal}</span>
          </button>
        );
      })}
      {COMING_MISSIONS.map(({ name, goal }) => (
        <div key={name} className={cn(CARD, "bg-ink/85 text-white/55 ring-white/10")}>
          <span className="text-[2.2rem] leading-none">{name}</span>
          <span className="text-[1.3rem] leading-tight">{goal}</span>
          <span className="flex items-center gap-[0.3rem] text-[1.3rem] leading-tight">
            <Icon name="lock" /> Em breve
          </span>
        </div>
      ))}
    </div>
  );
}

interface SetupProps {
  view: HostView;
  players: readonly PublicPlayer[];
  sendInput(input: Input): void;
}

export function Setup({ view, players, sendInput }: SetupProps) {
  const mission = MISSIONS[view.mission];
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-[1rem] text-center">
      <h2 className="title-pop text-[2.2rem]">Escolham a missão</h2>
      <MissionPicker view={view} sendInput={sendInput} />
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
              <span className="text-[1.3rem] leading-tight text-pop-cyan">{character.job}</span>
              <span className="flex-1 text-[1.3rem] leading-[1.1]">{character.ability}</span>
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
