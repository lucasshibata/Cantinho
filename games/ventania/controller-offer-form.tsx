"use client";

import { canIncrement, stepDraft, type Draft, type Side } from "./controller-logic";
import type { PhaseProps } from "./controller-props";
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
    <div className="flex items-center justify-center gap-1">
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
  const { view, me, players, colors, draft, onDraft, onDrop } = props;
  const others = view.seats.filter((s) => s.playerId !== me.id && !s.removed);
  const nameOf = (id: string) => players.find((p) => p.id === id)?.name ?? "";

  return (
    <>
      {draft.counterOf ? (
        <div className="flex shrink-0 items-center gap-2">
          <div className="min-w-0 flex-1">
            <Title>{T.countering(nameOf(draft.toId ?? ""))}</Title>
          </div>
          <Action tone="quiet" block={false} onClick={onDrop}>
            {T.dropCounter}
          </Action>
        </div>
      ) : (
        // One row, whatever the table size: the form below must fit a 360 x 640 phone.
        <div
          role="group"
          aria-label={T.to}
          className="grid shrink-0 auto-cols-fr grid-flow-col gap-1"
        >
          <Choice
            selected={draft.toId === null}
            className="min-h-11!"
            onClick={() => onDraft({ ...draft, toId: null })}
          >
            {T.everyone}
          </Choice>
          {others.map((s) => (
            <Choice
              key={s.playerId}
              className="min-h-11!"
              selected={draft.toId === s.playerId}
              aria-label={`${T.to} ${nameOf(s.playerId)}`}
              onClick={() => onDraft({ ...draft, toId: s.playerId })}
            >
              <GuildEmblem guild={s.guild} color={colors[s.playerId] ?? "#94a3b8"} />
              <span className="max-w-full truncate text-[0.65rem]">{nameOf(s.playerId)}</span>
            </Choice>
          ))}
        </div>
      )}
      <Paper className="flex shrink-0 flex-col gap-px px-1 py-0.5">
        <div className="grid grid-cols-[1fr_3.75rem_1fr] text-center text-xs font-black uppercase">
          <span>{T.give}</span>
          <span />
          <span>{T.want}</span>
        </div>
        {RESOURCES.map((r) => (
          <div key={r} className="grid grid-cols-[1fr_3.75rem_1fr] items-center">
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
