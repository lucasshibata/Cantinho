# CLAUDE.md

Guia geral do projeto para o Claude Code. Os detalhes de cada jogo ficam em `games/<id>/CLAUDE.md` (lista em "Jogos implementados") e o que já mudou em `HISTORICO.md`; os dois só são lidos quando a tarefa pede.

## Visão geral

Plataforma web de jogos de festa para jogar com amigos, no estilo Jackbox. Uma tela compartilhada (host, no PC ou na TV) mostra o jogo. Cada jogador usa o próprio celular como controle, entrando pelo navegador com um código de sala ou QR code, sem instalar nada.

Nome do projeto: a definir (use `party-games` como nome interno por enquanto).

## Stack

- Linguagem: TypeScript em tudo (strict mode ligado)
- Front: Next.js (App Router) + React
- Servidor realtime: Colyseus (Node.js)
- Monorepo: pnpm workspaces + Turborepo
- Estilo: Tailwind CSS (sem degradês: use cores chapadas)
- Testes: Vitest (unidade) e Playwright (e2e, só quando houver fluxo estável)
- Lint e formatação: ESLint + Prettier

Não troque nenhuma dessas tecnologias sem perguntar.

## Estrutura do repositório

```
party-games/
├── apps/
│   ├── web/              # Next.js: landing, /host/[sala], /j/[codigo]
│   └── realtime/         # Servidor Colyseus (salas e lógica de jogo)
├── packages/
│   ├── protocol/         # Tipos e constantes das mensagens (compartilhado)
│   ├── game-sdk/         # Interface que todo jogo implementa
│   ├── characters/       # Avatares (ilustrações em apps/web/public/avatars) e helpers three.js do Boliche
│   ├── dice/             # Dados 3D (three.js) para qualquer jogo
│   └── ui/               # Componentes visuais comuns
├── games/
│   ├── andarilhos/       # Andarilhos (viagem por um Japão fictício: joga quem está mais atrás)
│   ├── bingo/            # Bingo de 75 bolinhas (a TV é o globo; prêmios em sequência; cartelas no celular ou no papel)
│   ├── bowling/          # Boliche 3D (movimento; em standby)
│   ├── caleidoscopio/    # Caleidoscópio (draft de vidros, vitral)
│   ├── porto-sino/         # Porto Sino (blefe e dedução num porto de intrigas; contestar e bloquear)
│   ├── dobradinha/       # Dobradinha (cartas, escalada que dobra)
│   ├── dungeon-brawl/    # Masmorra do Rolê (cartas, 3 a 6 lugares com bots)
│   ├── elemental-cards/  # Duelo Elemental
│   ├── last-one/         # Last One (cartas: cor, número ou símbolo; avise "Last!")
│   ├── magnatas/         # Magnatas (tabuleiro de compra, aluguel e negociação de propriedades)
│   ├── most-likely/      # Quem é mais provável…
│   ├── poker/            # Poker (Texas Hold'em sem limite, fichas virtuais; Cash e Torneio)
│   ├── rei-das-lendas/   # Rei das Lendas (dados, criaturas mitológicas brigando pelo Olimpo)
│   ├── rota-estelar/     # Rota Estelar (tabuleiro no estilo ludo: naves, dado 3D e um Portal)
│   ├── symbol-match/     # Par Perfeito
│   ├── table-tennis/     # Ping Pong (movimento; em standby)
│   ├── tijolinhos/       # Tijolinhos (peças numeradas: grupos e sequências, reorganizar a mesa)
│   ├── trivia/           # Noite de Trívia (quiz ao vivo montado de um arquivo .txt)
│   ├── truco/            # Truco (Paulista e Mineiro; 2x2 ou 3x3)
│   ├── ultima-sirene/    # Última Sirene (cooperativo de zumbis: 3 missões em 5 mapas)
│   ├── ventania/         # Ventania (ilhas voadoras no estilo Catan: dados, bases nas nuvens, trocas e um dragão)
│   └── <nome-do-jogo>/
│       ├── CLAUDE.md     # Contexto do jogo
│       ├── server.ts     # Regras e estado (roda no Colyseus)
│       ├── host.tsx      # O que aparece na TV
│       ├── tutorial.tsx  # Cenas animadas mostradas antes da partida (opcional)
│       └── controller.tsx # O que aparece no celular
├── CLAUDE.md             # Funcionamento geral (este arquivo)
├── HISTORICO.md          # Histórico de mudanças (só sob demanda)
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

## Arquitetura

Três peças conversando por WebSocket:

1. Host (`/host/[sala]`): renderiza o jogo, o placar e o QR code. Não decide nada, só exibe o estado.
2. Controller (`/j/[codigo]`): tela mobile com botões, votação ou texto. Só envia inputs.
3. Servidor (`apps/realtime`): fonte da verdade. Valida inputs, atualiza o estado e sincroniza com host e controllers.

Regras de ouro:

- O servidor é autoritativo. O cliente nunca calcula pontuação, vencedor nem estado do jogo.
- Os celulares enviam inputs ("apertei A", "votei na opção 2"), nunca estado.
- O host é só visualização. Se o host reconectar, ele recebe o estado atual da sala. Um jogo pode dar botões à TV implementando `onHostInput` (o Bingo: sortear, conferir cartela...): a TV manda `ClientMessage.HostGameInput` (só na fase `playing`, `checkHostGameInput`), o input passa pelo mesmo `parseInput` e o jogo decide; o componente da TV recebe `sendInput` em `HostViewProps`. Jogos sem `onHostInput` respondem `invalid_input`.
- Todo tipo de mensagem entre cliente e servidor é definido em `packages/protocol`. Nunca use strings ou formatos soltos fora dele.
- Valide todo input no servidor (tipo, intervalo, quem pode enviar e em que fase do jogo).

## Salas

- O host cria a sala e o servidor devolve um código de 6 letras maiúsculas (ex.: `KXQFMA`, `ROOM_CODE_LENGTH`). Evite letras ambíguas (`I`, `O`, `L`) e garanta unicidade.
- O QR code aponta para `/j/<codigo>`. Quem abre esse endereço sem lugar guardado passa pelo `JoinGate` (`join-gate.tsx`): ele confere o código em `GET /rooms/:code` (ao abrir e ao voltar para a tela) e, se a sala não existe, vai para a tela inicial. Servidor sem resposta: mostra o formulário e segue conferindo a cada 4 s.
- O estado da sala vive em memória (Colyseus). Sem banco de dados no MVP.
- Ciclo: lobby, jogo escolhido, tutorial (só jogos com `hasTutorial`, veja "Tutoriais"), partida, placar, volta ao lobby. Depois da tela final de cada jogo (`FINAL_MS` do jogo, 8 a 15 s) vem o placar geral; ao agendar esse fim o jogo chama `room.announceEnd(ms)`, o servidor manda `scoreboardInMs` no snapshot e a TV e os celulares mostram a contagem "Placar geral em N" (`ScoreboardCountdown`, `components/shared/scoreboard-countdown.tsx`) até 0. Do placar também dá para começar direto o mesmo jogo ("Jogar de novo", host ou VIP): `checkStartGame` aceita as fases `lobby` e `scoreboard` (`canStartFrom`).
- **Pontos da sala** (`apps/realtime/src/scoring.ts`): cada jogo entrega a pontuação na própria escala e a sala só usa a **ordem** (`roomPoints`): 1º 100, 2º 60, 3º 40, 4º 30, 5º 20 e os outros 10 (`PLACE_POINTS`), iguais em todos os jogos. Empatados dividem os pontos das posições que ocupam. Pontuação 0 ou menos = sem colocação, 0 ponto (sem bingo, morto na Masmorra): jogo em que o último colocado pode ficar com 0 ou negativo soma um deslocamento (Tijolinhos, Ping Pong). Quem só assistiu fica fora do `endGame` e não ganha nada. Vencedor por desempate entrega um pouco mais (+0,5 na Dobradinha e no Caleidoscópio).
- **Classificação no lobby** (`components/shared/standings.tsx`, conta em `lib/standings.ts`): TV e celulares, começa recolhida mostrando só quem está na frente; bot só aparece se tiver pontos.
- **VIP:** a primeira pessoa a entrar; se sair de vez, passa para outra. No lobby e no placar o VIP pode passar o papel pelo celular ("Passar o VIP", `vip-transfer.tsx`, `ClientMessage.TransferVip`), só para uma pessoa conectada, nunca bot; quem passou perde os controles.
- Reconexão: cada jogador recebe um token guardado no `localStorage`. Use o `allowReconnection` do Colyseus para que um celular com tela bloqueada ou rede instável volte ao mesmo lugar (janela de 180 s, `PLAYER_RECONNECT_TIMEOUT_S`).
- **Identidade estável:** o id do jogador (`p-<n>`) não é o `sessionId` do Colyseus; o `PartyRoom` mantém `sessionToPlayer`/`playerToSession`. Os jogos só veem o id estável. Ao entrar, o celular manda uma **chave de lugar** secreta (`playerKey`, 24 bytes aleatórios em `storageKeys.playerSeatKey(code)`, mantida no "Entrar de novo", apagada ao sair, ser expulso ou a sala fechar); o servidor guarda só o sha256. Quem entra com a chave de um lugar (ou com o nome de um lugar humano **desconectado**) **retoma o mesmo lugar**, inclusive no meio da partida (`resumeSeat`: o jogo recebe `onPlayerJoin`, não `onPlayerLeave("left")`); nome de humano conectado continua dando "nome em uso". Se a conexão antiga ainda estiver presa, ela recebe `ServerMessage.SessionReplaced` e fecha (a aba antiga mostra "Você entrou na sala em outra aba ou aparelho" sem apagar as chaves).
- **Conexão morta no cliente** (`apps/web/src/lib/realtime/connection-monitor.ts`, decisões puras em `heartbeat.ts`): celular e TV mandam `Ping` a cada `HEARTBEAT_INTERVAL_MS` (4 s); sem nenhuma mensagem do servidor por `HEARTBEAT_TIMEOUT_MS` (9 s), ou sem resposta a uma sonda em `PROBE_TIMEOUT_MS` (2,5 s), a conexão é dada como morta: a sala antiga é neutralizada (sem reconexão automática, sem `leave` consentido) e o `reconnectLoop` volta pelo token. Sondas ao voltar a tela visível, `pageshow`, `online` e depois de um `GameInput` com o servidor quieto. Enviar sem conexão mostra o aviso "Sem conexão. Tentando reconectar…" (no máximo a cada 3 s, `send-feedback.ts`). Servidor: ping do transporte a cada 4 s, derruba depois de 3 sem resposta (`server.ts`).
- **Logs de conexão** (`apps/realtime/src/log.ts`, para ler no Render): `[room ABCDEF] evento chave=valor` para `join`, `resume` (`via=key|name`, `oldAttached`, `downSec`), `drop`, `reconnect` (`downSec`), `leave` (`how=consented|expired`), `kick`, `host_*` e `dispose`. Só código da sala e id estável (nunca nome, chave ou token); silencioso nos testes.
- Se o host cair (ou fechar a aba, que parece uma queda), a sala aguarda a reconexão dele por um tempo limite (`HOST_RECONNECT_TIMEOUT_S`, 120 s) e depois é encerrada. Sair pelo botão da TV (`leaveToHome`, em `session.ts`) encerra na hora: todos os celulares recebem `RoomClosing`, e o que estava com a tela apagada descobre ao voltar, porque a sala não existe mais.

## Tutoriais (antes da partida)

Tela no estilo Mario Party entre o lobby e a partida: a TV mostra em loop 3 a 6 cenas animadas e os celulares mostram os controles e "Estou pronto!". Têm tutorial todos os jogos menos Ping Pong, Boliche e, por enquanto, o Magnatas. Sem rodada de treino e sem narração (decisões do usuário): legendas e sons.

- **Fase `tutorial`** (`RoomPhase`), só quando o jogo tem `hasTutorial: true` no `server.ts` **e** é iniciado pelo lobby; "Jogar de novo" no placar vai direto para `playing`. O jogo só é criado (`GameSession`) quando a partida abre: nada muda nas regras.
- Servidor (`party-room.ts`, bloco "Tutorial"): `TutorialState` com os humanos sentados e os prontos; snapshot `tutorial: { gameId, playerIds, readyIds, startsInMs }`. Mensagens `TutorialReady {ready}` (dá para desfazer) e `SkipTutorial` (TV ou VIP; `StartGame` nesta fase é recusado, para um toque duplo em "Começar!" não pular o tutorial). Com todos os **conectados** prontos, a partida abre depois de `TUTORIAL_START_DELAY_MS` (2,5 s); desmarcar ou entrar alguém cancela. Quem entra na sala durante o tutorial joga (até `maxPlayers`); quem cai não é esperado, mas mantém o lugar (o jogo recebe `onPlayerLeave("disconnected")` logo após começar). Os bots só são criados quando a partida abre. Testes em `tutorial-room.test.ts`.
- **Conteúdo:** `games/<id>/tutorial.tsx` exporta um `GameTutorial` (objetivo, cenas, controles), carregado por `apps/web/src/games/tutorials.ts`. O kit e o **guia de como escrever** ficam em `packages/ui/src/tutorial/` (`README.md`; peças em `stage.tsx`, limites em `check.ts`, relógio em `use-tutorial-clock.ts`). Cada cena é uma função pura do passo (`beat`) e o movimento vem das transições de CSS; medidas só em `cqw`/`cqh`/`em`. Os sons tocam em todas as voltas do loop (o botão 🔊 da TV silencia). Os números vêm das constantes do jogo: **mudou uma regra, confira o tutorial**.
- Telas: `host-tutorial.tsx` (palco à esquerda; jogo, objetivo, prontos e "Começar já" à direita; setas do teclado e bolinhas trocam de cena) e `controller-tutorial.tsx`.
- Página de teste só em desenvolvimento: `/dev/tutoriais` (`?jogo=<id>&tela=folha|tv|celular`, `&cena=<id>&passo=<n>`); `folha` mostra todos os passos parados. `apps/web/src/games/tutorials.test.ts` confere os limites, se cada passo muda algo e se a web e os servidores concordam.

## Bots (jogar sozinho)

Bots são **jogadores da sala** (`PublicPlayer.isBot`), sem celular. O host ou o VIP adiciona/remove no lobby (`ClientMessage.AddBot` / `RemoveBot`, só no lobby, máx. `MAX_BOTS_PER_ROOM` = 6); nomes em `BOT_NAMES`; nunca são VIP. Inputs de alta frequência podem ser declarados silenciosos com `isQuietInput` (o runtime não sincroniza depois deles); o runtime **não sincroniza sozinho depois de `tick`** nem do passo dos bots: jogos em tempo real chamam `room.sync()` na própria cadência. Cada jogo ensina os bots a jogar implementando `decideBot` (e opcionalmente `botTickMs` e `soloPlayers`); o jogo passa a aparecer com `supportsBots: true` em `GameInfo` e o lobby mostra "Aceita bots".

- **Quem joga** (`PartyRoom.pickParticipants`): humanos conectados + bots da sala até `maxPlayers`; faltando para `minPlayers`, o servidor **cria bots sozinho** ao iniciar. Com **uma** pessoa só, a mesa vai até `soloPlayers` (Par Perfeito 3, Quem é mais provável 4). Jogos sem `decideBot` nunca veem os bots da sala (o Masmorra tem os próprios lugares de bot, em `bot.ts`, e não usa isto). Precisa de pelo menos 1 humano conectado; o placar só lista bots que jogaram.
- **Como o bot age** (`game-sdk/src/bots.ts`, `GameSession.startBots`): a cada `botTickMs` (padrão 250 ms) o runtime chama `decideBot(room, bot)`, que devolve `{ input, delayMs, key }` ou `null`. O input só é enviado depois de `delayMs` (tempo de reação humano), passa por `parseInput` e `onInput` como o de um celular (as regras ficam num só lugar) e **não pode espiar segredos** (só a própria mão e o que está na mesa). Enquanto a `key` (a "situação": rodada, carta do centro...) não muda, o plano original e o horário dele são mantidos, mesmo com `decideBot` chamado várias vezes; `rollOnce(room.state, chave, room.random)` sorteia uma vez por situação (decisão e tempo não "piscam"). Os bots só jogam enquanto há um humano conectado.
- **Cérebros** (funções puras em `games/<id>/bot.ts`, constantes de ajuste no topo): Duelo Elemental (carta por rodada, tende aos números altos), Par Perfeito (acha o símbolo em comum em 3 a 8 s, erra 8%), Quem é mais provável (vota na "favorita da rodada" 60% das vezes, senão aleatório), Ping Pong (`botTickMs` 16; manda a orientação da raquete prevendo onde a bola vai passar, com erro de mira e bolas perdidas sorteadas por rebatida), Boliche (move a bola, depois joga mirando o bolsão com efeito e erro; 7% de jogada ruim). Testes `bot.test.ts` ao lado; `simulateWithBots` (`@party-games/game-sdk/testing`) joga uma partida inteira só com bots num `createTestRoom`.
- **Para dar bots a um jogo novo:** crie `bot.ts` com uma função pura, ligue `decideBot` no `defineGame` e escreva um teste com `simulateWithBots`. Nada mais muda (nem protocolo, nem front).

## Dados 3D (`packages/dice`)

Os dados do Rei das Lendas, do Ventania, da Masmorra do Rolê, da Rota Estelar, do Magnatas e da Última Sirene são lançados em 3D por cima da página, na TV e nos celulares, e pousam no lugar onde ficam parados. **O servidor sorteia**; o lançamento é só visual e cai sempre na face sorteada (por isso a TV e o celular mostram trajetórias diferentes e o mesmo resultado).

- `useDiceThrow({ rollKey, dice, skin, onMount })` devolve `trayRef` e `flying`: marque cada dado parado com `data-die-slot={i}`, esconda os lançados com `visibility` e **segure o resultado** (textos, sons, prévia) enquanto `flying`. Dura `DICE_THROW_MS` (1,4 s). `StillDie` é o dado parado.
- **Faces:** cada jogo tem um `dice-skin.ts` com 6 imagens (`DiceSkin`; `numberSkin` para uma imagem por valor, `pipSkin` desenha os pontinhos). A mesma imagem serve ao dado 3D e ao parado.
- `throw.ts`: física própria, sem dependência nova, calculada de uma vez e testada; `faceTurn` gira o cubo antes do lançamento para a face certa cair para cima. `scene.ts`: um canvas transparente só, compartilhado, carregado sob demanda (nunca importe estático: puxa o three).
- Os tutoriais desses jogos também lançam os dados em 3D (como escrever: `packages/ui/src/tutorial/README.md`, "Dados").
- Sem WebGL, com movimento reduzido no aparelho ou se algo falhar, o dado parado aparece direto. Página de teste só em desenvolvimento: `/dev/dados`.

## Contrato de um jogo (`game-sdk`)

Todo jogo implementa a mesma interface, para que adicionar um jogo novo não toque no resto do sistema:

```ts
interface Game {
  id: string
  name: string
  minPlayers: number
  maxPlayers: number
  onStart(room: Room): void
  onPlayerJoin(room: Room, player: Player): void
  onPlayerLeave(room: Room, player: Player): void
  onInput(room: Room, player: Player, input: unknown): void
  tick?(room: Room, dt: number): void // só para jogos em tempo real
}
```

`onHostInput` (opcional) aceita inputs da TV (veja "Arquitetura"). `decideBot`, `botTickMs` e `soloPlayers` (opcionais) habilitam bots; veja a seção "Bots". `tableSizes` (opcional, precisa de `decideBot`) lista os tamanhos de mesa válidos: sobrando gente, a sala completa com bots até o próximo (o Truco usa 4 e 6). Jogos que usam os sensores do celular declaram `category: "motion"` e aparecem na seção "Jogos de movimento" do lobby; o padrão é `"classic"`.

A interface acima é um resumo. A definição real está em `packages/game-sdk/src/game.ts` e também exige `description`, `createState`, `parseInput` (valida o input não confiável; devolve `null` para rejeitar), `getHostView`, `getPlayerView` e, nos jogos com `tick`, `tickRate`. Jogo que tem tela final antes do placar chama `room.announceEnd(FINAL_MS)` junto com o `room.schedule(FINAL_MS, () => room.endGame(...))` (só informa a contagem; não encerra nada; `announceEnd(null)` cancela, por exemplo numa revanche). O estado vive em `room.state`; use `room.now()`, `room.random()` e `room.schedule()` (nunca `Date.now`, `Math.random` ou `setTimeout`) para os testes serem determinísticos; no servidor, `room.random()` vem do `crypto` (`secure-random.ts`). Testes usam `createTestRoom` e `makePlayer` de `@party-games/game-sdk/testing`. Jogos por turnos que jogam por um humano desconectado usam a tolerância comum `ABSENT_GRACE_MS` (20 s, `game-sdk/src/absent.ts`, com `AbsentTurn` e `graceRemainingMs`): antes dela ninguém joga pelo ausente, a view da TV traz `absent` (`{ playerId, name, inMs }`) e cada jogo mostra o aviso em `host-absent.tsx`. Exceção: no Last One, na Rota Estelar e no Poker ninguém joga pelo ausente, vale só o relógio do turno; no Andarilhos, só a jogada automática que o líder aciona; no Porto Sino, depois da tolerância o ausente deixa passar na hora e faz o Bico.

Duas opções para quem precisa: `acceptsLatePlayers: true` faz quem entra (ou volta) com a partida em andamento virar participante na hora, até `maxPlayers` (nunca bots), e o jogo recebe `onPlayerJoin` com um id que ainda não conhece; `onHostConnection(room, connected)` avisa que a TV caiu ou voltou. Sem elas, nada muda (quem entra no meio assiste). A Noite de Trívia e o Poker usam as duas; o Truco, só `onHostConnection` (pausa). O servidor aceita mensagens de até `MAX_MESSAGE_BYTES` (1 MB + 4 KB; o padrão do Colyseus é 4 KB e derrubaria a TV ao enviar um quiz).

Cada jogo tem três partes: `server.ts` (regras), `host.tsx` (visão da TV) e `controller.tsx` (visão do celular). Jogos de turno, como quiz, votação e desenho, toleram 100 a 200 ms e funcionam por eventos. Jogos de ação usam `tick` no servidor (20 a 60 por segundo) e inputs enxutos.

## Convenções de código

- TypeScript strict, sem `any` (use `unknown` e valide).
- Nomes de arquivos em `kebab-case`; componentes React em `PascalCase`.
- Código e identificadores em inglês; textos para o usuário em português (pt-BR), preparados para i18n futura.
- Componentes de host e controller são client components (`"use client"`). Canvas, Phaser e PixiJS carregam com `dynamic(..., { ssr: false })`.
- Funções pequenas e de responsabilidade única. Lógica de jogo fica em funções puras sempre que possível, para facilitar o teste.
- Não adicione dependências sem necessidade. Prefira o que já está no projeto.
- Commits em português ou inglês, curtos, no imperativo.

## Cuidados com mobile (controller)

- Mobile-first: botões grandes, pensando em quem joga olhando para a TV.
- `touch-action: none` (classe `controls`) só nos jogos de movimento (`lockTouch: true` em `apps/web/src/games/registry.tsx`: boliche e ping pong) e nos botões de toque rápido. **Nunca** ponha `controls` em listas, painéis ou ancestrais de área com `overflow-y-auto`: o dedo que começa ali não rola (foi o bug do Masmorra). Nesses use `touch-manipulation`.
- Ícones de interface: `Icon` de `@party-games/ui` (react-icons), nunca emoji (exceto avatares).
- **Voltar do celular** (botão ou gesto): dentro da sala não sai da página, abre "Quer sair da sala?" (`confirm-prompt.tsx`; `useBackGuard`, em `lib/device/back-guard.ts`, põe uma entrada a mais no histórico). O navegador pode ignorar isso se a pessoa ainda não tocou na página.
- **"Lobby" no celular do VIP** (`lobby-button.tsx`): no tutorial e durante o jogo, ao lado do "Sair"; pede confirmação, porque encerra a partida de todos (`ReturnToLobby`, como o botão da TV).
- Toda tela do celular tem "Sair" (lobby, placar e uma barra fina durante o jogo, `leave-button.tsx`) e o botão de tela cheia (`fullscreen-button.tsx`, `useFullscreen` de `lib/device/fullscreen.ts`: "Tela cheia"/"Sair da tela cheia" no lobby e no placar, só o ícone ao lado do som durante o jogo; some onde o navegador não tem a Fullscreen API, como o Safari do iPhone) e o host tem 🚪 na barra de ferramentas. Sons: `playCue`/`useEventSound` de `@party-games/ui` (`packages/ui/src/sound.ts`, sintetizados com Web Audio, sem arquivos); um jogo pode usar sons gravados (`SoundClip`: arquivo, `volume`, `offset`, `delay` e `channel`; `playClip`/`usePreloadClips`, e o `pick` do `useEventSound` aceita um clip; `useLoopClip` repete um trecho de um arquivo como música de fundo), por enquanto o Tijolinhos, a Dobradinha, o Duelo Elemental, o Par Perfeito, a Masmorra do Rolê, o Quem é mais provável, o Rei das Lendas, o Bingo, a Noite de Trívia, o Ventania, o Last One, a Rota Estelar, o Magnatas, o Truco, o Poker, o Última Sirene, o Andarilhos e o **menu da TV** (`apps/web/src/lib/menu-sounds.ts`, com teste: 9 MP3 em `public/site/sons/`; `menuSoundFor` compara dois estados da sala e escolhe no máximo um som, troca de fase primeiro; QR, tela cheia, religar o som e avisos de erro tocam direto; o celular não toca sons de menu); cada `host.tsx` mapeia seus eventos para efeitos e o botão 🔊 silencia.
- Use a Wake Lock API para a tela não apagar durante a partida.
- Jogos que exigem uma posição do celular declaram `orientation` em `apps/web/src/games/registry.tsx`: `"landscape"` (Dobradinha, Caleidoscópio, Rei das Lendas, Last One, Última Sirene) ou `"portrait"` (Masmorra do Rolê, Noite de Trívia, Ventania, Rota Estelar, Magnatas, Truco, Poker, Porto Sino, Andarilhos); sem o campo, nada é exigido. Durante a partida o shell (`controller-room.tsx`) mostra o `RotatePrompt` ("Gire o celular" ou "Deixe o celular em pé") enquanto o celular está na posição errada; ele **não dá para dispensar** (só "Sair"). Nos jogos deitados o shell também tira o limite `max-w-md`. "Em pé obrigatório" só vale para celular (`useIsLandscapePhone`: deitado com altura até 500 px); tablet deitado joga normal. Só o Android consegue girar sozinho (tela cheia + `lockOrientation`, em `lib/device/orientation.ts`); no iOS o jogador gira e o aviso lembra do bloqueio de rotação. Há navegador de Android que entra em tela cheia e não gira (Opera GX): `lockOrientation` tenta duas vezes, confere se a tela virou de verdade e, se não, o aviso ensina a ligar a rotação automática ou abrir no Chrome. A trava do Android é solta (`unlockOrientation`) sempre que o jogo exigido muda, para um jogo deitado não deixar o celular preso deitado no seguinte. O layout em pé dos jogos deitados (variantes `landscape:` do Tailwind) continua existindo para tablet e janela de PC.
- Sensores de movimento no iOS exigem permissão explícita (`DeviceMotionEvent.requestPermission()`).
- `navigator.vibrate` funciona no Android, mas não no iOS Safari. Trate como melhoria opcional.
- Teste em celular real e no emulador do navegador.

## Comandos

```bash
pnpm install          # instalar dependências
pnpm dev              # sobe web + realtime em paralelo (turbo)
pnpm --filter web dev
pnpm --filter realtime dev
pnpm dev:https        # dev atrás de HTTPS (:3443), necessário para sensores do celular
pnpm build
pnpm lint
pnpm test
pnpm typecheck
```

Portas padrão em desenvolvimento: web em `3000`, realtime (Colyseus) em `2567`. Variáveis de ambiente em `.env.local` de cada app, com um `.env.example` versionado.

## Deploy

Front e servidor realtime são separados (duas imagens no `Dockerfile`; o `docker-compose.yml` sobe as duas).

- `apps/web`: **Vercel** (plano Hobby). Importar o repositório com *Root Directory* `apps/web` (sem Docker). Variáveis: `NEXT_PUBLIC_REALTIME_URL=wss://<servico>.onrender.com` e, opcional, `NEXT_PUBLIC_PUBLIC_URL=https://<app>.vercel.app` (QR code). Elas entram no bundle **no build**: mudou, refaça o deploy.
- `apps/realtime`: **Render** (Web Service Docker, plano free) via `render.yaml` (Blueprint). Sem `dockerTarget`: o último estágio do `Dockerfile` é `realtime`, e ele tem um estágio de build próprio (`build-realtime`, só `--filter=realtime`, mais leve para os 512 MB do free). Health check em `GET /health`; a porta vem de `PORT` (o Render usa 10000). A Vercel não serve para o Colyseus (funções serverless não mantêm WebSocket).
- Limitações do plano free do Render: a instância dorme após ~15 min sem tráfego (acordar leva 30 a 60 s e **as salas em memória se perdem**). Abra o site antes de jogar ou use um ping periódico (UptimeRobot) em `/health`. Alternativas sem sono: VM Oracle Always Free ou o PC com Cloudflare Tunnel.
- Se mudar a ordem dos estágios do `Dockerfile`, mantenha `realtime` por último (o Render depende disso).

