"use client";

import { Icon } from "@party-games/ui";
import { useState } from "react";
import { BELLOWS_PICKS } from "./constants";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Choice, Hint, WARN } from "./controller-ui";
import { Paper, ResourceIcon } from "./look";
import type { Sector } from "./map";
import { INVENTION_TEXT, RESOURCE_NAME, SECTOR_NAME } from "./texts";
import { RESOURCES, type InventionCard, type Resource } from "./types";

function Card({
  card,
  blocked,
  view,
  sender,
}: PhaseProps & { card: InventionCard; blocked: string | null }) {
  const [picks, setPicks] = useState<readonly Resource[]>([]);
  const [sector, setSector] = useState<Sector | null>(null);
  const { name, effect } = INVENTION_TEXT[card.kind];
  const sectors = view.mine?.vaneSectors ?? [];
  const chosen = sector !== null && sectors.includes(sector) ? sector : null;
  const complete =
    card.kind === "bellows"
      ? picks.length === BELLOWS_PICKS
      : card.kind === "vane"
        ? chosen !== null
        : true;

  const play = () =>
    sender.send({
      type: "play_invention",
      cardId: card.id,
      ...(card.kind === "bellows" ? { picks: [...picks] } : {}),
      ...(card.kind === "vane" && chosen !== null ? { sector: chosen } : {}),
    });

  return (
    <Paper className="flex flex-col gap-2 p-3">
      <h3 className="text-lg font-black leading-tight">
        <Icon name="sparkles" /> {name}
      </h3>
      <p className="text-sm font-bold leading-snug">{effect}</p>
      {!blocked && card.kind === "bellows" && (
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
      {!blocked && card.kind === "vane" && (
        <>
          <p className="text-sm font-black">{T.pickSector}</p>
          <div className="grid grid-cols-2 gap-1.5">
            {sectors.map((s) => (
              <Choice key={s} selected={chosen === s} onClick={() => setSector(s)}>
                {SECTOR_NAME[s]}
              </Choice>
            ))}
          </div>
        </>
      )}
      {blocked && (
        <p className="text-sm font-black" style={{ color: WARN }}>
          <Icon name="warning" /> {blocked}
        </p>
      )}
      <Action tone="good" disabled={blocked !== null || !complete || sender.locked} onClick={play}>
        {T.play}
      </Action>
    </Paper>
  );
}

export function Inventions(props: PhaseProps) {
  const cards = props.view.mine?.inventions ?? [];
  if (cards.length === 0) return <Hint>{T.noInventions}</Hint>;
  return (
    <>
      {cards.map(({ card, blocked }) => (
        <Card key={card.id} {...props} card={card} blocked={blocked} />
      ))}
    </>
  );
}
