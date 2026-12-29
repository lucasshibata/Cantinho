import { spaceAt, spaceOn } from "./board";
import { cardAt } from "./cards";
import { AUCTION_COMMISSION_PERCENT, HOTEL } from "./constants";
import type { GameEvent, Goods, HostView, MatchOptions } from "./types";

/** Returns the name of a player ("Você" on that player's phone, if the caller wants so). */
export type NameOf = (playerId: string) => string;

/** "$1.500" */
export const money = (amount: number): string =>
  `${amount < 0 ? "-" : ""}$${String(Math.abs(amount)).replace(/\B(?=(\d{3})+$)/g, ".")}`;

export const levelText = (level: number): string =>
  level === 0 ? "sem construções" : level === HOTEL ? "hotel" : `${level} casa${level > 1 ? "s" : ""}`;

/** "Ana, Beto e Caio" */
export function listText(items: readonly string[]): string {
  const last = items.at(-1) ?? "";
  return items.length < 2 ? last : `${items.slice(0, -1).join(", ")} e ${last}`;
}

/** "$100, Orla do Sol e 1 Saída Livre" */
export function goodsText(goods: Goods): string {
  const parts = goods.properties.map((id) => spaceAt(id).name);
  if (goods.cash > 0) parts.unshift(money(goods.cash));
  if (goods.jailCards > 0) parts.push(`${goods.jailCards} Saída Livre`);
  return parts.length === 0 ? "nada" : listText(parts);
}

/** One line of the history. Works for any subject: "Ana comprou...", "Você comprou...". */
export function describeEvent(event: GameEvent, nameOf: NameOf): string {
  const who = "playerId" in event ? nameOf(event.playerId) : "";
  switch (event.type) {
    case "rolled": {
      const [a, b] = event.dice;
      return `${who} tirou ${a} e ${b}${a === b ? ": dupla!" : ""}`;
    }
    case "salary":
      return `${who} passou pelo Início e recebeu $200`;
    case "bought":
      return `${who} ${event.auction ? "arrematou" : "comprou"} ${spaceAt(event.property).name} por ${money(event.price)}${
        event.commission ? `, e ${nameOf(event.commission.toId)} recebeu ${money(event.commission.amount)}` : ""
      }`;
    case "unsold":
      return `Ninguém deu lance: ${spaceAt(event.property).name} continua com o banco`;
    case "paid": {
      const to = event.toIds.length === 0 ? "ao banco" : `a ${listText(event.toIds.map(nameOf))}`;
      const each = event.toIds.length > 1 ? " cada" : "";
      const why = event.reason === "rent" ? ` de aluguel por ${spaceAt(event.space).name}` : "";
      return `${who} pagou ${money(event.each)}${each} ${to}${why}`;
    }
    case "received":
      return `${who} recebeu ${money(event.amount)} do banco`;
    case "pot":
      return `${who} levou o prêmio da Praça Livre: ${money(event.amount)}`;
    case "card":
      return `${who} tirou a carta "${cardAt(event.deck, event.card).title}"`;
    case "arrested":
      return event.why === "doubles" ? `Terceira dupla: ${who} foi para a Detenção` : `${who} foi para a Detenção`;
    case "freed": {
      const how = { double: "com uma dupla", fee: "pagando $50", card: "com a carta Saída Livre" }[event.how];
      return `${who} saiu da Detenção ${how}`;
    }
    case "no_double":
      return `${who} não tirou dupla e continua na Detenção`;
    case "built":
      return `${who} construiu em ${spaceAt(event.property).name}: ${levelText(event.level)}`;
    case "sold":
      return `${who} vendeu uma construção de ${spaceAt(event.property).name}`;
    case "mortgaged":
      return `${who} hipotecou ${spaceAt(event.property).name}`;
    case "redeemed":
      return `${who} quitou a hipoteca de ${spaceAt(event.property).name}`;
    case "traded":
      return `Troca feita: ${who} deu ${goodsText(event.give)} e ${nameOf(event.withId)} deu ${goodsText(event.want)}`;
    case "trade_refused":
      return `${nameOf(event.byId)} recusou a troca`;
    case "trade_void":
      return "Troca cancelada: os bens mudaram antes do aceite";
    case "bankrupt":
      return `${who} foi à falência`;
    case "quit":
      return `${who} desistiu da partida`;
    case "last_round":
      return "Tempo esgotado: esta é a última rodada!";
  }
}

/** What the match is waiting for, for the TV. Empty during the animations. */
export function waitingText(view: HostView, nameOf: NameOf): string {
  const who = nameOf(view.actorId ?? view.turnId ?? "");
  const seat = view.seats.find((s) => s.playerId === view.actorId);
  switch (view.phase) {
    case "jail":
      return `${who} está decidindo como sair da Detenção`;
    case "roll":
      return `${who} vai rolar os dados`;
    case "buy":
      return `${who} está decidindo se compra ${spaceOn(view.layout, seat?.position ?? 0).name}`;
    case "free":
      return view.again ? `Dupla! ${who} vai rolar de novo` : `${who} está terminando o turno`;
    case "auction":
      return `Leilão de ${spaceAt(view.auction?.property ?? 0).name}`;
    case "trade":
      return `${nameOf(view.trade?.proposerId ?? "")} está negociando com ${nameOf(view.trade?.responderId ?? "")}`;
    case "debt":
      return `${who} precisa levantar ${money(view.debt?.missing ?? 0)} para quitar uma dívida`;
    default:
      return "";
  }
}

/** The options as label and value, for every screen. */
export function optionLines(options: MatchOptions): { label: string; value: string; hint: string }[] {
  return [
    {
      label: "Modo",
      value: options.minutes === null ? "Clássico" : `Tempo limite: ${options.minutes} min`,
      hint:
        options.minutes === null
          ? "Vence quem for o último jogador não falido."
          : "No fim do tempo a rodada termina e vence o maior patrimônio.",
    },
    { label: "Dinheiro inicial", value: money(options.startCash), hint: "Cada jogador começa com este valor." },
    {
      label: "Leilão ao recusar compra",
      value: options.auction ? "Ligado" : "Desligado",
      hint: options.auction
        ? `Propriedade recusada vai a leilão, e quem recusou ganha ${AUCTION_COMMISSION_PERCENT}% se outro vencer.`
        : "Propriedade recusada continua com o banco.",
    },
    {
      label: "Prêmio na Praça Livre",
      value: options.pot ? "Ligado" : "Desligado",
      hint: options.pot
        ? "Impostos, taxas e multas acumulam para quem parar lá."
        : "Parar na Praça Livre não tem efeito.",
    },
    {
      label: "Tabuleiro sorteado",
      value: options.shuffle ? "Ligado" : "Desligado",
      hint: options.shuffle
        ? "Cada partida tem outras ruas, em outra ordem. As cores ficam juntas."
        : "As mesmas ruas, sempre na mesma ordem.",
    },
    {
      label: "Limites de tempo",
      value: options.clock ? "Normal" : "Desligado",
      hint: options.clock
        ? "Cada decisão tem um relógio."
        : "Sem pressa: só leilões e quem perdeu a conexão têm relógio.",
    },
  ];
}
