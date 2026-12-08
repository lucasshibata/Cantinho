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

## Como trabalhar neste repositório

- Antes de implementar algo grande, proponha o plano em poucas linhas e espere confirmação se houver mais de uma abordagem razoável.
- Faça mudanças pequenas e verificáveis. Rode `pnpm typecheck` e `pnpm lint` antes de dizer que terminou.
- Qualquer mudança no protocolo começa em `packages/protocol` e depois segue para servidor e clientes.
- Ao criar um jogo, siga o contrato do `game-sdk` e adicione ao menos testes unitários das regras em `server.ts`.
- Não faça refatorações amplas fora do escopo pedido.
- Em caso de dúvida sobre regra de jogo ou UX, pergunte em vez de assumir.

## Fora de escopo por enquanto

Contas de usuário, banco de dados, ranking global, pagamentos, chat de voz e matchmaking público. Salas são privadas, entram só por código.
