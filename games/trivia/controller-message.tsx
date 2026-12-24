import { Icon, cn, type IconName } from "@party-games/ui";
import type { ReactNode } from "react";
import { SURFACE } from "./look";

/** Vibração é opcional (não existe no Safari do iPhone). */
export function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined") navigator.vibrate?.(pattern);
}

export function Message({
  icon,
  title,
  children,
  iconClassName,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
  iconClassName?: string;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
      <div
        role="status"
        className={cn(
          SURFACE,
          "m-1 flex flex-col items-center gap-3 p-5 text-center break-words [overflow-wrap:anywhere]",
        )}
      >
        <Icon name={icon} className={cn("text-6xl", iconClassName)} />
        <p className="max-w-full text-balance text-2xl font-black">{title}</p>
        {children && <div className="max-w-full text-lg font-bold text-white/85">{children}</div>}
      </div>
    </div>
  );
}
