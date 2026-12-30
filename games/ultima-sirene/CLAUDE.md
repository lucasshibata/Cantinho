# Última Sirene

Contexto deste jogo (`games/ultima-sirene`). O funcionamento geral (salas, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** tabuleiro **cooperativo** de sobrevivência zumbi, 2 a 6 jogadores, com bots (sozinho: mesa de 4). Cada um joga um turno (3 de energia, sem limite de tempo), na ordem dos dados, e depois a horda age. Todos vencem ou perdem juntos. Nome provisório. Nomes, textos e valores são os do documento: nada de jogos comerciais.

## Estado: etapas 1 a 4 de 7 (parada para teste jogável)

O documento do usuário, `prompt-jogo-ultima-sirene.md`, é a fonte das regras, **menos onde "Decisões do usuário" diz outra coisa** (turnos, começo sem itens, níveis, fuga, montes de cartas, sem limite de rodadas nem de tempo), e manda parar na etapa 4 para um teste. O usuário confirmou (2026-12-29).

**Pronto:** mapa, portas, movimento, energia, ordem no dado e turnos; níveis; habilidades dos 6 personagens; itens, combate e ferimentos; montes de cartas de itens e de zumbis; alerta, horda e chegada (com o Colosso na rodada 8); Missão 1 com fuga e derrota; escolha da missão (só a 1 existe).

**Falta fazer** (nesta ordem, depois do teste do usuário):

1. **Etapa 5:**
   - os 12 eventos (seção 10), revelados a partir da rodada 2;
   - Determinação (seção 11), com pausa da partida e 45 s para escolher;
   - vigia (seção 8): hoje quem morre só assiste.
2. **Etapa 6:**
   - Missão 2 (Último Ônibus) e Missão 3 (Amostra Zero), **cada uma com a sua arrumação do mapa** (veja "Mapa"), que precisa ser combinada com o usuário, mais a entrada em `MISSIONS` (tire da lista `COMING_MISSIONS`, que só mostra "Em breve");
   - dificuldade e tempo da fase (seção 14);
   - desconexão (seção 13): depois de 2 rodadas fora, oferecer o sobrevivente a quem está conectado há mais tempo. Já funciona: contar como pronto após 15 s e voltar ao estado exato.
3. **Etapa 7:** animações e acabamento, arte (inclusive das cartas, que hoje são provisórias, em `cards.tsx`), ícone do lobby (`hub-art.ts`), sons gravados e tutorial (`hasTutorial`).
4. Critérios de aceitação ligados a isso: o 11 para as Missões 2 e 3.

## Decisões do usuário (2026-12-29)

- **Mapa por peças:** blocos quadrados no estilo de tabuleiro, com meia rua nas laterais e lados abertos para juntar prédios; cada missão os arruma de outro jeito.
- **Entrada = saída** (`state.gate`): um trecho de rua da borda sorteado a cada partida (`gatePlaces`: sem carro e a 3 passos ou mais das entradas da horda). Todos começam nele.
- **Turnos:** cada um joga 1d6 (fase `order`); só os empatados jogam de novo, entre eles. A ordem vale a partida toda (`turns.ts`). 3 de energia por turno (`ENERGY_PER_TURN`); a horda age depois do último.
- **Ninguém começa com itens.** Sem arma, há o soco (`FIST_ID`): 1 dado, 5+, 1 de dano.
- **Níveis, no estilo Zombicide:** 1 de experiência por zumbi (Colosso, 5). 4 níveis (`LEVELS`); do 2 em diante, +1 ação por turno. O que cada carta de zumbi traz depende do **maior nível entre os vivos**, não mais da rodada.
- **Vitória:** depois da transmissão (`progress.escape`), todos os que estão de pé na saída. **Sem limite de rodadas:** só se perde com todos caídos.
- **Zumbis vêm de um monte de cartas** (`ZOMBIE_CARDS`, 26): cada grupo que chega vira uma carta, e a carta diz o que vem em cada nível. O Colosso é uma carta à parte, posta no topo na rodada 8.
- **Casa fechada é surpresa** (`state.unexplored`, "?" no mapa): na primeira vez que alguém abre uma porta do prédio (ou entra por uma porta derrubada), vira-se uma carta de zumbi para o cômodo daquela porta. Não há mais zumbis adormecidos.
- **Itens também vêm de um monte só** (`ITEM_DECK`, 44), para qualquer prédio: cada busca tira uma carta. **Vasculha-se quantas vezes a energia deixar, mas cada lugar uma vez só por pessoa, na partida toda** (`Survivor.searched`); os outros ainda podem vasculhar o mesmo lugar e achar itens. O que é gasto vai para o descarte, que é embaralhado quando o monte acaba.
- **Dados em 3D** (`packages/dice`) em toda rolagem: ordem dos turnos e ataques, na TV e no celular.
- **Horda mais leve no começo:** com o grupo nos níveis 1 e 2, as cartas de zumbi trazem pouca gente (veja "Equilíbrio").
- **Sem tempo nas jogadas** nem nas ofertas (quem ofereceu pode desistir). Só o dado da ordem (12 s) e o turno de quem caiu da rede (15 s) andam sozinhos.
- **Habilidades** (seção 4 do documento, `CHARACTERS` e `ABILITY`): Íris cura +1 e reanima por 1 a menos; Tonho usa cada Tábuas 2 vezes; o primeiro passo de Dara na rodada é de graça; Ramiro joga +1 dado corpo a corpo; Lúcia vasculha sem barulho; Caíque faz 3 de barulho a até 3 passos, de graça, uma vez por rodada.
- **Descrições só nas cartas:** o celular não tem lista de itens nem de zumbis; toca-se na carta da mão para ler (estilo Masmorra do Rolê).
- **Celular deitado**, por causa da mão de cartas (ideia do usuário, recomendada pelo Claude).
- **Blocos na borda**, metade na rua e metade fora (`gateMark`): o verde "Saída" e um vermelho por entrada da horda, com letra (A, B... pela ordem em `Mission.entrances`) e quantos grupos chegam.
- **Mapa sem nomes de lugares** (poluíam a tela): cômodos se distinguem pela arte e pelo contorno, ruas pelas faixas de pedestre. Os textos da TV também não citam ruas.
- **Ruas divididas por faixas de pedestre**, como no Zombicide: cada cruzamento e cada trecho entre dois cruzamentos é um local. Há **no máximo um vizinho por lado**: andar é cima, direita, baixo ou esquerda.
- **Carros** (`Mission.cars`): quem está no mesmo trecho de rua pode vasculhar, com as mesmas regras dos cômodos.
- **Missão** escolhida na preparação, na TV (`onHostInput`) ou no celular do VIP.
- **Bots só para testar** (pedido do usuário, depois de decidir que não haveria): companheiros simples (`bot.ts`), sem estratégia fina. Para tirar, apague `decideBot` e `soloPlayers` de `server.ts`.
- Pontos da sala: na vitória todos empatam em 1º, inclusive quem morreu; na derrota ninguém pontua.
- Quem **sai da sala de vez** some do mapa, e os itens dele, inclusive os de missão, ficam no chão do local.

## Mapa

- Peças quadradas (`BLOCKS`, em `map.ts`), como no tabuleiro de verdade: prédios vistos por dentro e **meia rua** nas laterais. Lado a lado, as ruas se completam; lados abertos juntam dois blocos num prédio só (o Hospital da Missão 1).
- **Missão = arrumação dos blocos** mais entradas e carros. As ruas saem sozinhas da grade (`streetsOf`): `s<coluna>-<linha>`, em meios blocos; as duas pares = cruzamento, uma ímpar = trecho. Medidas em blocos (1 = lado de um bloco).
- `Block.barriers` fecha um lado ao ar livre (a grade embaixo do posto), para não haver dois caminhos no mesmo lado. `wayTo` dá as direções até um local (o celular usa no lugar do nome da rua).
- **Nunca suponha onde fica um local.** `buildLayout` calcula tudo pela geometria: vizinhos ao ar livre são os retângulos que se encostam; cômodos se ligam por `openings` (vão livre) e à rua por `doors` (nos vãos das paredes da arte). A ordem que desempata é a de `layout.places` (de cima para baixo, da esquerda para a direita).
- O **prédio** (`placeOf(x).building`) reúne cômodos: abrir qualquer porta revela o prédio (uma carta só). Vasculhar olha só os zumbis do cômodo.
- Diferente do documento (que tem 15 locais): a Farmácia virou o Hospital, e as peças de antena ficam no Depósito, na Carceragem e na Oficina do Posto. Instala-se no Estúdio da Rádio.
- Missão nova: escolha os blocos, as entradas e os carros e confira com `map.test.ts` (sem buracos nem sobreposição, portas com saída, um vizinho por lado, tudo alcançável). Bloco novo no jogo: meça na imagem onde ficam cômodos e portas.

## Arte dos blocos

- 36 blocos em `apps/web/public/ultima-sirene/blocos/<folha>-<posição>.webp`, recortados de 6 folhas do usuário (Gemini). As folhas originais foram apagadas, a pedido. `node games/ultima-sirene/tools/cut-sheets.mjs [folha]`, na raiz, recorta uma folha nova. **Gerou uma folha de novo? Salve como `folha-gerada-<n>.jpeg` na pasta `ultima-sirene`, rode o script com o número dela e apague a folha.** Se cômodos ou portas mudarem de lugar, ajuste `BLOCKS`.
- O piso claro das folhas 4 a 6 saiu azulado; o script o deixa bege.
- Folhas: 1 e 2 prédios inteiros com rua em volta, 3 praças e galpões, 4 shopping, 5 hospital e escritório, 6 fábrica. **Em uso: 8 blocos** (`BLOCKS`); os outros esperam as próximas missões.

## Interpretações do Claude (confirmar se incomodar)

- Bots não escolhem personagem (recebem um dos que sobram), nunca começam a partida, aceitam toda oferta e não atiram onde há aliados. Sem nenhuma pessoa na sala, a partida acaba.
- O VIP começa a partida; quem não escolheu personagem recebe um livre por sorteio.
- O turno acaba sozinho sem energia (menos com Energético na mochila, escolha pendente, oferta sem resposta, ou a habilidade grátis de Dara ou Caíque ainda por usar). "Encerrar turno" não tem volta: com energia sobrando, pede confirmação.
- Quem é reanimado e ainda não jogou na rodada joga, mesmo que a sua posição já tenha passado.
- A ação do nível 2 vale na hora em que se sobe. Caídos longe da saída não impedem a vitória, e zumbis na saída também não.
- O soco aparece para quem não tem arma que acerte no próprio local (só Rifle, ou arma sem cargas), e não faz barulho.
- O número de grupos continua dependendo dos jogadores, ajustado pelas partidas de bots (`GROUPS_BY_PLAYERS`: 1, 2, 3, 4 e 5 grupos com 2 a 6 jogadores). O Colosso segue na rodada 8.
- Quem não joga o dado da ordem em 12 s tem o dado jogado pelo jogo. Turno de desconectado é pulado após 15 s.
- Kit Médico cura as mesmas pessoas que a Bandagem: você ou alguém de pé no mesmo local.
- O barulho do Molotov conta como do sobrevivente (o documento só exclui o Despertador e a habilidade de Caíque).
- Itens comuns podem ser pegos do chão com zumbis no local; os de missão, não.
- Atacar com uma arma que está oferecida cancela a oferta e devolve a energia. A oferta também cai se alguém se move, cai ou perde o item.
- Escolha pendente (Lanterna ou inventário cheio) no fim do turno ou ao cair: fica a primeira opção, ou o item mais novo vai para o chão.
- Zumbi que passa por um local com sobreviventes de pé para ali, mesmo que o destino fosse outro.
- Porta destruída pelo primeiro zumbi já deixa passar os seguintes na mesma fase.
- Todos caídos é derrota na hora, sem esperar o fim da rodada.
- Sem ninguém conectado, a partida espera. Quem está conectado e não joga segura a partida: não há tempo limite.
- "Cada lugar uma vez" vale para a partida toda, não por turno. Vasculha-se em cômodo ou trecho com carro, sem zumbis; praça, bombas e pátio do posto não têm o que vasculhar; nenhum prédio se esgota. Com a Lanterna, a carta recusada vai para o fundo do monte.
- "Reforçar porta" só aparece no celular para quem tem Tábuas.

## Código

- `constants.ts` (**todos os números ajustáveis**), `map.ts` (blocos, locais, missões, distâncias), `types.ts` (contrato entre servidor e telas).
- `world.ts` (consultas e mudanças comuns: barulho, dano, queda, ofertas), `actions.ts` (ações), `combat.ts`, `horde.ts` (gritos, ataques, movimento, chegada), `match.ts` (missão, início, rodadas, transmissão), `turns.ts` (dado da ordem e vez de cada um), `rules.ts` (`parseInput`, `applyInput`, prazos), `options.ts`, `views.ts`, `bot.ts`, `server.ts` (um relógio só).
- **Cada ação tem uma função `...Error`** em `actions.ts`, usada para recusar o input e para o motivo do botão bloqueado (`options.ts`). O celular nunca calcula regra.
- A horda roda em etapas (`hordeStep`): o servidor muda o estado no começo de cada uma e o `log` conta o que houve; a TV só anima. Etapa sem acontecimento é pulada (`HORDE_STEP_MS`). A chegada dura `CARD_SHOW_MS` (3 s) por carta.
- **Dados do ataque:** `state.diceUntil` (`DICE_SHOW_MS`, 2,6 s: o lançamento e um tempo para ler) segura os bots e o começo da horda, que fica com `hordeStep` nulo até lá.
- As cartas que a TV ainda não virou não aparecem antes no mapa nem no log (`beforeCards`).
- No `log`, `attacked.hits` é o valor que o dado precisa, não quantos acertaram (`hitCount`).

## Telas

- Mapa com a arte dos blocos (`city-art.tsx`, usada na TV e na preparação), que também desenha faixas, barreiras, carros (SVG provisório) e os blocos da borda. Na TV: prédio que ninguém abriu fica escuro com um "?"; o olho verde marca onde dá para vasculhar (apagado onde quem está na vez já vasculhou); o tracejado verde, para onde quem está na vez pode ir; o símbolo azul, o Estúdio da Rádio. O resto é provisório: silhuetas em SVG em `glyphs.tsx` (zumbis diferentes pela forma), usadas na TV e no celular. Sons sintetizados.
- **Cartas** (`cards.tsx`): `ItemCard`, `ZombieCard`, `CardBack` e `DrawnCard` (sai do monte e vira), na TV e no celular. Crescem com a largura (`cqw`). Sem arte ainda: a área do meio espera as imagens do usuário.
- **Dados** (`dice.tsx`, `dice-skin.ts`): `useAttackDice` (anel verde = acerto, vermelho = fogo amigo), `useOrderDice` (TV) e `MyOrderDice` (celular). Um lançamento novo substitui o que está no ar (a cena é uma só). Enquanto os dados de um ataque voam, a TV mantém o mapa e o painel de antes (`useHeldView`) e adia os sons; o ataque entra na tela na hora, no lugar do aviso ou da carta que estava lá (`enqueue`).
- TV: `host.tsx`, `map-view.tsx`, `host-*.tsx`. As peças de cada local têm 3 tamanhos, conforme a lotação e o espaço (`placeSize`). Os montes ficam embaixo do mapa, e o log, embaixo dos jogadores, no painel da direita. Cartas tiradas aparecem grandes no centro (`host-draw.tsx`), em fila com os avisos de ataque (`use-log-feed.ts`), sem bloquear ninguém.
- Celular deitado (obrigatório): `controller-*.tsx`. Setas à esquerda (`controller-move.tsx`; o lado vem do servidor, `sideOf`), ações no meio, mão de cartas embaixo (`controller-hand.tsx`) e a carta aberta em tamanho grande com o que dá para fazer com ela. **Sem mapa no celular** (decisão do usuário). Um caminho por seta; seta com porta fechada abre a porta. A escolha aberta só fecha se deixar de ser possível (`controller-logic.ts`). Resultado do ataque e cartas tiradas por mim entram numa fila (`controller-news.tsx`).

## Testes

`npx vitest run` nesta pasta: critérios da seção 15 pelo número (`criteria.test.ts`; o 11 só para a Missão 1), regras, telas e partidas aleatórias (`fuzz-*.test.ts`). Em `test-helpers.ts`, `do` dá a vez a quem age e `kitted` põe todos na Biblioteca com itens. O critério 12 e a derrota por prazo saíram, sem limite de rodadas. Sala real em `apps/realtime/src/ultima-sirene-room.test.ts`.

Conferido no Chrome em 2026-12-29, com sala real e 5 bots: preparação, dados, turnos, cartas de casa, de itens e de chegada na TV (1920x1080 e 1280x720); celular deitado (780x360, 844x390 e 568x270).

**Pendente, além da lista de etapas:** jogar com gente, na TV e em celulares reais; ver no navegador a vitória, o Colosso, o fogo amigo e o Molotov (só testados nas regras); um local lotado (6 pessoas e vários tipos de zumbi num cômodo pequeno); ouvir os sons.

**Equilíbrio (2026-12-29, 40 partidas só com bots por mesa):** o usuário achou o mapa lotado já no nível 1. Menos grupos por rodada (com 4 ou mais jogadores) e cartas mais fracas nos níveis 1 e 2; os níveis 3 e 4 não mudaram.

| Jogadores | Zumbis no mapa, rodada 5 (antes → agora) | Rodada 10 | Vitórias dos bots |
| --- | --- | --- | --- |
| 2 | 4,5 → 3,1 | 6,7 → 4,6 | 26 → 33 |
| 3 | 8,3 → 5,8 | 14,6 → 9,1 | 23 → 38 |
| 4 | 16,3 → 8,2 | 29,1 → 12,7 | 19 → 35 |
| 5 | 19,8 → 9,8 | 34,7 → 18,4 | 23 → 39 |
| 6 | 27,6 → 12,9 | 39,7 → 21,1 | 26 → 38 |

Se ficar fácil demais, o primeiro número a mexer é `GROUPS_BY_PLAYERS`.
