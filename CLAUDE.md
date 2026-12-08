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
- Estilo: Tailwind CSS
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
│   ├── elemental-cards/  # Duelo Elemental
│   ├── most-likely/      # Quem é mais provável…
│   ├── symbol-match/     # Acha o Igual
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

Jogos que usam os sensores do celular declaram `category: "motion"` e aparecem na seção "Jogos de movimento" do lobby; o padrão é `"classic"`.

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
- Use `touch-action: none` nas áreas de controle e bloqueie zoom e scroll acidentais.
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

## Deploy (planejado)

- `apps/web`: Vercel ou similar.
- `apps/realtime`: Fly.io, Railway ou Render, de preferência em região próxima do Brasil (São Paulo). A Vercel não serve para o Colyseus, porque as funções serverless não mantêm WebSocket.
- O front acessa o servidor por `NEXT_PUBLIC_REALTIME_URL` (`wss://...`).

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
| `elemental-cards` | Duelo Elemental | 2 | Cartas de fogo, água e gelo, por turnos. |
| `most-likely` | Quem é mais provável… | vários | Votação em frases (`prompts.ts`). |
| `symbol-match` | Acha o Igual | 2 a 8 | Estilo Dobble; baralho em `deck.ts`. |
| `table-tennis` | Ping Pong | 2 | Movimento. Veja abaixo. |
| `bowling` | Boliche | 1 a 6 | Movimento, 3D. Veja abaixo. |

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

- **2026-12-08, Boliche.** Novo jogo `games/bowling` (1 a 6 jogadores, categoria `motion`): boliche 3D por turnos, com a vez passando a cada jogada, controle por gesto (segurar, balançar e soltar) e fallback sem sensor. Física dos pinos e pontuação de 10 frames no servidor. Registrado em realtime, web, `next.config.ts`, `Dockerfile` e `README.md`. Pedido do usuário.
- **2026-12-08, Ping Pong no lugar do Enche Balão.** Removido `games/balloon-pump` (o movimento de chacoalhar contínuo podia danificar os celulares) e criado `games/table-tennis`: duelo de ping pong para 2, onde uma raquetada curta (ou o botão) devolve a bola. Removidas as referências ao balão no registro do servidor e do front, `next.config.ts`, `package.json`, `Dockerfile` e `README.md`; `pnpm-lock.yaml` atualizado. `three` continua em `packages/characters` (avatares) e passou a ser dependência também de `games/bowling`.
- **Antes:** monorepo com Duelo Elemental, Acha o Igual, Quem é mais provável, Enche Balão (removido), bonecos 3D (`packages/characters`) e modo `pnpm dev:https` para os sensores do celular.

## Fora de escopo por enquanto

Contas de usuário, banco de dados, ranking global, pagamentos, chat de voz e matchmaking público. Salas são privadas, entram só por código.
