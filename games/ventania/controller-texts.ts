import { RESOURCE_NAME, SECTOR_NAME } from "./texts";
import type { Sector } from "./map";
import type { Resource } from "./types";

/** Sentences of the phone screen only (pt-BR). Shared names live in `texts.ts`. */
export const T = {
  spectator: "Você está assistindo",
  lookAtTv: "Olhe para a TV",
  paused: "Jogo pausado. Esperando alguém voltar.",
  prestige: "Prestígio",
  reserved: (n: number) => `${n} reserv.`,
  round: (n: number) => `Rodada ${n}`,
  rules: "Como jogar",
  ready: "Pronto",
  readyDone: "Pronto! Toque para desfazer",
  readyCount: (done: number, all: number) => `${done} de ${all} prontos`,

  intro: [
    "O vento faz as ilhotas com oficina produzirem recursos.",
    "Na Feira, troque com as outras guildas ou com o banco.",
    "Planeje até 2 ações em segredo: pontes, oficinas, ateliês, encomendas e inventos.",
  ],

  placeIsle: "Toque numa ilhota livre.",
  placeEdge: "Agora toque na ponte grátis.",
  placeConfirm: "Tudo certo? Confirme.",
  placeButton: "Confirmar",
  turnOf: (name: string) => `Vez de ${name}`,
  yourTurn: "Sua vez!",
  turnsLeft: (n: number) => (n === 1 ? "1 posicionamento" : `${n} posicionamentos`),
  changeIsle: "Trocar ilhota",
  zoomIn: "Aproximar o mapa",
  zoomOut: "Afastar o mapa",

  strongWind: "Vento forte",
  breeze: "Brisa",
  yourGains: "Você ganhou",
  nothingGained: "nada",
  chooseResource: "Nada produziu para você. Escolha 1 recurso:",
  waitingChoice: (names: string) => `Escolhendo recurso: ${names}`,

  tabs: { offers: "Ofertas", create: "Criar", bank: "Banco", inventions: "Inventos" },
  incoming: "Para você",
  noIncoming: "Nenhuma oferta para você agora.",
  myOffers: "Minhas ofertas",
  noMine: "Você não tem ofertas abertas.",
  youGet: "Você recebe",
  youGive: "Você dá",
  accept: "Aceitar",
  refuse: "Recusar",
  counter: "Contrapropor",
  cancel: "Cancelar",
  directed: "Só para você",
  everyone: "Todos",
  counterTag: "Contraproposta",
  to: "Para",
  give: "Dou",
  want: "Quero",
  send: "Enviar oferta",
  sendCounter: "Enviar contraproposta",
  dropCounter: "Desistir",
  countering: (name: string) => `Contraproposta para ${name}`,
  offerGone: "Essa oferta não está mais disponível.",
  needGive: "Escolha o que você dá.",
  needWant: "Escolha o que você quer.",
  missing: (n: number, resource: Resource) => `Falta ${n} ${RESOURCE_NAME[resource]}`,
  addOne: (side: string, resource: Resource) => `${side}: mais 1 ${RESOURCE_NAME[resource]}`,
  removeOne: (side: string, resource: Resource) => `${side}: menos 1 ${RESOURCE_NAME[resource]}`,

  bankRate: (rate: number) => `Banco: ${rate} por 1`,
  seal: (n: number) => `Selo do Bazar: ${n === 1 ? "1 troca" : `${n} trocas`} nessa taxa.`,
  bankGive: "Eu dou",
  bankGet: "Eu recebo",
  bankPick: "Escolha o que dar e o que receber",
  bankTrade: (rate: number, give: Resource, get: Resource) =>
    `Trocar ${rate} ${RESOURCE_NAME[give]} por 1 ${RESOURCE_NAME[get]}`,

  noInventions: "Você não tem inventos. Programe um no Planejamento.",
  play: "Jogar",
  pickTwo: (n: number, max: number) => `Escolha ${max} recursos (${n} de ${max})`,
  clear: "Limpar",
  pickSector: "Escolha o setor:",

  plan: "Seu plano",
  emptySlot: (n: number) => `${n}ª ação: livre`,
  remove: "Remover",
  actions: "Ações",
  back: "Voltar",
  add: "Adicionar",
  pickTarget: "Toque num local destacado.",
  orders: "Encomendas",
  delivered: "Já entregue",
  prestigeValue: (n: number) => `+${n} Prestígio`,

  yourResults: "Suas ações",
  resultsSoon: "Suas ações aparecem aqui quando a TV mostrar.",
  noActions: "Nenhuma ação sua nesta rodada.",
  done: "Deu certo",
  failed: "Não deu",

  voteTitle: "Onde vai cair a tempestade? O voto é secreto.",
  vote: (sector: Sector) => `Votar no ${SECTOR_NAME[sector]}`,
  voted: (sector: Sector) => `Voto confirmado: ${SECTOR_NAME[sector]}`,
  changeVote: (sector: Sector) => `Trocar para ${SECTOR_NAME[sector]}`,
  pickVote: "Escolha um setor",
  stormAt: (sector: Sector) => `Tempestade no ${SECTOR_NAME[sector]}`,
  stormRounds: (n: number) =>
    n === 1
      ? "Esse setor não produz na próxima rodada."
      : `Esse setor não produz por ${n} rodadas.`,
  stormYours: (n: number) =>
    n === 0
      ? "Você não tem construções ali."
      : n === 1
        ? "Você tem 1 construção ali."
        : `Você tem ${n} construções ali.`,

  youWon: "Você venceu!",
  yourPlace: (place: number) => `Você ficou em ${place}º lugar`,
  gameOver: "Fim de jogo",
  orderCount: (n: number) => (n === 1 ? "1 encomenda" : `${n} encomendas`),
  resourceCount: (n: number) => (n === 1 ? "1 recurso" : `${n} recursos`),
};
