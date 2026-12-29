# Last One

Contexto deste jogo (`games/last-one`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** cartas de descarte: combine cor, número ou símbolo e fique sem cartas primeiro. Aceita bots, tem tutorial. Jogadores: 2 a 8. Sozinho: mesa de 4. Nome, cartas e visual são originais: **não use a marca, o logo nem o desenho de cartas do UNO**.

## Regras

- **Baralho (108):** 4 cores (coral, âmbar, turquesa, violeta), cada uma com 0 (1x), 1 a 9 (2x), Pular, Inverter e +2 (2x cada); 4 Coringas e 4 Coringas +4. 7 cartas para cada; a primeira da mesa é sempre um número; quem começa é sorteado, sentido horário.
- **Turno:** jogar 1 carta (cor ativa, mesmo número, mesma ação ou Coringa) ou comprar 1, mesmo tendo o que jogar. Comprada que serve: joga só ela ou passa; que não serve: a vez passa sozinha. O **Coringa +4** só vale sem nenhuma carta da cor ativa na mão. Depois de um coringa, só a cor escolhida ou outro coringa válido.
- **Efeitos:** Pular; Inverter (com 2 ativos vale como Pular); +2 e +4 fazem o próximo comprar e perder a vez. A última carta de compra também faz o próximo comprar, antes da contagem; o último coringa não pede cor.
- **"Last!":** com 2 cartas na própria vez, ou até 3 s (`LAST_WINDOW_MS`) depois de ficar com 1. No mesmo prazo, "Esqueceu!" de um adversário faz comprar 2. Vale o que chegar primeiro ao servidor; denúncia errada não faz nada. O aviso cai se a pessoa comprar ou não chegar a 1 carta.
- **Fim do monte:** o descarte (menos o topo) vira monte novo, a cor ativa fica; o que faltar numa compra é perdoado. Sem nada para comprar pode passar; se todos passarem em seguida a rodada **trava** e vence a mão mais leve (empate divide).
- **Pontos:** número = valor, ação = 20, coringas = 50. O vencedor leva a soma das mãos dos outros (na travada com empate, cada um leva o valor inteiro). Modo `quick` (1 rodada, padrão) ou `points` (meta 200, 300 ou 500; empate no topo joga outra).
- **Tempo:** 30 s por turno (comprar não reinicia). Acabou: compra 1 e passa, ou só passa se já comprou. 3 turnos seguidos perdidos, ou sair, removem o jogador; a mão volta ao monte. Restou um: vence a partida.
- **Opcionais (desligadas):** `stack` ("Acumular compras": +2 responde +2, +4 responde +4, sem olhar a cor), `drawUntil` ("Comprar até conseguir jogar") e as cinco pedidas pelo usuário:
  - `nines` ("Corrida do 9"): saiu um 9, a vez para e todos (inclusive quem jogou) tocam no monte, no celular. O último compra 2 (`RACE_PENALTY`); acabados os 5 s (`RACE_MS`), todos os que não tocaram compram. Falta só um: a corrida acaba na hora. Vencer com um 9 não abre corrida.
  - `cut` ("Corte"): carta idêntica à do topo (cor e número ou ação, nunca coringa) pode ser jogada fora da vez; o jogo segue a partir de quem cortou. Com uma compra esperando resposta, só corta se `stack` estiver ligada.
  - `block` ("Bloquear +2 e +4"): um Pular de **qualquer cor** **cancela** a compra; ninguém compra nem é pulado, e a cor vira a do Pular.
  - `swapZero` ("Troca de mãos no 0"): todos passam a mão ao próximo no sentido atual. Os avisos de "Last!" caem, e quem recebe 1 carta tem os 3 s para avisar.
  - `mass` ("Descarte em massa", `off`/`number`/`color`, o VIP escolhe um): na vez, antes de comprar, várias cartas **de número** juntas. A primeira precisa combinar com a mesa e as outras com a primeira; a última fica por cima e define a cor. Um 0 ou 9 no meio também vale, uma vez só.

**Decisões do usuário** onde o documento de regras não dizia (2026-12-28):
- colocação na sala: vencedor, depois a mão mais leve; no modo por pontos, o placar da partida, com a mão da última rodada desempatando; removidos ficam sem colocação (0);
- quem sai (ou é removido) devendo um acumulado leva a dívida junto; o próximo joga normal;
- bloqueio cancela a compra e aceita Pular de qualquer cor; no 9, quem não toca a tempo também compra; em massa é número **ou** cor, não os dois;
- com `drawUntil`, o relógio continua comprando só 1.

**Quem cai não tem piloto automático** (diferente dos outros jogos por turnos, que usam `ABSENT_GRACE_MS`): só conta o relógio do turno, e a pessoa volta com a mesma mão. Quem foi removido vira espectador. Se não sobrar nenhum humano na mesa, a partida acaba.

## Código

- `types.ts` (contrato), `constants.ts` (**todos os números ajustáveis**), `deck.ts`, `rules.ts` (motor puro: `applyInput`, `timeoutTurn`, `removePlayer`), `scoring.ts` (pontos, vencedores, `roomScores`), `views.ts`, `bot.ts`, `server.ts` (relógios e eventos).
- Fases: `setup` (o VIP escolhe no celular; sem VIP conectado, o primeiro humano) -> `playing` -> `round_end` (só por pontos; 15 s ou o VIP adianta) -> `final` (15 s) -> placar da sala. Na rápida vai direto para `final`.
- `race` aberta: `turnId` no estado continua sendo quem jogou o 9, mas nas views é `null`; ninguém joga, e o relógio do turno só volta quando ela fecha (`settleRace`). `pending` existe com `stack` **ou** `block`.
- `play` fora da vez é um corte; `extraIds` são as cartas em massa, na ordem. `canGroup` (`deck.ts`) é a mesma função no servidor, no celular e nos bots.
- Textos das regras opcionais (celular, TV e "Como jogar") num lugar só: `options-text.ts`.
- `turnSeq` muda a cada turno, até quando a mesma pessoa joga de novo: use-o para saber se o turno é outro (relógio, seleção da carta, bots).
- `windows[id]` é o prazo do "Last!" de quem ainda não avisou; as regras conferem a hora, o timer do servidor só atualiza as telas.
- `set_options` manda **só o que mudou**: mandando tudo, dois toques rápidos se desfaziam.
- A cor escolhida fica em `activeColor`, nunca na carta. Cartas compradas só aparecem como quantidade (há teste de vazamento nas views). `log` (4 últimos eventos) vai nas views porque os eventos chegam em rajada.
- "Esqueceu!" fica sempre ligado no celular, de propósito: perceber quem esqueceu é do jogo. Um toque pega todos os que estão no prazo.
- Bots: esquecem o "Last!" em 25% das vezes, lembram a tempo em metade delas e denunciam em 35% (por bot); cortam em 60% das chances, tocam no 9 entre 1 e 3,2 s e baixam em massa tudo o que dá.

## Telas

- **Arte** (pixel art gerada pelo usuário em 3 folhas sobre fundo verde, com prompts do Claude; 35 `.webp` em `apps/web/public/last-one/`, caminhos em `art.ts`, e `art.test.ts` confere se cada arquivo existe): 4 molduras com a forma da cor em marca d'água, `coringa`, `coringa-4`, `verso`, `carta-dourada` (fim), 4 gemas, símbolos `pula` e `inverte`, `mesa`, `placa`, explosões, fumaça, mão, coroa, ampulheta, seta do sentido e o mascote **guaxinim** em 10 poses na mesma caixa (205x202). `monte` ainda não é usado.
- **Cartas** (`card-view.tsx`): números, "+2" e "+4" são texto por cima da arte, com contorno escuro; os cantos ficam nos dois recortes da moldura. Tudo em `cqw` da própria carta, `width` é o único tamanho (altura 1,5x), `null` = verso. A cor chapada fica embaixo da imagem, para a carta ser legível se ela demorar. Cores e formas em `theme.tsx` (coral círculo, âmbar triângulo, turquesa losango, violeta estrela: **a forma acompanha sempre a cor**, para daltônicos).
- **Sons** (`sounds.ts`, puro, com teste): 16 MP3 em `apps/web/public/last-one/sons/`, gerados pelo Claude na ElevenLabs (MCP), só na TV e no tutorial. `volume` e `offset` medidos nos arquivos: trocou um, confira os dois. `use-game-sounds.ts` lê o `log` da view (não o `lastEvent`, que perde eventos em rajada): a carta bate quando pousa (`LAND_MS`), a ação soa logo depois, e as consequências (compra, troca, corrida) esperam. Compra toca um som por carta (até 6); o fim espera a última jogada sair da tela (`LAST_PLAY_MS`).
- **TV** (`host.tsx`, `host-result.tsx`): lugares numa elipse na ordem da vez, em volta da mesa; tudo em `em` (`ARENA_EM` segue a altura da tela), para 8 jogadores caberem em 720p.
- **Jogada na TV** (`host-play.ts`): a carta aparece sobre o lugar de quem jogou, para um instante e voa até o centro (`FLY_MS`, 0,95 s); o lugar cresce com borda branca, e a carta pousada mostra avatar e nome do autor. A carta anterior e a cor da mesa só mudam quando ela pousa. É só visual, tirado do `log` da view (nada no servidor); quem abre a TV no meio vê a carta parada. A última jogada da rodada segura a mesa por 1,9 s antes do resultado.
- **Mascote na TV**: `moodFor` (`art.ts`) escolhe a pose e a palavra ("Last!", "Esqueceu!", "+4"...) do evento mais marcante; a palavra espera a carta pousar.
- **Celular** (`controller*.tsx`, **deitado obrigatório**, como a Dobradinha): à esquerda (`--lo-aside`) a vez, os lugares (4 por linha) e a mesa; à direita a mão, com rolagem própria (`--lo-card`: duas fileiras inteiras num 568x320), e os botões numa linha. Em pé (tablet, janela) fica uma coluna. Tocar na carta seleciona; "Jogar" ou a cor confirma. Em massa, as que podem ir junto ficam com borda verde e as escolhidas mostram a ordem. No corte, **um toque** na carta destacada já joga. Na corrida do 9 o monte ocupa o lugar da mão (`controller-race.tsx`). Opções do VIP: caixas de marcar (`controller-setup.tsx`); os outros celulares e a TV mostram as regras ligadas. "Comprar" e "Passar" ficam sempre nos mesmos lugares, para um toque duplo em "Comprar" não passar a vez.

## Testes

`rules.test.ts` (inclui os 8 cenários do documento), `server.test.ts` (relógios, views, colocação e 120 partidas só com bots de 2 a 8 lugares, com e sem as regras opcionais, conferindo que as 108 cartas não somem nem se duplicam). `art.test.ts`: arte, poses e de onde sai a carta. `sounds.test.ts`: arquivos e ordem dos sons. Telas conferidas no Chrome em partidas com bots (TV 1920x1080 e 1280x720, celulares deitados de 568x320 e 800x360). **Falta jogar com humanos, ouvir os sons na TV e ver em celulares reais.**
