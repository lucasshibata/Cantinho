import { Icon } from "@party-games/ui";
import { frame } from "./art";
import { CardView } from "./card-view";
import type { Card } from "./types";

interface Example {
  name: string;
  text: string;
  cards: readonly Card[];
  /** How many of the first cards make the hand (the others only come along). */
  key: number;
}

/* Best to worst. Fixed examples: nothing here comes from the player's hand. */
const HANDS: readonly Example[] = [
  { name: "Royal flush", text: "Do 10 ao ás, todas do mesmo naipe.", cards: ["As", "Ks", "Qs", "Js", "Ts"], key: 5 },
  { name: "Straight flush", text: "Cinco em sequência do mesmo naipe.", cards: ["9h", "8h", "7h", "6h", "5h"], key: 5 },
  { name: "Quadra", text: "Quatro cartas do mesmo valor.", cards: ["7s", "7h", "7d", "7c", "Kd"], key: 4 },
  { name: "Full house", text: "Uma trinca e um par.", cards: ["Qs", "Qh", "Qd", "7c", "7s"], key: 5 },
  { name: "Flush", text: "Cinco do mesmo naipe, fora de sequência.", cards: ["Ad", "Jd", "8d", "6d", "2d"], key: 5 },
  { name: "Sequência", text: "Cinco em sequência. O ás vale alto ou baixo (A-2-3-4-5).", cards: ["Ks", "Qd", "Jc", "Th", "9s"], key: 5 },
  { name: "Trinca", text: "Três cartas do mesmo valor.", cards: ["8s", "8h", "8d", "Kc", "3s"], key: 3 },
  { name: "Dois pares", text: "Dois pares de valores diferentes.", cards: ["Ks", "Kh", "9d", "9c", "4s"], key: 4 },
  { name: "Par", text: "Duas cartas do mesmo valor.", cards: ["Js", "Jd", "Ac", "8h", "3d"], key: 2 },
  { name: "Carta alta", text: "Nada acima: vale a carta mais alta.", cards: ["Ah", "Jc", "8s", "5d", "2c"], key: 1 },
];

export function RankingSheet({ onClose }: { onClose: () => void }) {
  return (
    <div role="dialog" aria-label="Ranking das mãos" className="fixed inset-0 z-40 flex touch-manipulation flex-col bg-ink-2 p-3">
      <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
        <h2 className="text-2xl leading-tight text-pop-yellow">Ranking das mãos</h2>
        <button type="button" onClick={onClose} aria-label="Fechar" className="grid size-12 shrink-0 place-items-center text-3xl" style={frame("dark", "12px")}>
          <Icon name="close" />
        </button>
      </div>
      <p className="mb-2 shrink-0 text-lg leading-tight">Da melhor para a pior. Valem as 5 melhores das 7 cartas; naipe não desempata.</p>
      <ol className="mx-auto flex min-h-0 w-full max-w-sm flex-1 flex-col gap-2 overflow-y-auto p-1">
        {HANDS.map((hand, i) => (
          <li key={hand.name} className="shrink-0 p-3" style={frame("panel", "20px")}>
            <p className="text-2xl leading-tight">
              <span className="text-pop-yellow">{i + 1}.</span> {hand.name}
            </p>
            <p className="mb-2 text-base leading-tight text-white/90">{hand.text}</p>
            <div className="flex gap-1.5 px-1 pb-1">
              {hand.cards.map((card, j) => (
                <CardView key={card} card={card} width="min(3rem, calc((100% - 1.5rem) / 5))" highlight={j < hand.key} dim={j >= hand.key} />
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
