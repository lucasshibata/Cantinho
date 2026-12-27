import { cn } from "@party-games/ui";
import type { ReactNode } from "react";
import type { MascotPose } from "./art";
import { Mascot, SURFACE } from "./look";

/** Vibração é opcional (não existe no Safari do iPhone). */
export function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined") navigator.vibrate?.(pattern);
}

export function Message({
  pose,
  title,
  children,
}: {
  pose: MascotPose;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <div
        role="status"
        className={cn(
          SURFACE,
          "mx-1 my-auto flex shrink-0 flex-col items-center gap-2 p-6 text-center break-words [overflow-wrap:anywhere]",
        )}
      >
        <Mascot pose={pose} className="size-[min(11rem,20dvh)]" />
        <p className="max-w-full text-balance text-2xl font-black">{title}</p>
        {children && <div className="max-w-full text-lg font-bold text-white/85">{children}</div>}
      </div>
    </div>
  );
}
