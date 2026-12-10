# CLAUDE.md

Guia do projeto para o Claude Code. Leia antes de qualquer alteração.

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
│   ├── characters/       # Bonecos 3D (three.js) usados como avatares
│   └── ui/               # Componentes visuais comuns
├── games/
│   ├── bowling/          # Boliche 3D (movimento)
│   ├── dungeon-brawl/    # Masmorra do Rolê (cartas, 3 a 6 lugares com bots)
│   ├── elemental-cards/  # Duelo Elemental
│   ├── most-likely/      # Quem é mais provável…
│   ├── symbol-match/     # Par Perfeito
│   ├── table-tennis/     # Ping Pong (movimento)
│   └── <nome-do-jogo>/
│       ├── server.ts     # Regras e estado (roda no Colyseus)
│       ├── host.tsx      # O que aparece na TV
│       └── controller.tsx # O que aparece no celular
├── CLAUDE.md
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
- O host é só visualização. Se o host reconectar, ele recebe o estado atual da sala.
- Todo tipo de mensagem entre cliente e servidor é definido em `packages/protocol`. Nunca use strings ou formatos soltos fora dele.
- Valide todo input no servidor (tipo, intervalo, quem pode enviar e em que fase do jogo).

## Salas

- O host cria a sala e o servidor devolve um código de 4 letras maiúsculas (ex.: `KXQF`). Evite letras ambíguas (`I`, `O`, `L`) e garanta unicidade.
- O QR code aponta para `/j/<codigo>`.
- O estado da sala vive em memória (Colyseus). Sem banco de dados no MVP.
- Ciclo: lobby, jogo escolhido, partida, placar, volta ao lobby.
- Reconexão: cada jogador recebe um token guardado no `localStorage`. Use o `allowReconnection` do Colyseus para que um celular com tela bloqueada ou rede instável volte ao mesmo lugar.
- Se o host cair, a sala aguarda a reconexão dele por um tempo limite e depois é encerrada.

## Bots (jogar sozinho)

Bots são **jogadores da sala** (`PublicPlayer.isBot`), sem celular. O host ou o VIP adiciona/remove no lobby (`ClientMessage.AddBot` / `RemoveBot`, só no lobby, máx. `MAX_BOTS_PER_ROOM` = 6); nomes em `BOT_NAMES`; nunca são VIP. Cada jogo ensina os bots a jogar implementando `decideBot` (e opcionalmente `botTickMs` e `soloPlayers`); o jogo passa a aparecer com `supportsBots: true` em `GameInfo` e o lobby mostra "Aceita bots".

- **Quem joga** (`PartyRoom.pickParticipants`): humanos conectados + bots da sala até `maxPlayers`; faltando para `minPlayers`, o servidor **cria bots sozinho** ao iniciar. Com **uma** pessoa só, a mesa vai até `soloPlayers` (Par Perfeito 3, Quem é mais provável 4). Jogos sem `decideBot` nunca veem os bots da sala (o Masmorra tem os próprios lugares de bot, em `bot.ts`, e não usa isto). Precisa de pelo menos 1 humano conectado; o placar só lista bots que jogaram.
- **Como o bot age** (`game-sdk/src/bots.ts`, `GameSession.startBots`): a cada `botTickMs` (padrão 250 ms) o runtime chama `decideBot(room, bot)`, que devolve `{ input, delayMs, key }` ou `null`. O input só é enviado depois de `delayMs` (tempo de reação humano), passa por `parseInput` e `onInput` como o de um celular (as regras ficam num só lugar) e **não pode espiar segredos** (só a própria mão e o que está na mesa). Enquanto a `key` (a "situação": rodada, carta do centro...) não muda, o plano original e o horário dele são mantidos, mesmo com `decideBot` chamado várias vezes; `rollOnce(room.state, chave, room.random)` sorteia uma vez por situação (decisão e tempo não "piscam"). Os bots só jogam enquanto há um humano conectado.
- **Cérebros** (funções puras em `games/<id>/bot.ts`, constantes de ajuste no topo): Duelo Elemental (carta por rodada, tende aos números altos), Par Perfeito (acha o símbolo em comum em 3 a 8 s, erra 8%), Quem é mais provável (vota na "favorita da rodada" 60% das vezes, senão aleatório), Ping Pong (`botTickMs` 33; saca e devolve cronometrando a raquetada na zona de acerto, erra 18% das bolas), Boliche (move a bola, depois joga mirando o bolsão com efeito e erro; 7% de jogada ruim). Testes `bot.test.ts` ao lado; `simulateWithBots` (`@party-games/game-sdk/testing`) joga uma partida inteira só com bots num `createTestRoom`.
- **Para dar bots a um jogo novo:** crie `bot.ts` com uma função pura, ligue `decideBot` no `defineGame` e escreva um teste com `simulateWithBots`. Nada mais muda (nem protocolo, nem front).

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

