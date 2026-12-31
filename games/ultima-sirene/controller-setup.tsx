"use client";

import { InlineAvatar, cn } from "@party-games/ui";
import { CHARACTERS, CHARACTER_IDS } from "./constants";
import type { PanelProps } from "./controller-props";
import { Action } from "./controller-ui";
import { ActionIcon, ObjectiveGlyph, SurvivorArt } from "./glyphs";
import { MapShape } from "./map-shape";
import { menuPlate, plate } from "./plates";
import { chosenName, MENU_ARTICLE, MENU_LABEL, setupOptions, type SetupOption } from "./setup-options";
import { SETUP_MENUS, type SetupMenu } from "./types";

const vipName = (players: PanelProps["players"]) => players.find((p) => p.isVip)?.name ?? "o VIP";

const NOTE = "rounded-xl bg-ink-2 px-2 py-1 text-center text-lg leading-tight";
/** Lying down: the choices on the left, with the main button pinned under them; what is open on the right. */
const SIDE = "flex shrink-0 flex-col gap-1.5 landscape:min-h-0";
const SIDE_LIST = "flex flex-col gap-1.5 p-0.5 landscape:min-h-0 landscape:flex-1 landscape:overflow-y-auto";

/** The three lists fit over the button also on a very low screen. */
const MENU_HEIGHT = "clamp(2.8rem, calc((100dvh - 7.25rem) / 3.5), 3.5rem)";

/** A list, closed: opening it shows it on the TV too. Only the VIP can; for the others it just tells. */
function MenuBar({ view, menu, send, locked }: Pick<PanelProps, "view" | "send" | "locked"> & { menu: SetupMenu }) {
  const open = view.setup.menu === menu;
  const text = (
    <span className="min-w-0 flex-1">
      <span className="block text-sm leading-none text-white/75">{MENU_LABEL[menu]}</span>
      <span className="block truncate text-xl leading-tight text-pop-yellow [@media(max-height:300px)]:text-lg [@media(max-height:300px)]:leading-none">{chosenName(view, menu)}</span>
    </span>
  );
  if (!view.canConfigure)
    return (
      <p style={plate(open ? "panel-on" : "panel")} className="flex min-h-13 shrink-0 items-center px-4 py-1.5 text-left">
        {text}
      </p>
    );
  const { box, arrow } = menuPlate(open, MENU_HEIGHT);
  return (
    <button
      type="button"
      aria-expanded={open}
      disabled={locked}
      onClick={() => send({ type: "menu", menu: open ? null : menu })}
      style={box}
      className="relative flex w-full shrink-0 touch-manipulation select-none items-center pb-0.5 pl-4 text-left active:brightness-75 disabled:opacity-50"
    >
      {text}
      <span style={arrow} className="flex items-center justify-center">
        <ActionIcon id="menu" className={cn("size-3/4", open && "rotate-180")} />
      </span>
    </button>
  );
}

function OptionPicture({ option }: { option: SetupOption }) {
  if (option.menu === "mission")
    return <ObjectiveGlyph mission={option.id} className="size-10 shrink-0 text-4xl text-pop-yellow" />;
  if (option.menu === "map")
    return (
      <span className="flex w-12 shrink-0 items-center justify-center">
        <MapShape map={option.id} className="w-full text-pop-cyan" />
      </span>
    );
  return null;
}

