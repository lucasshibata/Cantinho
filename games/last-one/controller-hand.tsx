import { cn } from "@party-games/ui";
import { cardName } from "./card-name";
import { CardView } from "./card-view";
import type { PlayerView } from "./types";

/**
 * My cards in a grid that scrolls by itself (`--lo-card` is the card width, see controller.tsx).
 * The ones that can be played now stand out. In a mass discard each chosen card shows its place in
 * the order, because the last one stays on top.
 */
export function Hand({
  view,
  selectedIds,
  groupIds,
  onTap,
}: {
  view: PlayerView;
  /** In the order they were chosen. */
  selectedIds: readonly string[];
  /** Cards that may still join the chosen ones. */
  groupIds: readonly string[];
  onTap: (id: string) => void;
}) {
  const choosing = selectedIds.length > 0;
  return (
    <ul
      aria-label="Suas cartas"
      className="grid min-h-0 flex-1 touch-manipulation auto-rows-max grid-cols-[repeat(auto-fill,minmax(var(--lo-card),1fr))] content-start justify-items-center gap-x-1 gap-y-3 overflow-y-auto px-1 py-3"
    >
      {view.hand.map((card) => {
        const playable = view.playableIds.includes(card.id);
        const joins = groupIds.includes(card.id);
        const order = selectedIds.indexOf(card.id);
        const selected = order >= 0;
        const usable = playable || joins || selected;
        return (
          <li key={card.id}>
            <button
              type="button"
              disabled={!usable}
              aria-pressed={selected}
              aria-label={`${cardName(card)}${usable ? "" : " (não dá para jogar agora)"}`}
              onClick={() => onTap(card.id)}
              className={cn(
                "relative block rounded-lg transition-transform",
                playable && "-translate-y-1 ring-4 ring-pop-yellow",
                joins && "-translate-y-1 ring-4 ring-emerald-400",
                selected && "-translate-y-2 ring-4 ring-white",
              )}
            >
              <CardView card={card} width="var(--lo-card)" dimmed={view.myTurn && !usable} />
              {choosing && selected && selectedIds.length > 1 && (
                <span className="absolute -right-1 -top-2 grid size-7 place-items-center rounded-full bg-white text-xl leading-none text-ink">
                  {order + 1}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
