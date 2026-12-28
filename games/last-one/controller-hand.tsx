import { cn } from "@party-games/ui";
import { cardName } from "./card-name";
import { CardView } from "./card-view";
import type { PlayerView } from "./types";

/** My cards in a grid that scrolls by itself. The ones that can be played now stand out. */
export function Hand({
  view,
  selectedId,
  onSelect,
}: {
  view: PlayerView;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  return (
    <ul
      aria-label="Suas cartas"
      className="grid min-h-0 flex-1 touch-manipulation auto-rows-max grid-cols-5 content-start justify-items-center gap-x-1 gap-y-3 overflow-y-auto px-1 py-3"
    >
      {view.hand.map((card) => {
        const playable = view.playableIds.includes(card.id);
        const selected = card.id === selectedId;
        return (
          <li key={card.id}>
            <button
              type="button"
              disabled={!playable}
              aria-pressed={selected}
              aria-label={`${cardName(card)}${playable ? "" : " (não dá para jogar agora)"}`}
              onClick={() => onSelect(selected ? null : card.id)}
              className={cn(
                "block rounded-lg transition-transform",
                playable && "-translate-y-1 ring-4 ring-pop-yellow",
                selected && "-translate-y-2 ring-white",
              )}
            >
              <CardView card={card} width="min(16.5vw, 4.5rem)" dimmed={view.myTurn && !playable} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