## Roadmap (ordem de trabalho)

1. Esqueleto do monorepo (pnpm, turbo, tsconfig base, lint).
2. `packages/protocol` com os tipos de mensagens básicas.
3. Servidor Colyseus com criação de sala, código de 4 letras e lobby.
4. Páginas `/host/[sala]` e `/j/[codigo]` com entrada na sala, lista de jogadores e QR code.
5. Primeiro jogo simples (ex.: "quem aperta primeiro") para validar o fluxo completo.
6. Reconexão e tratamento de queda de host e jogadores.
7. Extrair o `game-sdk` e criar o segundo jogo para provar a abstração.
8. Polimento: avatares, sons, placar, PWA, animações.

## Seletor de jogos (hub)

- Cada jogo do lobby (`game-picker.tsx`, TV e celular do VIP) é um bloco em pixel art: a moldura `apps/web/public/hub/game-card.webp` (696x200, arte do usuário com o encaixe do ícone apagado, porque os ícones já têm moldura) é desenhada em 9-slice pela classe `.game-card-frame` de `globals.css` (`border-image`, cantos de 40 px, `--frame` define a espessura; na TV é maior). Selecionado: anel amarelo, `scale` e `brightness`.
- Ícones quadrados de 256 px em `apps/web/public/hub/<id-do-jogo>.webp`, ligados em `apps/web/src/games/hub-art.ts` (`gameIconUrl`); jogo sem ícone mostra só o texto. Um jogo com pasta de arte própria pode guardar o ícone nela (o Caleidoscópio usa `caleidoscopio/hub-icon.webp`). Os jogos clássicos têm ícone (o Rei das Lendas usa `rei-das-lendas/hub-icon.webp`, o Bingo `bingo/hub-icon.webp`, o Tijolinhos `tijolinhos/hub-icon.webp`, a Noite de Trívia `noite-de-trivia/hub-icon.webp`, o Ventania `ventania/hub-icon.webp`, o Last One `last-one/hub-icon.webp`, a Rota Estelar `rota-estelar/hub-icon.webp`, o Magnatas `magnatas/hub-icon.webp`, o Truco `truco/hub-icon.webp`, o Poker `poker/hub-icon.webp`, o Porto Sino `porto-sino/hub-icon.webp`, o Andarilhos `andarilhos/hub-icon.webp` e o Última Sirene `ultima-sirene/hub-icon.webp`); faltam os de movimento (Ping Pong e Boliche).
- Nome, descrição e etiquetas são texto do código, nunca desenhados na arte. O nome usa o estilo dos títulos (`title-pop`, o mesmo do "Cantinho"). As outras fontes estão em "Fontes", abaixo.
- Na TV são 3 jogos por linha, com ícones de `size-44` (~196 px em 1080p), e o lobby usa a largura toda (`max-w-[104rem]`), para ler do sofá. No celular, 1 por linha com ícone de `size-20`.
- Arte nova: o usuário gera com fundo magenta; o Claude recorta (flood fill a partir das bordas, para não apagar rosa de dentro do desenho), corta justo e converte para `.webp`.

