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

/* ---------- Water beats fire: a little rain cloud puts the flame out ---------- */
@keyframes ec-cloud {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(.3); }
  20% { opacity: 1; transform: translate(-50%, -50%) scale(1.05); }
  28% { transform: translate(-50%, -50%) scale(1); }
  80% { opacity: 1; }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.1); }
}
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

/* ---------- Water beats water: a whirlpool under the loser sucks it down ---------- */
/* The whirlpool art is drawn as a circle, squashed to look like it lies on the floor. */
@keyframes ec-whirl {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(.2, .1); }
  18% { opacity: 1; transform: translate(-50%, -50%) scale(1, .5); }
  80% { opacity: 1; transform: translate(-50%, -50%) scale(1.05, .52); }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(.7, .35); }
}
@keyframes ec-spin { to { rotate: -360deg; } }
@keyframes ec-swirl {
  0% { transform: none; opacity: 1; }
  30% { transform: translateY(3%) rotate(calc(-40deg * var(--dir))) scale(.92); }
  100% { transform: translateY(10%) rotate(calc(-320deg * var(--dir))) scale(.5); opacity: .5; }
}
.ec-lose-water-water { animation: ec-swirl 1.6s ease-in var(--t-impact) both; }

/* ---------- Fire beats fire: a wall of fire rises under the loser ---------- */
@keyframes ec-pillar {
  0% { opacity: 0; transform: translate(-50%, -100%) scaleY(0); }
  12% { opacity: 1; transform: translate(-50%, -100%) scaleY(1.08); }
  22% { transform: translate(-50%, -100%) scaleY(1); }
  70% { opacity: 1; }
  100% { opacity: 0; transform: translate(-50%, -100%) scaleY(.8); }
}
@keyframes ec-flicker-3 { from { background-position: 0% 0; } to { background-position: 150% 0; } }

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

/* =================== Special attacks (winning card 10+) =================== */
/* The screen darkens while the winner charges, and lights back after the impact. */
@keyframes ec-dim {
  0% { opacity: 0; }
  20% { opacity: 1; }
  70% { opacity: 1; }
  100% { opacity: 0; }
}
.ec-backdrop {
  position: fixed; inset: 0; z-index: -1; pointer-events: none;
  background: rgb(6 3 16 / .62);
  animation: ec-dim 3.6s ease-in-out both; animation-delay: var(--t-ready);
}
.ec-special { isolation: isolate; }

/* Winner: rises higher, trembles with power while it charges, then lights up. */
@keyframes ec-ready-big { to { transform: translateY(-7%) scale(1.1); } }
@keyframes ec-tremble {
  0%, 100% { translate: 0 0; }
  20% { translate: -.4% .2%; }
  40% { translate: .4% -.2%; }
  60% { translate: -.3% -.2%; }
  80% { translate: .3% .2%; }
}
.ec-winner-special {
  animation:
    ec-ready-big .7s cubic-bezier(.2,1.3,.4,1) var(--t-ready) both,
    ec-tremble .12s linear calc(var(--t-ready) + 500ms) 6,
    ec-champion .6s ease-out var(--t-result) both;
}

/* The whole row of cards shakes with the impact. */
@keyframes ec-shake {
  0%, 100% { transform: none; }
  12% { transform: translate(-1.4rem, .5rem); }
  25% { transform: translate(1.2rem, -.6rem); }
  38% { transform: translate(-1rem, .3rem); }
  52% { transform: translate(.8rem, .4rem); }
  68% { transform: translate(-.5rem, -.2rem); }
  84% { transform: translate(.3rem, 0); }
}
.ec-shake { animation: ec-shake .6s linear var(--t-impact) both; }

/* Name of the move, big over the stage while it charges. */
@keyframes ec-title {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(2.4) rotate(-6deg); }
  14% { opacity: 1; transform: translate(-50%, -50%) scale(1) rotate(-6deg); }
  20% { transform: translate(-50%, -50%) scale(1.08) rotate(-6deg); }
  26% { transform: translate(-50%, -50%) scale(1) rotate(-6deg); }
  82% { opacity: 1; transform: translate(-50%, -50%) scale(1.05) rotate(-6deg); }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.6) rotate(-6deg); }
}
.ec-title {
  left: 50%; top: -3.5rem; white-space: nowrap;
  font-size: 5.5rem; font-weight: 900; font-style: italic; letter-spacing: .02em; line-height: 1;
  paint-order: stroke fill; -webkit-text-stroke: .6rem #12081f;
  text-shadow: 0 .5rem 0 #12081f;
  animation: ec-title 2.1s ease-out both; animation-delay: var(--t-ready);
}

/* Charge aura: rays spinning behind the winner. */
@keyframes ec-rays {
  0% { opacity: 0; transform: scale(.3) rotate(0); }
  30% { opacity: .9; }
  80% { opacity: .9; transform: scale(1.1) rotate(70deg); }
  100% { opacity: 0; transform: scale(1.4) rotate(90deg); }
}
.ec-rays {
  position: absolute; left: 50%; top: 50%; width: 30rem; height: 30rem;
  margin: -15rem 0 0 -15rem; pointer-events: none;
  animation: ec-rays 2.3s ease-out both; animation-delay: var(--t-ready);
}
@keyframes ec-charge-glow {
  0% { opacity: 0; transform: scale(.9); }
  70% { opacity: 1; transform: scale(1.15); }
  85% { opacity: 1; transform: scale(1.2); }
  100% { opacity: 0; transform: scale(1); }
}

