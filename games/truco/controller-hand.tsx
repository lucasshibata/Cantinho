"use client";

import { cn } from "@party-games/ui";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { frame } from "./art";
import { CardView, cardName } from "./card-view";
import { isPlayDrag, isTap } from "./controller-logic";
import type { Card, HandSlot, PlayerView } from "./types";

/** Only on the cards themselves: no scrolling, no callout, no selection while dragging. */
const DRAG_STYLE: CSSProperties = { touchAction: "none", WebkitTouchCallout: "none", WebkitUserSelect: "none" };

interface Drag {
  slot: number;
  pointerId: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/**
 * My cards, always face up (the server hides them only in the blind 11 a 11). Dragging one up plays
 * it; a tap selects it (for the "Jogar" button, for whoever cannot drag).
 */
export function Hand({
  slots,
  canPlay,
  faceDown,
  selected,
  onSelect,
  onPlay,
  sentSlot,
}: {
  slots: HandSlot[];
  canPlay: boolean;
  faceDown: boolean;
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
  // The page lost the focus mid-drag: the card goes back to the hand.
  useEffect(() => {
    const cancel = () => update(null);
    window.addEventListener("blur", cancel);
    return () => window.removeEventListener("blur", cancel);
  }, []);

  const down = (slot: number) => (e: PointerEvent<HTMLButtonElement>) => {
    if (dragRef.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    update({ slot, pointerId: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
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
    if (!released) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (canPlay && isPlayDrag(dx, dy)) onPlay(d.slot);
    else if (isTap(dx, dy)) onSelect(selected === d.slot ? null : d.slot);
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
          return (
            <button
              key={s.slot}
              type="button"
              aria-pressed={picked}
              aria-label={`Carta ${i + 1}${s.card ? `: ${cardName(s.card)}` : ", virada"}. Toque para escolher.`}
              onPointerDown={down(s.slot)}
              onPointerMove={move}
              onPointerUp={(e) => end(e, true)}
              onPointerCancel={(e) => end(e, false)}
              onLostPointerCapture={(e) => end(e, false)}
              onContextMenu={(e) => e.preventDefault()}
              // Keyboard and screen readers (pointer taps are handled on release).
              onClick={(e) => e.detail === 0 && onSelect(picked ? null : s.slot)}
              className={cn(
                "relative select-none rounded-[0.5rem] outline-offset-2 focus-visible:outline focus-visible:outline-4 focus-visible:outline-pop-cyan",
                !held && "transition-transform duration-200",
                sentSlot === s.slot && "opacity-20",
              )}
              style={{
                ...DRAG_STYLE,
                zIndex: held ? 20 : 1,
                transform: held ? `translate(${drag.dx}px, ${drag.dy}px) scale(1.08)` : picked ? "translateY(-0.6rem)" : undefined,
              }}
            >
              <CardView
                card={s.card}
                width="min(29cqw, 64cqh)"
                manilha={s.manilha}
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

/** Mão de 11/10: the partners' cards. */
export function PartnerHands({ view }: { view: PlayerView }) {
  if (!view.partnerHands?.length) return null;
  const nameOf = (id: string) => view.seats.find((s) => s.playerId === id)?.name ?? "Parceiro";
  const card = (c: Card) => <CardView key={c.id} card={c} width="2.4rem" />;
  return (
    <div
      role="group"
      aria-label="Cartas dos parceiros"
      className="flex w-full select-none justify-around gap-2 px-3 py-2"
      style={frame("board", "12px")}
    >
      {view.partnerHands.map((p) => (
        <span key={p.playerId} className="flex min-w-0 flex-col items-center">
          <span className="max-w-32 truncate text-base leading-tight">{nameOf(p.playerId)}</span>
          <span className="flex gap-1">{p.cards.map(card)}</span>
        </span>
      ))}
    </div>
  );
}