`decideBot`, `botTickMs` e `soloPlayers` (opcionais) habilitam bots; veja a seção "Bots". Jogos que usam os sensores do celular declaram `category: "motion"` e aparecem na seção "Jogos de movimento" do lobby; o padrão é `"classic"`.

A interface acima é um resumo. A definição real está em `packages/game-sdk/src/game.ts` e também exige `description`, `createState`, `parseInput` (valida o input não confiável; devolve `null` para rejeitar), `getHostView`, `getPlayerView` e, nos jogos com `tick`, `tickRate`. O estado vive em `room.state`; use `room.now()`, `room.random()` e `room.schedule()` (nunca `Date.now`, `Math.random` ou `setTimeout`) para os testes serem determinísticos. Testes usam `createTestRoom` e `makePlayer` de `@party-games/game-sdk/testing`.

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
- Ícones de interface: `Icon` de `@party-games/ui` (react-icons), nunca emoji (exceto símbolos do Par Perfeito e avatares).
- Toda tela do celular tem "Sair" (lobby, placar e uma barra fina durante o jogo, `leave-button.tsx`) e o host tem 🚪 na barra de ferramentas. Sons: `playCue`/`useEventSound` de `@party-games/ui` (`packages/ui/src/sound.ts`, sintetizados com Web Audio, sem arquivos); cada `host.tsx` mapeia seus eventos para efeitos e o botão 🔊 silencia.
- Use a Wake Lock API para a tela não apagar durante a partida.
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

## Jogos implementados

Todos ficam em `games/<id>/`, com `server.ts` (regras, em funções puras de `rules.ts`), `host.tsx`, `controller.tsx`, `types.ts` e testes `*.test.ts` ao lado.

| Pasta | Jogo | Jogadores | Como funciona |
| --- | --- | --- | --- |
| `elemental-cards` | Duelo Elemental | 2 | Cartas de fogo, água e gelo, por turnos. Aceita bots. |
| `most-likely` | Quem é mais provável… | vários | Votação em frases (`prompts.ts`). Aceita bots (sozinho: mesa de 4). |
| `symbol-match` | Par Perfeito | 2 a 8 | Estilo Dobble; baralho em `deck.ts`. Cada um tem uma pilha; a carta do centro é a mesma na TV e nos celulares; quem acha o símbolo em comum joga a própria carta no centro (ela "desce" com animação e o aviso de quem achou, sem circular o símbolo). `pile-view.tsx` desenha a pilha de cartas (quantas faltam) de cada jogador. |
| `table-tennis` | Ping Pong | 2 | Movimento. Veja abaixo. Aceita bots. |
| `bowling` | Boliche | 1 a 6 | Movimento, 3D. Veja abaixo. Aceita bots. |
| `dungeon-brawl` | Masmorra do Rolê | 1 a 6 (+ bots) | Cartas de masmorra estilo Munchkin, humor brasileiro. Veja abaixo. |

### Ping Pong (`games/table-tennis`)

