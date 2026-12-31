"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { cn } from "@party-games/ui";
import { boxStyle, Bus, CityArt, EntranceBlock } from "./city-art";
import { CHARACTERS, CHARACTER_IDS, DIFFICULTIES } from "./constants";
import { ActionIcon, ItemGlyph, ObjectiveGlyph, SurvivorArt } from "./glyphs";
import { entranceLetter } from "./host-logic";
import { Face, playerOf } from "./host-common";
import { MAPS, MISSIONS } from "./map";
import { MapShape } from "./map-shape";
import { menuPlate, plate } from "./plates";
import { chosenName, MENU_ARTICLE, MENU_LABEL, setupOptions, type SetupOption } from "./setup-options";
import { SETUP_MENUS, type HostView, type Input, type SetupMenu } from "./types";

const MARK = "flex items-center gap-[0.3rem] rounded-md bg-ink px-[0.4rem] text-[1.3rem] leading-tight";

/** The chosen map at its largest (rem); it shrinks to the room that is left, so that the page never scrolls. */
const PREVIEW_HEIGHT = 30;
/** All that the header of the room leaves. */
const SCREEN = "flex h-[calc(100dvh-9.25rem)] min-h-0 flex-col items-center gap-[1.2rem] text-center text-white";

/** The chosen map, small: where the horde comes in, where the mission items are and where they go. */
function Preview({ view }: { view: HostView }) {
  const { layout, entrances } = MAPS[view.map];
  const { items, objective } = MISSIONS[view.mission];
  const ratio = layout.columns / layout.rows;
  return (
    <div
      className="relative shrink-0"
      style={{ aspectRatio: ratio, height: `min(${PREVIEW_HEIGHT}rem, 100cqh - 2.6rem, ${100 / ratio}cqw)` }}
    >
      <CityArt layout={layout} />
      {view.mission === "bus" && <Bus layout={layout} />}
      <div className="absolute inset-0 text-[0.8rem]">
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
                <ObjectiveGlyph mission={view.mission} className="size-[2.4rem]" />
              </span>
            )}
            {item && (
              <span className={cn(MARK, "text-pop-yellow")}>
                <ItemGlyph kind={item.kind} className="size-[2.4rem]" />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

interface SetupProps {
  view: HostView;
  players: readonly PublicPlayer[];
  sendInput(input: Input): void;
}

/** Corner of the metal on the TV. */
const CORNER = "1.1rem";
const MENU_HEIGHT = "6.8rem";
const STEP_BUTTON =
  "flex items-center gap-[0.6rem] px-[2rem] pb-[1.1rem] pt-[0.8rem] text-[1.9rem] leading-none active:brightness-75";
const HINT = "rounded-2xl bg-ink/85 px-[1.5rem] py-[0.6rem] text-[1.8rem] leading-tight";

const vipName = (players: readonly PublicPlayer[]) => players.find((p) => p.isVip)?.name ?? "O VIP";

/** A closed list: what it is and what is chosen. The VIP opens it on the phone, or anybody here with the mouse. */
function MenuBar({ view, menu, sendInput }: Pick<SetupProps, "view" | "sendInput"> & { menu: SetupMenu }) {
  const open = view.setup.menu === menu;
  const { box, arrow } = menuPlate(open, MENU_HEIGHT);
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => sendInput({ type: "menu", menu: open ? null : menu })}
      style={box}
      className="relative flex min-w-0 items-center pb-[0.3rem] pl-[1.8rem] text-left active:brightness-75"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[1.4rem] leading-none text-white/75">{MENU_LABEL[menu]}</span>
        <span className="block truncate text-[2.4rem] leading-[1.1] text-pop-yellow">
          {chosenName(view, menu)}
        </span>
      </span>
      <span style={arrow} className="flex items-center justify-center">
        <ActionIcon id="menu" className={cn("size-3/4", open && "rotate-180")} />
      </span>
    </button>
  );
}

function OptionPicture({ option }: { option: SetupOption }) {
  if (option.menu === "mission")
    return (
      <span className="flex h-[clamp(3rem,calc(100dvh-46.5rem),8rem)] items-center justify-center text-pop-yellow">
        <ObjectiveGlyph mission={option.id} className="size-[clamp(3rem,calc(100dvh-47rem),7rem)] text-[clamp(3rem,calc(100dvh-47rem),7rem)]" />
      </span>
    );
  if (option.menu === "map")
    return (
      <span className="flex h-[12rem] items-center justify-center">
        <MapShape map={option.id} className="w-[14rem] text-pop-cyan" />
      </span>
    );
  return null;
}

