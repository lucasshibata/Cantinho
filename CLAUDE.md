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
│   ├── characters/       # Avatares (ilustrações em apps/web/public/avatars) e helpers three.js do Boliche
│   └── ui/               # Componentes visuais comuns
├── games/
│   ├── bowling/          # Boliche 3D (movimento)
│   ├── calcadao/         # Calçadão (draft de pedras, mosaico de calçada)
│   ├── dobradinha/       # Dobradinha (cartas, escalada que dobra)
│   ├── dungeon-brawl/    # Masmorra do Rolê (cartas, 3 a 6 lugares com bots)
│   ├── elemental-cards/  # Duelo Elemental
│   ├── most-likely/      # Quem é mais provável…
│   ├── rei-da-praca/     # Rei da Praça (dados, monstros brigando pela Praça)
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

- O host cria a sala e o servidor devolve um código de 6 letras maiúsculas (ex.: `KXQFMA`, `ROOM_CODE_LENGTH`). Evite letras ambíguas (`I`, `O`, `L`) e garanta unicidade.
- O QR code aponta para `/j/<codigo>`.
- O estado da sala vive em memória (Colyseus). Sem banco de dados no MVP.
- Ciclo: lobby, jogo escolhido, partida, placar, volta ao lobby. Do placar também dá para começar direto o mesmo jogo ("Jogar de novo", host ou VIP): `checkStartGame` aceita as fases `lobby` e `scoreboard` (`canStartFrom`).
- Reconexão: cada jogador recebe um token guardado no `localStorage`. Use o `allowReconnection` do Colyseus para que um celular com tela bloqueada ou rede instável volte ao mesmo lugar.
- Se o host cair, a sala aguarda a reconexão dele por um tempo limite e depois é encerrada.

## Bots (jogar sozinho)

Bots são **jogadores da sala** (`PublicPlayer.isBot`), sem celular. O host ou o VIP adiciona/remove no lobby (`ClientMessage.AddBot` / `RemoveBot`, só no lobby, máx. `MAX_BOTS_PER_ROOM` = 6); nomes em `BOT_NAMES`; nunca são VIP. Inputs de alta frequência podem ser declarados silenciosos com `isQuietInput` (o runtime não sincroniza depois deles); o runtime **não sincroniza sozinho depois de `tick`** nem do passo dos bots: jogos em tempo real chamam `room.sync()` na própria cadência. Cada jogo ensina os bots a jogar implementando `decideBot` (e opcionalmente `botTickMs` e `soloPlayers`); o jogo passa a aparecer com `supportsBots: true` em `GameInfo` e o lobby mostra "Aceita bots".

- **Quem joga** (`PartyRoom.pickParticipants`): humanos conectados + bots da sala até `maxPlayers`; faltando para `minPlayers`, o servidor **cria bots sozinho** ao iniciar. Com **uma** pessoa só, a mesa vai até `soloPlayers` (Par Perfeito 3, Quem é mais provável 4). Jogos sem `decideBot` nunca veem os bots da sala (o Masmorra tem os próprios lugares de bot, em `bot.ts`, e não usa isto). Precisa de pelo menos 1 humano conectado; o placar só lista bots que jogaram.
- **Como o bot age** (`game-sdk/src/bots.ts`, `GameSession.startBots`): a cada `botTickMs` (padrão 250 ms) o runtime chama `decideBot(room, bot)`, que devolve `{ input, delayMs, key }` ou `null`. O input só é enviado depois de `delayMs` (tempo de reação humano), passa por `parseInput` e `onInput` como o de um celular (as regras ficam num só lugar) e **não pode espiar segredos** (só a própria mão e o que está na mesa). Enquanto a `key` (a "situação": rodada, carta do centro...) não muda, o plano original e o horário dele são mantidos, mesmo com `decideBot` chamado várias vezes; `rollOnce(room.state, chave, room.random)` sorteia uma vez por situação (decisão e tempo não "piscam"). Os bots só jogam enquanto há um humano conectado.
- **Cérebros** (funções puras em `games/<id>/bot.ts`, constantes de ajuste no topo): Duelo Elemental (carta por rodada, tende aos números altos), Par Perfeito (acha o símbolo em comum em 3 a 8 s, erra 8%), Quem é mais provável (vota na "favorita da rodada" 60% das vezes, senão aleatório), Ping Pong (`botTickMs` 16; manda a orientação da raquete prevendo onde a bola vai passar, com erro de mira e bolas perdidas sorteadas por rebatida), Boliche (move a bola, depois joga mirando o bolsão com efeito e erro; 7% de jogada ruim). Testes `bot.test.ts` ao lado; `simulateWithBots` (`@party-games/game-sdk/testing`) joga uma partida inteira só com bots num `createTestRoom`.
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
- Jogos que ficam melhores com o celular deitado declaram `orientation: "landscape"` em `apps/web/src/games/registry.tsx` (hoje Dobradinha e Calçadão). Durante a partida o shell (`controller-room.tsx`) tira o limite `max-w-md` e, com o celular em pé, mostra o `RotatePrompt` ("Gire o celular"). Só o Android consegue girar sozinho (tela cheia + `screen.orientation.lock`, em `lib/device/orientation.ts`); no iOS o jogador gira e o aviso lembra do bloqueio de rotação. Sempre dá para "Continuar em pé", então o jogo precisa de um layout em pé também (variantes `landscape:` do Tailwind).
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
| `elemental-cards` | Duelo Elemental | 2 | Cartas de fogo, água e gelo (1 a 12), por turnos, com moldura ilustrada por elemento (`card-view.tsx`) e animações de ataque na TV. Veja abaixo. Aceita bots. |
| `most-likely` | Quem é mais provável… | vários | Votação em frases (`prompts.ts`). Aceita bots (sozinho: mesa de 4). |
| `symbol-match` | Par Perfeito | 2 a 8 | Estilo Dobble; baralho em `deck.ts`. Cada um tem uma pilha; a carta do centro é a mesma na TV e nos celulares; quem acha o símbolo em comum joga a própria carta no centro (ela "desce" com animação e o aviso de quem achou, sem circular o símbolo). `pile-view.tsx` desenha a pilha de cartas (quantas faltam) de cada jogador. |
| `table-tennis` | Ping Pong | 2 | Movimento, 3D. Veja abaixo. Aceita bots. |
| `bowling` | Boliche | 1 a 6 | Movimento, 3D. Veja abaixo. Aceita bots. |
| `dobradinha` | Dobradinha | 2 a 6 | Cartas de escalada: jogue igual ou maior, igualou dobra; quem pega a pilha leva cartas que contam contra. Veja abaixo. Aceita bots. |
| `calcadao` | Calçadão | 2 a 6 | Draft de pedras: pegue todas de uma cor de um monte e monte seu mosaico de calçada. Veja abaixo. Aceita bots. |
| `dungeon-brawl` | Masmorra do Rolê | 1 a 6 (+ bots) | Cartas de masmorra estilo Munchkin, humor brasileiro. Veja abaixo. |
| `rei-da-praca` | Rei da Praça | 2 a 6 | Dados com rerrolagem: monstros gigantes brigam pela Praça (quem está dentro bate em todos, quem está fora bate em quem está dentro). Veja abaixo. Aceita bots. |

### Duelo Elemental (`games/elemental-cards`)