- Tempo real: `tickRate` 30. A bola anda em `x` de 0 a 1 entre os dois lados; o celular é a raquete.
- Input único: `{ type: "swing", power }`. O celular só informa que deu a raquetada e com que força; o servidor decide se acertou: a bola precisa estar a menos de `HIT_ZONE` do fim da mesa do jogador. Depois de qualquer raquetada há `SWING_COOLDOWN_MS` de espera (impede ficar balançando sem parar).
- Rebater cedo ou tarde manda a bola para ângulos diferentes; a bola acelera a cada devolução. Quem deixa passar perde o ponto. Primeiro a `POINTS_TO_WIN` (5) vence; o saque troca a cada 2 pontos e sai sozinho depois de `SERVE_TIMEOUT_MS`.
- `swing-detector.ts` (puro, com teste) transforma o acelerômetro em raquetadas. O botão "Raquetada!" fica sempre na tela como alternativa ao sensor.
- Todos os números ajustáveis estão no topo de `rules.ts`.

### Boliche (`games/bowling`)

- Por turnos, 10 frames com a pontuação oficial (strike, spare, 10º frame com até 3 bolas): `progress`, `frameTotals` e `frameMarks` em `rules.ts`. A vez passa para o próximo jogador **a cada jogada** (não só a cada frame); cada jogador tem os próprios pinos em pé. Quem some do jogo é pulado; quem demora mais de `TURN_MS` joga automaticamente.
- Inputs: `{ type: "aim", x }` (posição da bola, enviado a ~10 Hz enquanto arrasta) e `{ type: "throw", aim, power, spin }`. O servidor valida e limita os valores; só o jogador da vez, na fase `aiming`, pode enviar.
- O servidor decide quantos pinos caem (`simulateRoll` em `rules.ts`: trajetória com efeito, canaleta, reação em cadeia direcional e "bolsão" entre o pino 1 e o 3, usando `room.random()`). O resultado vai em `roll.knocked` e o host só anima; os pinos só mudam no estado quando a animação termina (`finishRoll`).
- Fases: `ready`, `aiming`, `rolling`, `result`, `final`. Sem `tick`: tudo por eventos e `room.schedule`.
- Celular: arraste para mirar, segure o botão, balance como uma bola de boliche e solte (como no Wii). `throw-detector.ts` (puro, com teste) mede a força pelo pico de aceleração e o efeito pela rotação do pulso (`rotationRate.gamma`); `spinSign` inverte o lado se necessário. Sem sensor (PC, HTTPS ausente, permissão negada) aparecem um medidor de força que oscila e botões de efeito.
- Host: cena three.js em `bowling-scene.ts` (carregada com `import()` dinâmico; se o WebGL falhar, mostra `FlatLane`) e as cartelas de pontuação em HTML.
- Os números de equilíbrio (taxa de strike, alcance dos pinos, `HOOK`) estão no topo de `rules.ts` e **ainda precisam de ajuste jogando em celular real**.

### Masmorra do Rolê (`games/dungeon-brawl`)

