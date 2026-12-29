import type { Deck, Group } from "./board";

export type Effect =
  | { type: "advance"; to: number }
  /** To the most expensive property of a color: the names change with the match. */
  | { type: "dearest"; group: Group }
  /** Pays double when the terminal has an owner. */
  | { type: "next_terminal" }
  | { type: "back"; steps: number }
  | { type: "jail" }
  | { type: "jail_card" }
  | { type: "repairs"; house: number; hotel: number }
  | { type: "receive"; amount: number }
  | { type: "pay"; amount: number }
  | { type: "pay_each"; amount: number }
  | { type: "receive_each"; amount: number };

export interface Card {
  title: string;
  text: string;
  effect: Effect;
}

const card = (title: string, text: string, effect: Effect): Card => ({ title, text, effect });
const receive = (title: string, amount: number) => card(title, `Receba $${amount}.`, { type: "receive", amount });
const pay = (title: string, amount: number) => card(title, `Pague $${amount}.`, { type: "pay", amount });
const JAIL_CARD = card("Saída Livre", "Guarde esta carta para sair da Detenção.", { type: "jail_card" });

/** A card is identified by its deck and its index here. */
export const DECKS: Readonly<Record<Deck, readonly Card[]>> = {
  manchete: [
    card("Feriado na cidade", "Avance até o Início e receba $200.", { type: "advance", to: 0 }),
    card("Estreia concorrida", "Avance até a propriedade vermelha mais cara.", { type: "dearest", group: "red" }),
    card("Vista premiada", "Avance até a propriedade azul mais cara.", { type: "dearest", group: "blue" }),
    card("Baldeação", "Avance até o próximo terminal. Se tiver dono, pague o dobro do aluguel.", {
      type: "next_terminal",
    }),
    card("Rua interditada", "Recue 3 casas.", { type: "back", steps: 3 }),
    card("Flagrado pelo fiscal", "Vá para a Detenção, sem receber $200.", { type: "jail" }),
    JAIL_CARD,
    card("Reforma obrigatória", "Pague $40 por casa e $100 por hotel que possuir.", {
      type: "repairs",
      house: 40,
      hotel: 100,
    }),
    receive("Startup vendida", 150),
    pay("Multa de trânsito", 20),
    card("Patrocinador do festival", "Pague $25 a cada jogador.", { type: "pay_each", amount: 25 }),
    receive("Ações em alta", 60),
  ],
  envelope: [
    receive("Herança inesperada", 100),
    receive("Erro do banco a seu favor", 200),
    pay("Conta do dentista", 50),
    pay("Mensalidade escolar", 100),
    card("É seu aniversário", "Receba $10 de cada jogador.", { type: "receive_each", amount: 10 }),
    receive("Restituição de imposto", 30),
    receive("Segundo lugar no concurso de bolos", 10),
    JAIL_CARD,
    card("Intimação", "Vá para a Detenção, sem receber $200.", { type: "jail" }),
    pay("Conserto do telhado", 40),
    receive("Venda de garagem", 50),
    card("De volta ao começo", "Avance até o Início e receba $200.", { type: "advance", to: 0 }),
  ],
};

export function cardAt(deck: Deck, index: number): Card {
  const found = DECKS[deck][index];
  if (!found) throw new Error(`no card ${deck} ${index}`);
  return found;
}

/** Index of "Saída Livre" in each deck. */
export const jailCardIndex = (deck: Deck): number => DECKS[deck].indexOf(JAIL_CARD);

export type CardTone = "good" | "bad" | "move";

/** Whether the card gives or takes, for its color. */
export function cardTone({ effect }: Card): CardTone {
  switch (effect.type) {
    case "receive":
    case "receive_each":
    case "jail_card":
      return "good";
    case "pay":
    case "pay_each":
    case "repairs":
    case "jail":
      return "bad";
    case "advance":
      // "Início" pays the salary.
      return effect.to === 0 ? "good" : "move";
    default:
      return "move";
  }
}
