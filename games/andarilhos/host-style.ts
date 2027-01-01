/* One-shot effects of the TV (flat shapes). Reduced motion is handled by the global style. */
export const HOST_CSS = `
@keyframes and-rise { 0% { opacity: 0; transform: translateY(1.5em) scale(0.6); } 30% { opacity: 0.85; } 100% { opacity: 0; transform: translateY(-7em) scale(1.6); } }
@keyframes and-fall { 0% { opacity: 0; transform: translateY(-2em) rotate(0); } 15% { opacity: 1; } 100% { opacity: 0; transform: translate(3em, 14em) rotate(80deg); } }
@keyframes and-toss { 0% { opacity: 0; transform: translateY(2em); } 25% { opacity: 1; } 60% { transform: translateY(-5em) rotate(-10deg); } 100% { opacity: 0; transform: translateY(-1em) rotate(8deg); } }
@keyframes and-twinkle { 0%, 100% { opacity: 0; transform: scale(0.4); } 50% { opacity: 1; transform: scale(1.1); } }
@keyframes and-hop { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-18%); } }
@keyframes and-slide { from { opacity: 0; transform: translateY(2em) scale(0.96); } to { opacity: 1; transform: none; } }
`;