- Jogo de cartas por turnos, sátira de masmorra (mecânica estilo Munchkin, conteúdo todo original, 67 cartas de masmorra e 46 de tesouro em `cards.ts`; raças: Elfo, Draconato, Goblin e Humano). 3 a 6 lugares: os humanos (1 a 6) são completados por bots até 3. Vence quem chega ao nível 10 matando um monstro; se o baralho da masmorra secar de vez, vence o maior nível.
- Módulos: `types.ts` (contrato: estado, inputs, views, eventos), `constants.ts` (**todos os números ajustáveis**, incluindo tempos), `cards.ts` (dados, `getCard`), `rules.ts` (motor puro: `createInitialState`, `applyInput`, `handleTimeout`, `waitingOn`, `parseInput`; **o bloco de premissas no topo é a fonte das regras decididas**), `effects.ts` (efeitos, morte, descarte), `equipment.ts` (slots, itens grandes, classe/raça), `views.ts` (`buildHostView`/`buildPlayerView`; mão só na view do dono), `bot.ts`, `server.ts` (wrapper Colyseus), UI em `host*.tsx`/`controller*.tsx`/`card-view.tsx` (desenha a carta sobre `public/fundo_cartas.png`)/`equipment-doll.tsx` (boneco do celular).
- Fases (`state.phase`): `setup` (todos equipam, jogam classe/raça e dão "Pronto") -> `door` (ativo chuta a porta) -> `combat` (janela sem tempo: qualquer um joga modificador, monstro andarilho, poção ou maldição; passam todos -> resolve) -> `flee` (perdeu: cada combatente rola o dado) ou vitória -> `trouble` (sem combate: lutar com monstro da mão ou saquear; pulada após combate) -> `charity` (mão acima de 5, ou 6 com `hand_limit_6`) -> próximo turno. `final` encerra.
- Inputs (`Input`): `ready`, `kick_door`, `look_for_trouble`, `loot`, `equip`, `unequip`, `sell`, `play_card` (alvo: jogador ou monstro), `pass`, `ask_help`, `answer_help`, `roll_flee`, `charity`, `end_turn`. Tudo validado em `applyInput` (fase, quem pode, alvo). As views trazem os flags de UI (`canReady`, `canSell`, `canKickDoor`, `curseTargets`, `readyIds`, `requirementNames`...); a UI nunca decide regra.
- Premissas principais (detalhes em `rules.ts`): ouro só de itens e poções, 1000 de ouro = 1 nível (máx. nível 9; o 10 só na briga); fuga com d6 + bônus >= 5; quem morre perde mão e itens (herdados pelos outros) e volta no próximo turno com mão nova; a vez passa a cada turno completo; ajuda: o lutador oferece uma parte do tesouro (`share`) e o ajudante aceita ou recusa.
- Bots e piloto automático: `bot.ts` é puro, `decideBotInput(state, botId, random)`. Cada candidato é testado com `applyInput` numa cópia, então o input devolvido sempre é aceito; sempre devolve algo quando o lugar está em `waitingOn`. Heurísticas: no próprio turno equipa melhorias, joga classe/raça/subir nível, amaldiçoa o líder isolado, vende itens que não usa quando soma 1000 ou mais (nível < 9); lutador só gasta poção/nível/enfraquecedor se isso vira a luta, senão pede ajuda ao mais forte (metade do tesouro) e usa poção de fuga; quem não luta só atrapalha um líder (nível >= 8, vitória iminente ou único mais alto) que está ganhando e só se der para virar; aceita ajuda se a dupla vence e (parte >= 1 ou o lutador não ganha o jogo); caridade entrega as cartas de menor valor.
- **Sem temporizador de jogada:** humano conectado tem todo o tempo do mundo (não existe `deadline` nem contagem na tela); a janela de combate só fecha quando todos passam. `handleTimeout` ficou só como ação padrão do motor (trava anti-loop). `server.ts`: um timer de bot (ritmo em `constants.ts`: `BOT_DELAY_MS` 3 s, `BOT_PASS_MS` 1,8 s, `BOT_QUICK_MS` 1,5 s e `BOT_RESULT_MS` 6 s depois de terminar um combate). Só humano desconectado joga em piloto automático (`autopilot` nas views; volta ao reconectar). Há trava `MAX_AUTOMATED_ACTIONS` contra loop de bot. Em `final` espera `FINAL_MS` (30 s) e chama `room.endGame` com o nível de cada humano; sem humanos na sala, encerra.
- Tabuleiro e resultado: `level-board.tsx` desenha o mapa de 10 casas (`public/dungeon-map.webp`, 👑 no líder) com um peão por jogador; fica no centro da TV (carta da rodada à esquerda, jogadores à direita, sem log) e na aba "Mesa" do celular. `state.lastCombat` (`CombatSummary`) guarda como o último combate terminou (venceu, escapou, fugiu, pego) e a TV mostra o `ResultPanel` com as cartas até a próxima carta virada.
- Testes: `rules/effects/views/cards/bot/server.test.ts` e `simulate.test.ts` (200 partidas só de bots com invariantes: nível 1..10 e cada carta em um só lugar; imprime um resumo de balanceamento).
- Balanceamento: tudo em `constants.ts`, `cards.ts` e no topo de `bot.ts` (margens do bot). Última simulação: partida média de ~22 (3 lugares), ~30 (4) e ~40 (6) turnos no total, ou seja ~7 turnos por jogador; 100% terminam no nível 10; taxa de vitória em combate por poder do monstro: <=5 99%, 6-9 90%, 10-14 70%, 15+ 45%; mortes ~0,1 por jogador. **Ainda falta testar com humanos.**

