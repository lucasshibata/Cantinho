# Tijolinhos: plano de execução

Jogo de peças numeradas (grupos e sequências, reorganizar a mesa), 2 a 4 lugares, aceita bots,
categoria `classic`, celular **deitado** (`orientation: "landscape"`). Nome e visual próprios (nunca
usar o nome da marca original em código ou tela).

Leia antes: `CLAUDE.md` (raiz) e os arquivos do contrato abaixo. Os jogos `games/caleidoscopio` e
`games/dobradinha` são as melhores referências de estrutura (setup do VIP dentro do jogo, timers num
`WeakMap`, piloto automático, eventos `rejected`, testes).

## Contrato (escrito pelo coordenador; NÃO altere sem avisar no relatório final)

- `types.ts`: estado, inputs, views, eventos.
- `constants.ts`: todos os números.
- `tiles.ts`: catálogo das 106 peças (ids `r7a`, `b13b`, `y1a`, `k5b`, `j1`, `j2`), `tileById`,
  `isTileId`, `rackValue`/`rackPoints` (curinga 30), `shuffle` (Fisher-Yates com `room.random`),
  `newPool`, `sortByColor`, `sortByNumber`.
- `melds.ts`: `analyzeMeld(ids)` (válido? grupo/sequência, motivo em pt-BR, pontos com curinga
  valendo o que representa, papel de cada curinga `JokerRole`), `isValidMeld`, `arrangeMeld(ids)`
  (põe em ordem válida: grupos por cor, sequências crescentes com curingas nos buracos). Testes em
  `melds.test.ts`.
- `tile-view.tsx`: `TileView` / `TileBack` / `tileLabel` / `COLOR_LABEL` / `COLOR_INK`. **Único lugar
  que desenha uma peça** (cores chapadas e um símbolo por cor para daltônicos). Tamanho por `--tile`.

## Premissas de regra (fonte das decisões; copie este bloco para o topo de `rules.ts`)

1. 106 peças; 14 por suporte; quem começa a rodada 1 é sorteado (`room.random`), depois o início
   gira um lugar por rodada; a vez segue a ordem de `seatIds`, pulando `removedIds`.
2. **O rascunho fica no servidor** (`State.turn`). Cada `move` mexe uma peça: do suporte-rascunho ou
   da mesa-rascunho para um conjunto (com `index` opcional), para um conjunto novo ou de volta ao
   suporte. Depois de cada `move`: o conjunto de destino passa por `arrangeMeld`, conjuntos vazios
   somem, ids novos saem de `nextMeldId` (`m<n>`). A mesa-rascunho pode ficar inválida.
3. Voltar ao suporte (`to.kind === "rack"`) só vale para peças que estavam no suporte no começo da vez
   (`State.racks[playerId]`). Peça da mesa nunca volta.
4. **Abertura** (mudada pelo usuário em 2026-12-20, no lugar dos 30 pontos): abrir é baixar pelo menos
   um conjunto válido de `OPENING_MELD_SIZE` (3) ou mais peças, todas do próprio suporte, sem pontuação
   mínima. Com ele, na mesma vez, o jogador pode mexer na mesa como quem já abriu. O `move` não trava
   nada antes de abrir; quem confere é o `confirm`.
5. `confirm { seq }` (`validateTurn`, em `turn.ts`): seq igual ao da vez; conservação (multiconjunto de
   mesa+suporte igual ao do começo); nenhuma peça da mesa no suporte; pelo menos 1 peça do suporte
   foi para a mesa; todo conjunto válido; sem abertura: pelo menos um conjunto de 3+ peças só do
   suporte (item 4); regra do curinga
   recuperado (item 6). **Confirmar inválido é recusado com o motivo e o rascunho fica** (não há
   penalidade no confirmar; a penalidade é só do tempo esgotado).
6. Curinga recuperado: para cada curinga que estava na mesa no começo da vez, compare o papel dele no
   começo (`JokerRole` no conjunto de origem) com o papel no fim. Fica "no lugar" se o tipo do
   conjunto é o mesmo e o valor é o mesmo (sequência: mesma cor também). Senão foi **recuperado**, e
   exige: o jogador já tinha aberto antes desta vez; existe uma peça vinda do suporte nesta vez com o
   valor do papel antigo e cor dentro de `colors` do papel antigo, num conjunto que contém pelo menos
   uma das outras peças do conjunto de origem do curinga (cada curinga recuperado usa uma peça
   substituta diferente); e o conjunto final do curinga tem pelo menos 2 peças vindas do suporte nesta
   vez. Motivos em pt-BR.
7. `draw { seq }`: só sem peça do suporte na mesa-rascunho; desfaz o rascunho e compra 1 do fim de
   `pool`. Monte vazio: vira "passar".
8. `undo`: rascunho volta ao começo da vez, sem penalidade.
9. **Tempo** (`options.turnSeconds`, padrão 90 s; `null` = sem limite). Ao esgotar: rascunho intocado
   = igual a `draw` (compra 1 ou passa); rascunho válido (`validateTurn` ok) = confirma sozinho;
   senão: mesa e suporte voltam ao começo da vez e compra `PENALTY_TILES` (ou o que houver). Evento
   `hurry` quando faltam `TIMER_WARNING_MS`.
