/** Every sentence of the TV and of the rules sheet (pt-BR). Game names live in `texts.ts`. */
import {
  BANK_RATE,
  BASE_PRESTIGE,
  BASE_YIELD,
  GUARDIAN_ROLL,
  MAX_INVENTIONS_PER_TURN,
  MAX_ROUNDS,
  OPEN_ORDERS,
  TARGET_PRESTIGE,
  TRIBUTE_ABOVE,
} from "./constants";
import { BUILD_NAME, GUARDIAN_NAME, LAIR_NAME } from "./texts";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const HOST = {
  title: "Ventania",
  howToPlay: "Como jogar",
  close: "Fechar",
  player: "Jogador",
  paused: "Pausado",
  pausedBanner: "Jogo pausado: esperando algum celular voltar",
  round: (n: number) => `Rodada ${n} de ${MAX_ROUNDS}`,
  before: "Antes dos dados",
  turnOf: "Vez de",
  orders: "Encomendas",
  delivered: (name: string) => `Entregue por ${name}`,
  score: "Placar",
  legendResources: "recursos",
  legendInventions: "inventos",
  legendOrders: "encomendas",
  atRisk: `mais de ${TRIBUTE_ABOVE}: paga no ${GUARDIAN_ROLL}`,
  ready: "Pronto",
  offline: "Caiu",
  left: "Saiu",
  waitingAbsent: (name: string) => `Esperando ${name} voltar…`,
  goingWithout: (name: string) => `Seguindo sem ${name}`,

  placementRound: { 1: "1ª rodada: primeira base", 2: "2ª rodada: segunda base" },
  placementHint: {
    1: `Escolha no celular uma nuvem para o seu ${BUILD_NAME.outpost} e uma ponte que sai dela.`,
    2: `A ordem volta do último ao primeiro. Este ${BUILD_NAME.outpost} já rende 1 recurso de cada ilha vizinha.`,
  },
  placementLeft: (n: number) => `${plural(n, "posicionamento", "posicionamentos")} por fazer`,
  rollNow: (name: string) => `${name}, role os dados!`,
  rollHint: "Toque no celular.",
  diceSum: (a: number, b: number) => `${a} + ${b} = ${a + b}`,
  nobody: "Ninguém colheu nada",
  blockedByGuardian: (isle: string) => `${isle}: parada pelo Guardião`,
  woke: `O ${GUARDIAN_NAME} acordou!`,
  wokeHint: `Quem tem mais de ${TRIBUTE_ABOVE} recursos paga metade.`,
  tributeTitle: "Tributo ao Guardião",
  tributeHint: "Escolham no celular o que pagar.",
  owes: (n: number) => `deve ${n}`,
  paid: (n: number) => `pagou ${n}`,
  guardianMoving: (name: string) => `${name} está movendo o ${GUARDIAN_NAME}`,
  guardianAt: (isle: string) => `Agora em: ${isle}`,
  guardianHint: "A ilha escolhida para de produzir.",
  offers: "Ofertas: dá → quer",
  noOffers: "Nenhuma oferta para todos. Negocie pelo celular!",
  gives: "dá",
  wants: "quer",
  counter: "Contraproposta",
  moreOffers: (n: number) => `+${plural(n, "oferta", "ofertas")} nos celulares`,
  logTitle: "Neste turno",
  logEmpty: "Nada feito ainda.",

  did: {
    bridge: "esticou uma ponte de nuvem",
    outpost: `montou um ${BUILD_NAME.outpost}`,
    village: `ergueu uma ${BUILD_NAME.village}`,
    citadel: `ergueu uma ${BUILD_NAME.citadel}`,
    order: (card: string, prestige: number) => `entregou ${card} (+${prestige} Prestígio)`,
    invention: "comprou um invento",
    played: (what: string) => `usou ${what}`,
    tradedWith: (name: string) => `trocou com ${name}`,
    bankTraded: "trocou com o banco",
    tribute: (n: number) => `pagou ${plural(n, "recurso", "recursos")} de tributo`,
    guardian: (where: string) => `moveu o Guardião para ${where}`,
    robbed: (name: string) => ` e roubou de ${name}`,
  },
  toLair: `a ${LAIR_NAME}`,

  winner: "Vitória!",
  sharedWinner: "Vitória dividida!",
  place: "Lugar",
  guild: "Guilda",
  prestige: "Prestígio",
  ordersColumn: "Encomendas",
  resourcesColumn: "Recursos",
  tieBreak: "Desempate: Prestígio, depois encomendas entregues, depois recursos.",

  introReady: (ready: number, total: number) => `Toque em Pronto no celular (${ready} de ${total})`,
  introSteps: [
    {
      title: "Ilhas voadoras",
      text: `Junte ${TARGET_PRESTIGE} de Prestígio antes das outras guildas (ou lidere após ${MAX_ROUNDS} rodadas).`,
    },
    {
      title: "Bases nas nuvens",
      text: `Cada nuvem fica entre 3 ilhas. O ${BUILD_NAME.outpost} colhe delas e vale ${BASE_PRESTIGE.outpost} de Prestígio. Nada de bases em nuvens vizinhas.`,
    },
    {
      title: "Dados e números",
      text: `No começo do turno, 2 dados. Cada ilha com o número da soma rende: ${BUILD_NAME.outpost} ${BASE_YIELD.outpost}, ${BUILD_NAME.village} ${BASE_YIELD.village}, ${BUILD_NAME.citadel} ${BASE_YIELD.citadel}.`,
    },
    {
      title: "Pontes e melhorias",
      text: `Pontes de nuvem abrem caminho. Melhore o ${BUILD_NAME.outpost} para ${BUILD_NAME.village} (${BASE_PRESTIGE.village} de Prestígio) e ${BUILD_NAME.citadel} (${BASE_PRESTIGE.citadel}).`,
    },
    {
      title: "Trocas, encomendas e inventos",
      text: `Troque pelo celular ou com o banco (${BANK_RATE} por 1). Entregue uma das ${OPEN_ORDERS} encomendas e compre inventos (${MAX_INVENTIONS_PER_TURN} usado por turno).`,
    },
    {
      title: `O ${GUARDIAN_NAME}`,
      text: `Saiu ${GUARDIAN_ROLL}? Quem tem mais de ${TRIBUTE_ABOVE} recursos paga metade e o dragão muda de ilha, bloqueia e rouba. Toque em Pronto no celular!`,
    },
  ],
};