## Como adicionar ou remover um jogo

Um jogo novo (ou removido) toca estes pontos; confira todos:

1. `games/<id>/` com `package.json` (`@party-games/game-<id>`, exports `./server`, `./host`, `./controller`), `tsconfig.json` e os arquivos do jogo.
2. `apps/realtime/src/game-registry.ts`: importar e adicionar à lista `games`.
3. `apps/web/src/games/registry.tsx`: componentes de host e controller (com `dynamic`, `ssr: false`).
4. `apps/web/next.config.ts` (`transpilePackages`) e a dependência `workspace:*` em `apps/web/package.json` e `apps/realtime/package.json`.
5. `Dockerfile`: linha `COPY games/<id>/package.json games/<id>/`.
6. `README.md` (tabela de estrutura) e a seção "Jogos implementados" deste arquivo.
7. Rodar `pnpm install` (atualiza `pnpm-lock.yaml`), depois `pnpm typecheck`, `pnpm lint` e `pnpm test`.

## Como trabalhar neste repositório

- **Toda mudança precisa ser documentada neste arquivo, na mesma tarefa:** atualize as seções afetadas (estrutura, jogos, regras, comandos) e acrescente uma entrada no topo do "Histórico de mudanças", com data, o que mudou e por quê. Este arquivo é o contexto de toda a aplicação; não termine uma tarefa com ele desatualizado.

- Antes de implementar algo grande, proponha o plano em poucas linhas e espere confirmação se houver mais de uma abordagem razoável.
- Faça mudanças pequenas e verificáveis. Rode `pnpm typecheck` e `pnpm lint` antes de dizer que terminou.
- Qualquer mudança no protocolo começa em `packages/protocol` e depois segue para servidor e clientes.
- Ao criar um jogo, siga o contrato do `game-sdk` e adicione ao menos testes unitários das regras em `server.ts`.
- Não faça refatorações amplas fora do escopo pedido.
- Em caso de dúvida sobre regra de jogo ou UX, pergunte em vez de assumir.

## Histórico de mudanças

Mais recente primeiro. Registre aqui toda mudança relevante (veja "Como trabalhar").

- **2026-12-10, Bots para jogar sozinho.** Sistema de bots em todos os jogos que ainda não tinham (Duelo Elemental, Par Perfeito, Quem é mais provável, Ping Pong e Boliche; o Masmorra mantém os seus). Protocolo: `PublicPlayer.isBot`, `GameInfo.supportsBots`, mensagens `AddBot`/`RemoveBot`, `BOT_NAMES` e `MAX_BOTS_PER_ROOM`. `game-sdk`: `Game.decideBot`/`botTickMs`/`soloPlayers`, `createBotRunner`, `rollOnce`, `between`, e `makeBot`/`simulateWithBots` em `testing`. Servidor: `GameSession` roda os bots num timer próprio (só com humano conectado); `PartyRoom` adiciona/remove bots, escolhe os participantes e **completa a mesa com bots ao iniciar** (uma pessoa já consegue jogar), VIP nunca é bot, placar ignora bots que não jogaram. Web: botões "Adicionar/Remover bot" no lobby da TV e no celular do VIP, selo BOT, etiqueta "Aceita bots", e o botão Começar libera com 1 pessoa nos jogos com bots (`startBlockReason`). Novo `apps/realtime/src/party-room-bots.test.ts` e `bot.test.ts` em cada jogo. Pedido do usuário. **Ainda falta testar a dificuldade dos bots jogando de verdade** (constantes no topo de cada `bot.ts`).

