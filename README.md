# party-games

Jogos de festa para jogar com amigos, no estilo Jackbox: a TV (ou o PC) mostra o jogo e cada pessoa usa o próprio celular como controle, entrando pelo navegador com um código de 6 letras ou QR code.

Guia de arquitetura e convenções: [CLAUDE.md](CLAUDE.md). Cada jogo tem o próprio em `games/<id>/CLAUDE.md`, e o histórico está em [HISTORICO.md](HISTORICO.md).

## Requisitos

- Node.js 22 ou superior
- pnpm 12 (`npm i -g pnpm` ou `corepack enable`)

## Começando

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local            # opcional
cp apps/realtime/.env.example apps/realtime/.env.local  # opcional
pnpm dev
```

- Web: http://localhost:3000
- Realtime (Colyseus): ws://localhost:2567

### Jogando com celulares na mesma rede

Os celulares precisam alcançar o PC pela rede local. Abra o host pelo IP do PC (ex.: `http://192.168.0.10:3000`), não por `localhost`: assim o QR code e a conexão realtime apontam para um endereço que o celular consegue acessar. Se o firewall do Windows perguntar, libere as portas 3000 e 2567 na rede privada.

Se houver um antivírus com firewall próprio (Kaspersky, Norton, Avast…), ele substitui o Firewall do Windows: a liberação das portas precisa ser feita nele.

Se o celular não abrir a página, confira o navegador: os que passam o tráfego por VPN ou proxy próprio (Opera/Opera GX com VPN ou economia de dados, modos "lite") não alcançam IPs da rede local. Desative a VPN do navegador ou use Chrome/Safari.

### Jogos de movimento (HTTPS local)

> **Em standby:** Ping Pong e Boliche estão desativados e não aparecem no lobby. O código continua no repositório; veja como reativar em `apps/realtime/src/game-registry.ts`.

Os jogos da seção "Jogos de movimento" (Ping Pong e Boliche) leem os sensores de movimento do celular, e os navegadores só liberam os sensores em páginas HTTPS. Para jogar na rede local:

```bash
pnpm dev:https
```

O script gera um certificado autoassinado para `localhost` e os IPs do PC (pasta `.certs/`, fora do git), sobe o `pnpm dev` e serve tudo por uma origem só: `https://<IP do PC>:3443`. O realtime passa pelo caminho `/realtime` da mesma origem, então basta aceitar o aviso de certificado uma vez em cada aparelho ("Avançado" → "Continuar"), inclusive no iPhone. Libere a porta 3443 no firewall, como as outras.

No iPhone, o jogo pede para tocar em "Ativar o movimento" (Boliche) ou "Começar" (Ping Pong), por causa da permissão do iOS. No Ping Pong, calibre com o celular em pé na frente do corpo, tela virada para você (é o centro da mesa); incline a ponta de cima para os lados para mover a raquete e leve-a para a frente para bater. "Recalibrar" define de novo a posição neutra. Sem sensor (PC, permissão negada ou página sem HTTPS), o controle mostra uma alternativa na tela (no Ping Pong, um pad de arrasto: para os lados move a raquete e um arrasto rápido para cima é o golpe; medidor de força e botões de efeito no Boliche).

## Docker

```bash
docker compose up --build   # web em :3000 e realtime em :2567, em modo produção
docker compose down
```

Pare o `pnpm dev` antes, pois as portas são as mesmas. Abra a TV por `http://<IP do PC>:3000`. Para produção, defina `NEXT_PUBLIC_REALTIME_URL` (ex.: `wss://...`) antes do build, pois ela é embutida no bundle do navegador.

## Deploy gratuito (Vercel + Render)

O front e o servidor realtime são hospedados separadamente.

1. **Render (primeiro, para obter a URL):** *New > Blueprint*, aponte para este repositório. O `render.yaml` cria o serviço `party-games-realtime` (Docker, plano free, health check `/health`). Anote a URL, por exemplo `https://party-games-realtime.onrender.com`.
2. **Vercel:** importe o repositório com *Root Directory* `apps/web` e defina `NEXT_PUBLIC_REALTIME_URL=wss://party-games-realtime.onrender.com` (e, opcionalmente, `NEXT_PUBLIC_PUBLIC_URL` com o endereço do site, usado no QR code). Faça um novo deploy se mudar essas variáveis.
3. **Plano free do Render:** a instância dorme após ~15 min sem uso e as salas (em memória) se perdem. Abra o site alguns minutos antes de jogar ou faça um ping em `/health` (UptimeRobot).

## Estrutura

