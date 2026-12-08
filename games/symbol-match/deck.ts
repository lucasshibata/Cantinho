/**
 * The deck: a projective plane of order 5 gives 31 cards with 6 symbols each,
 * 31 symbols in total, and any two cards share exactly ONE symbol.
 */
export const ORDER = 5;
export const SYMBOLS_PER_CARD = ORDER + 1;
export const CARD_COUNT = ORDER * ORDER + ORDER + 1;

export function buildDeck(order = ORDER): number[][] {
  const points = order * order;
  const cards: number[][] = [];
  // Lines y = i*x + j.
  for (let i = 0; i < order; i++) {
    for (let j = 0; j < order; j++) {
      const card: number[] = [];
      for (let x = 0; x < order; x++) card.push(x * order + ((i * x + j) % order));
      card.push(points + i);
      cards.push(card);
    }
  }
  // Vertical lines x = c.
  for (let c = 0; c < order; c++) {
    const card: number[] = [];
    for (let y = 0; y < order; y++) card.push(c * order + y);
    card.push(points + order);
    cards.push(card);
  }
  // The line at infinity.
  cards.push(Array.from({ length: order + 1 }, (_, k) => points + k));
  return cards;
}

export const DECK: readonly (readonly number[])[] = buildDeck();

/** Display data for the 31 symbols (index = symbol id). Emoji + pt-BR name. */
export const SYMBOLS: readonly { emoji: string; name: string }[] = [
  { emoji: "🐶", name: "cachorro" },
  { emoji: "🐱", name: "gato" },
  { emoji: "🐭", name: "rato" },
  { emoji: "🐰", name: "coelho" },
  { emoji: "🦊", name: "raposa" },
  { emoji: "🐻", name: "urso" },
  { emoji: "🐼", name: "panda" },
  { emoji: "🐯", name: "tigre" },
  { emoji: "🦁", name: "leão" },
  { emoji: "🐮", name: "vaca" },
  { emoji: "🐷", name: "porco" },
  { emoji: "🐸", name: "sapo" },
  { emoji: "🐵", name: "macaco" },
  { emoji: "🐔", name: "galinha" },
  { emoji: "🐧", name: "pinguim" },
  { emoji: "🦉", name: "coruja" },
  { emoji: "🦄", name: "unicórnio" },
  { emoji: "🐝", name: "abelha" },
  { emoji: "🦋", name: "borboleta" },
  { emoji: "🐢", name: "tartaruga" },
  { emoji: "🐙", name: "polvo" },
  { emoji: "🐬", name: "golfinho" },
  { emoji: "🌵", name: "cacto" },
  { emoji: "🍕", name: "pizza" },
  { emoji: "🍎", name: "maçã" },
  { emoji: "⚽", name: "bola" },
  { emoji: "🚀", name: "foguete" },
  { emoji: "⭐", name: "estrela" },
  { emoji: "🔥", name: "fogo" },
  { emoji: "❄️", name: "floco de neve" },
  { emoji: "🎈", name: "balão" },
];
