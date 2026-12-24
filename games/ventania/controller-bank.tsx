"use client";

import { useState } from "react";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Action, Choice, Hint, Title } from "./controller-ui";
import { ResourceIcon } from "./look";
import { RESOURCE_NAME } from "./texts";
import { RESOURCES, type Resource } from "./types";

export function Bank({ view, sender }: PhaseProps) {
  const [give, setGive] = useState<Resource | null>(null);
  const [get, setGet] = useState<Resource | null>(null);
  const mine = view.mine;
  if (!mine?.fair) return null;
  const { bankRate, sealTrades } = mine.fair;
  const short = give ? Math.max(0, bankRate - mine.resources[give]) : 0;
  const ready = give !== null && get !== null && give !== get && short === 0;

  const row = (
    selected: Resource | null,
    onPick: (r: Resource) => void,
    other: Resource | null,
    showHave: boolean,
  ) => (
    <div className="grid grid-cols-5 gap-1">
      {RESOURCES.map((r) => (
        <Choice
          key={r}
          selected={selected === r}
          disabled={other === r}
          aria-label={RESOURCE_NAME[r]}
          onClick={() => onPick(r)}
        >
          <ResourceIcon resource={r} className="h-8! w-8!" />
          <span className="text-[0.65rem]">{showHave ? mine.resources[r] : RESOURCE_NAME[r]}</span>
        </Choice>
      ))}
    </div>
  );

  return (
    <>
      <Title>{T.bankRate(bankRate)}</Title>
      {sealTrades > 0 && <Hint className="text-amber-200">{T.seal(sealTrades)}</Hint>}
      <Hint>{T.bankGive}</Hint>
      {row(give, setGive, get, true)}
      <Hint>{T.bankGet}</Hint>
      {row(get, setGet, give, false)}
      {give && short > 0 && <Hint className="text-amber-200">{T.missing(short, give)}</Hint>}
      <Action
        disabled={!ready || sender.locked}
        onClick={() => give && get && sender.send({ type: "bank_trade", give, get })}
      >
        {give && get ? T.bankTrade(bankRate, give, get) : T.bankPick}
      </Action>
    </>
  );
}
