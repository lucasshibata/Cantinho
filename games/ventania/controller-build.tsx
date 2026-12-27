"use client";

import { Icon, cn } from "@party-games/ui";
import { useState } from "react";
import { total } from "./bundle";
import { BaseIcon } from "./board-map";
import type { PhaseProps } from "./controller-props";
import { T } from "./controller-texts";
import { Blocked, useArmed } from "./controller-ui";
import { BundleLine, Paper } from "./look";
import { BUILD_NAME } from "./texts";
import type { BuildKind, BuildOption, Bundle } from "./types";
import type { MapKind } from "./controller-target";

function Cost({ value }: { value: Bundle }) {
  return total(value) === 0 ? <span>{T.free}</span> : <BundleLine value={value} />;
}

function KindIcon({ kind }: { kind: BuildKind }) {
  if (kind === "outpost" || kind === "village" || kind === "citadel") {
    return <BaseIcon kind={kind} className="h-8! w-8!" />;
  }
  const name = kind === "bridge" ? "walk" : kind === "order" ? "scroll" : "sparkles";
  return (
    <span className="flex size-8 shrink-0 items-center justify-center text-2xl">
      <Icon name={name} />
    </span>
  );
}

function Row({
  disabled,
  armed = false,
  expanded,
  onClick,
  children,
}: {
  disabled: boolean;
  armed?: boolean;
  expanded?: boolean;
  onClick(): void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-expanded={expanded}
      onClick={onClick}
      className="block w-full shrink-0 touch-manipulation text-left"
    >
      <Paper
        className={cn(
          "flex min-h-12 items-center gap-2 px-2.5 py-1.5",
          disabled && "opacity-70",
          armed && "bg-amber-300!",
        )}
      >
        {children}
      </Paper>
    </button>
  );
}

function Orders({ view, sender }: PhaseProps) {
  const { armed, tap } = useArmed();
  const options = view.mine?.build?.orders ?? [];
  return (
    <ul className="flex shrink-0 flex-col gap-1.5 pl-3">
      {view.orders.map(({ card, deliveredBy }) => {
        const option = options.find((o) => o.orderId === card.id);
        const reason = deliveredBy !== null ? T.delivered : (option?.blocked ?? null);
        return (
          <li key={card.id}>
            <Row
              disabled={!option || reason !== null || sender.locked}
              armed={armed === card.id}
              onClick={() =>
                tap(card.id, () =>
                  sender.send({ type: "build", action: { kind: "order", orderId: card.id } }),
                )
              }
            >
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-2 text-sm font-black">
                  <span className="truncate">{card.name}</span>
                  <span className="whitespace-nowrap">{T.prestigeValue(card.prestige)}</span>
                </span>
                <Cost value={option?.cost ?? card.cost} />
                {reason && <Blocked reason={reason} />}
                {armed === card.id && <span className="block text-sm">{T.tapAgain}</span>}
              </span>
            </Row>
          </li>
        );
      })}
    </ul>
  );
}

export function BuildList(props: PhaseProps & { onPick(kind: MapKind): void }) {
  const { view, sender, onPick } = props;
  const [ordersOpen, setOrdersOpen] = useState(false);
  const { armed, tap } = useArmed();

  const choose = ({ kind }: BuildOption) => {
    if (kind === "order") setOrdersOpen((open) => !open);
    else if (kind === "invention")
      tap(kind, () => sender.send({ type: "build", action: { kind } }));
    else onPick(kind);
  };

  return (
    <>
      {view.mine?.build?.options.map((option) => {
        const isOrder = option.kind === "order";
        return (
          <div key={option.kind} className="flex shrink-0 flex-col gap-1.5">
            <Row
              // The orders can always be read, even when none can be delivered.
              disabled={!isOrder && (option.blocked !== null || sender.locked)}
              armed={armed === option.kind}
              {...(isOrder ? { expanded: ordersOpen } : {})}
              onClick={() => choose(option)}
            >
              <KindIcon kind={option.kind} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="flex flex-wrap items-center justify-between gap-x-2 text-base font-black">
                  {BUILD_NAME[option.kind]}
                  {option.cost ? <Cost value={option.cost} /> : <span>{T.varies}</span>}
                </span>
                {option.blocked && <Blocked reason={option.blocked} />}
                {armed === option.kind && <span className="block text-sm">{T.tapAgain}</span>}
              </span>
            </Row>
            {isOrder && ordersOpen && <Orders {...props} />}
          </div>
        );
      })}
    </>
  );
}