| Pasta                   | O que é                                                             |
| ----------------------- | ------------------------------------------------------------------- |
| `apps/web`              | Next.js: landing, `/host/[sala]` (TV) e `/j/[codigo]` (celular)     |
| `apps/realtime`         | Servidor Colyseus: salas, lobby, reconexão e execução dos jogos     |
| `packages/protocol`     | Tipos e constantes de todas as mensagens entre cliente e servidor   |
| `packages/game-sdk`     | Contrato `Game` que todo jogo implementa, mais utilitários de teste |
| `packages/ui`           | Componentes visuais compartilhados                                  |
| `packages/dice`         | Dados 3D (three.js) usados por vários jogos                         |
| `packages/characters`   | Avatares ilustrados (imagens) e helpers three.js do Boliche          |
| `games/bowling`         | Boliche 3D (em standby; movimento: balançar o celular, 1 a 6 jogadores) |
| `games/caleidoscopio`   | Caleidoscópio (pegue vidros de uma cor e monte seu vitral; 2 a 6 jogadores) |
| `games/dobradinha`      | Dobradinha (cartas: jogue igual ou maior, igualou dobra; 2 a 6 jogadores) |
| `games/dungeon-brawl`   | Masmorra do Rolê (cartas de masmorra com humor, 1 a 6 jogadores + bots) |
| `games/rei-das-lendas`  | Rei das Lendas (dados e briga de criaturas mitológicas pelo Olimpo; 2 a 6 jogadores) |
| `games/table-tennis`    | Ping Pong 3D (em standby; movimento: o celular é a raquete, 2 jogadores) |
| `games/bingo`           | Bingo de 75 bolinhas (a TV é o globo e fala; cartelas no celular ou no papel; 1 a 12) |
| `games/tijolinhos`      | Tijolinhos (peças numeradas: grupos e sequências, reorganize a mesa; 2 a 4) |
| `games/trivia`          | Noite de Trívia (quiz ao vivo montado de um arquivo `.txt`; 1 a 12). [Como escrever um quiz](games/trivia/README.md) |
| `games/ventania`        | Ventania (ilhas voadoras: dados, bases nas nuvens, trocas e um dragão; 3 a 6 jogadores) |
| `games/elemental-cards` | Duelo Elemental (cartas de fogo, água e gelo; duelo ou torneio)     |
| `games/last-one`        | Last One (cartas: combine cor, número ou símbolo e avise "Last!"; 2 a 8 jogadores) |
| `games/porto-sino`        | Porto Sino (blefe e dedução num porto de intrigas; 2 a 6 jogadores) |
| `games/andarilhos`        | Andarilhos (viagem tranquila por um Japão fictício; 2 a 5 jogadores) |
| `games/truco`           | Truco (Paulista e Mineiro; 2x2 ou 3x3; 4 ou 6 lugares, com bots)    |
| `games/poker`           | Poker (Texas Hold'em sem limite, fichas virtuais; Cash ou Torneio; 2 a 9 jogadores) |
| `games/rota-estelar`    | Rota Estelar (tabuleiro no estilo ludo, com naves e dado 3D; 2 a 4 jogadores) |
| `games/magnatas`        | Magnatas (compra, aluguel e negociação de propriedades; 2 a 8 jogadores) |
| `games/ultima-sirene`   | Última Sirene (tabuleiro cooperativo de sobrevivência zumbi; 2 a 6 jogadores) |
| `games/most-likely`     | Quem é mais provável…                                               |
| `games/symbol-match`    | Par Perfeito (estilo Dobble, 2 a 8 jogadores)                       |

**Jogar sozinho:** todos os jogos aceitam bots, menos a Noite de Trívia (que já começa com 1 pessoa). No lobby, o host (ou o VIP) usa "Adicionar bot"; se faltar gente para o jogo escolhido, os bots completam a mesa sozinhos ao começar.

## Comandos

```bash
pnpm dev         # web + realtime em paralelo
pnpm dev:https   # o mesmo, atrás de HTTPS em :3443 (sensores do celular)
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm format
```

## Criando um jogo novo

1. Crie `games/<nome>/` com `package.json` (exports `./server`, `./host`, `./controller`) e `tsconfig.json`, copiando de um jogo existente.
2. `server.ts`: `export default defineGame({...})` seguindo o contrato de `@party-games/game-sdk`. Mantenha as regras em funções puras e teste com `createTestRoom` (`@party-games/game-sdk/testing`).
3. `host.tsx` e `controller.tsx`: componentes `"use client"` com default export, recebendo `HostViewProps` e `ControllerViewProps`.
4. Registre o jogo em `apps/realtime/src/game-registry.ts` e em `apps/web/src/games/registry.tsx`, e adicione o pacote às dependências dos dois apps.
5. Tutorial animado (antes da partida): `tutorial.tsx`, seguindo `packages/ui/src/tutorial/README.md`. Confira em `/dev/tutoriais`.