## Baralho e molduras (`packages/ui`)

- **Cartas comuns** (`cards/playing-card.tsx`, `PlayingCard`): usadas no Poker e no Truco, com a arte de `apps/web/public/baralho/`. Figuras espelhadas, ases com enfeite, números com um naipe grande; com menos de 56 px de largura, só número e naipe. Naipes vetoriais em `cards/suits.ts`; `fourColors` troca ouros para azul e paus para verde.
- **Molduras** (`art.ts`): `artFrame` desenha uma imagem em 9-slice (`border-image`) e `usePreloadArt` carrega a arte antes da partida.

## Gerar efeitos sonoros (ElevenLabs, pelo MCP)

Passo a passo usado no Last One; siga o mesmo nos próximos jogos.

1. **Lista:** um som por evento do jogo (`GameEvent`), reaproveitando onde der (a compra toca o mesmo som uma vez por carta). Confira os créditos com `account_get_usage` (plano gratuito) e o custo com `estimate_only: true`, já passando o `flow_id` (sem ele, cada estimativa cria um projeto vazio na conta).
2. **Um projeto por jogo:** `creative_create_flow` uma vez, e o mesmo `flow_id` em todas as chamadas.
3. **Um de cada vez, nunca em paralelo** (a fila da conta é restrita; se responder que as gerações gratuitas estão ocupadas, pare, avise o usuário e ofereça os prompts para ele gerar no site): uma chamada de `creative_generate_in_flow` por vez, com `node_type: "sfx"`, `model_id: "eleven_text_to_sound_v3"`, `generations_count: 1` e `model_parameters: { duration_seconds, prompt_influence: 0.5 }`. Só peça o próximo com o anterior pronto: `creative_get_flow_run_status`, ou uma espera de 8 s (10 s nos de 4 s ou mais; cada um leva uns 2 s). Guarde o `session_id` de cada som. **Não repita a chamada para "tentar de novo"** sem ver o status: ela gera e cobra outra vez.
4. **Prompt:** em inglês, curto, um som só, com material e textura ("crisp", "dry", "cartoon"), sem palavras visuais. Som de papel ou carta sai quase mudo: peça "loud, punchy, full volume, game sound effect". Duração: 0,5 a 1,5 s nas ações, cerca de 2 s no fim de rodada, 4 s na vitória.
5. **Baixar:** no fim, um `creative_get_flow_run_status` com todos os `session_ids` (até 20) confirma que nenhum falhou e traz os links, que expiram em cerca de 1 dia. Salve em `apps/web/public/<jogo>/sons/<nome>.mp3`, com nomes em português.
6. **Medir:** não há ffmpeg na máquina; decodifique no Chrome headless (`decodeAudioData`), numa página servida em `127.0.0.1` que devolve o resultado por `fetch` (com `--dump-dom` a página sai antes de decodificar). Meça pico, maior RMS em janelas de 100 ms, início do som e se o final está cortado. `volume` leva o RMS a uns 0,07 (0,035 a 0,05 em batidas secas), com pico abaixo de 0,8; `offset` pula o silêncio do começo. Som que pediria ganho acima de uns 3, ou cortado no fim, vale gerar de novo.
7. **Ligar:** `sounds.ts` (puro, com teste de que cada som tem arquivo e nenhum sobra) e `use-game-sounds.ts`, com a TV e o tutorial usando os mesmos sons. Evento que chega em rajada se perde no `lastEvent`: leia o `log` da view, como o Last One.
8. O Claude não ouve o áudio: avise o usuário de que **falta ouvir na TV** e refaça só o que ele apontar.