- **2026-12-10, Preparação para deploy (Vercel + Render).** `Dockerfile`: novo estágio `build-realtime` (compila só o realtime) e o estágio `realtime` passou a ser o último (target padrão, sem precisar de `dockerTarget`); `web` e o `docker-compose.yml` não mudaram. Novo `render.yaml` (Blueprint do servidor realtime: Docker, plano free, região `virginia`, health check `/health`, `PORT` 10000). Seção "Deploy" e README atualizados com os passos da Vercel e as limitações do plano free. Pedido do usuário.

- **2026-12-09, Mapa, boneco, sem degradê, raças medievais.** (1) Masmorra, TV: layout em três colunas (carta da rodada à esquerda, mapa no centro, jogadores à direita); o log saiu da TV (continua na aba "Log" do celular) e os contadores de baralho foram para a barra do topo. `level-board.tsx` agora desenha `apps/web/public/dungeon-map.webp` com um peão por jogador (posições em `TILE_SPOT`, em pixels da imagem de 707x1079); o mesmo mapa aparece na aba "Mesa" do celular. (2) Celular: aba "Equip." mostra o boneco (`equipment-doll.tsx`, arte `dungeon-hero.webp`): o boneco fica apagado e cada parte (cabeça, armadura, mãos, botas) ganha cor quando o slot tem item, com etiquetas por slot. (3) Celular: tudo rola junto (cabeçalho, ações, abas e conteúdo), não só a lista. (4) Degradês removidos do sistema todo (fundo da página, ícone, avatar, cartas do Masmorra e do Duelo Elemental, pilha do Par Perfeito, rodapés fixos); use cores chapadas. (5) Host: o botão "Voltar ao lobby" foi para o cabeçalho, à esquerda do título "Cantinho" (vale para todos os jogos, `host-room.tsx`); novo ícone `back`. (6) Raças do Masmorra trocadas por Elfo (fuga +1), Draconato (2 itens grandes), Goblin (mão de 6) e Humano (nova habilidade `power_bonus`, +1 de poder em `playerPower`); ids `raca-elfo`, `raca-draconato`, `raca-goblin`, `raca-humano` e itens/monstro que citavam as raças antigas ajustados. As imagens originais (`mapa_jogo.png`, `personagem_equipamentos.png`, `fundo_cartas.png`) continuam em `public/`; `dungeon-map.webp` e `dungeon-hero.webp` são cópias com fundo transparente. Pedido do usuário.

- **2026-12-09, Arte de fundo nas cartas do Masmorra.** `games/dungeon-brawl/card-view.tsx` agora desenha toda carta sobre `apps/web/public/fundo_cartas.png` (moldura de madeira e pergaminho; a margem cinza do PNG é recortada por CSS, o arquivo não foi alterado). Os dados continuam vindo de `cards.ts`, posicionados em cima da arte: nome no pergaminho do topo, estatísticas/detalhes/texto no miolo e o tipo na plaqueta de baixo. A cor por tipo (`KIND_STYLE`) ficou só no anel externo; os chips são marrons. O verso da carta não mudou. Pedido do usuário.

- **2026-12-08, Ícones de interface e novo nome.** Os emojis da interface foram trocados por ícones do `react-icons`: `packages/ui/src/icon.tsx` exporta `<Icon name="..." />` (nomes em `IconName`, mapeados para Lucide, Game Icons, FontAwesome e Material); use sempre `Icon` em botões, avisos e rótulos novos, nunca emoji. Mantidos de propósito: os símbolos das cartas do Par Perfeito (`deck.ts`) e os avatares de bichinhos dos jogadores (`protocol`/`characters`). `MessageScreen` agora recebe `icon` (ReactNode) em vez de `emoji`; nos jogos, rótulos/banners só de texto perderam o emoji. "Acha o Igual" passou a se chamar **Par Perfeito** (`name` em `games/symbol-match/server.ts`, README e este arquivo; o id `symbol-match` não mudou). Pedido do usuário.

