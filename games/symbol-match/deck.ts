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

/** Display data for the 31 symbols (index = symbol id). Art file (`symbolArt`) + pt-BR name. */
export const SYMBOLS: readonly { art: string; name: string }[] = [
  { art: "cachorro", name: "cachorro" },
  { art: "gato", name: "gato" },
  { art: "rato", name: "rato" },
  { art: "coelho", name: "coelho" },
  { art: "raposa", name: "raposa" },
  { art: "urso", name: "urso" },
  { art: "panda", name: "panda" },
  { art: "tigre", name: "tigre" },
  { art: "leao", name: "leão" },
  { art: "vaca", name: "vaca" },
  { art: "porco", name: "porco" },
  { art: "sapo", name: "sapo" },
  { art: "macaco", name: "macaco" },
  { art: "galinha", name: "galinha" },
  { art: "pinguim", name: "pinguim" },
  { art: "coruja", name: "coruja" },
  { art: "unicornio", name: "unicórnio" },
  { art: "abelha", name: "abelha" },
  { art: "borboleta", name: "borboleta" },
  { art: "tartaruga", name: "tartaruga" },
  { art: "polvo", name: "polvo" },
  { art: "golfinho", name: "golfinho" },
  { art: "cacto", name: "cacto" },
  { art: "pizza", name: "pizza" },
  { art: "maca", name: "maçã" },
  { art: "bola", name: "bola" },
  { art: "foguete", name: "foguete" },
  { art: "estrela", name: "estrela" },
  { art: "fogo", name: "fogo" },
  { art: "floco", name: "floco de neve" },
  { art: "balao", name: "balão" },
];