## Fontes

Todas pixeladas, carregadas em `layout.tsx`, só com o peso 400:

- **Texto:** Jersey 15 (`--font-display`, a fonte do `body`). Em `globals.css`, `font-size-adjust: 0.47` aumenta a letra (a Jersey é pequena) e `font-synthesis-weight: none` desliga o negrito falso, que fecha o "a" e o "e"; `font-black`/`font-bold` não mudam nada na tela, então destaque com tamanho ou cor.
- **Ordinais (º e ª):** Cantinho Ordinals (`fonts/cantinho-ordinals.woff2`, desenho próprio, só esses dois caracteres por `unicode-range`), na frente da Jersey em `--font-display`: na Jersey eles são cópias do "o" e do "a" e "1º" parecia "1o". Escreva `º`/`ª` normalmente.
- **Títulos:** Cantinho Arcade (`apps/web/src/app/fonts/cantinho-arcade.woff2`): a Press Start 2P com as maiúsculas acentuadas redesenhadas (letra em altura normal e acento em pixels por cima; na original elas pareciam minúsculas). A licença OFL proíbe usar o nome original numa versão modificada e pede o arquivo de licença ao lado. `title-pop` traz o estilo de fliperama (maiúsculas amarelas, base vermelha, contorno escuro, só com `text-shadow`), usado também nos nomes dos jogos e no código da sala (`RoomCodeBadge`, uma letra por bloco roxo); `font-pixel` é a fonte sem o estilo ("Dobrou!"). Cada letra ocupa 1em de largura: use só em textos curtos e confira se cabe em 320 px.