10. Monte vazio: quem não joga passa. Fim da vez sem peça colocada com o monte vazio soma em
    `consecutivePasses` (zera quando alguém coloca peça). Com `consecutivePasses >= lugares ativos`
    a rodada acaba (`blocked`). Trava de segurança `MAX_TURNS_PER_ROUND`.
11. Pontuação da rodada (`scoring.ts`): `emptied`: perdedor `-rackPoints`, vencedor `+soma` dos
    perdedores. `blocked`: menor soma vence (empate: menos peças; persiste: vencedores
    compartilhados); perdedor `-(soma - menor)`, cada vencedor `floor(total das diferenças / k)`.
    `abandoned`: todos 0, sem vencedor da rodada.
12. Partida de `options.rounds` rodadas (1, 2, 3 ou 5; padrão 1), placar somado em `State.scores`
    (pode ser negativo). Fim: vence o maior total (empate compartilhado). Placar da sala:
    `max(0, total)` por participante.
13. Saiu de vez (`left`): lugar em `removedIds`, as peças do suporte saem do jogo; se era a vez dele,
    a vez passa (rascunho descartado). Menos de 2 lugares ativos: rodada `abandoned` e vai para
    `final`. Sem humanos: `room.endGame` na hora.
14. Humano desconectado na vez: depois de `AUTOPILOT_AFTER_MS` (= `ABSENT_GRACE_MS`) o cérebro do bot
    (nível `options.botLevel`) joga por ele, um passo a cada `AUTOPILOT_STEP_MS` (primeiro um `undo`
    se o rascunho estiver mexido), até reconectar (`autopilotIds`, `autopilotNoticeIds`, `absent` na
    view, como no Caleidoscópio). O tempo da vez continua valendo.
15. Fases: `setup` (VIP: `set_options`, `start`) -> `playing` -> `round_end` (`ROUND_RESULT_MS` ou
    `next_round` do VIP ou da TV) -> próxima rodada ou `final` (`FINAL_MS`, `room.announceEnd`) ->
    placar. VIP = `isVip` conectado; sem VIP conectado, o primeiro humano conectado (como a Dobradinha).
16. A TV só pode mandar `next_round` (`onHostInput`); o resto responde `rejected`/ignora.

## APIs entre os agentes (assinaturas combinadas)

`turn.ts` (agente A, **primeira coisa a escrever**, o agente B depende dele):

```ts
export type TurnCheck =
  | { ok: true; placed: string[]; opening: boolean }
  | { ok: false; reason: string };
/** Confere o rascunho de state.turn contra a mesa/suporte comprometidos (regras 5 e 6). Puro. */
export function validateTurn(state: State): TurnCheck;
/** Para as views: peças do suporte na mesa, peças da mesa que mudaram de lugar, pontos da abertura. */
export function draftSummary(state: State): { placedTileIds: string[]; movedTileIds: string[]; openingReady: boolean | null };
```

`rules.ts` (agente A):

```ts
export interface Ctx { now: number; random: () => number; configurerId: string | null; isHuman(id: string): boolean; connected(id: string): boolean }
export type Result = { ok: true; events: GameEvent[] } | { ok: false; error: string };
export function createInitialState(players: readonly { id: string }[]): State; // phase "setup"
export function parseInput(raw: unknown): Input | null;
export function applyInput(state: State, playerId: string, input: Input, ctx: Ctx): Result; // muta state
export function startRound(state: State, ctx: Ctx): GameEvent[];
export function handleTimeout(state: State, ctx: Ctx): GameEvent[];
export function advanceFromRoundEnd(state: State, ctx: Ctx): GameEvent[];
export function removeSeat(state: State, playerId: string, ctx: Ctx): GameEvent[];
export function activeSeatIds(state: State): string[];
export function finalScores(state: State, participantIds: readonly string[]): Record<string, number>;
```

`bot.ts` (agente B):

```ts
/** Próximo passo do lugar `playerId` (bot ou piloto automático) ou null se não é a vez dele / nada a fazer. */
export function decideBotStep(state: State, playerId: string, level: BotLevel, random: () => number):
  { input: Input; delayMs: number; key: string } | null;
```

O `server.ts` (agente A) usa `decideBotStep` em `decideBot` (com `state.options.botLevel`) e no
piloto automático (aplica o `input` direto com `applyInput`).

## Divisão do trabalho (4 agentes em paralelo)

Cada agente só cria/edita os arquivos dele. Ninguém mexe em `apps/`, `packages/`, `CLAUDE.md`,
`README.md` nem nos arquivos do contrato (o coordenador registra o jogo e documenta no fim).

