import type { ReactNode } from "react";
import { Backdrop } from "./look";

/*
 * The whole TV is one box of 96em x 45em: its `em` follows the screen, so everything inside is
 * measured in `em` and looks the same from 1280x720 to 1920x1080, without scroll bars. The room
 * shell takes a strip at the top (about 12rem).
 */
const STAGE_W = 96;
const STAGE_H = 45;

const CSS = `
@keyframes tr-fly {
  0% { transform: translate(var(--dx), var(--dy)) scale(0.5) rotate(-14deg); }
  75% { transform: scale(1.12) rotate(4deg); }
  100% { transform: none; }
}
@keyframes tr-shake {
  0%, 100% { translate: 0 0; }
  20% { translate: -0.6em 0.2em; }
  40% { translate: 0.55em -0.2em; }
  60% { translate: -0.35em 0.1em; }
  80% { translate: 0.2em 0; }
}
@keyframes tr-slam {
  0% { transform: scale(2.2); opacity: 0; }
  60% { transform: scale(0.94); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes tr-rise {
  from { transform: translateY(2em) scale(0.85); opacity: 0; }
  to { transform: none; opacity: 1; }
}
@keyframes tr-pulse { 50% { box-shadow: 0 0 0 0.6em rgb(255 214 10 / 0.35); } }
.tr-fly { animation: tr-fly 0.45s cubic-bezier(0.3, 0.8, 0.4, 1) both; }
.tr-shake { animation: tr-shake 0.4s ease-in-out 0.4s both; }
.tr-zap { animation: tr-shake 0.35s ease-in-out 0.4s 3 both; }
.tr-slam { animation: tr-slam 0.4s ease-out both; }
.tr-rise { animation: tr-rise 0.4s ease-out both; }
.tr-pulse { animation: tr-pulse 1.1s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .tr-fly, .tr-shake, .tr-zap, .tr-slam, .tr-rise, .tr-pulse { animation-name: none !important; }
}
`;

/** `reservedRem`: height taken by the rest of the page. */
export function Stage({
  children,
  reservedRem = 12,
}: {
  children: ReactNode;
  reservedRem?: number;
}) {
  return (
    <div className="flex flex-1 items-center justify-center overflow-hidden text-white">
      <style>{CSS}</style>
      <Backdrop />
      <div
        className="relative shrink-0 leading-tight"
        style={{
          width: `${STAGE_W}em`,
          height: `${STAGE_H}em`,
          fontSize: `min(calc((100dvh - ${reservedRem}rem) / ${STAGE_H}), calc((100vw - 4.5rem) / ${STAGE_W}))`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
