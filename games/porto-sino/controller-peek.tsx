import { Icon, cn } from "@party-games/ui";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { InfluenceCard } from "./look";
import { CHARACTER_NAME } from "./text";
import type { Card } from "./types";

/**
 * My hidden influences, face down until held. While hidden, no face nor name exists in the DOM.
 * `touch-action: none` only on the cards, so nothing around stops scrolling.
 */
export function PeekCards({
  cards,
  width,
  selectedIds = [],
}: {
  cards: readonly Card[];
  width: string;
  /** Marked by position, so a choice can be told while face down. */
  selectedIds?: readonly string[];
}) {
  const key = cards.map((c) => c.id).join();
  // Holding is tied to the hand it started on: new cards are born hidden.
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

  return (
    <div className="flex shrink-0 select-none flex-col items-center gap-0.5 [-webkit-touch-callout:none]">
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
        className="flex min-h-11 shrink-0 touch-none select-none gap-2 rounded-xl p-1 [-webkit-touch-callout:none]"
      >
        {cards.map((card, i) => (
          // The key never carries the card: a fresh face is drawn only while held.
          <InfluenceCard
            key={i}
            character={peeking ? card.character : null}
            width={width}
            className={cn("pointer-events-none", selectedIds.includes(card.id) && "rounded-lg outline outline-4 outline-pop-yellow")}
          />
        ))}
      </button>
      <p className="h-5 max-w-full truncate text-center text-base leading-5" aria-live="off">
        {peeking ? (
          <span className="text-pop-yellow">{cards.map((c) => CHARACTER_NAME[c.character]).join(" e ")}</span>
        ) : (
          <span className="text-white/80">
            <Icon name="eye" /> Segure para espiar
          </span>
        )}
      </p>
    </div>
  );
}