export const RULES: readonly { title: string; text: string }[] = [
  {
    title: "Objetivo",
    text: `Vence quem chegar primeiro a ${TARGET_PRESTIGE} de Prestígio (ou tiver mais após ${MAX_ROUNDS} rodadas).`,
  },
  {
    title: "Preparação",
    text: `Em ordem de ida e volta, cada um põe 2 vezes um ${BUILD_NAME.outpost} e uma ponte, de graça. O segundo ${BUILD_NAME.outpost} já rende 1 recurso de cada ilha vizinha.`,
  },
  {
    title: "Turno",
    text: "Role os 2 dados, todos colhem, e quem está na vez troca, constrói, entrega encomendas e usa inventos na ordem que quiser.",
  },
  {
    title: "Nuvens e pontes",
    text: "Toda base fica numa nuvem entre 3 ilhas. Uma base por nuvem e nunca em nuvens vizinhas. Construa onde a sua rede de pontes chega.",
  },
  {
    title: "Trocas",
    text: `Só entre quem está na vez e os outros. Banco: ${BANK_RATE} iguais por 1.`,
  },
  {
    title: "Encomendas e inventos",
    text: `Há sempre ${OPEN_ORDERS} encomendas abertas. Inventos são cartas secretas: ${MAX_INVENTIONS_PER_TURN} por turno, nunca no turno da compra.`,
  },
  {
    title: `${GUARDIAN_NAME} (saiu ${GUARDIAN_ROLL})`,
    text: `Quem tem mais de ${TRIBUTE_ABOVE} recursos paga metade (arredondada para baixo). Quem rolou move o Guardião: a ilha para de produzir e dá para roubar 1 recurso de um vizinho.`,
  },
  {
    title: LAIR_NAME,
    text: "A ilha sem recurso, onde o Guardião começa. Ele pode voltar para lá.",
  },
];
