"use client";

import { Icon, cn } from "@party-games/ui";
import { useState } from "react";
import { CardGrid, type CellLook } from "./card-grid";
import type { BingoPrefs } from "./controller-prefs";
import { MAX_CARDS_PER_PLAYER } from "./constants";
import { stageLabel } from "./texts";
import type { CheckView, PlayerCardView, PlayerView } from "./types";

/* Cartelas do celular: uma grande, ou várias em grade/abas, com o estado de cada uma. */

function cardNote(card: PlayerCardView): { text: string; won: boolean } {
  if (card.wonStages.length > 0) {
    return { text: `Ganhou: ${card.wonStages.map(stageLabel).join(", ")}`, won: true };
  }
  if (card.missing === 0) return { text: "Complete! Grite BINGO!", won: false };
  return { text: card.missing === 1 ? "Falta 1" : `Faltam ${card.missing}`, won: false };
}

function winCellsOf(checks: readonly CheckView[], cardId: string, me: string): Set<number> {
  const out = new Set<number>();
  for (const c of checks) {
    if (c.playerId === me && c.cardId === cardId && c.result === "win") for (const i of c.winCells) out.add(i);
  }
  return out;
}

function SingleCard({
  card,
  big,
  compact,
  prefs,
  visible,
  winIdx,
  onMark,
}: {
  card: PlayerCardView;
  big: boolean;
  compact: boolean;
  prefs: BingoPrefs;
  visible: ReadonlySet<number>;
  winIdx: ReadonlySet<number>;
  onMark?: (n: number, on: boolean) => void;
}) {
  const marks = new Set(card.marks);
  const note = cardNote(card);
  const lookOf = (n: number, index: number): CellLook => {
    if (n === 0) return "marked";
    if (winIdx.has(index)) return "win";
    if (prefs.autoMark) return visible.has(n) ? "marked" : "plain";
    if (marks.has(n)) return "marked";
    return visible.has(n) ? "drawn" : "plain";
  };
  const size = compact ? "text-[min(3.4vw,1.1rem)]" : big ? "text-[min(8vw,2.6rem)]" : "text-[min(7vw,2.25rem)]";
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <CardGrid
        cells={card.cells}
        className={cn("w-full", size)}
        marker={prefs.marker}
        winAnimation
        lookOf={lookOf}
        onCell={onMark ? (n) => onMark(n, !marks.has(n)) : undefined}
      />
      <div className="flex items-center justify-between gap-1 px-1 text-xs font-bold text-white/85">
        <span>#{card.id}</span>
        <span className={cn("rounded-full px-2 py-0.5", note.won ? "bg-emerald-500 text-white" : card.missing <= 1 ? "bg-amber-300 text-ink" : "bg-ink-2/85")}>
          {note.text}
        </span>
      </div>
    </div>
  );
}

export function CardsArea({
  view,
  me,
  prefs,
  visible,
  interactive,
  onMark,
}: {
  view: PlayerView;
  me: string;
  prefs: BingoPrefs;
  /** Números já revelados (a bolinha nova espera a TV). */
  visible: ReadonlySet<number>;
  interactive: boolean;
  onMark: (cardId: string, n: number, on: boolean) => void;
}) {
  const [tab, setTab] = useState(0);
  const cards = view.cards;
  if (cards.length === 0) return null;
  const active = Math.min(tab, cards.length - 1);
  const mark = (card: PlayerCardView) =>
    interactive && !prefs.autoMark ? (n: number, on: boolean) => onMark(card.id, n, on) : undefined;
  const render = (card: PlayerCardView, big: boolean, compact: boolean) => (
    <SingleCard
      key={card.id}
      card={card}
      big={big}
      compact={compact}
      prefs={prefs}
      visible={visible}
      winIdx={winCellsOf(view.checks, card.id, me)}
      onMark={mark(card)}
    />
  );

  const first = cards[0];
  const current = cards[active];
  if (!first || !current) return null;
  if (cards.length === 1) return render(first, prefs.bigCard, false);

  if (prefs.bigCard) {
    return (
      <div className="flex flex-col gap-2">
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cards.length}, minmax(0, 1fr))` }}>
          {cards.map((card, i) => (
            <button
              key={card.id}
              type="button"
              aria-pressed={i === active}
              onClick={() => setTab(i)}
              className={cn(
                "touch-manipulation rounded-2xl px-2 py-2 text-base font-black ring-2",
                i === active ? "bg-amber-300 text-ink ring-amber-200" : "bg-ink-2/85 text-white ring-white/30",
              )}
            >
              Cartela {i + 1}
              {card.wonStages.length > 0 && <Icon name="trophy" className="ml-1 inline" />}
            </button>
          ))}
        </div>
        {render(current, true, false)}
      </div>
    );
  }

  return <div className="grid grid-cols-2 gap-2">{cards.map((card) => render(card, false, true))}</div>;
}

/** Escolha de quantas cartelas (só no setup). */
export function CardCountPicker({
  count,
  onPick,
}: {
  count: number;
  onPick: (count: number) => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-ink-2/85 p-3 ring-1 ring-white/20">
      <span className="text-lg font-black text-white">Quantas cartelas você quer?</span>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${MAX_CARDS_PER_PLAYER}, minmax(0, 1fr))` }}>
        {Array.from({ length: MAX_CARDS_PER_PLAYER }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={n === count}
            onClick={() => onPick(n)}
            className={cn(
              "min-h-14 touch-manipulation rounded-2xl text-3xl font-black ring-2 transition-transform active:scale-95",
              n === count ? "bg-amber-300 text-ink ring-amber-200" : "bg-ink-2/85 text-white ring-white/30",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}


