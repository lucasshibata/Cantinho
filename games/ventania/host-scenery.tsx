"use client";

import { SKY_ART } from "./art";
import { SKY } from "./look";

/* Own animations of the TV; the map's ones live in `board-map.tsx`. */
const CSS = `
@keyframes vt-card { from { opacity: 0; transform: translateY(1.2rem) rotate(-2deg) scale(.94); } to { opacity: 1; transform: none; } }
@keyframes vt-shake { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg) translateY(-6px); } }
@keyframes vt-jump { 0% { opacity: 0; transform: translateY(34px) scale(.3); } 60% { opacity: 1; transform: translateY(-16px) scale(1.2); } 100% { opacity: 1; transform: none; } }
.vt-shake { animation: vt-shake .35s ease-in-out infinite; }
.vt-card { animation: vt-card .45s ease-out both; }
.vt-jump { animation: vt-jump .8s ease-out both; transform-box: fill-box; transform-origin: center; }
@media (prefers-reduced-motion: reduce) {
  .vt-shake, .vt-card, .vt-jump { animation: none; }
}
`;

/**
 * The dusk sky over the site background, on the TV and on the phones. A flat night veil keeps the
 * white texts readable over the light clouds at the bottom.
 */
export function SkyBackdrop({ veil }: { veil: number }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0"
      style={{ zIndex: -1, background: SKY.night }}
    >
      <img src={SKY_ART} alt="" className="h-full w-full object-cover" />
      <div className="absolute inset-0" style={{ background: SKY.night, opacity: veil }} />
    </div>
  );
}

export function Scenery() {
  return (
    <>
      <style>{CSS}</style>
      <SkyBackdrop veil={0.35} />
    </>
  );
}
