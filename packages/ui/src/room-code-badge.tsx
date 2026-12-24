import { cn } from "./cn";

export interface RoomCodeBadgeProps {
  code: string;
  size?: "md" | "xl";
  className?: string;
}

/** Room code displayed letter by letter, in the arcade style of the titles, on violet tiles. */
export function RoomCodeBadge({ code, size = "md", className }: RoomCodeBadgeProps) {
  return (
    <div
      className={cn("flex items-center gap-1.5", className)}
      aria-label={`Código da sala ${code.split("").join(" ")}`}
    >
      {code.split("").map((letter, index) => (
        <span
          key={`${index}-${letter}`}
          aria-hidden="true"
          className={cn(
            // The font leaves its last column (1/8 em) empty: the left padding centers the letter. The top
            // one makes up for the dark base of the tile.
            "title-pop flex items-center justify-center pl-[0.125em] pt-[0.125em] rounded-xl bg-violet-700 shadow-[0_5px_0_0_#3b0f87]",
            // The md width shrinks so the six tiles fit in a 320 px phone.
            size === "md"
              ? "h-14 w-[min(3rem,calc((100vw-4.5rem)/6))] text-[2rem]"
              : "h-28 w-28 text-7xl",
          )}
        >
          {letter}
        </span>
      ))}
    </div>
  );
}
