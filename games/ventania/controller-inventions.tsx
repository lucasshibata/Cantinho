"use client";

import { useState } from "react";
import { INVENTION_ART } from "./art";
import { BELLOWS_PICKS } from "./constants";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Blocked, Choice, Hint } from "./controller-ui";
import { Art, Paper, ResourceIcon } from "./look";
import { INVENTION_TEXT, RESOURCE_NAME } from "./texts";
import { RESOURCES, type InventionCard, type Resource } from "./types";

function Card({
  card,
  blocked,
  sender,
  readOnly,
}: PhaseProps & { card: InventionCard; blocked: string | null; readOnly: boolean }) {
  const [picks, setPicks] = useState<readonly Resource[]>([]);
  const { name, effect } = INVENTION_TEXT[card.kind];
  const bellows = card.kind === "bellows";
  const complete = !bellows || picks.length === BELLOWS_PICKS;

  const play = () =>
    sender.send({
      type: "play_invention",
      cardId: card.id,
      ...(bellows ? { picks: [...picks] } : {}),
    });

  return (
    <Paper className="flex shrink-0 flex-col gap-2 p-3">
      <h3 className="flex items-center gap-2 text-lg font-black leading-tight">
        <Art src={INVENTION_ART[card.kind]} className="size-12" /> {name}
      </h3>
      <p className="text-sm font-bold leading-snug">{effect}</p>
      {!readOnly && !blocked && bellows && (
        <>
          <p className="flex min-h-7 items-center gap-2 text-sm font-black">
            {T.pickTwo(picks.length, BELLOWS_PICKS)}
            {picks.map((r, i) => (
              <ResourceIcon key={i} resource={r} label={RESOURCE_NAME[r]} className="h-6! w-6!" />
            ))}
          </p>
          <div className="grid grid-cols-5 gap-1">
            {RESOURCES.map((r) => (
              <Choice
                key={r}
                aria-label={RESOURCE_NAME[r]}
                disabled={picks.length >= BELLOWS_PICKS}
                onClick={() => setPicks([...picks, r])}
              >
                <ResourceIcon resource={r} className="h-8! w-8!" />
              </Choice>
            ))}
          </div>
          {picks.length > 0 && (
            <Action tone="outline" onClick={() => setPicks([])}>
              {T.clear}
            </Action>
          )}
        </>
      )}
      {!readOnly && blocked && <Blocked reason={blocked} />}
      {!readOnly && (
        <Action
          tone="good"
          disabled={blocked !== null || !complete || sender.locked}
          onClick={play}
        >
          {T.play}
        </Action>
      )}
    </Paper>
  );
}

export function Inventions({ readOnly = false, ...props }: PhaseProps & { readOnly?: boolean }) {
  const cards = props.view.mine?.inventions ?? [];
  if (cards.length === 0) return <Hint>{readOnly ? T.noInventionsWaiting : T.noInventions}</Hint>;
  return (
    <>
      {cards.map(({ card, blocked }) => (
        <Card key={card.id} {...props} card={card} blocked={blocked} readOnly={readOnly} />
      ))}
    </>
  );
}
