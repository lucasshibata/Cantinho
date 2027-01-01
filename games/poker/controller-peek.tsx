import { useEffect, useRef, useState, type PointerEvent } from "react";
import { CardView } from "./card-view";
import type { Card } from "./types";

/**
 * My two cards, face down until held. While hidden, neither the cards nor the hand name exist in
 * the DOM. `touch-action: none` only on the cards, so nothing around stops scrolling.
 */
export function PeekCards({ cards, handName, handNo }: { cards: readonly Card[]; handName: string | null; handNo: number }) {
  const key = `${handNo}:${cards.join()}`;
  // Holding is tied to the hand it started on: a new deal is born hidden.
  const [held, setHeld] = useState<string | null>(null);
  const peeking = held === key;

  useEffect(() => {
    const hide = () => setHeld(null);
    window.addEventListener("blur", hide);
    window.addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("blur", hide);
      window.removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);

  // Canceling the touch itself is what stops the long press of the phone (its buzz, text selection and
  // menu): `user-select` and `contextmenu` are too late. React's `onTouchStart` is passive and cannot.
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = button.current;
    const cancel = (e: TouchEvent) => e.preventDefault();
    element?.addEventListener("touchstart", cancel, { passive: false });
    return () => element?.removeEventListener("touchstart", cancel);
  }, []);

  const press = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    // The finger may slide off the card: it still releases here.
    e.currentTarget.setPointerCapture(e.pointerId);
    setHeld(key);
  };
  const release = () => setHeld(null);
  const width = "min(42cqw, calc((100cqh - 1.75rem) * 0.714), 7.5rem)";

  return (
    <div className="flex min-h-0 flex-1 select-none flex-col items-center justify-center gap-1 [-webkit-touch-callout:none] [container-type:size]">
      <button
        ref={button}
        type="button"
        aria-label="Segure para espiar suas cartas"
        onPointerDown={press}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => (e.key === " " || e.key === "Enter") && setHeld(key)}
        onKeyUp={release}
        onBlur={release}
        className="flex shrink-0 touch-none select-none gap-2 rounded-xl [-webkit-touch-callout:none]"
      >
        {cards.map((card, i) => (
          // The key never carries the card: a fresh face is drawn only while held.
          <CardView key={i} card={peeking ? card : null} width={width} className="pointer-events-none" />
        ))}
      </button>
      <p className="h-5 max-w-full shrink-0 select-none truncate text-center text-lg leading-5" aria-live="off">
        {peeking ? <span className="text-pop-yellow">{handName ?? " "}</span> : <span className="text-white/80">Segure para espiar</span>}
      </p>
    </div>
  );
}
