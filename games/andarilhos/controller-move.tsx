"use client";

import { useState } from "react";
import { blockedText, occupantsAt, spaceHint } from "./controller-logic";
import { Choice, PaperButton, Person, Screen, ACCENT, type Players } from "./controller-ui";
import { PAPER, SPACE_COLORS, SpaceIcon } from "./look";
import { placeName, plural } from "./text";
import type { Input, MoveOption, PlayerView, SeatInfo } from "./types";

interface RowProps {
  option: MoveOption;
  me: SeatInfo;
  view: PlayerView;
  players: Players;
  selected: boolean;
  onSelect: (row: HTMLElement) => void;
}

function SpaceRow({ option, me, view, players, selected, onSelect }: RowProps) {
  const distance = option.position - me.position;
  const blocked = blockedText(option.blocked);
  const there = occupantsAt(view.seats, option.position, me.playerId);
  const after = !blocked && option.slot > 0 && option.kind !== "inn";
  return (
    <Choice selected={selected} disabled={blocked !== null} onClick={(e) => onSelect(e.currentTarget)} className={blocked ? "grayscale" : undefined}>
      <span className="flex items-start gap-2">
        <span className="flex w-11 shrink-0 flex-col items-center gap-0.5">
          <span className="grid size-11 place-items-center rounded-xl border-[3px] text-3xl leading-tight" style={{ borderColor: SPACE_COLORS[option.kind], background: PAPER }}>
            <SpaceIcon kind={option.kind} />
          </span>
          <span className="whitespace-nowrap text-base leading-tight" aria-label={plural(distance, "casa", "casas")}>
            +{distance}
          </span>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex items-start justify-between gap-1">
            <span className="text-2xl leading-none">{placeName(option.position)}</span>
            {blocked && (
              <span className="shrink-0 rounded-lg px-1.5 text-base text-white leading-tight" style={{ background: ACCENT }}>
                {blocked}
              </span>
            )}
          </span>
          <span className="block text-lg opacity-80 leading-tight">{spaceHint(option, me, view.seats)}</span>
          {there.length > 0 && (
            <span className="mt-0.5 flex flex-wrap items-center gap-x-1 text-lg leading-tight">
              <span>{after ? "Você sai depois de" : "Aqui:"}</span>
              {there.map((s) => (
                <Person key={s.playerId} players={players} id={s.playerId} />
              ))}
            </span>
          )}
        </span>
      </span>
    </Choice>
  );
}

export function Move({ view, meId, players, locked, send }: { view: PlayerView; meId: string; players: Players; locked: boolean; send: (input: Input) => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const me = view.seats.find((s) => s.playerId === meId);
  if (!me) return null;
  const chosen = view.moves.find((m) => m.position === selected && !m.blocked);
  const skipped = chosen ? chosen.position - me.position - 1 : 0;
  return (
    <Screen
      footer={
        <div className="shrink-0">
          {chosen && (
            <p className="mb-1 text-center text-lg leading-tight" aria-live="polite">
              {skipped > 0 ? `Você passa direto por ${plural(skipped, "casa", "casas")}` : "É a próxima casa"}
            </p>
          )}
          <PaperButton disabled={!chosen || locked} onClick={() => chosen && send({ type: "move", position: chosen.position })}>
            {chosen ? `Ir para ${placeName(chosen.position)}` : "Escolha para onde ir"}
          </PaperButton>
        </div>
      }
    >
      {view.moves.map((option) => (
        <SpaceRow
          key={option.position}
          option={option}
          me={me}
          view={view}
          players={players}
          selected={selected === option.position}
          onSelect={(row) => {
            setSelected(option.position);
            // The footer grows on selection: keep the chosen space in sight.
            requestAnimationFrame(() => row.scrollIntoView({ block: "nearest" }));
          }}
        />
      ))}
    </Screen>
  );
}
