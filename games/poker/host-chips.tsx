import { cn } from "@party-games/ui";
import { ART, chipArt } from "./art";
import { chips } from "./format";
import { Picture } from "./look";

/** Round marker of the table, with its letters on it. */
function Marker({ src, label, children }: { src: string; label: string; children: string }) {
  return (
    <span role="img" aria-label={label} className="relative grid size-[2.5em] place-items-center text-ink">
      <Picture src={src} className="absolute inset-0 size-full" />
      <span className={cn("relative leading-none", children.length > 1 ? "text-[1.15em]" : "text-[1.5em]")}>{children}</span>
    </span>
  );
}

export function DealerButton() {
  return (
    <Marker src={ART.dealer} label="Botão do dealer">
      D
    </Marker>
  );
}

export function BlindMarker({ blind }: { blind: "SB" | "BB" }) {
  return (
    <Marker src={blind === "SB" ? ART.small : ART.big} label={blind === "SB" ? "Small blind" : "Big blind"}>
      {blind}
    </Marker>
  );
}

/** `big`: the big blind, that gives the color of the chip. */
export function ChipAmount({ amount, big, className }: { amount: number; big: number; className?: string }) {
  return (
    <span
      className={cn(
        "flex items-center gap-[0.3em] whitespace-nowrap rounded-full bg-ink/85 py-[0.05em] pl-[0.1em] pr-[0.6em] tabular-nums text-white",
        className,
      )}
    >
      <Picture src={chipArt(amount, big)} className="-my-[0.2em] size-[1.6em]" />
      {chips(amount)}
    </span>
  );
}