- **2026-12-08, Entrada na sala e mesa do Acha o Igual.** (1) "Entrar de novo" (conexão perdida) não fazia nada porque chamava `restore()`, que é idempotente; agora `RoomSession.retry()` apaga o assento morto e mostra o formulário de entrada. (2) Novo endpoint `GET /rooms/:code` no realtime (`{ exists }`; `server.ts`); `JoinByCodeForm` confere o código com `checkRoom` (`lib/realtime/room-check.ts`) antes de abrir `/j/<codigo>` e mostra "Não achamos essa sala" se não existir (se o servidor estiver inacessível, segue e a tela de entrada mostra o erro). (3) Acha o Igual: a carta do centro fica numa mesa de feltro verde com a etiqueta "Mesa" (TV e celular) e a do jogador é rotulada "Sua carta". Pedido do usuário.

- **2026-12-08, Ajustes de jogabilidade e sons.** (1) Masmorra: removidos todos os temporizadores (nada de `deadline`/`remainingMs`/contagem; o jogo espera os humanos), ritmo dos bots mais lento (`BOT_*_MS`), `lastCombat` + `ResultPanel` para o resultado ficar na TV e novo tabuleiro de níveis (`level-board.tsx`). (2) Scroll do celular: o contêiner de jogo não trava mais o toque (`lockTouch` só em boliche e ping pong) e o Masmorra não usa `controls` em listas/painéis rolantes. (3) Botão "Sair" no lobby, placar e durante o jogo (celular) e 🚪 no host. (4) Sons: motor de áudio movido para `packages/ui/src/sound.ts` (reexportado em `apps/web/src/lib/sound.ts`) com ~25 efeitos e `useEventSound`; todos os jogos tocam sons no host, e Acha o Igual e Masmorra também no celular. (5) Acha o Igual: sem círculo no símbolo achado; a carta do jogador "desce" no centro com animação e aviso de quem achou; pilha visual (`pile-view.tsx`) com as cartas que faltam de cada um. Pedido do usuário.

- **2026-12-08, Masmorra do Rolê.** Novo jogo `games/dungeon-brawl` (1 a 6 jogadores + bots até 3 lugares, categoria `classic`): jogo de cartas de masmorra por turnos com combate em janelas, ajuda negociada, fuga, caridade, bots e piloto automático (`bot.ts`, `server.ts`). Views com `readyIds`, `canReady`, `curseTargets`, `requirementNames` e `canSell`, usadas pela UI. Correção no motor: na fase `charity` o excesso nunca fica negativo (equipar/vender durante a caridade travava o turno). Teste de `cards.test.ts` ajustado (limite de cartas de masmorra 55 a 70; o baralho tem 66). Registrado em realtime, web, `next.config.ts`, `Dockerfile` e `README.md`. Pedido do usuário.
- **2026-12-08, Boliche.** Novo jogo `games/bowling` (1 a 6 jogadores, categoria `motion`): boliche 3D por turnos, com a vez passando a cada jogada, controle por gesto (segurar, balançar e soltar) e fallback sem sensor. Física dos pinos e pontuação de 10 frames no servidor. Registrado em realtime, web, `next.config.ts`, `Dockerfile` e `README.md`. Pedido do usuário.
- **2026-12-08, Ping Pong no lugar do Enche Balão.** Removido `games/balloon-pump` (o movimento de chacoalhar contínuo podia danificar os celulares) e criado `games/table-tennis`: duelo de ping pong para 2, onde uma raquetada curta (ou o botão) devolve a bola. Removidas as referências ao balão no registro do servidor e do front, `next.config.ts`, `package.json`, `Dockerfile` e `README.md`; `pnpm-lock.yaml` atualizado. `three` continua em `packages/characters` (avatares) e passou a ser dependência também de `games/bowling`.
- **Antes:** monorepo com Duelo Elemental, Acha o Igual, Quem é mais provável, Enche Balão (removido), bonecos 3D (`packages/characters`) e modo `pnpm dev:https` para os sensores do celular.

## Fora de escopo por enquanto

Contas de usuário, banco de dados, ranking global, pagamentos, chat de voz e matchmaking público. Salas são privadas, entram só por código.
