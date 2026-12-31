"use client";

import { cn } from "@party-games/ui";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { CardView, cardName } from "./card-view";
import { isPlayDrag, isTap } from "./controller-logic";
import type { Card, HandSlot, PlayerView } from "./types";

/** Only on the cards themselves: no scrolling, no callout, no selection while holding. */
const HOLD_STYLE: CSSProperties = { touchAction: "none", WebkitTouchCallout: "none", WebkitUserSelect: "none" };

const isHoldKey = (e: KeyboardEvent) => e.key === " " || e.key === "Enter";

interface Drag {
  slot: number;
  pointerId: number;
  x: number;
  y: number;
  at: number;
  dx: number;
  dy: number;
}

/**
 * My cards, face down until a finger is on them. Dragging one up plays it; a quick tap selects it
 * (for the "Jogar" button, for whoever cannot drag).
 */
export function Hand({
  slots,
  canPlay,
  faceDown,
  peeking,
  onPeek,
  selected,
  onSelect,
  onPlay,
  sentSlot,
}: {
  slots: HandSlot[];
  canPlay: boolean;
  faceDown: boolean;
  peeking: boolean;
  onPeek: (on: boolean) => void;
  selected: number | null;
  onSelect: (slot: number | null) => void;
  onPlay: (slot: number) => void;
  /** Just played: hidden until the server answers. */
  sentSlot: number | null;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const update = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };
  // The peek was dropped from outside (blur, hidden page): the drag goes with it.
  useEffect(() => {
    if (!peeking) update(null);
  }, [peeking]);

  const down = (slot: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    update({ slot, pointerId: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0, dy: 0 });
    onPeek(true);
  };
  const move = (e: PointerEvent) => {
    const d = dragRef.current;
    if (d?.pointerId !== e.pointerId) return;
    update({ ...d, dx: e.clientX - d.x, dy: e.clientY - d.y });
  };
  const end = (e: PointerEvent, released: boolean) => {
    const d = dragRef.current;
    if (d?.pointerId !== e.pointerId) return;
    update(null);
    onPeek(false);
    if (!released) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (canPlay && isPlayDrag(dx, dy)) onPlay(d.slot);
    else if (isTap(dx, dy, e.timeStamp - d.at)) onSelect(selected === d.slot ? null : d.slot);
  };

  const ready = drag !== null && canPlay && isPlayDrag(drag.dx, drag.dy);
  return (
    <div className="relative flex min-h-[4.5rem] flex-1 items-end justify-center" style={{ containerType: "size" }}>
      {ready && (
        <p className="pointer-events-none absolute inset-x-0 top-0 z-30 mx-auto w-fit rounded-full bg-pop-yellow px-4 text-2xl text-ink ring-2 ring-ink">
          {faceDown ? "Solte para jogar encoberta" : "Solte para jogar"}
        </p>
      )}
      {slots.length === 0 && <p className="self-center text-xl">Sem cartas na mão.</p>}
      <div className="flex items-end justify-center gap-[3cqw]" aria-label="Sua mão" role="group">
        {slots.map((s, i) => {
          const held = drag?.slot === s.slot;
          const picked = selected === s.slot;
          const shown = peeking ? s.card : null;
          return (
            <button
              key={s.slot}
              type="button"
              aria-pressed={picked}
              aria-label={`Carta ${i + 1}${shown ? `: ${cardName(shown)}` : ", virada"}. Segure para espiar; toque para escolher.`}
              onPointerDown={down(s.slot)}
              onPointerMove={move}
              onPointerUp={(e) => end(e, true)}
              onPointerCancel={(e) => end(e, false)}
              onLostPointerCapture={(e) => end(e, false)}
              onContextMenu={(e) => e.preventDefault()}
              onKeyDown={(e) => isHoldKey(e) && onPeek(true)}
              onKeyUp={(e) => isHoldKey(e) && onPeek(false)}
              onBlur={() => onPeek(false)}
              // Keyboard and screen readers (pointer taps are handled on release).
              onClick={(e) => e.detail === 0 && onSelect(picked ? null : s.slot)}
              className={cn(
                "relative select-none rounded-[0.5rem] outline-offset-2 focus-visible:outline focus-visible:outline-4 focus-visible:outline-pop-cyan",
                !held && "transition-transform duration-200",
                sentSlot === s.slot && "opacity-20",
              )}
              style={{
                ...HOLD_STYLE,
                zIndex: held ? 20 : 1,
                transform: held ? `translate(${drag.dx}px, ${drag.dy}px) scale(1.08)` : picked ? "translateY(-0.6rem)" : undefined,
              }}
            >
              <CardView
                card={shown}
                width="min(29cqw, 64cqh)"
                manilha={shown ? s.manilha : null}
                className={cn("pointer-events-none rounded-[0.5rem]", (picked || (held && ready)) && "ring-4 ring-pop-yellow")}
              />
              {faceDown && (picked || held) && (
                <span className="pointer-events-none absolute inset-x-0 bottom-1 mx-auto w-fit rounded-full bg-ink px-2 text-base leading-tight">
                  encoberta
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Mão de 11/10: the partners' cards, also only while somebody holds. */
export function PartnerHands({
  view,
  peeking,
  onPeek,
}: {
  view: PlayerView;
  peeking: boolean;
  onPeek: (on: boolean) => void;
}) {
  if (!view.partnerHands?.length) return null;
  const nameOf = (id: string) => view.seats.find((s) => s.playerId === id)?.name ?? "Parceiro";
  const card = (c: Card) => <CardView key={c.id} card={peeking ? c : null} width="2.4rem" className="pointer-events-none" />;
  return (
    <button
      type="button"
      aria-label="Cartas dos parceiros: segure para espiar"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onPeek(true);
      }}
      onPointerUp={() => onPeek(false)}
      onPointerCancel={() => onPeek(false)}
      onLostPointerCapture={() => onPeek(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => isHoldKey(e) && onPeek(true)}
      onKeyUp={(e) => isHoldKey(e) && onPeek(false)}
      onBlur={() => onPeek(false)}
      className="flex w-full select-none justify-around gap-2 rounded-2xl bg-ink-3 px-2 py-1 ring-2 ring-white/30"
      style={HOLD_STYLE}
    >
      {view.partnerHands.map((p) => (
        <span key={p.playerId} className="flex min-w-0 flex-col items-center">
          <span className="max-w-32 truncate text-base leading-tight">{nameOf(p.playerId)}</span>
          <span className="flex gap-1">{p.cards.map(card)}</span>
        </span>
      ))}
    </button>
  );
}
