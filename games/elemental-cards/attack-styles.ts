/**
 * Keyframes of the card glow and the attack animations. Rendered once with React's
 * `<style href precedence>` (deduplicated), so the game needs no global CSS.
 *
 * Times come from CSS variables set by the stage from ATTACK_TIMING (attacks.ts):
 * --t-ready, --t-effect, --t-impact, --t-result. Each particle adds its own --d (delay).
 * Positions: --from / --to are the x of the winner / loser card centers in the stage,
 * --cy the y of the card centers, --dir is 1 when the loser is on the right, -1 otherwise.
 * Flat colors only (no gradients); soft edges come from blur.
 */
export const STYLE_HREF = "elemental-cards-attacks";

export const ATTACK_CSS = `
/* ---------- Strong card glow (value 10+) ---------- */
@keyframes ec-glow {
  0%, 100% { opacity: .45; transform: scale(.97); }
  50% { opacity: .95; transform: scale(1.05); }
}
.ec-glow {
  position: absolute; inset: -3% -4%; border-radius: 10%;
  filter: blur(3cqw); pointer-events: none;
  animation: ec-glow 1.8s ease-in-out infinite;
}

/* ---------- Stage ---------- */
.ec-stage { --dir: 1; }
.ec-fx { position: absolute; inset: 0; pointer-events: none; overflow: visible; }
.ec-fx > *, .ec-over > * { position: absolute; animation-fill-mode: both; }
.ec-over { position: absolute; inset: 0; pointer-events: none; }

@keyframes ec-enter {
  from { opacity: 0; transform: translateY(-1.5rem) scale(.85) rotateY(70deg); }
  to { opacity: 1; transform: none; }
}
.ec-enter { animation: ec-enter .5s cubic-bezier(.2,1.2,.4,1) both; animation-delay: var(--d, 0ms); }

@keyframes ec-fade-in { from { opacity: 0; transform: translateY(.5rem); } to { opacity: 1; transform: none; } }
.ec-result { animation: ec-fade-in .45s ease-out both; animation-delay: var(--t-result); }

/* Winner: rises getting ready, then lights up when the result shows. */
@keyframes ec-ready { to { transform: translateY(-4%) scale(1.04); } }
@keyframes ec-champion { to { filter: drop-shadow(0 0 .9rem #ffd60a) drop-shadow(0 0 .25rem #ffd60a); } }
.ec-winner {
  animation: ec-ready .6s ease-out var(--t-ready) both, ec-champion .6s ease-out var(--t-result) both;
}
.ec-loser-plain { opacity: .6; transition: opacity .4s; }

/* ---------- Shared particle motions ---------- */
/* From the winner to the loser along an arc (--arc), at height --cy + --dy. */
@keyframes ec-travel {
  0% { left: var(--from); transform: translate(-50%, -50%) scale(.4) rotate(0); opacity: 0; }
  15% { opacity: 1; }
  50% { transform: translate(-50%, -50%) translateY(var(--arc)) scale(1) rotate(calc(var(--spin, 0deg) / 2)); }
  85% { opacity: 1; }
  100% { left: var(--to); transform: translate(-50%, -50%) scale(.6) rotate(var(--spin, 0deg)); opacity: 0; }
}
.ec-travel {
  top: calc(var(--cy) + var(--dy, 0rem));
  animation: ec-travel var(--dur, .9s) ease-in-out both;
  animation-delay: calc(var(--t-effect) + var(--d, 0ms));
}
/* Bursts out of a point and falls a little. */
@keyframes ec-burst {
  0% { transform: translate(-50%, -50%) scale(.3); opacity: 0; }
  15% { opacity: 1; }
  55% { transform: translate(-50%, -50%) translate(var(--x), var(--y)) scale(1); opacity: 1; }
  100% { transform: translate(-50%, -50%) translate(calc(var(--x) * 1.25), calc(var(--y) + 3.5rem)) scale(.6); opacity: 0; }
}
/* Rises and spreads (steam, smoke, bubbles). */
@keyframes ec-rise {
  0% { transform: translate(-50%, 0) scale(var(--s0, .6)); opacity: 0; }
  25% { opacity: var(--o, .8); }
  100% { transform: translate(-50%, 0) translate(var(--x), var(--y)) scale(var(--s1, 1.8)); opacity: 0; }
}
/* Falls with a spin (drips, shards). */
@keyframes ec-fall {
  0% { transform: translate(0, 0) rotate(0); opacity: 0; }
  10% { opacity: 1; }
  100% { transform: translate(var(--x), var(--y)) rotate(var(--r, 0deg)); opacity: 0; }
}
@keyframes ec-twinkle {
  0%, 100% { transform: translate(-50%, -50%) scale(0) rotate(0); opacity: 0; }
  50% { transform: translate(-50%, -50%) scale(1) rotate(45deg); opacity: 1; }
}
@keyframes ec-grow { from { transform: scale(0); opacity: 0; } to { transform: scale(1); opacity: 1; } }
@keyframes ec-tint { from { opacity: 0; } to { opacity: var(--o, .4); } }
@keyframes ec-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes ec-ripple {
  0% { transform: translate(-50%, -50%) scale(.2); opacity: 0; }
  15% { opacity: .9; }
  100% { transform: translate(-50%, -50%) scale(2.8); opacity: 0; }
}
@keyframes ec-flash {
  0% { opacity: 0; }
  25% { opacity: .7; }
  100% { opacity: 0; }
}
@keyframes ec-pulse-glow {
  0% { opacity: 0; transform: scale(.9); }
  40% { opacity: .85; transform: scale(1.08); }
  100% { opacity: .35; transform: scale(1); }
}

.ec-at-impact { animation-delay: calc(var(--t-impact) + var(--d, 0ms)); }
.ec-at-effect { animation-delay: calc(var(--t-effect) + var(--d, 0ms)); }

/* ---------- Water beats fire: a wave puts the flame out ---------- */
@keyframes ec-wave {
  0% { left: var(--from); opacity: 0; transform: translate(-50%, -50%) scale(.3); }
  25% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  85% { opacity: 1; }
  100% { left: var(--to); opacity: 0; transform: translate(-50%, -50%) scale(1.25); }
}
.ec-wave { top: var(--cy); animation: ec-wave .9s ease-in both; animation-delay: calc(var(--t-effect) + 100ms); }
@keyframes ec-douse {
  0% { filter: none; transform: none; }
  20% { transform: translateX(-1.5%); }
  40% { transform: translateX(1.2%); }
  60% { transform: translateX(-.6%); }
  100% { filter: grayscale(.85) brightness(.7); transform: none; }
}
.ec-lose-water-fire { animation: ec-douse .8s ease-out var(--t-impact) both; }

/* ---------- Fire beats ice: embers melt the ice ---------- */
@keyframes ec-melt {
  0% { transform: none; filter: none; }
  30% { transform: scaleY(.95) scaleX(1.02) skewX(-3deg); }
  60% { transform: scaleY(.86) scaleX(1.04) skewX(2deg); }
  100% { transform: scaleY(.78) scaleX(1.05); filter: brightness(1.08); opacity: .85; }
}
.ec-lose-fire-ice { transform-origin: 50% 100%; animation: ec-melt 1.4s ease-in-out var(--t-impact) both; }

/* ---------- Ice beats water: snow freezes the water ---------- */
@keyframes ec-freeze {
  0% { filter: none; transform: none; }
  70% { filter: saturate(.3) brightness(1.2); transform: none; }
  80% { transform: translateX(-1%); }
  90% { transform: translateX(1%); }
  100% { filter: saturate(.3) brightness(1.2); transform: none; }
}
.ec-lose-ice-water { animation: ec-freeze 1.2s ease-out var(--t-impact) both; }

/* ---------- Fire beats fire: the bigger flame takes the smaller one ---------- */
@keyframes ec-burnout {
  0% { filter: none; transform: none; }
  100% { filter: brightness(.45) sepia(.6); transform: scale(.96); }
}
.ec-lose-fire-fire { animation: ec-burnout 1s ease-in var(--t-impact) both; }

/* ---------- Water beats water: the stronger current drags the other down ---------- */
@keyframes ec-sink {
  0% { transform: none; opacity: 1; }
  25% { transform: rotate(calc(-4deg * var(--dir))); }
  55% { transform: translateY(5%) rotate(calc(8deg * var(--dir))) scale(.95); }
  100% { transform: translateY(14%) rotate(calc(13deg * var(--dir))) scale(.85); opacity: .45; }
}
.ec-lose-water-water { animation: ec-sink 1.5s ease-in-out var(--t-impact) both; }

/* ---------- Ice beats ice: a shard cracks the weaker ice ---------- */
@keyframes ec-crack {
  0% { transform: none; opacity: 1; }
  8% { transform: translateX(-1.5%); }
  16% { transform: translateX(1%); }
  24% { transform: none; }
  60% { opacity: 1; filter: none; }
  100% { opacity: .55; filter: brightness(.9); }
}
.ec-lose-ice-ice { animation: ec-crack 1.6s ease-out var(--t-impact) both; }

/* Motion sensitive: show the end state, keep the static glow. */
@media (prefers-reduced-motion: reduce) {
  .ec-glow { animation: none; opacity: .75; }
}
`;
