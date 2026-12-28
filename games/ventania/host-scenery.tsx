"use client";

import { OBJECT_ART, SKY_ART } from "./art";
import { SKY } from "./look";

/* Own animations of the TV; the map's ones live in `board-map.tsx`. */
const CSS = `
@keyframes vt-card { from { opacity: 0; transform: translateY(1.2rem) rotate(-2deg) scale(.94); } to { opacity: 1; transform: none; } }
@keyframes vt-shake { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg) translateY(-6px); } }
@keyframes vt-jump { 0% { opacity: 0; transform: translateY(34px) scale(.3); } 60% { opacity: 1; transform: translateY(-16px) scale(1.2); } 100% { opacity: 1; transform: none; } }
@keyframes vt-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.6vh); } }
@keyframes vt-blow { from { transform: translateX(-20vw); } to { transform: translateX(110vw); } }
.vt-bob { animation: vt-bob 7s ease-in-out infinite; }
.vt-blow { animation: vt-blow 80s linear infinite; }
.vt-shake { animation: vt-shake .35s ease-in-out infinite; }
.vt-card { animation: vt-card .45s ease-out both; }
.vt-jump { animation: vt-jump .8s ease-out both; transform-box: fill-box; transform-origin: center; }
@media (prefers-reduced-motion: reduce) {
  .vt-bob, .vt-blow, .vt-shake, .vt-card, .vt-jump { animation: none; }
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

/** Traffic of the sky, in the corners that the board and the panels leave free. */
function SkyTraffic() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{ zIndex: -1 }}
    >
      <img src={OBJECT_ART.windCloud} alt="" className="vt-blow absolute top-[9vh] w-[9vw]" />
      <img
        src={OBJECT_ART.balloon}
        alt=""
        className="vt-bob absolute right-[21vw] bottom-[5vh] w-[4.5vw]"
      />
      <img
        src={OBJECT_ART.airship}
        alt=""
        className="vt-bob absolute right-[4vw] bottom-[4vh] w-[9vw]"
        style={{ animationDelay: "-3s" }}
      />
    </div>
  );
}

export function Scenery() {
  return (
    <>
      <style>{CSS}</style>
      <SkyBackdrop veil={0.35} />
      <SkyTraffic />
    </>
  );
}
