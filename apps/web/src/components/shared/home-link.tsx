"use client";

import { cn } from "@party-games/ui";
import { leaveToHome } from "@/lib/realtime/session";

/** "Voltar ao início" from a dead or closed room (see `leaveToHome`). */
export function HomeLink({ label, className }: { label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => void leaveToHome()}
      className={cn("text-center font-bold text-white/85 underline", className)}
    >
      {label}
    </button>
  );
}
