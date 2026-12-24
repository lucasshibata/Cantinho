/** Every sentence of the TV and of the rules sheet (pt-BR). Game names live in `texts.ts`. */
import {
  ATELIER_MULTIPLIER,
  ATELIER_PRESTIGE,
  BANK_RATE,
  BANK_RATE_BAZAAR,
  BAZAAR_PRESTIGE,
  BREEZE_YIELD,
  BRIDGES_PER_EDGE,
  CONSOLATION_PICKS,
  MAX_ACTIONS,
  MAX_ROUNDS,
  STORM_ROUNDS,
  STORM_VOTE_ROUNDS,
  STRONG_YIELD,
  TARGET_PRESTIGE,
  WORKSHOPS_PER_ISLE,
  WORKSHOP_PRESTIGE,
} from "./constants";
import { SECTOR_NAME } from "./texts";
import type { ActionKind } from "./types";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const HOST = {
  title: "Ventania",
  howToPlay: "Como jogar",
  close: "Fechar",
  player: "Jogador",
  noClock: "Sem relógio",
  paused: "Pausado",
  pausedBanner: "Jogo pausado: esperando algum celular voltar",
  round: (n: number) => `Rodada ${n} de ${MAX_ROUNDS}`,
  before: "Antes da 1ª rodada",
  strong: "Vento forte",
  breeze: "Brisa",
  storm: "Tempestade",
  stormLeft: (sector: number, rounds: number) =>
    `Tempestade no ${SECTOR_NAME[sector]}: ${plural(rounds, "rodada", "rodadas")}`,
  orders: "Encomendas",
  delivered: (name: string) => `Entregue por ${name}`,
  score: "Placar",
  legendResources: "recursos",
  legendInventions: "inventos",
  legendOrders: "encomendas",
  ready: "Pronto",
  voted: "Votou",
  offline: "Caiu",
  left: "Saiu",
  bazaar: "Ligado ao Bazar",
  initiative: (n: number) => `${n}º na ordem`,

  placementTurn: "Vez de",
  placementHint: "Escolha no celular uma ilhota para a oficina e uma ponte ao lado.",
  placementLeft: (n: number) => `Posicionamentos restantes: ${n}`,
  yields: (n: number) => `+${n} por oficina`,
  atelierDouble: `Ateliê produz ${ATELIER_MULTIPLIER === 2 ? "o dobro" : `${ATELIER_MULTIPLIER}×`}`,
  stormBlocks: "Em tempestade: não produz",
  choosing: `Escolhendo ${plural(CONSOLATION_PICKS, "recurso", "recursos")} no celular`,
  everyoneProduced: "Os recursos já estão nos celulares",
  offers: "Ofertas: dá → quer",
  noOffers: "Nenhuma oferta aberta. Negocie pelo celular!",
  gives: "dá",
  wants: "quer",
  counter: "Contraproposta",
  moreOffers: (n: number) => `+${plural(n, "oferta", "ofertas")} nos celulares`,
  traded: (a: string, b: string) => `${a} e ${b} trocaram`,
  bankTraded: (a: string) => `${a} trocou com o banco`,
  invented: (a: string, what: string) => `${a} usou ${what}`,
  planningTitle: "Planos secretos",
  planningHint: `Programe até ${MAX_ACTIONS} ações no celular.`,
  thinking: "Pensando…",
  nothingPlanned: "Ninguém programou ações",
  did: {
    bridge: "esticou uma ponte",
    workshop: "abriu uma oficina",
    atelier: "ergueu um ateliê",
    order: "entregou uma encomenda",
    invention: "comprou um invento",
  } satisfies Record<ActionKind, string>,
  tried: {
    bridge: "tentou esticar uma ponte",
    workshop: "tentou abrir uma oficina",
    atelier: "tentou erguer um ateliê",
    order: "tentou entregar uma encomenda",
    invention: "tentou comprar um invento",
  } satisfies Record<ActionKind, string>,
  worked: "Deu certo!",
  cancelled: "Cancelada",
  prestigeGain: (n: number) => `+${n} Prestígio`,
  summary: "Resumo da rodada",
  summaryDone: (done: number) => plural(done, "ação", "ações"),
  voteTitle: "Para onde vai a tempestade?",
  voteHint: "Votem em segredo no celular.",
  stormResult: (sector: number) => `Tempestade no ${SECTOR_NAME[sector]}!`,
  stormEffect: (rounds: number) => `O setor não produz por ${plural(rounds, "rodada", "rodadas")}.`,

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
      title: "Guildas nas nuvens",
      text: `Junte ${TARGET_PRESTIGE} de Prestígio antes das outras guildas (ou lidere após ${MAX_ROUNDS} rodadas).`,
    },
    {
      title: "O vento manda",
      text: `No setor do vento forte cada oficina rende ${STRONG_YIELD}; na brisa, ${BREEZE_YIELD}. Ateliê rende o dobro.`,
    },
    {
      title: "Feira",
      text: `Troque com quem quiser pelo celular, ou com o banco: ${BANK_RATE} iguais por 1.`,
    },
    {
      title: "Plano secreto",
      text: `Programe até ${MAX_ACTIONS} ações. Depois a TV mostra uma por vez.`,
    },
    {
      title: "Cresça",
      text: "Pontes abrem caminho, oficinas produzem, ateliês rendem mais e encomendas dão Prestígio.",
    },
    {
      title: "Cuidado com a tempestade",
      text: `De tempos em tempos vocês votam onde ela cai. Toque em Pronto no celular para começar!`,
    },
  ],
};

export const RULES: readonly { title: string; text: string }[] = [
  {
    title: "Objetivo",
    text: `Vence quem chegar a ${TARGET_PRESTIGE} de Prestígio (ou tiver mais após ${MAX_ROUNDS} rodadas).`,
  },
  {
    title: "Preparação",
    text: "Em ordem de ida e volta, cada um põe 2 vezes uma oficina e uma ponte ao lado, de graça.",
  },
  {
    title: "Vento",
    text: `Saem dois setores: no vento forte cada oficina rende ${STRONG_YIELD}, na brisa ${BREEZE_YIELD}, ateliê dobra. Quem não produzir escolhe ${CONSOLATION_PICKS} recurso.`,
  },
  {
    title: "Feira",
    text: `Faça ofertas, aceite ou contraproponha. Banco: ${BANK_RATE} iguais por 1 (${BANK_RATE_BAZAAR} por 1 se ligado ao Grande Bazar).`,
  },
  {
    title: "Planejamento",
    text: `Até ${MAX_ACTIONS} ações secretas: ponte, oficina, ateliê, encomenda ou invento. São resolvidas na ordem de iniciativa; a que não puder é cancelada sem custo.`,
  },
  {
    title: "Construções",
    text: `Oficina vale ${WORKSHOP_PRESTIGE} de Prestígio, ateliê ${ATELIER_PRESTIGE}, ligar-se ao Bazar ${BAZAAR_PRESTIGE}. Cabem ${WORKSHOPS_PER_ISLE} oficinas por ilhota e ${BRIDGES_PER_EDGE} pontes por conexão, de jogadores diferentes.`,
  },
  {
    title: "Encomendas e inventos",
    text: "Há sempre 3 encomendas abertas para todos. Inventos são cartas secretas, usadas na Feira.",
  },
  {
    title: "Tempestade",
    text: `Depois das rodadas ${STORM_VOTE_ROUNDS.join(", ")} todos votam um setor, que fica sem produzir por ${STORM_ROUNDS} rodadas.`,
  },
];