- 5 rodadas; água vence fogo, fogo vence gelo, gelo vence água; no mesmo elemento vence o maior número. Cartas de 1 a 12 (`MIN_VALUE`/`MAX_VALUE` em `rules.ts`).
- Cada jogador tem o **próprio baralho** embaralhado com as 36 cartas (`State.decks`, secreto); a mão começa com 5 e a carta jogada é reposta pela do topo **na mesma posição** (`replaceCard`), menos depois da última rodada. No celular a carta nova entra com `animate-card-drop`.
- Cartas fortes (`HIGH_CARD_VALUE` = 10 ou mais) têm um brilho pulsante atrás, na cor do elemento (`ELEMENT_LOOK[].glow`, classe `ec-glow`), na TV e no celular.
- **Animações de ataque** (só apresentação; a TV escolhe pela `RoundRecord` já decidida): `attacks.ts` (puro, `attackFor`, `ATTACK_TIMING`, legenda e som por ataque), `attack-styles.ts` (keyframes em CSS, injetados com `<style href precedence>`, tempos vindos de variáveis CSS) e `attack-stage.tsx` (`AttackStage`: SVG, partículas e arte em `div`/`img`, sem dependências). Ataques "tranquilos" quando a carta vencedora é menor que 10: água apaga fogo (gotas sobem da vencedora, formam uma nuvenzinha sobre a perdedora e chove em cima dela, vapor; a onda ficou só para o Tsunami), fogo derrete gelo (brasas, calor, pingos, poça d'água embaixo da carta e vapor saindo dela), gelo congela água (flocos, geada desenhada nos quatro cantos), fogo engole fogo (chamas voam da maior e três colunas de fogo animadas sobem em cima da menor, fumaça), água arrasta água (redemoinho girando embaixo da perdedora, que rodopia e afunda), gelo racha gelo (lança de gelo voa até a menor, rachaduras sobre ela, cacos caem). Efeitos que ficam atrás das cartas (redemoinho, poça) vão na camada `under` do palco. **Ataques especiais** quando a carta vencedora é 10+ (`HIGH_CARD_VALUE`): um por elemento da vencedora, seja qual for a carta derrotada (`fire-special`/`water-special`/`ice-special`, `SPECIAL_TIMING` mais longo: carga, impacto em 2,4 s, resultado em 3,7 s). Todos escurecem a tela (`ec-backdrop`), mostram o nome do golpe grande (`ec-title`), a vencedora carrega com raios girando e treme, e o palco sacode no impacto (`ec-shake`): **Erupção** (bola de fogo, chuva de meteoros, explosão em anéis, a perdedora é arremessada e fica carbonizada), **Tsunami** (onda gigante com espuma atravessa o palco e arrasta a perdedora) e **Nevasca** (rajadas e flocos, bloco de gelo fecha sobre a perdedora, espinhos de gelo saem do chão). Efeitos que não podem herdar o filtro da perdedora (a explosão) ficam na camada do palco. Empate usa o reveal simples. `REVEAL_MS` 6,5 s. Sons em `packages/ui/src/sound.ts`: impactos `splash`, `sizzle`, `frost`, `flare`, `bubbles`, `crack`, `eruption`, `tsunami`, `blizzard` e `charge` (carga do especial). Arte gerada pelo usuário (Gemini, fundo magenta recortado e convertido para `.webp` com transparência), caminhos em `ATTACK_ART` (`attack-stage.tsx`), pré-carregada pela TV ao abrir o jogo (`preloadAttackArt`): `apps/web/public/poder_tsunami_frames.webp` (tira com 3 poses da onda de 900x606, recortadas com a mesma caixa: subindo, crista, quebrando; o componente `TsunamiWave` faz a transição entre elas com `ec-pose-1..3`, no mesmo tempo do `ec-tsunami`, e a última quebra em cima da perdedora), `poder_bola_de_fogo_frames.webp` (tira com 4 quadros de 600x312; o componente `Fireball` passa por eles com `steps(4)` em loop, `ec-flicker`; também nos meteoros, girada), `poder_gelo.webp` (moldura do bloco de gelo sobre uma película ciano) e `efeitos_particulas.webp` (atlas 6x6 de células de 128 px: gotas, respingos, chamas, faíscas, fumaça, flocos, estacas e cacos de gelo; `SPRITES` diz a célula de cada um e o componente `Sprite` desenha uma). As partículas valem também nos ataques tranquilos. Peças dos ataques tranquilos (recortadas de uma folha de efeitos): `efeito_redemoinho.webp`, `efeito_lanca_gelo.webp`, `efeito_rachaduras.webp`, `efeito_geada.webp`, `efeito_poca.webp`, `efeito_vapor.webp`, e `poder_coluna_fogo_frames.webp` (tira com 3 quadros de 291x640, `FirePillar` com `ec-flicker-3`). Onda e bola de fogo são desenhadas viradas para a direita e espelhadas com `--dir`. Efeitos que não podem herdar o filtro/opacidade da carta perdedora (gotas, respingos, explosão) ficam na camada do palco (`travel`), posicionados por `--loser-x`/`--cy`. Raios, anéis da explosão e rajadas continuam em CSS/SVG.
- Página de teste só em desenvolvimento: `/dev/ataques` (`apps/web/src/app/dev/ataques`), com botões por ataque (inclusive os três especiais), "Repetir", "Trocar lado" e parâmetros `?cena=<id>&lado=direita&t=<ms>` (`t` congela todas as animações naquele instante, útil para capturas).

### Ping Pong (`games/table-tennis`)

- Ping pong 3D, **servidor autoritativo** (física e regras no Colyseus; o host só desenha). Mundo em metros (eixos, frame da raquete e frame do celular documentados no topo de `types.ts`): mesa de 2,74 x 2 m (mais larga que a oficial de 1,525 m, de propósito), rede de 15,25 cm, bola de 20 mm. Bola entre `MIN_HIT_SPEED` 0,5 e `MAX_HIT_SPEED` 8 m/s.
- **Todos os números ajustáveis** (dimensões, física, sensibilidade, assistências, regras, rede) ficam em `config.ts`. `tickRate` 60 (`TICK_RATE`); dentro de cada tick a física roda em passo fixo de 120 Hz com acumulador (`physics.ts`); as views vão a 30 Hz (`SYNC_EVERY_TICKS`).
- Módulos puros: `math.ts` (vetores e quatérnios em tuplas), `paddle.ts` (celular -> raquete), `physics.ts` (gravidade, arrasto, quique na mesa, rede, colisão contínua bola-raquete, assistência de mira, `predictFlight`), `rules.ts` (saque, pontos, pausa, final, `parseInput`), `bot.ts`.
- Inputs: `{ type: "pose", q, a, t }` ~60 Hz (quatérnio do celular **relativo à posição calibrada**, aceleração sem gravidade e o relógio do celular, só para descartar pacotes fora de ordem), `{ type: "serve" }` (toque) e `{ type: "recalibrate" }`. `pose` e `recalibrate` são inputs silenciosos (`isQuietInput`): não disparam sync.
- Celular -> raquete (`paddle.ts`): a raquete segue **a ponta de cima do celular** (o eixo y dele), não a rotação inteira; torcer o celular em torno do comprimento não move a raquete, só a **gira na TV em torno do cabo** (`twistAngle`, decomposição swing-twist; `PaddleState.twist`, `displayPose` na view do host, `PADDLE_TWIST_FOLLOW`): dá para jogar com a raquete de lado ou de revés (o verso da raquete é preto). É só visual: a face que bate continua virada para a rede. Calibração: celular em pé na frente do corpo, tela virada para o jogador = centro da mesa. Da ponta saem dois ângulos (`tipAngles`): **inclinação lateral** (`asin` do componente lateral; não muda quando a ponta vai para a frente) move a raquete para os lados, chegando a `PADDLE_MAX_LATERAL` com `LATERAL_FULL_TILT_DEG` (42°; com a mesa de 2 m a borda fica no alcance máximo, 1 m) e com zona morta de `LATERAL_DEADZONE_DEG`; **ângulo para a frente** (0 em pé, 90° apontando para a mesa) empurra a raquete até `SWING_FORWARD_REACH` em direção à rede. A face é montada a partir desses ângulos: virada para a rede, girando um pouco para o lado da inclinação (`FACE_AIM_FROM_TILT`), com `FACE_LOFT_DEG`/`FACE_CLOSE_ON_SWING` (0 por padrão). Velocidade da rebatida: movimento do centro + velocidade angular da ponta indo para a frente x `SWING_ARM` + aceleração do celular em -z (`ACCEL_TO_SWING`). Altura segue a bola (`AUTO_HEIGHT`); suavização por slerp do quatérnio do celular (`ORIENTATION_SMOOTHING`, `PaddleState.phoneQuat`).
- Rebatida: normal da raquete + velocidade da raquete, com `AIM_ASSIST` (0,55) puxando para um golpe que passa a rede e cai na mesa; o saque é sempre assistido para ser válido (`SERVE_AIM_ASSIST`).
- Regras: toque no celular lança a bola para cima à frente da raquete (`toss`) e o sacador precisa rebatê-la; o saque quica no próprio lado e depois no outro; só um quique no lado de quem recebe; ponto por dois quiques, rede, fora, sem quicar, saque inválido ou saque perdido (`PointReason`). Até 11 com 2 de diferença, saque troca a cada 2 pontos (também no deuce, por simplicidade), resultado por 1,5 s. Humano que cai pausa a partida (`paused`); ao voltar há contagem de `RESUME_MS`. Quem sai de vez perde por W.O. Fim: `FINAL_MS` e o placar da sala (sem "toque para reiniciar").
- Celular (`controller.tsx`, `use-orientation.ts`, `orientation-math.ts`): "Começar" (pede permissão no iOS e calibra), "Recalibrar", jogador 1/2, indicador de inclinação, toque na tela para sacar, vibração ao acertar. `q = Rz(alpha) Rx(beta) Ry(gamma)` no frame do aparelho, enviado como `conj(q0) * q`. Sem sensor (PC, sem HTTPS, permissão negada) vira um **pad de arrasto** (para os lados = inclinar a ponta, para cima rápido = golpe; ao soltar a ponta volta) para testar no PC. O indicador mostra a mesma leitura da ponta (`toTilt`/`fromTip` em `orientation-math.ts`).
- TV (`host.tsx`, `table-scene.ts`): three.js, fundo azul-claro, tela dividida (scissor, uma câmera atrás de cada raquete, placar e mensagens por metade); se o adversário é bot, tela inteira para o humano. Interpola as views por `simTime` com `INTERPOLATION_DELAY` e extrapola a bola por até 100 ms.
- Bots: mandam `pose` a cada tick (`botTickMs` 16) prevendo a bola com `predictFlight`; erro de mira e taxa de erro sorteados uma vez por rebatida.
- **Ainda falta ajustar jogando em celular real:** sensibilidade (`LATERAL_FULL_TILT_DEG`), `SWING_ARM`, `ACCEL_TO_SWING`, assistências e a janela do lançamento do saque (~0,65 s com `TOSS_SPEED` 2,2).

### Boliche (`games/bowling`)

- Por turnos, 10 frames com a pontuação oficial (strike, spare, 10º frame com até 3 bolas): `progress`, `frameTotals` e `frameMarks` em `rules.ts`. A vez passa para o próximo jogador **a cada jogada** (não só a cada frame); cada jogador tem os próprios pinos em pé. Quem some do jogo é pulado; quem demora mais de `TURN_MS` joga automaticamente.
- Inputs: `{ type: "aim", x }` (posição da bola, enviado a ~10 Hz enquanto arrasta) e `{ type: "throw", aim, power, spin }`. O servidor valida e limita os valores; só o jogador da vez, na fase `aiming`, pode enviar.
- O servidor decide quantos pinos caem (`simulateRoll` em `rules.ts`: trajetória com efeito, canaleta, reação em cadeia direcional e "bolsão" entre o pino 1 e o 3, usando `room.random()`). O resultado vai em `roll.knocked` e o host só anima; os pinos só mudam no estado quando a animação termina (`finishRoll`).
- Fases: `ready`, `aiming`, `rolling`, `result`, `final`. Sem `tick`: tudo por eventos e `room.schedule`.
- Celular: arraste para mirar, segure o botão, balance como uma bola de boliche e solte (como no Wii). `throw-detector.ts` (puro, com teste) mede a força pelo pico de aceleração e o efeito pela rotação do pulso (`rotationRate.gamma`); `spinSign` inverte o lado se necessário. Sem sensor (PC, HTTPS ausente, permissão negada) aparecem um medidor de força que oscila e botões de efeito.
- Host: cena three.js em `bowling-scene.ts` (carregada com `import()` dinâmico; se o WebGL falhar, mostra `FlatLane`) e as cartelas de pontuação em HTML.
- Os números de equilíbrio (taxa de strike, alcance dos pinos, `HOOK`) estão no topo de `rules.ts` e **ainda precisam de ajuste jogando em celular real**.

### Dobradinha (`games/dobradinha`)

- Jogo de cartas de escalada para 2 a 6, nome e arte originais (cartas desenhadas em CSS/SVG em `card-view.tsx`, sem imagens). Baralho de 57 (`deck.ts`): 50 numeradas de 2 a 12, 3 Curingas, 2 Passa a vez, 2 Inverte; com 2 jogadores saem os Inverte e 10 cartas ficam separadas a cada rodada.
- Módulos: `types.ts` (contrato: estado, inputs, views, eventos), `constants.ts` (**todos os números ajustáveis**, inclusive `SPECIALS_CAN_OPEN` e tempos), `deck.ts`, `plays.ts` (`evaluatePlay`/`validPlays`: carta única, par, Curinga sozinho/com carta/com Curinga, dobro quando igual), `scoring.ts` (pontuação da rodada com empates e -1 do Esquecido, quem começa a próxima, vencedores com desempate), `rules.ts` (motor puro `applyInput`; **o bloco no topo é a fonte das decisões de regra**), `views.ts`, `bot.ts`, `server.ts`. UI em `host.tsx`/`host-seats.tsx`/`host-result.tsx` e `controller.tsx`/`controller-hand.tsx`/`value-picker.tsx`/`rules-sheet.tsx`.
- Fases: `setup` (o VIP escolhe "Compra automática" e "Partida longa" no celular e toca em Começar; o lobby não tem opções por jogo, por isso ficou dentro do jogo) -> `playing` (passo `act`: jogar ou pegar a pilha; passo `refill`: "Comprar cartas" e "Finalizar turno") -> `round_end` (tabela detalhada, próxima rodada em `ROUND_RESULT_MS` ou no toque) -> `final` (a última rodada vai direto para cá; a tabela dela aparece na tela final) -> placar da sala após `FINAL_MS`.
- Inputs: `set_options`, `start`, `play` (`cardIds` 1 ou 2 e `wildValue`), `take_pile`, `draw`, `end_turn`, `next_round`, `remove_player`. Jogada recusada vira o evento `rejected` com a mensagem em pt-BR (só o celular de quem mandou mostra). A view do celular traz `playOptions` (todas as jogadas válidas, com os valores possíveis do Curinga) e os flags `canTakePile`/`canDraw`/`canEndTurn`/`endTurnForgets`: a UI não decide regra.
- Decisões: quem pega a pilha continua na vez e abre a próxima Escalada; Passa a vez/Inverte não abrem, salvo quando a mão só tem essas cartas (valor fica 0); Esquecido só existe com cartas no monte; rodada acaba quando alguém fica de mão vazia com o monte vazio; limite de mão 5 quando a partida começa com 6. Humano que cai na própria vez pausa ("Aguardando"); após `REMOVE_AFTER_MS` qualquer humano conectado pode removê-lo (a mão volta ao monte); quem sai de vez é removido na hora; com menos de 2 lugares a partida acaba.
- Celular (`controller.tsx`): prefere a horizontal (`orientation: "landscape"` no registro). Deitado: informações à esquerda (rodada, placar, vez) e mão em leque sobreposto mais botões à direita. Em pé: uma coluna que rola por dentro da área do shell.
- Bots: jogam a jogada mais barata (dobrar custa `BOT_DOUBLE_PENALTY`), guardam especiais e Curingas, pegam a pilha só sem opção, sempre compram. Sozinho: mesa de 4.
- Testes: `plays/rules/scoring/views/bot/server.test.ts` e `simulate.test.ts` (1.000 partidas aleatórias de 2 a 6 lugares, com esquecimentos, conferindo conservação das cartas, limite da mão e valor que só sobe). **Falta testar com humanos e no celular real.**

### Calçadão (`games/calcadao`)

- Jogo de draft de pedras para 2 a 6 (mecânica de mosaico; nome, tema e arte originais: calceteiros montando pedra portuguesa). Categoria `classic`, aceita bots (sozinho: mesa de 3), celular deitado (`orientation: "landscape"`). **A arte ainda vai entrar:** toda pedra é desenhada só em `stone-view.tsx` (cor chapada + símbolo SVG por cor, para daltônicos); troque ali.
- Vocabulário: monte (`factories`), meio (`center`) com o marcador de início, fileiras de preparo (fileira r cabe r + 1), calçada 5x5 (`wall`, cor fixa por casa em `wallColor`/`wallCol`, em `types.ts`), entulho (`floor`, 7 espaços com `FLOOR_PENALTIES`). Cores: Basalto, Calcário, Coral, Anil, Ocre.
- Módulos: `types.ts` (contrato), `constants.ts` (**todos os números**: saco 20 por cor, 24 com 5+ lugares; montes 5/7/9/11/13; bônus 2/7/10; tempos; piloto automático), `bag.ts`, `scoring.ts` (adjacência, entulho, bônus, classificação), `moves.ts` (`targetPreview`/`pickOptions`/`validateMove`), `rules.ts` (motor puro; **bloco de premissas no topo**), `views.ts`, `bot.ts`, `server.ts`. UI: `board-view.tsx`, `piles-view.tsx`, `host*.tsx` (`host-replay.ts` anima o assentamento a partir de `lastTiling`), `controller*.tsx`, `move-summary.ts`, `rules-sheet.tsx`.
- Fases: `playing` (input `take` com origem, cor e alvo, a jogada inteira de uma vez) -> `tiling` (fileiras cheias vão para a calçada e pontuam, entulho desconta, pausa `tilingMs`) -> próxima rodada ou `final` (quando alguém completa uma linha da calçada, ou `MAX_ROUNDS`; bônus de linha/coluna/cor) -> placar da sala após `FINAL_MS` com a pontuação final.
- Celular: toca numa pedra (monte + cor), as fileiras acendem conforme `options[].targets[].valid`, toca na fileira (ou no entulho), vê a prévia (pedras fantasmas e "completa (+N) · entulho -N", tudo calculado pelo servidor) e confirma. **Pré-jogada:** fora da vez o mesmo fluxo vira "Planejar" (estado só no celular); quando a vez chega, se ainda for válida, já vem selecionada; se alguém levou as pedras, ou a rodada mudou, ela é descartada com aviso. **Espiada:** na própria vez o celular manda `focus` quando a seleção muda e a TV destaca o monte com o avatar. Tamanho das pedras por `--stone` (deitado: limitado pela altura; em pé: pela largura, coluna rolando por dentro).
- Queda: humano desconectado na vez é jogado pelo cérebro do bot depois de `AUTOPILOT_AFTER_MS` (`autopilotIds`), até reconectar; humano conectado não tem temporizador. Quem sai de vez fica com o tabuleiro congelado e é pulado; com menos de 2 lugares ativos a partida acaba.
- Testes: `scoring/moves/rules/views/bot/server.test.ts` e `simulate.test.ts` (300 partidas de bots com 2 a 6 lugares conferindo conservação das pedras, cor única por linha da calçada, pontuação >= 0). Última simulação: ~5 rodadas por partida; pontuação média 55 (2 lugares), 62 (3), 61 (4), 56 (5), 49 (6). **Falta testar com humanos e no celular real** (tamanho das pedras e toque nos alvos).

### Rei da Praça (`games/rei-da-praca`)

- Jogo de dados para 2 a 6 (mecânica de "rei da montanha" com dados e rerrolagem; nome, monstros, cartas e arte originais: monstros gigantes como Capivara Atômica e Pombo Colossal brigam pela Praça). Categoria `classic`, aceita bots (sozinho: mesa de 4), celular deitado (`orientation: "landscape"`). Plano e divisão do trabalho em `PLAN.md`. **A arte ainda vai entrar:** dados, cartas e monstros são desenhados só em `die-view.tsx`, `card-view.tsx` e `monster-badge.tsx` (cor chapada + ícone); troque ali.
- Regras: Vida 10, Fama (vence com 20, `WIN_FAME`) e Energia (compra cartas). Na vez rola 6 dados até 3 vezes; entre as rolagens o jogador **marca os dados que quer trocar** (só eles rolam de novo, os outros ficam; cada rolagem limpa as marcas); faces `1`/`2`/`3` (trincas dão fama), Pancada, Coração (não cura dentro da Praça), Raio. Dentro da Praça bate em todos de fora; de fora bate em quem está dentro. Começar a vez na Praça +2, entrar +1. Quem está dentro e apanha escolhe em segredo, no celular, se foge ou fica (`YIELD_MS`; sem resposta, fica). Com 5+ lugares abre a Avenida (segundo lugar), que fecha com 4 ou menos vivos. Depois compra cartas da vitrine (3 abertas, "Já" ou "Fixo", 23 tipos em `cards.ts`) ou troca a vitrine por 2. Fim: 20 de Fama ou último vivo. Placar da sala: fama + `WINNER_BONUS` para quem venceu.
- Módulos: `types.ts` (contrato), `constants.ts` (**todos os números**), `cards.ts` (dados das cartas), `dice.ts` (contagem, trincas, `previewDice`), `effects.ts` (bônus das cartas, dano com Couraça, cura, entrar em lugar, nocaute), `rules.ts` (motor puro; **bloco de premissas no topo**), `views.ts`, `bot.ts`, `server.ts`. UI: `host*.tsx` (TV), `controller*.tsx`, `dice-cup.tsx`, `controller-format.ts`, `rules-sheet.tsx`.
- Fases: `rolling` (inputs `roll`, `mark {index, reroll}`, `resolve`; sem dado marcado não dá para rolar de novo; a última rolagem resolve sozinha) -> `yield` (só se alguém dentro apanhou; input `yield {leave}`) -> `buying` (`buy {slot}`, `sweep`, `end_turn`) -> próxima vez, ou `final` -> placar da sala após `FINAL_MS`. A view do celular traz `canRoll`/`canMark`/`canResolve`/`mustYield`/`buy[]` (custo com desconto)/`canSweep`/`canEndTurn` e a `preview` ("Se parar agora: +2 Fama · 3 de dano em X"), calculadas pelo servidor.
- Celular: copo de dados (`dice-cup.tsx`): arrastar para cima e soltar rola (gesto curto, sem chacoalhar; só o copo tem `touch-action: none`), e o botão "Rolar" faz o mesmo; um toque duplo não gasta duas rolagens (trava por contagem de rolagens). Tocar num dado marca/desmarca para trocar (anel azul tracejado e ícone de troca, aviso "Toque nos dados que quer TROCAR"; o botão vira "Trocar N dados"). A vitrine é uma fileira de cartas de largura fixa que desliza para o lado (antes uma grade de 3 colunas apertava e encavalava as cartas). "Fugir ou ficar" em tela cheia com contagem e vibração. Deitado: 3 colunas (status, dados/vitrine, prévia/ações), cada uma rola por dentro; em pé: uma coluna rolando. Dados com `--die` (`clamp` em `dvh`/`vw`, mínimo 40 a 44 px).
- Queda: humano desconectado na vez é jogado pelo cérebro do bot depois de `AUTOPILOT_AFTER_MS` (um passo a cada `AUTOPILOT_STEP_MS`) até reconectar; desconectado que precisa decidir a fuga responde pelo bot após `YIELD_ABSENT_MS`. Humano conectado não tem temporizador de jogada (só o da fuga). Quem sai de vez é nocauteado (`removed`) e nunca vence; sem humanos na mesa a partida acaba (`abandoned`).
- Bots: guardam pancadas dentro da Praça ou contra ocupante fraco, corações com vida baixa, trincas e raios quando falta pouco para uma carta boa; fogem com vida <= 5 (ficam se estão perto de vencer); compram a carta de maior valor que conseguem pagar. Constantes no topo de `bot.ts`.
- Testes: `dice/effects/rules/views/server/bot.test.ts`, `controller-format.test.ts`, `simulate.test.ts` (500 partidas com driver aleatório conferindo vida/fama/energia, cartas sem duplicata, ocupação dos lugares) e `bot-simulation.test.ts` (partidas inteiras só com bots pelo runtime, sem input recusado). Partidas de bots: ~14 vezes (2 lugares) a ~40 (6), 85 a 95% terminam por fama. **Falta testar com humanos e no celular real** (gesto do copo, tamanhos em 568x320, tempo de fuga, equilíbrio das cartas).

### Masmorra do Rolê (`games/dungeon-brawl`)

- Jogo de cartas por turnos, sátira de masmorra (mecânica estilo Munchkin, conteúdo todo original, 67 cartas de masmorra e 46 de tesouro em `cards.ts`; raças: Elfo, Draconato, Goblin e Humano). 3 a 6 lugares: os humanos (1 a 6) são completados por bots até 3. Vence quem chega ao nível 10 matando um monstro; se o baralho da masmorra secar de vez, vence o maior nível.
- Módulos: `types.ts` (contrato: estado, inputs, views, eventos), `constants.ts` (**todos os números ajustáveis**, incluindo tempos), `cards.ts` (dados, `getCard`), `rules.ts` (motor puro: `createInitialState`, `applyInput`, `handleTimeout`, `waitingOn`, `parseInput`; **o bloco de premissas no topo é a fonte das regras decididas**), `effects.ts` (efeitos, morte, descarte), `equipment.ts` (slots, itens grandes, classe/raça), `views.ts` (`buildHostView`/`buildPlayerView`; mão só na view do dono), `bot.ts`, `server.ts` (wrapper Colyseus), UI em `host*.tsx`/`controller*.tsx`/`card-view.tsx` (desenha a carta sobre `public/fundo_cartas.webp`)/`equipment-doll.tsx` (boneco do celular).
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

- **2026-12-14, "Voltar ao início" vai mesmo para o início.** Na tela de sala caída/encerrada (celular e TV) o link era uma navegação do Next no cliente, e o jogador continuava vendo a tela da sala antiga. Agora é `HomeLink` (`components/shared/home-link.tsx`): chama `forgetAllSessions()` (novo em `lib/realtime/session.ts`, `RoomSession.dispose()` para as tentativas de reconexão, apaga o token guardado e sai da sala) e recarrega a página em `/`. Pedido do usuário. **Falta conferir no celular real.**

- **2026-12-14, Duelo Elemental: arte nos ataques tranquilos.** Os ataques normais estavam simples demais (água contra água era só correnteza e anéis). O usuário gerou uma folha com 6 efeitos e uma tira de 3 quadros de coluna de fogo; o Claude recortou o magenta (e tirou o tom lilás da geada e das rachaduras) em `efeito_redemoinho|lanca_gelo|rachaduras|geada|poca|vapor.webp` e `poder_coluna_fogo_frames.webp`. Água vence água virou redemoinho (a perdedora rodopia e afunda, `ec-whirl`/`ec-spin`/`ec-swirl`), fogo vence fogo ganhou colunas de fogo (`ec-pillar`), gelo vence gelo uma lança de gelo e rachaduras, fogo vence gelo poça e vapor, gelo vence água geada nos cantos. Nova camada `under` (atrás das cartas); `SPECIAL_ART` virou `ATTACK_ART`; legendas novas de água/água e fogo/fogo. Fontes `.jpeg` apagadas. Pedido do usuário.

- **2026-12-14, Duelo Elemental: "água vence fogo" vira chuva.** O ataque tranquilo da água também jogava uma onda, repetindo o Tsunami. Agora gotas sobem da carta vencedora, formam uma nuvem (a peça de espuma do atlas, `SPRITES.cloud`, um pouco escurecida) sobre a perdedora e chove nela; legenda "A chuva apagou o fogo!". Removidos o SVG `Wave` e o keyframe `ec-wave`; novo `ec-cloud`. Pedido do usuário (chuva ou jato; o Claude escolheu chuva por não repetir o movimento horizontal do Tsunami).

- **2026-12-14, Duelo Elemental: onda do Tsunami em 3 poses.** O usuário gerou no Gemini mais duas poses da onda (subindo e quebrando), com a original como referência. O Claude recortou as três com uma caixa comum (`poder_tsunami_frames.webp`) e a onda passou a trocar de pose enquanto avança (`TsunamiWave`, `ec-pose-1..3`), quebrando em cima da carta perdedora. Apagados os `.jpeg` originais e o `poder_tsunami.webp` de pose única. Pedido do usuário.

- **2026-12-14, Duelo Elemental: partículas e bola de fogo animada.** O usuário gerou uma folha de partículas (6x6: gotas, respingos, chamas, faíscas, fumaça, flocos, estacas e cacos de gelo) e uma tira de 4 quadros da bola de fogo. O Claude recortou o magenta e montou `efeitos_particulas.webp` (atlas de 128 px por célula) e `poder_bola_de_fogo_frames.webp` (quadros alinhados por uma caixa comum). As bolinhas, gotas, chamas em CSS, flocos e espinhos em SVG e a fumaça borrada viraram `Sprite`s, nos especiais e nos ataques tranquilos; a bola de fogo tremula (`Fireball`, `ec-flicker`). Gotas e respingos passaram para a camada do palco (dentro da carta perdedora ficavam cinzas pelo filtro dela). Removidos os originais `.jpeg` e o `poder_bola_de_fogo.webp` antigo; fica só `poder_tsunami.jpeg` como referência das poses da onda (prompts em inglês, uma pose por imagem, ainda não geradas). Pedido do usuário.

- **2026-12-14, Duelo Elemental: arte nos ataques especiais.** O usuário gerou no Gemini a onda do Tsunami, a bola de fogo e a moldura de bloco de gelo (fundo magenta, a partir de prompts que o Claude escreveu). O Claude recortou o magenta (chave por "quanto vermelho e azul passam do verde", com despill nas bordas, via `sharp`) e gerou `apps/web/public/poder_*.webp` (de ~500 KB em JPEG para 75 a 115 KB). A onda, a bola de fogo (também nos meteoros) e o bloco de gelo trocaram as versões em SVG/CSS (`SPECIAL_ART`, `preloadAttackArt` no host). Pedido do usuário.

- **2026-12-14, Duelo Elemental: ataques especiais das cartas 10+.** Primeira versão só com CSS/SVG (sem imagens): Erupção (fogo), Tsunami (água) e Nevasca (gelo), escolhidos pelo elemento da carta vencedora quando ela vale 10 ou mais (`attackFor` devolve `<elemento>-special`; antes caía no reveal simples). Linha do tempo própria (`SPECIAL_TIMING`, `timingFor`), tela escurecida, nome do golpe, carga com raios, tremor do palco e quatro sons novos (`charge`, `eruption`, `tsunami`, `blizzard`). Testes de `attackFor` e da linha do tempo (todo resultado aparece pelo menos 2 s antes do fim do `REVEAL_MS`); a página `/dev/ataques` ganhou as três cenas. Decisões tomadas sem confirmação (ajustáveis): um especial por elemento (não por confronto), vale para toda carta 10+ e, com as duas cartas 10+, toca o da vencedora. Pedido do usuário. **Falta ver na TV em partida real.**

- **2026-12-14, Duelo Elemental: reposição, cartas até 12 e animações de ataque.** (1) Cartas vão de 1 a 12 e cada jogador compra do próprio baralho: a carta jogada é reposta na mesma posição (`State.decks`, `replaceCard`). (2) Cartas 10+ (`HIGH_CARD_VALUE`) ganham brilho pulsante atrás. (3) Seis animações "tranquilas" de ataque na TV para vitórias com carta menor que 10 (três entre elementos e três no mesmo elemento), feitas só com CSS/SVG em `attack-stage.tsx`/`attack-styles.ts`, escolhidas por `attacks.ts`; o resultado aparece depois do impacto e `REVEAL_MS` subiu de 5 para 6,5 s. Novos sons de impacto. Página de teste `/dev/ataques` (só em dev). Testes de reposição e de `attackFor`. Decisões do usuário: máximo 12, baralho próprio por jogador; ataques das cartas 10+ ficam para depois. **Falta ver no navegador da TV em partida real e no celular.**

- **2026-12-14, Seleção de personagem rolável e volta à sala.** (1) A grade de avatares (`profile-fields.tsx`) tinha a classe `controls` (`touch-action: none`), que impedia rolar a tela começando pelo dedo ali; agora é `touch-manipulation` por padrão. O botão Entrar ficou com `z-10`, respeita a safe area e o formulário não deixa ícones presos atrás dele no fim da rolagem. (2) Voltar para a sala: quem caiu e entra de novo com o mesmo nome (aba nova, storage limpo, "Entrar de novo") assume o lugar desconectado em vez de receber "nome em uso" (`findStaleSeat`/`evictStaleSeat` em `party-room.ts`; perde o lugar na partida em andamento e entra como espectador, no lobby volta normal). A janela de reconexão por token do jogador subiu de 60 s para 180 s (`PLAYER_RECONNECT_TIMEOUT_S`). Novo teste em `party-room.test.ts`. Pedido do usuário. **Falta conferir no celular real.**

- **2026-12-14, Avatares com ilustrações no lugar dos bonecos 3D.** A tela de escolha de personagem (e todo avatar do app: lobby, placar, TV) agora usa as 16 ilustrações da folha `apps/web/public/icons_animais_personagens.png`, recortadas em `apps/web/public/avatars/<kind>.webp` (192x192; `kind` vem de `catalog.ts`, mesma ordem de `AVATARS`). `CharacterPortrait` virou um `<img>` simples (sem a prop `color`; a cor do jogador continua no anel/disco do `PlayerAvatar`). Removidos os bonecos three.js (`build.ts`, `rig.ts`, `portrait.ts` e seus testes); `packages/characters/src/three` ficou só com `toon`, `addStudioLights` e `disposeGeometries`, usados pelo Boliche. Pedido do usuário. **Falta conferir no navegador.**

- **2026-12-13, Masmorra: boneco sempre colorido.** Com slots vazios ainda apareciam pedaços cinzas (a versão apagada com recortes retangulares por parte do corpo). `equipment-doll.tsx` agora desenha o personagem inteiro em cores, sem recortes nem versão cinza; o que está equipado aparece nas etiquetas e setas (tracejadas quando vazio). Removidos `REGION`/`BODY_REGIONS`. Pedido do usuário.

- **2026-12-13, Masmorra: sem barras cinzas no boneco.** Em `equipment-doll.tsx` só as peças com item ganhavam cor; antebraços e pernas, que ficam entre luvas, armadura e botas, continuavam cinza e pareciam barras transparentes na frente do personagem. Agora `BODY_REGIONS` (antebraços e pernas, que nunca são equipamento) ficam sempre coloridos. **Falta conferir no celular.** Pedido do usuário.

- **2026-12-12, Rei da Praça: marcar para trocar e vitrine no celular.** (1) Os dados agora funcionam ao contrário: o jogador marca os que quer **trocar**, e não os que quer guardar. Contrato: `Die.kept` virou `Die.reroll`, o input `keep` virou `mark {index, reroll}` e `canKeep` virou `canMark`; cada rolagem limpa as marcas e, sem dado marcado, não dá para rolar de novo. Bot, testes, TV ("Os dados marcados vão ser trocados") e regras ajustados; aviso no celular e novo ícone `reroll` em `@party-games/ui`. (2) Celular: as cartas da vitrine encavalavam (grade de 3 colunas apertada, nomes sem quebra) e a coluna do meio não rolava até o topo (`justify-center` com conteúdo maior que a coluna corta o início; trocado por `my-auto`). A vitrine virou uma fileira deslizante de cartas com largura fixa e o `CardView` quebra palavras longas. Pedido do usuário.

- **2026-12-12, Rei da Praça.** Novo jogo `games/rei-da-praca` (2 a 6, categoria `classic`, aceita bots, celular deitado), inspirado na mecânica de um jogo de tabuleiro de dados com rei da montanha, com nome, monstros, cartas e arte originais. Extras pensados para o celular: copo de dados com gesto de arrastar e soltar (sem chacoalhar), dados grandes para guardar com o polegar, prévia calculada pelo servidor e "fugir ou ficar" em segredo no celular com contagem. Contrato (`types.ts`, `constants.ts`, `cards.ts`, `PLAN.md`) e registros feitos pelo coordenador; motor, bot + TV e celular implementados por três agentes e revisados. Corrigidos na revisão: na TV os dados tremiam para sempre depois da última rolagem e o resumo da resolução não sumia (timers cancelados por eventos/syncs seguintes); no celular um toque duplo gastava duas rolagens e as colunas deitadas não rolavam (linha do grid sem altura limitada); a prévia dizia "Praça" quando a entrada seria na Avenida. Novo `bot-simulation.test.ts` e ícone `heart` em `@party-games/ui`. Registrado em realtime, web, `next.config.ts`, `Dockerfile` e `README.md`. Pedido do usuário.

- **2026-12-12, Calçadão.** Novo jogo `games/calcadao` (2 a 6, categoria `classic`, aceita bots, celular deitado), inspirado na mecânica de draft de um jogo de tabuleiro de mosaico, com nome, tema e arte originais. Extras pensados para o celular como controle: prévia da jogada calculada pelo servidor, pré-jogada fora da vez e "espiada" na TV. Piloto automático para quem cai na vez. Contrato (`types.ts`/`constants.ts`) e registros feitos pelo coordenador; motor e UI implementados por dois agentes (servidor e cliente) e revisados: corrigido no celular que uma jogada planejada atravessava a troca de rodada (os montes são renumerados) e passava a valer num monte diferente. Tempo limite explícito nas simulações longas. Registrado em realtime, web, `next.config.ts`, `Dockerfile` e `README.md`. A arte das pedras entra depois em `stone-view.tsx`. Pedido do usuário.

- **2026-12-10, Dobradinha: celular na horizontal.** O controle cortava informação: o shell limita a largura a `max-w-md` e trava a altura durante a partida, e o controle ainda somava `min-h-dvh`/`pt-14`. Agora o registro do web aceita `orientation: "landscape"`; com ele o shell usa a largura toda e mostra `RotatePrompt` (novo, `components/controller/rotate-prompt.tsx`, animação `animate-turn-sideways` em `globals.css`, textos em `strings.ts`) quando o celular está em pé, com "Girar a tela" no Android e "Continuar em pé". O controle do Dobradinha ganhou layout deitado (info à esquerda, mão em leque à direita) e, em pé, rola por dentro em vez de cortar. A tela final da TV passou a mostrar a tabela da última rodada. **Falta conferir no celular real.** Pedido do usuário.

- **2026-12-10, Dobradinha.** Novo jogo `games/dobradinha` (2 a 6, categoria `classic`, aceita bots), a partir de um prompt do usuário adaptado à arquitetura do projeto (Colyseus e sala existentes em vez de Socket.IO/Vite; código de 6 letras; nome e arte originais). Motor puro com testes e simulação de 1.000 partidas, bots, TV com valor em jogo e animação de "Dobrou!", celular com mão rolável, seletor do Curinga e compra manual com a carta "Ops! Esqueci!" (ou compra automática). Registrado em realtime, web, `next.config.ts`, `Dockerfile` e `README.md`. Implementado com dois agentes (servidor e cliente). Pedido do usuário.

- **2026-12-10, Guia de arte das cartas da Masmorra.** Novo `games/dungeon-brawl/art-prompts.md`: 107 cartas divididas em 12 folhas (grades 3x3 e uma 3x4), com prompt base, ordem das células por `id` e descrição de cada ilustração, para gerar as artes internas numa IA de imagens. Plano: o usuário gera as folhas (guardadas fora de `public/`, ex.: `arte-origem/masmorra/`), o Claude corta, converte para `.webp` em `apps/web/public/` e liga por `id` no `card-view.tsx` (cartas sem arte continuam como estão). Só documentação por enquanto; o código ainda não usa as imagens. Pedido do usuário.

- **2026-12-10, PNGs não usados removidos.** Apagados de `apps/web/public`: `carta_fogo|agua|gelo.png`, `fundo_cartas_elementos.png`, `mapa_jogo.png` e `personagem_equipamentos.png` (nada os referenciava; o jogo usa as versões `.webp`). Depois, `fundo_cartas.png` (cartas da Masmorra) também virou `fundo_cartas.webp` (mesma resolução, 1,9 MB -> 120 KB; `card-view.tsx` do `dungeon-brawl` aponta para o novo). Não sobra PNG em `public/`. Pedido do usuário.

- **2026-12-10, Duelo Elemental: cartas com arte.** `games/elemental-cards/card-view.tsx` agora desenha cada carta sobre a moldura do elemento (`apps/web/public/carta_fogo|agua|gelo.webp`, 600x800, geradas dos PNGs originais de 864x1152, que foram removidos para aliviar o projeto): o número grande (contorno colorido para ler em qualquer moldura) vai na janela de arte e o nome do elemento na faixa de pergaminho. As áreas ficam em `ELEMENT_LOOK` (`window`/`strip`, em % da carta) e a proporção passou de 5:7 para 3:4 (a da arte). O verso (carta escondida) usa `public/carta_verso.webp`, feito de `fundo_cartas_elementos.png` (recortado e alinhado à mesma caixa das molduras; o PNG original foi removido). **Falta conferir no navegador** o encaixe do número e do nome em cada moldura. Pedido do usuário.

- **2026-12-10, Botão do QR com cursor de mão e destaque.** `globals.css`: todo `button` habilitado (e `[role=button]`) mostra `cursor: pointer` (o Tailwind v4 reseta para o cursor padrão). O botão do QR code no header do host ganhou o anel pulsante `animate-attention` (amarelo, 2 s; some com `prefers-reduced-motion`) e, no hover, cresce 10% e a borda fica amarela. Pedido do usuário.

- **2026-12-10, Masmorra: boneco do celular com setinhas.** `equipment-doll.tsx`: as etiquetas escuras translúcidas que cobriam a arte saíram. A arte ocupa a metade central (`ART_WIDTH_PCT`), as etiquetas ficam nas colunas laterais só com texto e sombra (sem fundo) e setas desenhadas à mão em SVG (contorno escuro + traço âmbar; tracejada e clara quando o slot está vazio) apontam para cabeça, armadura, mãos e pés. Os trajetos ficam em `ARROW` (unidades do viewBox). **Falta conferir no celular real** o encaixe das setas. Pedido do usuário.

- **2026-12-10, Par Perfeito: pilhas dos adversários cortadas no celular.** A lista de pilhas (`games/symbol-match/controller.tsx`) tem `overflow-x-auto`, que também corta o eixo vertical; as cartas empilhadas sobem por `translate` e a sombra/borda eram recortadas. A lista ganhou respiro (`px-1.5 pt-2 pb-1`, `gap-3`) e a pilha do próprio jogador `pl-1 pt-2`. Pedido do usuário.

- **2026-12-10, Código da sala com 6 letras.** `ROOM_CODE_LENGTH` 4 -> 6 em `packages/protocol/src/constants.ts` (todo o resto lê essa constante: geração, validação, campo de entrada). Mesmo alfabeto sem I, O e L. Ajustados o texto de erro, o placeholder (`ABCDEF`), o espaçamento das letras do campo de entrada e os testes. Pedido do usuário.

- **2026-12-10, Celular: sem tarja atrás do "Começar" e "Sair" no topo.** O rodapé fixo do botão Começar (`game-picker.tsx`) e do Entrar (`join-form.tsx`) perdeu o `bg-ink` (parecia uma tarja); continua `sticky`, só sem fundo. O `LeaveButton` agora fica no canto superior esquerdo do lobby e do placar do celular (durante o jogo já ficava ali) e ganhou fundo escuro `ink-2/85` com `ring` para ler sobre a foto. Pedido do usuário.

- **2026-12-10, Código da sala no header, QR em pop-up e contraste.** (1) Host: o código da sala fica no centro do cabeçalho (`room-code-header.tsx`, grid `1fr auto 1fr`, em todas as fases) e, ao lado direito dele, um botão (ícone novo `qr`) abre um pop-up com o QR code, o endereço e o aviso de localhost (fecha com Esc, no X ou clicando fora; foco vai para o X e volta ao botão). O lobby da TV perdeu a coluna do QR e ficou numa coluna só (jogadores, bots, escolha do jogo). (2) Contraste sobre a foto: superfícies `bg-white/5|10|15` viraram `bg-ink-2/75|85` e `bg-ink-3/90` (escuro translúcido, sem degradê) em todo o web e nos jogos; `BigButton` `secondary` e `ghost` e os botões da barra do host ganharam fundo escuro, `ring` claro e `backdrop-blur`; textos `text-white/50|60|70` subiram para `/80|/85`. Regra: botão sobre o fundo nunca usa branco translúcido; use `ink-2/85` + `ring-white/30`. Pedido do usuário.

- **2026-12-10, Fundo de bosque.** `apps/web/public/bg_bosque.jpeg` virou o plano de fundo do sistema todo: `body::before` em `globals.css` (camada `fixed`, `background-size: cover`, centralizada, funciona em qualquer tamanho/orientação e no iOS, que ignora `background-attachment: fixed`) com uma película chapada escura (`rgb(11 6 24 / 0.45)`, sem degradê) para manter o texto legível. O `body` perdeu o fundo próprio; a cor `ink` do `html` é o reserva. Pedido do usuário.

- **2026-12-10, Ping Pong: valores ajustados pelo usuário.** Em `config.ts`: `TABLE_WIDTH` 1,525 -> 2 (mesa mais larga que a oficial), `MIN_HIT_SPEED` 2,5 -> 0,5 e `MAX_HIT_SPEED` 10 -> 8. Testes de `paddle.test.ts` e `physics.test.ts` passaram a calcular a partir de `config.ts` (antes tinham a largura antiga fixa). Ajuste do usuário.

- **2026-12-10, Corrige "Jogar de novo".** O botão do placar (TV e celular do VIP) mandava `StartGame`, mas o servidor só aceitava começar no lobby e respondia `WrongPhase`: nada acontecia, em todos os jogos. Agora `checkStartGame`/`PartyRoom.onStartGame` aceitam também a fase `scoreboard` (`canStartFrom` em `permissions.ts`; os bots são completados do mesmo jeito). Teste de permissão ajustado e novo teste de integração em `party-room.test.ts`. Pedido do usuário.

- **2026-12-10, Ping Pong: ajustes de controle, bola e bot.** Lateral menos sensível (`LATERAL_FULL_TILT_DEG` 32 -> 42, borda da mesa em ~33°). Bola mais lenta (`MAX_HIT_SPEED` 14 -> 10, `MIN_HIT_SPEED` 3 -> 2,5, `SWING_ARM` 0,55 -> 0,4, limiares de qualidade 5/8). Bot mais fácil (`BOT_MISS_RATE` 0,15 -> 0,3, `BOT_AIM_ERROR` 0,05 -> 0,1, `BOT_TOSS_MISS_RATE` 0,08, `BOT_SWING_ACCEL` 40). Novo: girar o celular no próprio comprimento gira a raquete na TV em torno do cabo (jogar de lado ou de revés; verso preto em `table-scene.ts`), só visual, a física não muda. Pedido do usuário.

- **2026-12-10, Ping Pong: controle pela ponta do celular.** A raquete era movida pelo giro em torno do eixo vertical (com o celular em pé isso é torcê-lo no próprio comprimento): pouco sensível, e a rotação completa do celular na face fazia a raquete "pender" para um lado durante o golpe. Agora a raquete segue a ponta de cima do celular: inclinar para os lados move a raquete (mais sensível: borda da mesa em ~26°, zona morta de 2°), levar a ponta para a frente empurra a raquete e dá força (velocidade angular da ponta); a face fica virada para a rede, mirando um pouco para o lado da inclinação. Calibrar = celular em pé no centro do corpo = centro da mesa. Constantes novas em `config.ts` (`LATERAL_FULL_TILT_DEG`, `LATERAL_DEADZONE_DEG`, `SWING_FORWARD_REACH`, `SWING_ARM`, `FACE_*`) no lugar de `YAW_TO_LATERAL`/`PITCH_TO_DEPTH`; `PaddleState.phoneQuat`/`forwardAngle`; bot, indicador, pad de arrasto e testes ajustados. Pedido do usuário.

- **2026-12-10, Ping Pong 3D.** `games/table-tennis` reescrito com base num prompt do usuário, adaptado à arquitetura do projeto (servidor autoritativo em vez de host autoritativo; sem Vite/`ws`; entrada pela sala e lobby em vez de dois QR codes; fim de partida vai ao placar). Física 3D própria a 120 Hz com colisão contínua, rede, mesa real, regras oficiais simplificadas (11 pontos, 2 de diferença, saque com lançamento), pausa quando alguém cai. O celular manda a orientação calibrada a 60 Hz (`use-orientation.ts`) e a TV desenha em three.js com tela dividida (`table-scene.ts`). Novos `config.ts`, `math.ts`, `paddle.ts`, `physics.ts`, `orientation-math.ts` e testes; removidos `swing-detector.ts` e `use-motion-swing.ts`; `three` como dependência. SDK/runtime: `Game.isQuietInput` e o fim do sync automático depois de `tick` e do passo dos bots. Novo som `bounce` em `packages/ui/src/sound.ts`. Implementado com dois agentes (servidor e cliente). **Ainda falta testar em celular real.**

- **2026-12-10, Bots para jogar sozinho.** Sistema de bots em todos os jogos que ainda não tinham (Duelo Elemental, Par Perfeito, Quem é mais provável, Ping Pong e Boliche; o Masmorra mantém os seus). Protocolo: `PublicPlayer.isBot`, `GameInfo.supportsBots`, mensagens `AddBot`/`RemoveBot`, `BOT_NAMES` e `MAX_BOTS_PER_ROOM`. `game-sdk`: `Game.decideBot`/`botTickMs`/`soloPlayers`, `createBotRunner`, `rollOnce`, `between`, e `makeBot`/`simulateWithBots` em `testing`. Servidor: `GameSession` roda os bots num timer próprio (só com humano conectado); `PartyRoom` adiciona/remove bots, escolhe os participantes e **completa a mesa com bots ao iniciar** (uma pessoa já consegue jogar), VIP nunca é bot, placar ignora bots que não jogaram. Web: botões "Adicionar/Remover bot" no lobby da TV e no celular do VIP, selo BOT, etiqueta "Aceita bots", e o botão Começar libera com 1 pessoa nos jogos com bots (`startBlockReason`). Novo `apps/realtime/src/party-room-bots.test.ts` e `bot.test.ts` em cada jogo. Pedido do usuário. **Ainda falta testar a dificuldade dos bots jogando de verdade** (constantes no topo de cada `bot.ts`).

- **2026-12-10, Preparação para deploy (Vercel + Render).** `Dockerfile`: novo estágio `build-realtime` (compila só o realtime) e o estágio `realtime` passou a ser o último (target padrão, sem precisar de `dockerTarget`); `web` e o `docker-compose.yml` não mudaram. Novo `render.yaml` (Blueprint do servidor realtime: Docker, plano free, região `virginia`, health check `/health`, `PORT` 10000). Seção "Deploy" e README atualizados com os passos da Vercel e as limitações do plano free. Pedido do usuário.

- **2026-12-09, Mapa, boneco, sem degradê, raças medievais.** (1) Masmorra, TV: layout em três colunas (carta da rodada à esquerda, mapa no centro, jogadores à direita); o log saiu da TV (continua na aba "Log" do celular) e os contadores de baralho foram para a barra do topo. `level-board.tsx` agora desenha `apps/web/public/dungeon-map.webp` com um peão por jogador (posições em `TILE_SPOT`, em pixels da imagem de 707x1079); o mesmo mapa aparece na aba "Mesa" do celular. (2) Celular: aba "Equip." mostra o boneco (`equipment-doll.tsx`, arte `dungeon-hero.webp`): o boneco fica apagado e cada parte (cabeça, armadura, mãos, botas) ganha cor quando o slot tem item, com etiquetas por slot. (3) Celular: tudo rola junto (cabeçalho, ações, abas e conteúdo), não só a lista. (4) Degradês removidos do sistema todo (fundo da página, ícone, avatar, cartas do Masmorra e do Duelo Elemental, pilha do Par Perfeito, rodapés fixos); use cores chapadas. (5) Host: o botão "Voltar ao lobby" foi para o cabeçalho, à esquerda do título "Cantinho" (vale para todos os jogos, `host-room.tsx`); novo ícone `back`. (6) Raças do Masmorra trocadas por Elfo (fuga +1), Draconato (2 itens grandes), Goblin (mão de 6) e Humano (nova habilidade `power_bonus`, +1 de poder em `playerPower`); ids `raca-elfo`, `raca-draconato`, `raca-goblin`, `raca-humano` e itens/monstro que citavam as raças antigas ajustados. As imagens originais `mapa_jogo.png` e `personagem_equipamentos.png` foram removidas depois (`fundo_cartas` virou `.webp`); `dungeon-map.webp` e `dungeon-hero.webp` são cópias com fundo transparente. Pedido do usuário.

- **2026-12-09, Arte de fundo nas cartas do Masmorra.** `games/dungeon-brawl/card-view.tsx` agora desenha toda carta sobre `apps/web/public/fundo_cartas.webp` (moldura de madeira e pergaminho; a margem cinza do PNG é recortada por CSS, o arquivo não foi alterado). Os dados continuam vindo de `cards.ts`, posicionados em cima da arte: nome no pergaminho do topo, estatísticas/detalhes/texto no miolo e o tipo na plaqueta de baixo. A cor por tipo (`KIND_STYLE`) ficou só no anel externo; os chips são marrons. O verso da carta não mudou. Pedido do usuário.

- **2026-12-08, Ícones de interface e novo nome.** Os emojis da interface foram trocados por ícones do `react-icons`: `packages/ui/src/icon.tsx` exporta `<Icon name="..." />` (nomes em `IconName`, mapeados para Lucide, Game Icons, FontAwesome e Material); use sempre `Icon` em botões, avisos e rótulos novos, nunca emoji. Mantidos de propósito: os símbolos das cartas do Par Perfeito (`deck.ts`) e os avatares de bichinhos dos jogadores (`protocol`/`characters`). `MessageScreen` agora recebe `icon` (ReactNode) em vez de `emoji`; nos jogos, rótulos/banners só de texto perderam o emoji. "Acha o Igual" passou a se chamar **Par Perfeito** (`name` em `games/symbol-match/server.ts`, README e este arquivo; o id `symbol-match` não mudou). Pedido do usuário.

- **2026-12-08, Entrada na sala e mesa do Acha o Igual.** (1) "Entrar de novo" (conexão perdida) não fazia nada porque chamava `restore()`, que é idempotente; agora `RoomSession.retry()` apaga o assento morto e mostra o formulário de entrada. (2) Novo endpoint `GET /rooms/:code` no realtime (`{ exists }`; `server.ts`); `JoinByCodeForm` confere o código com `checkRoom` (`lib/realtime/room-check.ts`) antes de abrir `/j/<codigo>` e mostra "Não achamos essa sala" se não existir (se o servidor estiver inacessível, segue e a tela de entrada mostra o erro). (3) Acha o Igual: a carta do centro fica numa mesa de feltro verde com a etiqueta "Mesa" (TV e celular) e a do jogador é rotulada "Sua carta". Pedido do usuário.

- **2026-12-08, Ajustes de jogabilidade e sons.** (1) Masmorra: removidos todos os temporizadores (nada de `deadline`/`remainingMs`/contagem; o jogo espera os humanos), ritmo dos bots mais lento (`BOT_*_MS`), `lastCombat` + `ResultPanel` para o resultado ficar na TV e novo tabuleiro de níveis (`level-board.tsx`). (2) Scroll do celular: o contêiner de jogo não trava mais o toque (`lockTouch` só em boliche e ping pong) e o Masmorra não usa `controls` em listas/painéis rolantes. (3) Botão "Sair" no lobby, placar e durante o jogo (celular) e 🚪 no host. (4) Sons: motor de áudio movido para `packages/ui/src/sound.ts` (reexportado em `apps/web/src/lib/sound.ts`) com ~25 efeitos e `useEventSound`; todos os jogos tocam sons no host, e Acha o Igual e Masmorra também no celular. (5) Acha o Igual: sem círculo no símbolo achado; a carta do jogador "desce" no centro com animação e aviso de quem achou; pilha visual (`pile-view.tsx`) com as cartas que faltam de cada um. Pedido do usuário.

- **2026-12-08, Masmorra do Rolê.** Novo jogo `games/dungeon-brawl` (1 a 6 jogadores + bots até 3 lugares, categoria `classic`): jogo de cartas de masmorra por turnos com combate em janelas, ajuda negociada, fuga, caridade, bots e piloto automático (`bot.ts`, `server.ts`). Views com `readyIds`, `canReady`, `curseTargets`, `requirementNames` e `canSell`, usadas pela UI. Correção no motor: na fase `charity` o excesso nunca fica negativo (equipar/vender durante a caridade travava o turno). Teste de `cards.test.ts` ajustado (limite de cartas de masmorra 55 a 70; o baralho tem 66). Registrado em realtime, web, `next.config.ts`, `Dockerfile` e `README.md`. Pedido do usuário.
- **2026-12-08, Boliche.** Novo jogo `games/bowling` (1 a 6 jogadores, categoria `motion`): boliche 3D por turnos, com a vez passando a cada jogada, controle por gesto (segurar, balançar e soltar) e fallback sem sensor. Física dos pinos e pontuação de 10 frames no servidor. Registrado em realtime, web, `next.config.ts`, `Dockerfile` e `README.md`. Pedido do usuário.
- **2026-12-08, Ping Pong no lugar do Enche Balão.** Removido `games/balloon-pump` (o movimento de chacoalhar contínuo podia danificar os celulares) e criado `games/table-tennis`: duelo de ping pong para 2, onde uma raquetada curta (ou o botão) devolve a bola. Removidas as referências ao balão no registro do servidor e do front, `next.config.ts`, `package.json`, `Dockerfile` e `README.md`; `pnpm-lock.yaml` atualizado. `three` continua em `packages/characters` (avatares) e passou a ser dependência também de `games/bowling`.
- **Antes:** monorepo com Duelo Elemental, Acha o Igual, Quem é mais provável, Enche Balão (removido), bonecos 3D (`packages/characters`) e modo `pnpm dev:https` para os sensores do celular.

## Fora de escopo por enquanto

Contas de usuário, banco de dados, ranking global, pagamentos, chat de voz e matchmaking público. Salas são privadas, entram só por código.
