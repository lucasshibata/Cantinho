"use client";

import type { PublicPlayer } from "@party-games/protocol";
import { Icon, PlayerAvatar, cn } from "@party-games/ui";
import { frame } from "./art";
import { ACTION_RULES, FORCED_COUP_COINS } from "./constants";
import { groupActions } from "./controller-logic";
import { useArmed } from "./controller-hooks";
import { SeatNumbers } from "./controller-table";
import { ActionGlyph, CHARACTER_THEME } from "./look";
import { ACTION_TEXT } from "./text";
import type { ActionKind, ActionOption, PlayerView } from "./types";

function ActionButton({ kind, disabled, onClick, className }: { kind: ActionKind; disabled: boolean; onClick: () => void; className?: string }) {
  const { character } = ACTION_RULES[kind];
  const theme = character ? CHARACTER_THEME[character] : null;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn("flex min-h-12 min-w-0 flex-col items-center justify-center px-1 py-0.5 text-center disabled:opacity-50", className)}
      style={{ ...frame(theme?.frame ?? (kind === "coup" ? "red" : "dark"), "12px"), color: theme?.ink }}
    >
      <span className="flex items-center justify-center gap-1 text-lg leading-none">
        <ActionGlyph kind={kind} className="text-sm" /> {ACTION_TEXT[kind].name}
      </span>
      <span className="text-sm leading-tight">{ACTION_TEXT[kind].effect}</span>
    </button>
  );
}

/** My turn: only the valid actions. The look never depends on the cards I hold. */
export function TurnActions({ view, locked, onPick }: { view: PlayerView; locked: boolean; onPick: (option: ActionOption) => void }) {
  const ready = useArmed();
  const { general, claims } = groupActions(view.actions);
  const groups = [
    { title: "Ações gerais", items: general },
    { title: "Dizer que tenho...", items: claims },
  ].filter((g) => g.items.length > 0);
  return (
    <div className="flex shrink-0 flex-col gap-1">
      {view.mustCoup && (
        <p className="px-3 py-1 text-center text-lg leading-tight" style={frame("target", "10px")}>
          Com {FORCED_COUP_COINS} moedas ou mais, o Golpe é obrigatório.
        </p>
      )}
      {groups.map((group) => (
        <section key={group.title} aria-label={group.title}>
          <h2 className="text-center text-base leading-tight text-white/80">{group.title}</h2>
          <div className="grid grid-cols-2 gap-1">
            {group.items.map((option, i) => (
              <ActionButton
                key={option.kind}
                kind={option.kind}
                disabled={locked}
                className={i === group.items.length - 1 && group.items.length % 2 === 1 ? "col-span-2" : undefined}
                onClick={() => ready() && onPick(option)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function TargetPicker({
  view,
  players,
  option,
  locked,
  onTarget,
  onBack,
}: {
  view: PlayerView;
  players: readonly PublicPlayer[];
  option: ActionOption;
  locked: boolean;
  onTarget: (targetId: string) => void;
  onBack: () => void;
}) {
  const ready = useArmed();
  const targets = view.seats.filter((s) => option.targetIds?.includes(s.playerId));
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={onBack} className="min-h-11 px-3 text-lg" style={frame("dark", "12px")}>
          <Icon name="back" /> Voltar
        </button>
        <p className="min-w-0 flex-1 text-right text-xl leading-tight text-pop-yellow">{ACTION_TEXT[option.kind].name}: em quem?</p>
      </div>
      <ul className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
        {targets.map((seat) => {
          const player = players.find((p) => p.id === seat.playerId);
          return (
            <li key={seat.playerId}>
              <button
                type="button"
                disabled={locked}
                onClick={() => ready() && onTarget(seat.playerId)}
                className="flex min-h-14 w-full items-center gap-2 px-3 py-1 text-left text-xl disabled:opacity-50"
                style={frame("plate", "12px")}
              >
                {player && <PlayerAvatar player={player} size="sm" />}
                <span className="min-w-0 flex-1 truncate">{seat.name}</span>
                <SeatNumbers seat={seat} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