/* Falls from the sky onto the loser (meteors). */
@keyframes ec-meteor {
  0% { left: calc(var(--to) + var(--x)); top: -14rem; opacity: 0; transform: translate(-50%, -50%) rotate(var(--r)); }
  15% { opacity: 1; }
  90% { opacity: 1; }
  100% { left: calc(var(--to) + var(--x) * .15); top: calc(var(--cy) + var(--dy, 0rem)); opacity: 0; transform: translate(-50%, -50%) rotate(var(--r)) scale(.7); }
}
.ec-meteor { animation: ec-meteor var(--dur, .5s) ease-in both; animation-delay: calc(var(--t-effect) + var(--d, 0ms)); }

/* Fireball art: steps through the frames of the strip (4 frames: 0% to 133.33%). */
@keyframes ec-flicker { from { background-position: 0% 0; } to { background-position: 133.333% 0; } }

/* Big explosion ring. */
@keyframes ec-boom {
  0% { transform: translate(-50%, -50%) scale(.1); opacity: 0; }
  8% { opacity: 1; }
  60% { opacity: .9; }
  100% { transform: translate(-50%, -50%) scale(1); opacity: 0; }
}

/* Tsunami: a wave as tall as the stage crosses it and passes over the loser. */
@keyframes ec-tsunami {
  0% { left: var(--from); opacity: 0; transform: translate(-50%, -55%) scale(.25); }
  20% { opacity: 1; transform: translate(-50%, -55%) scale(.8); }
  80% { opacity: 1; }
  100% { left: calc(var(--to) + 6rem * var(--dir)); opacity: 0; transform: translate(-50%, -55%) scale(1.15); }
}
.ec-tsunami { top: var(--cy); animation: ec-tsunami 1.2s cubic-bezier(.5,0,.8,.6) both; animation-delay: calc(var(--t-effect) - 200ms); }
/* Tsunami poses, cross-faded over the 1.2s of ec-tsunami: rising, cresting, crashing on the loser. */
@keyframes ec-pose-1 { 0%, 28% { opacity: 1; } 40%, 100% { opacity: 0; } }
@keyframes ec-pose-2 { 0%, 28% { opacity: 0; } 40%, 62% { opacity: 1; } 74%, 100% { opacity: 0; } }
@keyframes ec-pose-3 { 0%, 62% { opacity: 0; } 74%, 100% { opacity: 1; } }

/* Blizzard streaks: fast, thin, almost straight. */
@keyframes ec-streak {
  0% { left: var(--from); opacity: 0; transform: translate(-50%, -50%) scaleX(.3); }
  20% { opacity: .95; transform: translate(-50%, -50%) scaleX(1); }
  100% { left: calc(var(--to) + 5rem * var(--dir)); opacity: 0; transform: translate(-50%, -50%) scaleX(1.2); }
}
.ec-streak { top: calc(var(--cy) + var(--dy, 0rem)); animation: ec-streak var(--dur, .5s) linear both; animation-delay: calc(var(--t-effect) + var(--d, 0ms)); }
/* The ice block closes over the loser from the bottom. */
@keyframes ec-encase {
  from { clip-path: inset(100% 0 0 0); opacity: .4; }
  to { clip-path: inset(0 0 0 0); opacity: 1; }
}
/* Ice spikes bursting from the floor. */
@keyframes ec-spike {
  0% { transform: scaleY(0); }
  70% { transform: scaleY(1.12); }
  100% { transform: scaleY(1); }
}

/* Loser of a special attack. */
@keyframes ec-blast {
  0% { transform: none; filter: none; }
  15% { transform: translateX(calc(10% * var(--dir))) rotate(calc(9deg * var(--dir))) scale(.94); filter: brightness(2.2); }
  45% { transform: translateX(calc(6% * var(--dir))) rotate(calc(6deg * var(--dir))) scale(.92); filter: brightness(.6) sepia(.7); }
  100% { transform: translateX(calc(5% * var(--dir))) rotate(calc(5deg * var(--dir))) scale(.9); filter: brightness(.38) sepia(.8); opacity: .8; }
}
.ec-lose-fire-special { animation: ec-blast 1.3s ease-out var(--t-impact) both; }
@keyframes ec-swept {
  0% { transform: none; opacity: 1; }
  30% { transform: translateX(calc(22% * var(--dir))) translateY(-6%) rotate(calc(18deg * var(--dir))); }
  65% { transform: translateX(calc(30% * var(--dir))) translateY(8%) rotate(calc(28deg * var(--dir))) scale(.85); opacity: .7; }
  100% { transform: translateX(calc(24% * var(--dir))) translateY(12%) rotate(calc(22deg * var(--dir))) scale(.8); opacity: .5; }
}
.ec-lose-water-special { animation: ec-swept 1.6s cubic-bezier(.3,.7,.4,1) var(--t-impact) both; }
@keyframes ec-frozen {
  0% { filter: none; transform: none; }
  10% { transform: translateX(calc(3% * var(--dir))); }
  20% { transform: translateX(calc(-2% * var(--dir))); }
  30% { transform: none; }
  100% { transform: none; }
}
.ec-lose-ice-special { animation: ec-frozen 1.4s ease-out var(--t-impact) both; }

/* Motion sensitive: show the end state, keep the static glow. */
@media (prefers-reduced-motion: reduce) {
  .ec-glow { animation: none; opacity: .75; }
  .ec-shake { animation: none; }
  .ec-winner-special { animation: ec-champion .6s ease-out var(--t-result) both; }
}
`;
