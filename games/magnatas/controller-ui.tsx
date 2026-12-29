"use client";

import { cn } from "@party-games/ui";
import { useEffect, useState, type ReactNode } from "react";
import { buttonFrame, dialogFrame, ICON, PRESSED_CLASS, propertyArt, rowFrame, type ButtonColor } from "./art";
import { levelCost, mortgageValue, propertyAt, redeemCost } from "./board";
import { rentRows } from "./controller-logic";
import type { ConfirmRequest } from "./controller-props";
import { Art, Sign } from "./look";
import { levelText, money, type NameOf } from "./text";
import { propertyColor, propertyGroupName } from "./theme";
import type { PropertyInfo } from "./types";

/** Which frame of the art draws each kind of button. */
const TONES = {
  main: "green",
  good: "green",
  bad: "red",
  bid: "amber",
  trade: "violet",
  quiet: "blue",
} as const satisfies Record<string, ButtonColor>;

const FRAMED = "[text-shadow:0_2px_0_#0b0618]";

/** Small button of a list or of a choice: amber while it is on. */
export const chip = (on = false) => ({ className: `text-white ${FRAMED}`, style: buttonFrame(on ? "amber" : "blue", "10px", "3px") });

// `cn` doesn't merge classes, so sizes live here instead of being overridden by `className`.
const SIZES = {
  huge: "leading-tight min-h-24 gap-2 px-2 text-3xl",
  big: "leading-tight min-h-16 gap-2 px-2 text-2xl",
  medium: "leading-tight min-h-14 gap-2 px-2 text-xl",
  small: "min-h-13 gap-1.5 px-1 text-base leading-none min-[380px]:text-lg min-[380px]:leading-none",
  answer: "min-h-24 flex-col gap-1 px-1 py-1.5 text-balance text-xl leading-none",
  bid: "leading-tight min-h-16 flex-col px-1 text-xl",
  cell: "leading-tight min-h-11 min-w-[5.5rem] flex-1 flex-col text-base",
} as const;

const DEFAULT_SIZE = { main: "big", good: "medium", bad: "medium", bid: "bid", trade: "small", quiet: "small" } as const;

interface ActionProps {
  tone?: keyof typeof TONES;
  size?: keyof typeof SIZES;
  /** Why it can't be used: looks disabled but still answers a tap. */
  reason?: string | null;
  /** Waiting for the server. */
  locked?: boolean;
  explain?: (message: string) => void;
  onClick(): void;
  className?: string;
  children: ReactNode;
}

export function Action({ tone = "quiet", size = DEFAULT_SIZE[tone], reason = null, locked, explain, onClick, className, children }: ActionProps) {
  return (
    <button
      type="button"
      disabled={locked}
      aria-disabled={reason !== null}
      onClick={() => (reason === null ? onClick() : explain?.(reason))}
      className={cn(
        "flex w-full shrink-0 touch-manipulation select-none items-center justify-center text-center disabled:opacity-50",
        FRAMED,
        SIZES[size],
        reason === null ? "text-white" : "text-white/75",
        reason === null && (TONES[tone] === "green" ? PRESSED_CLASS : "active:brightness-75"),
        className,
      )}
      style={buttonFrame(reason === null ? TONES[tone] : "gray", size === "cell" ? "11px" : "16px", "4px")}
    >
      {children}
    </button>
  );
}

/** Counts down locally from the duration the server sent. Hidden without a clock. */
export function Clock({ remainingMs, limitMs, stepSeq }: { remainingMs: number | null; limitMs: number; stepSeq: number }) {
  const [left, setLeft] = useState(remainingMs ?? 0);
  useEffect(() => {
    if (remainingMs === null) return;
    setLeft(remainingMs);
    const start = performance.now();
    const id = setInterval(() => setLeft(Math.max(0, remainingMs - (performance.now() - start))), 200);
    return () => clearInterval(id);
  }, [remainingMs, stepSeq]);
  if (remainingMs === null) return null;
  const seconds = Math.ceil(left / 1000);
  const late = left <= 10_000;
  return (
    <div className="flex items-center gap-2" role="timer" aria-label={`${seconds} segundos`}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/20">
        <div
          className={cn("h-full rounded-full transition-[width] duration-200 ease-linear", late ? "bg-rose-500" : "bg-pop-yellow")}
          style={{ width: `${Math.min(100, (left / Math.max(1, limitMs)) * 100)}%` }}
        />
      </div>
      <span className="min-w-[2em] text-right text-xl leading-none tabular-nums">{seconds}</span>
    </div>
  );
}