function Options({ view, menu, send, locked }: Pick<PanelProps, "view" | "send" | "locked"> & { menu: SetupMenu }) {
  return (
    <ul
      aria-label={MENU_LABEL[menu]}
      className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto rounded-xl bg-ink/85 p-1.5"
    >
      {setupOptions(view, menu).map((option) => (
        <li key={option.id}>
          <button
            type="button"
            aria-pressed={option.chosen}
            disabled={locked}
            onClick={() => send(option.input)}
            style={plate(option.chosen ? "panel-on" : "panel")}
            className="flex min-h-14 w-full touch-manipulation select-none items-center gap-3 px-4 py-2 text-left active:brightness-75 disabled:opacity-50"
          >
            <OptionPicture option={option} />
            <span className="min-w-0 flex-1">
              <span className="block text-xl leading-tight text-pop-yellow">{option.name}</span>
              {option.text && <span className="block text-base leading-tight">{option.text}</span>}
            </span>
            {option.chosen && <ActionIcon id="check" label="Escolhido" className="size-7" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Mission, map and difficulty: the VIP opens one list at a time, that everybody sees on the TV. */
function MatchStep({ view, players, send, locked }: PanelProps) {
  const { menu } = view.setup;
  const vip = vipName(players);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row">
      <div className={cn(SIDE, "landscape:w-60")}>
        <div className={SIDE_LIST}>
          {SETUP_MENUS.map((id) => (
            <MenuBar key={id} view={view} menu={id} send={send} locked={locked} />
          ))}
        </div>
        {view.canConfigure && (
          <div className="shrink-0 p-0.5">
            <Action compact tone="good" locked={locked} onClick={() => send({ type: "setup_step", step: "characters" })}>
              <span className="text-xl">
                Continuar <ActionIcon id="arrow" className="rotate-180" />
              </span>
            </Action>
          </div>
        )}
      </div>
      {view.canConfigure && menu ? (
        <Options key={menu} view={view} menu={menu} send={send} locked={locked} />
      ) : (
        <p
          role="status"
          className="flex min-h-0 flex-1 items-center justify-center rounded-2xl bg-ink-3 px-4 py-2 text-center text-2xl leading-tight"
        >
          {view.canConfigure
            ? "Toque numa lista para abrir. Ela aparece na TV, para escolherem juntos."
            : menu
              ? `${vip} está escolhendo ${MENU_ARTICLE[menu]}. Vejam as opções na TV!`
              : `${vip} escolhe a missão, o mapa e a dificuldade. Deem a sua opinião!`}
        </p>
      )}
    </div>
  );
}

function CharactersStep({ view, me, players, send, locked, explain }: PanelProps) {
  const mine = view.picks.find((p) => p.playerId === me.id)?.character ?? null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row">
      <div className={cn(SIDE, "landscape:w-48")}>
        <div className={SIDE_LIST}>
          <h2 className="rounded-xl bg-ink-2 px-2 py-1 text-center text-xl leading-tight">
            {mine ? `Você é ${CHARACTERS[mine].name}` : "Escolha seu sobrevivente"}
          </h2>
          <p className={cn(NOTE, "text-base")}>
            {mine ? "Toque de novo para soltar." : "Quem não escolher recebe um sorteado."}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5 p-0.5">
          {view.canConfigure ? (
            <>
              <Action compact locked={locked} onClick={() => send({ type: "setup_step", step: "match" })}>
                <span>
                  <ActionIcon id="arrow" /> Voltar
                </span>
              </Action>
              <Action compact tone="good" locked={locked} onClick={() => send({ type: "start" })}>
                <span className="text-xl">
                  <ActionIcon id="check" /> Começar
                </span>
              </Action>
            </>
          ) : (
            <p className={cn(NOTE, "text-pop-yellow")}>Esperando {vipName(players)} começar…</p>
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
                style={plate(mine === id ? "panel-on" : taken ? "square-off" : "panel")}
                className={cn(
                  "flex size-full min-h-16 touch-manipulation select-none items-center gap-2 px-4 py-3 text-left disabled:opacity-50 landscape:items-start",
                  taken ? "text-zinc-200" : "active:brightness-75",
                )}
              >
                <SurvivorArt id={id} className={cn("h-24 w-12 self-center", taken && "grayscale")} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className={cn("text-2xl leading-tight landscape:text-xl", !taken && "text-pop-yellow")}>{character.name}</span>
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

/** First the match, then the characters. */
export function Setup(props: PanelProps) {
  return props.view.setup.step === "match" ? <MatchStep {...props} /> : <CharactersStep {...props} />;
}
