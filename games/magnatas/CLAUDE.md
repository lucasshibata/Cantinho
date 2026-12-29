# Magnatas

Contexto deste jogo (`games/magnatas`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** tabuleiro de 40 casas de compra, aluguel e negociação. 2 a 8 jogadores, com bots (sozinho: mesa de 4). Vence o último não falido ou, no modo com tempo (padrão, 60 min), o maior patrimônio. Nome provisório. Nomes, textos e valores são os do documento: nada de jogos comerciais.

## Regras

O documento do usuário, `prompt-jogo-magnatas.md`, é a fonte das regras. Aqui fica só o que ele não diz.

**Decisões do usuário** (2026-12-28):
- aceita bots; eles nunca propõem trocas, só respondem;
- **peças** (`tokens.ts`, fase `pick`, entre as opções e o sorteio da ordem): 12 (`TOKENS`), todos escolhem ao mesmo tempo no celular. Tocar só seleciona; **Confirmar** trava, sem volta (pedido do usuário), e a peça é de quem confirma primeiro. Em `PICK_MS` (30 s) quem falta recebe uma livre por sorteio; quem sai libera a dele. Com todos prontos, `pickDone` mostra o resultado por 2,5 s e só então o relógio da partida começa. São só visual;
- pontos da sala: quem faliu é classificado pela ordem de queda (o último a falir fica logo abaixo de quem sobrou); quem desiste ou sai da sala fica sem colocação e sem pontos;
- o tutorial fica para quando a arte existir (`hasTutorial` desligado);
- **tabuleiro sorteado:** a cada partida mudam as ruas que entram e o lugar delas, menos as 4 pontas; as da mesma cor ficam próximas, e cartas, companhias e outras casas podem cair entre elas. É diferente do documento;
- **terceira dupla seguida não prende** (o documento manda para a Detenção): o peão anda e resolve a casa normalmente, só não rola de novo (`MAX_DOUBLES`). Não faz sentido punir a sorte;
- carta que tira algo é vermelha, carta que dá algo é azul (a cor não é do baralho);
- tabuleiro retangular e painel dos jogadores estreito, para ler os nomes; 6 casas em cada lateral e 12 em cima e embaixo (o documento tem 9 por lado), para todas terem o mesmo tamanho, com as 4 pontas quadradas. Por isso a Detenção fica na posição 7 e o "Vá para a Detenção" na 27 (no documento, 10 e 30); a ordem das outras casas não muda.

**Interpretações do Claude** (confirmar se incomodar):
- as opções são escolhidas pelo VIP na fase `setup`, dentro do jogo, como nos outros jogos;
- com dupla, as "ações livres" e o novo início de turno são uma fase só: o botão principal vira "Rolar de novo";
- pagar $50 ou usar a Saída Livre leva à fase de rolar; uma dupla ali dá nova rolagem normalmente;
- o relógio das ações livres não recomeça a cada ação;
- Prêmio na Praça Livre: junta impostos, taxa e todo pagamento ao banco vindo de carta; os $50 da Detenção não entram;
- desistir (ou sair da sala) no meio: se devia algo, a dívida some; se era credor, a dívida com ele some; se liderava o leilão, o lance é anulado e o leilão recomeça;
- **comissão do leilão** (pedido do usuário): quem parou na casa e recusou recebe 20% do lance vencedor (`AUCTION_COMMISSION_PERCENT`, tirados do que iria ao banco). Não recebe se ele mesmo vencer, senão recusar seria sempre um desconto; leilão dos bens de quem saiu não tem comissão (`Auction.declinedBy` nulo);
- as propriedades de quem falhou com o banco vão a leilão mesmo com "Leilão ao recusar compra" desligado;
- dá para propor troca em que um lado não dá nada, mas não uma troca vazia;
- quem deve pode apertar "Resolver agora" para o jogo liquidar antes dos 90 s (necessário com o relógio desligado);
- quem não pode cobrir a dívida nem vendendo tudo vai à falência na hora, salvo se ainda pode negociar (é o turno dele, tem propostas e bens);
- sem nenhuma pessoa na partida (só bots restando), ela acaba e vale o maior patrimônio;
- o relógio da partida não para nas pausas;
- cada cor tem 3 conjuntos de ruas e as companhias têm 2 pares; a partida usa um de cada. Os conjuntos de uma cor têm os mesmos preços e a mesma cor, para não mudar o equilíbrio. Terminais, cartas e impostos são sempre os do documento;
- cada lado do tabuleiro tem 1 terminal; as laterais têm 1 cor (sempre de 3 ruas, então marrom e azul nunca caem ali) e os lados compridos 3, com no máximo uma casa entre duas da mesma cor (`shuffledLayout`). Com o sorteio desligado, a ordem do documento faz a Detenção cair no meio das cianos e o "Vá para a Detenção" no meio das amarelas;
- "Avenida do Cinema" e "Torre do Horizonte" podem não estar na partida: as duas cartas que levavam a elas levam à propriedade vermelha e à azul mais cara;
- o VIP pode desligar em "Tabuleiro sorteado" (ligado por padrão), que volta às ruas e à ordem do documento;
- carta que só move o peão é roxa; ir ao Início conta como azul e ir para a Detenção como vermelha (`cardTone`).

## Código

- `constants.ts` (**todos os números ajustáveis**), `board.ts` (casas, grupos, custos, caminhos), `cards.ts`, `types.ts` (contrato entre servidor e telas).
- `property.ts`: consultas e contas puras (aluguel, patrimônio, o que bloqueia cada botão, liquidação). `flow.ts`: esperas, fila de tarefas, turno, dívida, falência. `trade.ts`: trocas. `rules.ts`: estado inicial, `parseInput`, `applyInput`, `onTimeout`, saídas e conexão. `standings.ts`, `views.ts`, `bot.ts`, `server.ts` (um relógio só).
- **Casa não é posição:** `state.layout[posição]` diz qual casa (`Space.id`) está ali. `Seat.position` e `Motion` são posições; propriedades, leilão, histórico e cartas usam o id da casa. Para ir de uma à outra: `spaceOn(layout, position)`. As pontas ficam nas posições `CORNERS` (0, 7, 20 e 27), com os ids 0, 10, 20 e 30; `JAIL` é posição. Ids de 40 em diante são os conjuntos alternativos (`MORE_LOTS`, `MORE_UTILITIES`): `PROPERTIES` tem **todas** as propriedades, e só as que estão em `layout` participam. Para criar outro conjunto, basta acrescentar os nomes. Nos testes, `Table` vem sem embaralhar.
- **Fila de tarefas** (`state.tasks`): o turno é uma fila de passos (`Task`); `pump` executa um por um até um deles esperar alguém ou uma animação. Efeitos entram na **frente** da fila.
- **Interrupções:** leilão, troca e dívida no meio de uma decisão guardam a decisão numa tarefa `resume` com o tempo que faltava; assim o relógio do turno pausa e tudo volta ao lugar.
- **Relógio:** `endsAt` da decisão; se quem decide caiu, vale `min(endsAt, droppedAt + 10 s)`, e voltar restaura o prazo original.
- Animações são esperas `show`: o servidor já mudou o estado, e o celular só libera a próxima ação quando elas acabam.
- Ação fora de hora ou repetida é recusada sem mudar nada: `bid` leva o preço visto, `build`/`sell` o nível visto, `counter`/`answer` o id da proposta.
- Os termos de uma troca só vão para os dois lados (`myTrade`); a TV sabe apenas que há uma negociação. Nunca ponha termos em `room.emit` nem no `log` antes do aceite.

## Telas

- **Arte** (pixel art gerada pelo usuário em 11 folhas sobre magenta, mais os cenários da TV e do celular, com prompts do Claude; 183 `.webp` em `apps/web/public/magnatas/`, caminhos em `art.ts`; `art.test.ts` confere se cada arquivo existe e se nenhum sobra):
  - `fundos/`: o chão de cada casa do tabuleiro. Ruas (`groundArt`, uma por cor, 246x376): vistas de cima, com a faixa do piso no alto; o código gira a mesma imagem para os 4 lados. Pontas (362x362): cena e placa vazia para o nome, mais baixa no Início. Terminais, serviços, baralhos, impostos e hipotecada: moldura 9-slice (`spaceFrame`) da espessura da moldura do dono, que a cobre. O Claude remontou as peças no recorte (as ruas vieram quadradas e as placas, baixas).
  - `casas/`: ícones dos terminais, companhias, impostos e baralhos, por cima do fundo; os das pontas só aparecem no centro e no painel. As ruas não têm prédio desenhado no tabuleiro: a faixa da cor é só das casinhas, grandes para ver do sofá (`HOUSE_SIZE`); o usuário testou o desenho ali e ele as escondia. A letra do nome diminui para a palavra mais comprida caber (`nameSize`, `host-logic.ts`). Linhas do tabuleiro em azul-escuro (`LINE`), a pedido dele.
  - `ruas/<cor>-<conjunto>`: um desenho por **conjunto**, na mesma caixa (191x192), na compra, no leilão e na escritura do celular. Conjunto novo em `MORE_LOTS` precisa de desenho.
  - `cartas/`: um por carta, na ordem de `DECKS` (`CARD_ART`); Saída Livre, Detenção e Início repetem desenho. Carta nova precisa de desenho.
  - `capivara/`: a **capivara magnata**, 10 poses na mesma caixa (183x203); `poseFor` escolhe pela fase e pelo último acontecimento, e `eventArt` o desenho ao lado dele.
  - `objetos/` e `molduras/` (9-slice por `frame`: `size` é a moldura desenhada, `inset` o espaço que ela tira do texto; há uma cor chapada embaixo, para o texto ser lido antes de a imagem chegar).
  - `icones/` (`ICON`): um por ação do celular, desenhado com `Sign`, que põe um contorno claro (a pata vermelha sumia no botão vermelho).
  - `dado/1` a `6`: face e pedras geradas; o Claude montou a contagem (1 = rubi, o resto esmeraldas). Pele em `dice-skin.ts`.
- **Sons** (`sounds.ts`, puro, com teste): 29 MP3 em `apps/web/public/magnatas/sons/`, gerados pelo usuário na ElevenLabs com prompts do Claude, só na TV. `volume`, `offset` e `length` (parte audível, em segundos) medidos nos arquivos: trocou um, confira os três. `use-game-sounds.ts` lê o `log` da tela que está aparecendo (`shown`, que espera dados e peão): o que chega junto soa em sequência, sem repetir o mesmo som na mesma mudança (uma liquidação vende muitas coisas de uma vez). Lances e peças tocam na hora. Os dados soam no lançamento, o sino da dupla quando pousam, e o passo quando a peça chega a cada casa. A última rodada toca no lugar da vez.
- **Botões do celular** (`Action`, `controller-ui.tsx`): a cor diz o que fazem. Verde confirma (com desenho de apertado), vermelho recusa ou desiste, âmbar é lance, roxo é troca, azul é o resto, cinza está bloqueado e explica o motivo ao toque. Botão pequeno de lista ou escolha: `chip(on)`, âmbar quando ligado.
- Use `Art`/`Mark`/`Mascot` (`look.tsx`), nunca `<img>` direto: tentam de novo se a rede falhar (`use-art.ts`). Nomes e valores são sempre texto. Cores em `theme.ts`. Dado 3D de `packages/dice`.
- **Dono da casa:** moldura na cor da pessoa, com uma linha escura por dentro (separa da faixa do grupo quando as cores são iguais), e o avatar dela pendurado na borda de fora do tabuleiro (nas laterais, no canto de cima da casa, para o nome caber embaixo). A cor sozinha não basta: jogador e grupo podem ter a mesma.
- Nas laterais, casa com preço e sem dono põe o ícone ao lado do nome (`beside`), porque não há altura para tudo.
- Hipotecada: papel cinza (moldura de correntes nas companhias) e selo no lugar das casinhas ou do desenho; só as ruas de cima e de baixo têm espaço para a etiqueta "Hipoteca".
- Centro em duas colunas: à esquerda dados, frase, relógio e capivara; à direita carta, escritura ou o último acontecimento.
- Medidas do tabuleiro em `host-logic.ts` (`CORNER`, `BOARD_ASPECT`), em % da largura: pontas de 10 x 10 e as outras 36 casas de 6,67 x 10 (2:3), deitadas nas laterais. As peças (`Token`: desenho de `pecas/<id>` com o pedestal pintado na cor da pessoa pela máscara `<id>-base`) ficam na borda de dentro da casa, sobre a mesa, e nunca em cima do nome (`pawnSpot`, com teste); o centro reserva essa faixa (`PAWN_MARGIN`). Nas pontas ficam sobre a cena.
- O Início fica no canto de baixo à esquerda e o sentido é horário.
- Celular em pé (obrigatório). Durante uma animação ele segura a última tela (`shownView`): dados e cartas aparecem primeiro na TV.
- TV: `host.tsx`, `host-center.tsx` (dados, frase, carta, escritura), `host-panel.tsx` (placar e histórico), `host-screens.tsx` (opções, ordem, leilão, final), `host-pick.tsx` (peças), `board-view.tsx` e `use-walk.ts` (o peão anda casa por casa). Celular: `controller*.tsx`, com contas puras em `controller-logic.ts`.

## Testes

`npx vitest run` nesta pasta: os 12 critérios do documento, cartas, dívidas, saídas em cada fase, 40 partidas só com bots e 60 partidas de entradas aleatórias (`fuzz-helpers.ts`, divididas em 4 arquivos que rodam em paralelo). Sala real em `apps/realtime/src/magnatas-room.test.ts`.

Conferido no Chrome (TV 1920x1080 e 1280x720, celulares de 320 e 390 px).

**Pendente:** tutorial (a arte já existe); ouvir os sons na TV; jogar com gente, na TV e em celulares reais. No Clássico, partidas em que só os bots têm bens podem não acabar: eles não propõem trocas e raramente completam grupos.
