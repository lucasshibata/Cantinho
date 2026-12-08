/**
 * User-facing strings (pt-BR), centralized so they can be swapped for a real
 * i18n layer later. Keep game-agnostic UI text here.
 */
import { APP_NAME, APP_TAGLINE } from "./config";

export const strings = {
  app: { name: APP_NAME, tagline: APP_TAGLINE },
  landing: {
    createRoom: "Criar sala",
    createRoomHint: "Use esta tela na TV ou no PC",
    joinTitle: "Entrar numa sala",
    codeLabel: "Código da sala",
    codePlaceholder: "ABCD",
    join: "Entrar",
    invalidCode: "O código tem 4 letras (sem I, O ou L).",
  },
  host: {
    creating: "Criando sala…",
    createFailed: "Não foi possível criar a sala. O servidor está ligado?",
    retry: "Tentar de novo",
    loading: "Carregando sala…",
    roomCode: "Código da sala",
    joinAt: "Entre pelo celular em",
    orScan: "ou aponte a câmera para o QR code",
    localhostHint:
      "Você abriu o host como localhost. Para os celulares entrarem, abra esta página pelo IP do PC na rede (ex.: http://192.168.0.10:3000) ou defina NEXT_PUBLIC_PUBLIC_URL.",
    players: "Jogadores",
    waitingPlayers: "Esperando a galera entrar…",
    disconnected: "desconectado",
    kick: "Remover",
    vip: "VIP",
    pickGame: "Escolha o jogo",
    gameCategories: {
      classic: { title: "Clássicos", hint: "Toque na tela do celular" },
      motion: { title: "Jogos de movimento 📱", hint: "Mexa o celular para jogar" },
    },
    start: "Começar!",
    playersRange: (min: number, max: number) =>
      min === max ? `${min} jogadores` : `${min} a ${max} jogadores`,
    fullscreen: "Tela cheia",
    exitFullscreen: "Sair da tela cheia",
    mute: "Sem som",
    unmute: "Com som",
    backToLobby: "Voltar ao lobby",
    playAgain: "Jogar de novo",
    scoreboard: "Placar",
    gained: (points: number) => `+${points}`,
    points: "pts",
    noGameSelected: "Escolha um jogo para começar.",
    needMorePlayers: (missing: number, min: number) =>
      missing === 1
        ? `Falta 1 jogador (mínimo ${min}).`
        : `Faltam ${missing} jogadores (mínimo ${min}).`,
    tooManyPlayers: (max: number) => `Jogadores demais: o máximo é ${max}.`,
    unknownGame: "Jogo desconhecido.",
  },
  closed: {
    title: "Sala encerrada",
    body: "Não foi possível voltar para esta sala. Ela pode ter expirado.",
    createNew: "Criar nova sala",
    home: "Voltar ao início",
  },
  connection: {
    reconnecting: "Reconectando…",
    reconnectingHint: "Sua conexão caiu. Estamos tentando voltar para a sala.",
    connecting: "Conectando…",
    serverUnreachable: "Não foi possível conectar ao servidor.",
  },
  controller: {
    invalidCode: "Esse código de sala não é válido.",
    back: "Voltar",
    joinTitle: "Entrar na sala",
    nameLabel: "Seu nome",
    namePlaceholder: "Como a galera te chama?",
    avatarLabel: "Escolha seu bicho",
    join: "Entrar na sala",
    joining: "Entrando…",
    inRoom: "Você está na sala!",
    lookAtTv: "Olhe para a TV. Quando todo mundo entrar, é só começar.",
    editProfile: "Editar perfil",
    save: "Salvar",
    cancel: "Cancelar",
    vipHint: "Você é o VIP: pode escolher o jogo e começar.",
    waitingHost: "Esperando o jogo começar…",
    waitingGame: "Esperando o jogo carregar…",
    spectator: "Você está assistindo esta partida.",
    yourRank: "Sua posição",
    rank: (n: number) => `${n}º lugar`,
    totalPoints: "Total",
    kickedTitle: "Você foi removido da sala",
    kickedBody: "O host removeu você desta sala.",
    closingTitle: "A sala foi encerrada",
    closingBody: "O host saiu e a sala fechou.",
    lostTitle: "Conexão perdida",
    lostBody: "Não conseguimos voltar para a sala a tempo.",
    leave: "Sair da sala",
    retryJoin: "Entrar de novo",
    backToLobbyVip: "Voltar ao lobby",
    playAgainVip: "Jogar de novo",
  },
  unknownGame: {
    title: "Jogo ainda sem tela",
    note: "Este jogo não está registrado no app. Estado recebido:",
  },
  errors: {
    generic: "Algo deu errado. Tente de novo.",
  },
} as const;