/** The open list, large, for everybody to choose together. */
function Options({ view, menu, sendInput }: Pick<SetupProps, "view" | "sendInput"> & { menu: SetupMenu }) {
  const options = setupOptions(view, menu);
  return (
    <ul
      aria-label={MENU_LABEL[menu]}
      className="grid w-full animate-pop-in gap-[1.2rem]"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => (
        <li key={option.id} className="flex">
          <button
            type="button"
            aria-pressed={option.chosen}
            onClick={() => sendInput(option.input)}
            style={plate(option.chosen ? "panel-on" : "panel", "2.2rem")}
            className="flex w-full flex-col items-center gap-[1rem] p-[2rem] active:brightness-75"
          >
            <OptionPicture option={option} />
            <span className="text-[2.8rem] leading-none text-pop-yellow">{option.name}</span>
            <span className="flex-1 text-[1.8rem] leading-tight">{option.text}</span>
            <span
              className={cn(
                "flex items-center gap-[0.4rem] text-[1.5rem] leading-none text-pop-lime",
                !option.chosen && "invisible",
              )}
            >
              <ActionIcon id="check" /> Escolhido
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function MatchStep({ view, players, sendInput }: SetupProps) {
  const { menu } = view.setup;
  return (
    <div className={SCREEN}>
      <h2 className="title-pop text-[2.2rem]">Escolham a partida</h2>
      <div className="grid w-full max-w-[90rem] grid-cols-3 gap-[1.2rem]">
        {SETUP_MENUS.map((id) => (
          <MenuBar key={id} view={view} menu={id} sendInput={sendInput} />
        ))}
      </div>
      <div className="flex w-full max-w-[100rem] min-h-0 flex-1 items-center justify-center gap-[2rem]">
        {menu ? (
          <Options key={menu} view={view} menu={menu} sendInput={sendInput} />
        ) : (
          <>
            <div className="flex h-full min-w-0 flex-1 items-center justify-center [container-type:size]">
              <Preview view={view} />
            </div>
            <div className="w-[21rem] shrink-0 rounded-2xl bg-ink/85 px-[1.3rem] py-[1rem] text-left">
              <h3 className="text-[1.4rem] leading-none text-pop-yellow">Objetivo</h3>
              <p className="mt-[0.5rem] text-[1.5rem] leading-tight">{MISSIONS[view.mission].goal}</p>
            </div>
          </>
        )}
      </div>
      <div className="flex items-center gap-[1.2rem]">
        <p role="status" className={HINT}>
          {menu
            ? `${vipName(players)} está escolhendo ${MENU_ARTICLE[menu]}. Decidam juntos!`
            : `${vipName(players)} abre cada lista no celular.`}
        </p>
        <button
          type="button"
          onClick={() => sendInput({ type: "setup_step", step: "characters" })}
          style={plate("good", CORNER)}
          className={STEP_BUTTON}
        >
          Continuar <ActionIcon id="arrow" className="rotate-180" />
        </button>
      </div>
    </div>
  );
}

function CharactersStep({ view, players, sendInput }: SetupProps) {
  return (
    <div className={SCREEN}>
      <h2 className="title-pop text-[2.2rem]">Escolham os sobreviventes</h2>
      <ul className="my-auto grid w-full max-w-[104rem] grid-cols-6 gap-[1rem]">
        {CHARACTER_IDS.map((id) => {
          const character = CHARACTERS[id];
          const pick = view.picks.find((p) => p.character === id);
          const player = pick ? playerOf(players, pick.playerId) : undefined;
          return (
            <li
              key={id}
              style={plate(pick ? "panel-on" : "panel", "2.2rem")}
              className="flex min-w-0 flex-col items-center gap-[0.6rem] p-[1.4rem]"
            >
              <SurvivorArt id={id} className="h-[clamp(6rem,calc(100dvh-42rem),16rem)] w-full" />
              <span className="text-[2.8rem] leading-none text-pop-yellow">{character.name}</span>
              <span className="text-[1.6rem] leading-none text-pop-cyan">{character.job}</span>
              <span className="flex-1 text-[1.6rem] leading-tight">{character.ability}</span>
              <span className="flex h-[3.4rem] max-w-full items-center gap-[0.5rem] text-[2rem]">
                {pick ? (
                  <>
                    <Face player={player} />
                    <span className="truncate">{player?.name ?? "Jogador"}</span>
                  </>
                ) : (
                  <span className="text-white/60">Livre</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center gap-[1.2rem]">
        <button
          type="button"
          onClick={() => sendInput({ type: "setup_step", step: "match" })}
          style={plate("quiet", CORNER)}
          className={STEP_BUTTON}
        >
          <ActionIcon id="arrow" /> Voltar
        </button>
        <p className={HINT}>
          <span className="text-pop-yellow">
            {MISSIONS[view.mission].name} · {MAPS[view.map].name} · {DIFFICULTIES[view.difficulty].name}
          </span>
          <br />
          Cada um escolhe no celular. {vipName(players)} começa a partida.
        </p>
      </div>
    </div>
  );
}

/** First the match, then the characters. */
export function Setup(props: SetupProps) {
  return props.view.setup.step === "match" ? <MatchStep {...props} /> : <CharactersStep {...props} />;
}
