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
- **Opcionais (desligadas):** `stack` ("Acumular compras": +2 responde +2, +4 responde +4, sem olhar a cor) e `drawUntil` ("Comprar até conseguir jogar").

**Decisões do usuário** onde o documento de regras não dizia (2026-12-28):
- colocação na sala: vencedor, depois a mão mais leve; no modo por pontos, o placar da partida, com a mão da última rodada desempatando; removidos ficam sem colocação (0);
- quem sai (ou é removido) devendo um acumulado leva a dívida junto; o próximo joga normal;
- com `drawUntil`, o relógio continua comprando só 1.

**Quem cai não tem piloto automático** (diferente dos outros jogos por turnos, que usam `ABSENT_GRACE_MS`): só conta o relógio do turno, e a pessoa volta com a mesma mão. Quem foi removido vira espectador. Se não sobrar nenhum humano na mesa, a partida acaba.

## Código

- `types.ts` (contrato), `constants.ts` (**todos os números ajustáveis**), `deck.ts`, `rules.ts` (motor puro: `applyInput`, `timeoutTurn`, `removePlayer`), `scoring.ts` (pontos, vencedores, `roomScores`), `views.ts`, `bot.ts`, `server.ts` (relógios e eventos).
- Fases: `setup` (o VIP escolhe no celular; sem VIP conectado, o primeiro humano) -> `playing` -> `round_end` (só por pontos; 15 s ou o VIP adianta) -> `final` (15 s) -> placar da sala. Na rápida vai direto para `final`.
- `turnSeq` muda a cada turno, até quando a mesma pessoa joga de novo: use-o para saber se o turno é outro (relógio, seleção da carta, bots).
- `windows[id]` é o prazo do "Last!" de quem ainda não avisou; as regras conferem a hora, o timer do servidor só atualiza as telas.
- `set_options` manda **só o que mudou**: mandando tudo, dois toques rápidos se desfaziam.
- A cor escolhida fica em `activeColor`, nunca na carta. Cartas compradas só aparecem como quantidade (há teste de vazamento nas views). `log` (4 últimos eventos) vai nas views porque os eventos chegam em rajada.
- "Esqueceu!" fica sempre ligado no celular, de propósito: perceber quem esqueceu é do jogo. Um toque pega todos os que estão no prazo.
- Bots: esquecem o "Last!" em 25% das vezes, lembram a tempo em metade delas e denunciam em 35% (por bot).

## Telas

- **Visual e sons são provisórios** (o usuário vai gerar os dois). Cartas em `card-view.tsx` (cores chapadas; tudo em `cqw` da própria carta, `width` é o único tamanho; `null` = verso), cores e formas em `theme.tsx` (coral círculo, âmbar triângulo, turquesa losango, violeta estrela: **a forma acompanha sempre a cor**, para daltônicos), efeitos sintetizados em `sounds.ts` (só na TV). Falta o ícone do lobby (`hub-art.ts`).
- **TV** (`host.tsx`): lugares numa elipse na ordem da vez; tudo dentro da mesa em `em` (`ARENA_EM` segue a altura da tela), para 8 jogadores caberem em 720p.
- **Celular** (`controller*.tsx`, em pé obrigatório): barra da vez, lugares numa linha só (8 cabem em 320 px), mesa, mão com rolagem própria e botões. Tocar na carta seleciona; "Jogar" ou a cor confirma. "Comprar" e "Passar" ficam sempre nos mesmos lugares, para um toque duplo em "Comprar" não passar a vez.

## Testes

`rules.test.ts` (inclui os 8 cenários do documento), `server.test.ts` (relógios, views, colocação e 120 partidas só com bots de 2 a 8 lugares, conferindo que as 108 cartas não somem nem se duplicam). Telas conferidas no Chrome com partidas simuladas (TV 1920x1080 e 1280x720, celulares de 320 e 360 px). **Falta jogar com humanos e ver em celulares reais.**