### A. Motor e servidor
`turn.ts` (primeiro), `scoring.ts`, `rules.ts`, `views.ts`, `server.ts` (defineGame: id
`tijolinhos`, nome "Tijolinhos", `soloPlayers: SOLO_SEATS`, timers num `WeakMap` como o
Caleidoscópio: tempo da vez + `hurry`, piloto, `round_end`, `final`), `test-helpers.ts` e testes
`turn.test.ts`, `scoring.test.ts`, `rules.test.ts`, `views.test.ts`, `server.test.ts`
(`createTestRoom`). Cobrir: conservação, peça da mesa no suporte, abertura com curinga, abertura
mexendo na mesa, curinga recuperado (certo e errado), tempo esgotado (3 casos da regra 9),
monte vazio e fim por passes, pontuação `emptied`/`blocked`, saída de jogador, views sem segredos.

### B. Bots e simulação
`bot.ts` (+ `bot.test.ts`, `simulate.test.ts`). Fácil: só conjuntos do próprio suporte, abre assim
que puder. Médio: também acrescenta peças a conjuntos da mesa. Difícil: busca com backtracking
(limite `BOT_SEARCH_NODES`) reorganizando a mesa inteira para baixar mais peças. O plano da vez é
calculado uma vez (cache num `WeakMap<State, …>` pela `turn.seq`) e executado como inputs `move`
um por vez (a TV vê o bot mexendo), depois `confirm`; sem jogada, `draw`. Ritmo pelas constantes
`BOT_*`. Antes do `confirm`, confere com `validateTurn` (de `turn.ts`, do agente A); se der inválido,
`undo` e `draw` (nunca entra em laço de input recusado). Só vê o próprio suporte e a mesa.
Curingas da mesa: o bot difícil não muda o papel de um curinga da mesa (evita a regra 6).
`simulate.test.ts`: 200 partidas de bots (2 a 4 lugares, os três níveis) pelo motor (`applyInput`,
`handleTimeout`), conferindo conservação das 106 peças, mesa válida em toda virada de vez, nenhum
input recusado, partidas terminam; imprimir um resumo (vezes por rodada, % por monte vazio). Se o
`rules.ts` do agente A ainda não existir quando chegar nessa parte, espere (confira de tempos em
tempos) antes de rodar.

### C. TV
`host.tsx` (+ partes `host-*.tsx`), `host-absent.tsx`, `rules-sheet.tsx` (regras curtas "Como
jogar", usadas também pelo celular: exporte `RulesSheet` com prop `tv?: boolean` e `onClose`).
Mesa grande no centro com os conjuntos em linhas que se encaixam (diminui `--tile` conforme a
mesa enche), conjunto inválido com contorno vermelho e motivo durante o rascunho, mesa toda válida
com contorno verde, peças colocadas/mexidas nesta vez destacadas (`placed`/`moved` do `TileView`).
Lugares: avatar (`PlayerAvatar`), quantas peças, "abriu"/"ainda não abriu", total, vez, piloto.
Monte (contador com `TileBack`), rodada x/y, tempo da vez (vermelho nos últimos 10 s), aviso da abertura
da abertura, legenda da última ação. `setup` (aguardando o VIP, mostra as opções), `round_end`
(suportes revelados, pontos da rodada, total, contagem, botão "Próxima rodada" via `sendInput`),
`final` (classificação). Botão "Como jogar" na TV. Sons com `useEventSound`/`playCue`
(`packages/ui/src/sound.ts`; só sons existentes).

### D. Celular
`controller.tsx` (+ partes `controller-*.tsx`). Deitado: mesa-rascunho rolável (cada conjunto é um
alvo; "Novo conjunto" como alvo; tocar entre peças escolhe o `index`), suporte embaixo com
"Ordenar por cor"/"Ordenar por número" (ordem só no celular, guardada em `localStorage`), botões
Confirmar (`canConfirm`, senão mostra `confirmBlockReason`), Desfazer tudo (`canUndo`), Comprar/
Passar (`canDraw`, `drawIsPass`). Interação: **tocar para selecionar e tocar no destino** (caminho
principal) e também arrastar e soltar com Pointer Events (fantasma seguindo o dedo, alvo por
`elementFromPoint` + `data-*`). `touch-action: none` só nas próprias peças, nunca nos contêineres que
rolam (regra do CLAUDE.md). Conjuntos inválidos em vermelho com o motivo, mesa válida em verde,
peças colocadas/mexidas/compradas destacadas, contador da abertura, tempo (vermelho e vibração nos
últimos 10 s), adversários (nome, peças, abriu, vez), monte. Fora da vez: suporte e mesa só leitura.
`setup` do VIP (tempo 30/60/90/120/sem limite, rodadas 1/2/3/5, dificuldade dos bots) e "Começar";
os outros aguardam. `round_end`/`final` com o resultado; VIP com "Próxima rodada". Espectador, aviso
do piloto, toast do `rejected` (só o meu), vibração quando chega a vez, "Como jogar" (`RulesSheet`
do agente C; se ainda não existir, importe assim mesmo pelo nome combinado). Ícones com `Icon` de
`@party-games/ui`, nunca emoji.

## Verificação de cada agente
`pnpm --filter @party-games/game-tijolinhos typecheck`, `... lint` e `... test` sem erros nos
seus arquivos. Relatório final curto: o que fez, decisões tomadas, o que ficou faltando.