## Jogos implementados

**Em standby: Ping Pong e Boliche** (os jogos de movimento; decisão do usuário, que pretende voltar com eles). Não apague os arquivos. Estão fora da lista `games` de `apps/realtime/src/game-registry.ts`, então não aparecem no lobby (a seção "Jogos de movimento" some vazia), e os testes ficam fora do `pnpm test` (script `test:standby`). Registro da web, dependências, `Dockerfile`, typecheck e lint continuam valendo para eles. Para reativar: importar os dois `server` e devolvê-los à lista `games`, e renomear `test:standby` para `test` nos dois `package.json`. Para só rodar os testes: `pnpm --filter @party-games/game-table-tennis test:standby` (ou `game-bowling`).

Todos ficam em `games/<id>/`, com `server.ts` (regras, em funções puras de `rules.ts`), `host.tsx`, `controller.tsx`, `types.ts` e testes `*.test.ts` ao lado.

**Cada jogo tem o próprio `CLAUDE.md`** com regras, arte, sons, telas e pendências. Leia o do jogo antes de mexer nele (e só o dele).

| Contexto | Jogo | Jogadores | Em poucas palavras |
| --- | --- | --- | --- |
| [`games/elemental-cards/CLAUDE.md`](games/elemental-cards/CLAUDE.md) | Duelo Elemental | 2 a 12 | Cartas de fogo, água e gelo; Duelo ou Torneio |
| [`games/most-likely/CLAUDE.md`](games/most-likely/CLAUDE.md) | Quem é mais provável… | vários | Votação em frases (Clássica ou Adulta) |
| [`games/symbol-match/CLAUDE.md`](games/symbol-match/CLAUDE.md) | Par Perfeito | 2 a 8 | Achar o símbolo em comum (estilo Dobble) |
| [`games/table-tennis/CLAUDE.md`](games/table-tennis/CLAUDE.md) | Ping Pong (em standby) | 2 | Movimento, 3D |
| [`games/bowling/CLAUDE.md`](games/bowling/CLAUDE.md) | Boliche (em standby) | 1 a 6 | Movimento, 3D |
| [`games/dobradinha/CLAUDE.md`](games/dobradinha/CLAUDE.md) | Dobradinha | 2 a 6 | Cartas de escalada que dobra |
| [`games/caleidoscopio/CLAUDE.md`](games/caleidoscopio/CLAUDE.md) | Caleidoscópio | 2 a 6 | Draft de vidros, vitral |
| [`games/dungeon-brawl/CLAUDE.md`](games/dungeon-brawl/CLAUDE.md) | Masmorra do Rolê | 1 a 6 (+ bots) | Cartas de masmorra (estilo Munchkin) |
| [`games/bingo/CLAUDE.md`](games/bingo/CLAUDE.md) | Bingo | 1 a 12 | A TV é o globo; cartelas no celular ou no papel |
| [`games/tijolinhos/CLAUDE.md`](games/tijolinhos/CLAUDE.md) | Tijolinhos | 2 a 4 | Peças numeradas: grupos e sequências |
| [`games/rei-das-lendas/CLAUDE.md`](games/rei-das-lendas/CLAUDE.md) | Rei das Lendas | 2 a 6 | Dados, criaturas brigando pelo Olimpo |
| [`games/trivia/CLAUDE.md`](games/trivia/CLAUDE.md) | Noite de Trívia | 1 a 12 | Quiz montado de um `.txt`; sem bots |
| [`games/ventania/CLAUDE.md`](games/ventania/CLAUDE.md) | Ventania | 3 a 6 | Ilhas voadoras no estilo Catan: dados, bases nas nuvens, trocas |
| [`games/last-one/CLAUDE.md`](games/last-one/CLAUDE.md) | Last One | 2 a 8 | Cartas: combine cor, número ou símbolo e avise "Last!" |
| [`games/rota-estelar/CLAUDE.md`](games/rota-estelar/CLAUDE.md) | Rota Estelar | 2 a 4 | Tabuleiro no estilo ludo: 4 naves da órbita ao Portal |
| [`games/magnatas/CLAUDE.md`](games/magnatas/CLAUDE.md) | Magnatas | 2 a 8 | Compra, aluguel e negociação de propriedades; sem tutorial ainda |
| [`games/poker/CLAUDE.md`](games/poker/CLAUDE.md) | Poker | 2 a 9 | Texas Hold'em sem limite, fichas virtuais: Cash ou Torneio |
| [`games/ultima-sirene/CLAUDE.md`](games/ultima-sirene/CLAUDE.md) | Última Sirene | 2 a 6 | Cooperativo de zumbis: 3 missões em 5 mapas, com bots simples para testes |
| [`games/porto-sino/CLAUDE.md`](games/porto-sino/CLAUDE.md) | Porto Sino | 2 a 6 | Blefe e dedução: declare personagens, conteste e bloqueie |
| [`games/andarilhos/CLAUDE.md`](games/andarilhos/CLAUDE.md) | Andarilhos | 2 a 5 | Viagem por um Japão fictício: joga quem está mais atrás; coleções, paisagens e refeições |
| [`games/truco/CLAUDE.md`](games/truco/CLAUDE.md) | Truco | 4 ou 6 (completa com bots) | Paulista e Mineiro completos: truco, mão de 11/10, revanche |

