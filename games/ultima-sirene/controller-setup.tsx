"use client";

import { Icon, InlineAvatar, cn } from "@party-games/ui";
import { CHARACTERS, CHARACTER_IDS, ITEMS, STARTING_WEAPON } from "./constants";
import type { PanelProps } from "./controller-props";
import { Action } from "./controller-ui";
import { ItemGlyph } from "./glyphs";

export function Setup({ view, me, players, send, locked, explain }: PanelProps) {
  const vip = players.find((p) => p.isVip);
  const mine = view.picks.find((p) => p.playerId === me.id)?.character ?? null;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="shrink-0 rounded-xl bg-ink-2 px-2 py-1 text-center">
        <h2 className="text-2xl leading-tight">Escolha seu sobrevivente</h2>
        <p className="text-base leading-tight text-white/80">
          Todos começam com {ITEMS[STARTING_WEAPON].name}. Quem não escolher recebe um sorteado.
        </p>
      </div>
      <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-0.5">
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
                  "flex min-h-16 w-full touch-manipulation select-none items-center gap-3 rounded-2xl px-3 py-2 text-left ring-2 disabled:opacity-50",
                  mine === id
                    ? "bg-pop-yellow text-ink ring-white"
                    : taken
                      ? "bg-zinc-700 text-zinc-200 ring-zinc-500"
                      : "bg-ink-2 ring-white/30",
                )}
              >
                <ItemGlyph kind={character.item} className="size-11 shrink-0 text-3xl" />
                <span className="min-w-0 flex-1">
                  <span className="block text-2xl leading-tight">{character.name}</span>
                  <span className="block text-base leading-tight">
                    {character.job} · {ITEMS[character.item].name}
                  </span>
                </span>
                {player && (
                  <span className="flex max-w-[40%] items-center gap-1 text-base">
                    <InlineAvatar player={player} className="text-2xl" />
                    <span className="truncate">{owner === me.id ? "Você" : player.name}</span>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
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
  );
}
