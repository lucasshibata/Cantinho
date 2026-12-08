import { cn } from "./cn";

export interface RoomCodeBadgeProps {
  code: string;
  size?: "md" | "xl";
  className?: string;
}

/** Room code displayed letter by letter on bold tiles. */
export function RoomCodeBadge({ code, size = "md", className }: RoomCodeBadgeProps) {
  return (
    <div
      className={cn("flex items-center gap-2", className)}
      aria-label={`Código da sala ${code.split("").join(" ")}`}
    >
      {code.split("").map((letter, index) => (
        <span
          key={`${index}-${letter}`}
          aria-hidden="true"
          className={cn(
            "flex items-center justify-center rounded-2xl bg-pop-yellow font-black text-ink shadow-[0_6px_0_0_rgba(0,0,0,0.4)]",
            size === "md" ? "h-14 w-12 text-4xl" : "h-28 w-24 text-8xl",
          )}
        >
          {letter}
        </span>
      ))}
    </div>
  );
}