## Como adicionar ou remover um jogo

Um jogo novo (ou removido) toca estes pontos; confira todos:

1. `games/<id>/` com `package.json` (`@party-games/game-<id>`, exports `./server`, `./host`, `./controller`), `tsconfig.json` e os arquivos do jogo.
2. `apps/realtime/src/game-registry.ts`: importar e adicionar à lista `games`.
3. `apps/web/src/games/registry.tsx`: componentes de host e controller (com `dynamic`, `ssr: false`).
4. `apps/web/next.config.ts` (`transpilePackages`) e a dependência `workspace:*` em `apps/web/package.json` e `apps/realtime/package.json`.
5. `Dockerfile`: linha `COPY games/<id>/package.json games/<id>/`.
6. Tutorial (padrão para jogos novos): `games/<id>/tutorial.tsx`, export `./tutorial` no `package.json`, `hasTutorial: true` no `server.ts`, `apps/web/src/games/tutorials.ts` e a lista `servers` de `tutorials.test.ts`.
7. `README.md` (tabela de estrutura) e o `games/<id>/CLAUDE.md` do jogo, com uma linha na tabela de "Jogos implementados" deste arquivo.
8. Rodar `pnpm install` (atualiza `pnpm-lock.yaml`), depois `pnpm typecheck`, `pnpm lint` e `pnpm test`.