/** A panel above the screen (deed or confirmation). */
function Overlay({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
      <div className="flex max-h-full w-full max-w-sm flex-col gap-2 overflow-y-auto p-1 text-white" style={dialogFrame()}>
        {children}
      </div>
    </div>
  );
}

export function Confirm({ request, onClose, locked }: { request: ConfirmRequest; onClose(): void; locked: boolean }) {
  return (
    <Overlay label={request.title}>
      <h2 className="text-center text-2xl leading-tight text-pop-yellow">{request.title}</h2>
      <p className="text-center text-lg leading-tight">{request.text}</p>
      <Action
        tone="good"
        locked={locked}
        onClick={() => {
          request.onConfirm();
          onClose();
        }}
      >
        <Sign src={ICON.yes} /> {request.label}
      </Action>
      <Action onClick={onClose}>
        <Sign src={ICON.no} /> Cancelar
      </Action>
    </Overlay>
  );
}

/** Title deed: price, rents (the current level highlighted) and costs. */
export function Deed({ id, info, nameOf }: { id: number; info?: PropertyInfo; nameOf: NameOf }) {
  const property = propertyAt(id);
  const lot = property.kind === "lot";
  // The "complete group" row sits between the empty lot and the first house.
  const current = lot && info?.ownerId && !info.mortgaged && info.level > 0 ? info.level + 1 : null;
  return (
    <div className="shrink-0" style={rowFrame()}>
      <div className="flex items-center gap-2 px-3 py-1 text-white" style={{ background: propertyColor(property) }}>
        <Art src={propertyArt(property)} className="size-16 rounded-xl bg-ink/70 p-0.5" />
        <div className="min-w-0">
        <p className="text-sm leading-tight [text-shadow:0_1px_2px_#000]">{propertyGroupName(property)}</p>
        <h3 className="text-2xl leading-tight [text-shadow:0_1px_2px_#000]">{property.name}</h3>
        </div>
      </div>
      <div className="px-3 py-2 text-base leading-tight">
        <p className="flex justify-between text-xl">
          <span>Preço</span>
          <span className="text-pop-yellow">{money(property.price)}</span>
        </p>
        {info && (
          <p>
            Dono: {info.ownerId ? nameOf(info.ownerId) : "Banco"}
            {info.mortgaged && " (hipotecada)"}
            {info.level > 0 && ` · ${levelText(info.level)}`}
          </p>
        )}
        <table className="my-1 w-full">
          <caption className="text-left text-white/70">Aluguel</caption>
          <tbody>
            {rentRows(property).map((row, i) => (
              <tr key={row.label} className={cn(i === current && "text-pop-yellow")}>
                <th scope="row" className="text-left font-normal">
                  {row.label}
                </th>
                <td className="text-right tabular-nums">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-white/80">
          {lot && `Construção ${money(levelCost(id))} · `}Hipoteca {money(mortgageValue(id))} · Quitar {money(redeemCost(id))}
        </p>
      </div>
    </div>
  );
}

export function DeedDialog({ id, info, nameOf, onClose }: { id: number; info?: PropertyInfo; nameOf: NameOf; onClose(): void }) {
  return (
    <Overlay label={propertyAt(id).name}>
      <Deed id={id} info={info} nameOf={nameOf} />
      <Action onClick={onClose}>
        <Sign src={ICON.no} /> Fechar
      </Action>
    </Overlay>
  );
}
