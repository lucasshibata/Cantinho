"use client";

import { Icon } from "@party-games/ui";
import { useState } from "react";
import { MAX_ACTIONS } from "./constants";
import { edgeName, isleName } from "./controller-labels";
import type { PhaseProps } from "./controller-props";
import { ReadyFooter } from "./controller-ready";
import { TargetPicker, type TargetKind } from "./controller-target";
import { T } from "./controller-texts";
import { Hint, Screen, Title, WARN } from "./controller-ui";
import { BundleLine, Paper } from "./look";
import { ACTION_NAME } from "./texts";
import type { ActionOption, OrderOption, PlannedAction, PublicView } from "./types";

function describe(action: PlannedAction, view: PublicView): string {
  switch (action.kind) {
    case "bridge":
      return edgeName(action.edgeId, view.isles);
    case "workshop":
    case "atelier":
      return isleName(action.nodeId, view.isles);
    case "order":
      return view.orders.find((o) => o.card.id === action.orderId)?.card.name ?? "";
    case "invention":
      return "";
  }
}

function Blocked({ reason }: { reason: string }) {
  return (
    <span className="block text-sm font-black" style={{ color: WARN }}>
      <Icon name="warning" /> {reason}
    </span>
  );
}

function OptionButton({
  option,
  open,
  onClick,
  disabled,
}: {
  option: ActionOption;
  open?: boolean;
  onClick(): void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-expanded={open}
      onClick={onClick}
      className="block w-full touch-manipulation text-left"
    >
      <Paper
        className={`flex min-h-12 flex-col justify-center px-3 py-1.5 ${option.blocked ? "opacity-75" : ""}`}
      >
        <span className="flex items-center justify-between gap-2 text-base font-black">
          {ACTION_NAME[option.kind]}
          {option.cost && <BundleLine value={option.cost} empty="grátis" />}
        </span>
        {option.blocked && <Blocked reason={option.blocked} />}
      </Paper>
    </button>
  );
}

function Orders({
  orders,
  option,
  view,
  onPick,
}: {
  orders: OrderOption[];
  option: ActionOption;
  view: PublicView;
  onPick(id: string): void;
}) {
  return (
    <ul className="flex flex-col gap-1.5 pl-3">
      {orders.map((order) => {
        const card = view.orders.find((o) => o.card.id === order.orderId)?.card;
        const reason = order.blocked ?? option.blocked;
        return (
          <li key={order.orderId}>
            <button
              type="button"
              disabled={reason !== null}
              onClick={() => onPick(order.orderId)}
              className="block w-full touch-manipulation text-left"
            >
              <Paper className={`flex min-h-12 flex-col px-3 py-1.5 ${reason ? "opacity-75" : ""}`}>
                <span className="flex justify-between gap-2 text-sm font-black">
                  <span>{card?.name}</span>
                  <span className="whitespace-nowrap">
                    {card && T.prestigeValue(card.prestige)}
                  </span>
                </span>
                <BundleLine value={order.cost} />
                {reason && <Blocked reason={reason} />}
              </Paper>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function Planning(props: PhaseProps) {
  const { view, sender } = props;
  const [picking, setPicking] = useState<TargetKind | null>(null);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const planning = view.mine?.planning;
  if (!planning) return <Screen>{null}</Screen>;

  const add = (action: PlannedAction) => {
    sender.send({ type: "add_action", action });
    setPicking(null);
    setOrdersOpen(false);
  };
  const target = picking ? planning.options.find((o) => o.kind === picking) : undefined;
  if (picking && target && target.targets.length > 0 && !target.blocked) {
    return (
      <TargetPicker
        {...props}
        kind={picking}
        targets={target.targets}
        onAdd={add}
        onBack={() => setPicking(null)}
      />
    );
  }

  const choose = (option: ActionOption) => {
    if (option.kind === "order") setOrdersOpen((open) => !open);
    else if (option.kind === "invention") add({ kind: "invention" });
    else setPicking(option.kind);
  };

  return (
    <Screen footer={<ReadyFooter {...props} />}>
      <Title>{T.plan}</Title>
      <ol className="flex flex-col gap-1.5">
        {Array.from({ length: Math.max(MAX_ACTIONS, planning.plan.length) }, (_, i) => {
          const item = planning.plan[i];
          if (!item) {
            return (
              <li
                key={i}
                className="flex min-h-12 items-center justify-center rounded-xl border-2 border-dashed border-[#fff3dc]/60 text-sm font-bold"
              >
                {T.emptySlot(i + 1)}
              </li>
            );
          }
          return (
            <li key={i}>
              <Paper className="flex items-center gap-2 bg-amber-200! py-1 pr-1 pl-3">
                <span className="min-w-0 flex-1 text-sm font-black leading-tight">
                  {i + 1}ª {ACTION_NAME[item.action.kind]}{" "}
                  <BundleLine value={item.cost} empty="grátis" />
                  <span className="block text-xs font-bold">{describe(item.action, view)}</span>
                </span>
                <button
                  type="button"
                  aria-label={`${T.remove} ${ACTION_NAME[item.action.kind]}`}
                  disabled={sender.locked}
                  onClick={() => sender.send({ type: "remove_action", index: i })}
                  className="flex size-11 shrink-0 touch-manipulation items-center justify-center rounded-lg bg-[#5b3a78] text-xl text-white"
                >
                  <Icon name="close" />
                </button>
              </Paper>
            </li>
          );
        })}
      </ol>
      <Title>{T.actions}</Title>
      {planning.options.map((option) => (
        <div key={option.kind} className="flex flex-col gap-1.5">
          <OptionButton
            option={option}
            {...(option.kind === "order" ? { open: ordersOpen } : {})}
            disabled={option.kind !== "order" && (option.blocked !== null || sender.locked)}
            onClick={() => choose(option)}
          />
          {option.kind === "order" && ordersOpen && (
            <Orders
              orders={planning.orders}
              option={option}
              view={view}
              onPick={(orderId) => add({ kind: "order", orderId })}
            />
          )}
        </div>
      ))}
      {planning.options.length === 0 && <Hint>{T.lookAtTv}</Hint>}
    </Screen>
  );
}