## Como trabalhar neste repositório

- **Toda mudança precisa ser documentada, na mesma tarefa, no lugar certo:**
  - só de um jogo: no `games/<id>/CLAUDE.md` dele;
  - do sistema todo (salas, protocolo, bots, tutoriais, convenções, comandos, deploy): neste arquivo;
  - sempre: uma entrada curta no topo de `HISTORICO.md`, com data, o que mudou e por quê.
- **Mantenha este arquivo enxuto:** ele entra em toda conversa. Detalhe de um jogo nunca vem para cá, e os arquivos dos jogos são citados pelo caminho, nunca importados com `@` (isso carregaria tudo sempre).

- Antes de implementar algo grande, proponha o plano em poucas linhas e espere confirmação se houver mais de uma abordagem razoável.
- Faça mudanças pequenas e verificáveis. Rode `pnpm typecheck` e `pnpm lint` antes de dizer que terminou.
- Qualquer mudança no protocolo começa em `packages/protocol` e depois segue para servidor e clientes.
- Ao criar um jogo, siga o contrato do `game-sdk` e adicione ao menos testes unitários das regras em `server.ts`.
- Não faça refatorações amplas fora do escopo pedido.
- Em caso de dúvida sobre regra de jogo ou UX, pergunte em vez de assumir.

## Fora de escopo por enquanto

Contas de usuário, banco de dados, ranking global, pagamentos, chat de voz e matchmaking público. Salas são privadas, entram só por código.
