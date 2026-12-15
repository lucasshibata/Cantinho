"use client";

import { cn } from "@party-games/ui";
import { forgetAllSessions } from "@/lib/realtime/session";

/**
 * "Voltar ao início" from a dead or closed room. A full page load (not a
 * client-side Link) so no session, retry loop or cached room screen survives,
 * and the dead seat is forgotten so the landing page starts clean.
 */
export function HomeLink({ label, className }: { label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        forgetAllSessions();
        // A full load on purpose: a client-side push keeps the dead room on screen.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/");
      }}
      className={cn("text-center font-bold text-white/85 underline", className)}
    >
      {label}
    </button>
  );
}
