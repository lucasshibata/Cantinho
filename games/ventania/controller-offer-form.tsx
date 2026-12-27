"use client";

import { canIncrement, stepDraft, type Draft, type Side } from "./controller-logic";
import { nameOf, type PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Choice, Title } from "./controller-ui";
import { GuildEmblem, Paper, ResourceIcon } from "./look";
import { RESOURCE_NAME } from "./texts";
import { RESOURCES, type Bundle, type Resource } from "./types";

const STEP =
  "flex size-11 shrink-0 touch-manipulation select-none items-center justify-center rounded-lg bg-[#5b3a78] text-2xl font-black text-white disabled:opacity-25";

interface Props extends PhaseProps {
  draft: Draft;
  onDraft(draft: Draft): void;
  onDrop(): void;
  have: Bundle;
}

function Stepper({
  draft,
  onDraft,
  have,
  side,
  resource,
}: Props & { side: Side; resource: Resource }) {
  const label = side === "give" ? T.give : T.want;
  return (
    <div className="flex items-center justify-center">
      <button
        type="button"
        className={STEP}
        aria-label={T.removeOne(label, resource)}
        disabled={draft[side][resource] === 0}
        onClick={() => onDraft(stepDraft(draft, side, resource, -1, have))}
      >
        −
      </button>
      <span className="w-6 text-center text-xl font-black tabular-nums">
        {draft[side][resource]}
      </span>
      <button
        type="button"
        className={STEP}
        aria-label={T.addOne(label, resource)}
        disabled={!canIncrement(draft, side, resource, have)}
        onClick={() => onDraft(stepDraft(draft, side, resource, 1, have))}
      >
        +
      </button>
    </div>
  );
}

export function OfferForm(props: Props) {
  const { view, players, colors, draft, onDraft, onDrop } = props;
  const trade = view.mine?.trade;
  const partners = trade?.partners ?? [];

  return (
    <>
      {draft.counterOf ? (
        <div className="flex shrink-0 items-center gap-2">
          <div className="min-w-0 flex-1 truncate">
            <Title>{T.countering(nameOf(players, draft.toId))}</Title>
          </div>
          <Action tone="quiet" block={false} onClick={onDrop}>
            {T.dropCounter}
          </Action>
        </div>
      ) : (
        trade?.canOfferAll && (
          // Three per row, so names stay readable on any table size.
          <div role="group" aria-label={T.to} className="grid shrink-0 grid-cols-3 gap-1">
            <Choice
              selected={draft.toId === null}
              onClick={() => onDraft({ ...draft, toId: null })}
            >
              {T.everyone}
            </Choice>
            {partners.map((id) => (
              <Choice
                key={id}
                selected={draft.toId === id}
                aria-label={`${T.to} ${nameOf(players, id)}`}
                onClick={() => onDraft({ ...draft, toId: id })}
              >
                <GuildEmblem
                  guild={view.seats.find((s) => s.playerId === id)?.guild ?? 0}
                  color={colors[id] ?? "#94a3b8"}
                />
                <span className="max-w-full truncate text-xs">{nameOf(players, id)}</span>
              </Choice>
            ))}
          </div>
        )
      )}
      <Paper className="flex shrink-0 flex-col gap-0.5 px-0.5 py-1">
        <div className="grid grid-cols-[1fr_3.5rem_1fr] text-center text-xs font-black uppercase">
          <span>{T.give}</span>
          <span />
          <span>{T.want}</span>
        </div>
        {RESOURCES.map((r) => (
          <div key={r} className="grid grid-cols-[1fr_3.5rem_1fr] items-center">
            <Stepper {...props} side="give" resource={r} />
            <span className="flex flex-col items-center text-[0.65rem] font-black leading-tight">
              <ResourceIcon resource={r} className="h-7! w-7!" />
              {RESOURCE_NAME[r]}
            </span>
            <Stepper {...props} side="want" resource={r} />
          </div>
        ))}
      </Paper>
    </>
  );
}
