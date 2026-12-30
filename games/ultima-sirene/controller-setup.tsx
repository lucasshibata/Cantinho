"use client";

import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { CHARACTERS, CHARACTER_IDS } from "./constants";
import type { PanelProps } from "./controller-props";
import { Action } from "./controller-ui";
import { COMING_MISSIONS, MISSION_IDS, MISSIONS } from "./map";

/** The VIP chooses (the TV can too); the others only see which one it is. */
function MissionPicker({ view, send, locked }: Pick<PanelProps, "view" | "send" | "locked">) {
  if (!view.canConfigure)
    return (
      <p className="shrink-0 rounded-xl bg-ink-2 px-2 py-1 text-center text-lg leading-tight">
        Missão: <span className="text-pop-yellow">{MISSIONS[view.mission].name}</span>
      </p>
    );
  return (
    <section
      aria-label="Missão"
      className="grid shrink-0 grid-cols-3 gap-1.5 p-0.5 landscape:grid-cols-1"
    >
      {MISSION_IDS.map((id) => (
        <button
          key={id}
          type="button"
          disabled={locked}
          aria-pressed={view.mission === id}
          onClick={() => send({ type: "mission", mission: id })}
          className={cn(
            "min-h-16 min-w-0 landscape:min-h-11 landscape:shrink-0 touch-manipulation rounded-2xl px-1 text-lg leading-tight ring-2",
            view.mission === id ? "bg-pop-yellow text-ink ring-white" : "bg-ink-2 ring-white/30",
          )}
        >
          {MISSIONS[id].name}
        </button>
      ))}
      {COMING_MISSIONS.map(({ name }) => (
        <p
          key={name}
          className="flex min-h-16 min-w-0 flex-col items-center justify-center rounded-2xl bg-zinc-700 px-1 text-center text-lg leading-tight text-zinc-300 landscape:block landscape:min-h-0 landscape:shrink-0 landscape:truncate landscape:rounded-lg landscape:py-0.5 landscape:text-sm"
        >
          {name}
          <span className="text-base leading-none landscape:text-sm">
            <span className="hidden landscape:inline"> · </span>Em breve
          </span>
        </p>
      ))}
    </section>
  );
}

export function Setup({ view, me, players, send, locked, explain }: PanelProps) {
  const vip = players.find((p) => p.isVip);
  const mine = view.picks.find((p) => p.playerId === me.id)?.character ?? null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 landscape:flex-row">
      {/* Lying down: mission on the left with "Começar" pinned under it; the characters on the right. */}
      <div className="contents landscape:flex landscape:min-h-0 landscape:w-44 landscape:shrink-0 landscape:flex-col landscape:gap-1.5">
        <div className="contents landscape:flex landscape:min-h-0 landscape:flex-col landscape:gap-1.5 landscape:overflow-y-auto">
          <MissionPicker view={view} send={send} locked={locked} />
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
      <ul className="grid min-h-0 flex-1 auto-rows-max gap-2 overflow-y-auto p-0.5 landscape:grid-cols-2">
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
                <span className="min-w-0 flex-1">
                  <span className="block text-2xl leading-tight landscape:text-xl">
                    {character.name}
                  </span>
                  <span className="block text-base leading-tight">{character.job}</span>
                  <span className="block text-base leading-tight opacity-80">
                    {character.ability}
                  </span>
                </span>
                {player && (
                  <span className="flex max-w-[40%] items-center gap-1 text-base landscape:max-w-[45%]">
                    <InlineAvatar player={player} className="text-2xl" />
                    <span className="truncate">{owner === me.id ? "Você" : player.name}</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
