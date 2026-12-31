import { cn } from "@party-games/ui";
import { chips } from "./format";

/** A chip seen from above. Sized by the surrounding font. */
export function ChipDisc({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-[1em] shrink-0 rounded-full border-[0.18em] border-dashed border-white bg-rose-600 ring-[0.08em] ring-ink",
        className,
      )}
    />
  );
}

export function DealerButton() {
  return (
    <span
      role="img"
      aria-label="Botão do dealer"
      className="grid size-[2.2em] place-items-center rounded-full bg-white text-ink ring-[0.2em] ring-ink"
    >
      <span className="text-[1.4em] leading-none">D</span>
    </span>
  );
}

export function ChipAmount({ amount, className }: { amount: number; className?: string }) {
  return (
    <span
      className={cn(
        "flex items-center gap-[0.3em] whitespace-nowrap rounded-full bg-ink/85 py-[0.05em] pl-[0.3em] pr-[0.6em] tabular-nums text-white",
        className,
      )}
    >
      <ChipDisc />
      {chips(amount)}
    </span>
  );
}
