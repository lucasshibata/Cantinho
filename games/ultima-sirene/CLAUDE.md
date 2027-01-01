# Última Sirene

Contexto deste jogo (`games/ultima-sirene`). O funcionamento geral (salas, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** tabuleiro **cooperativo** de sobrevivência zumbi, 2 a 6 jogadores, com bots (sozinho: mesa de 4). Cada um joga um turno (3 de energia, sem limite de tempo), na ordem dos dados, e depois a horda age. Todos vencem ou perdem juntos. Nome provisório. Nomes, textos e valores são os do documento: nada de jogos comerciais.

## Estado: regras completas (etapas 1 a 7) e arte no jogo

O jogo nasceu de um documento do usuário, com 7 etapas, todas feitas. O arquivo foi apagado a pedido dele (2026-12-30) e continua no histórico do git (`prompt-jogo-ultima-sirene.md`); "o documento", abaixo, é ele. **As regras valem como estão aqui e no código**, que mudaram em vários pontos ("Decisões do usuário").

**Falta:**

- ouvir os sons na TV e acertar volumes (o `evento.mp3` veio muito baixo e usa ganho 3);
- jogar com gente e o que está em "Testes".

## Decisões do usuário (2026-12-29)

- **Mapa por peças:** blocos quadrados no estilo de tabuleiro, com meia rua nas laterais e lados abertos para juntar prédios; cada mapa os arruma de outro jeito.
- **Entrada = saída** (`state.gate`): um trecho de rua da borda sorteado a cada partida (`gatePlaces(mapa)`: sem carro e a 3 passos ou mais das entradas da horda). Todos começam nele.
- **Turnos:** cada um joga 1d6 (fase `order`); só os empatados jogam de novo, entre eles. A ordem vale a partida toda (`turns.ts`). 3 de energia por turno (`ENERGY_PER_TURN`); a horda age depois do último.
- **Ninguém começa com itens.** Sem arma, há o soco (`FIST_ID`): 1 dado, 5+, 1 de dano.
- **Níveis (2026-12-31):** **cada zumbi eliminado é 1 nível** (`ZombieSpec.levels`; o Colosso dá 5), e o nível nunca para de subir (`Survivor.level`). O que muda a dificuldade é a **cor** (`DANGERS`, `dangerOf`): azul no 0, amarelo no 6, laranja no 15, vermelho no 28. Do amarelo em diante, +1 ação por turno. O que cada carta de zumbi traz depende da **cor mais alta entre os vivos** (`hordeDanger`), não da rodada. No código, `level` é o número e `danger` é a cor (1 a 4). Só o 6 do amarelo é do usuário; os outros limites são do Claude.
- **Armadilhas (2026-12-31)** (`TRAPS`, 2 cartas de cada no monte de itens): arma-se no local onde se está, por 1 de energia e sem barulho, uma por local. Só ferem **zumbis que andam até ali** (não quem já estava, nem quem chega por carta), nunca sobreviventes. Urso: 3 de dano no primeiro; Arame: 1 de dano nos 4 próximos, em qualquer rodada; Mina: 2 de dano em todos os que entrarem na mesma rodada. Os níveis vão para quem armou. A carta sai da mão para `state.traps` e, gasta, vai para o descarte.
- **Vitória:** missão cumprida (`progress.escape`) e todos os que estão de pé na saída. **Sem limite de rodadas:** só se perde com todos caídos (e, no Último Ônibus, com menos da metade viva).
- **Zumbis vêm de um monte de cartas** (`ZOMBIE_CARDS`, 26): cada grupo que chega vira uma carta, e a carta diz o que vem em cada nível. O Colosso é uma carta à parte, posta no topo na rodada 8.
- **Casa fechada é surpresa** (`state.unexplored`, "?" no mapa): na primeira vez que alguém abre uma porta do prédio (ou entra por uma porta derrubada), vira-se **uma carta de zumbi para cada cômodo** (2 ou 3), primeiro a do cômodo daquela porta (`reveal`). A TV mostra uma por vez, e os zumbis de cada cômodo só aparecem no mapa com a carta dele (`beforeRooms`). Não há mais zumbis adormecidos.
- **Itens também vêm de um monte só** (`ITEM_DECK`, 50), para qualquer prédio: cada busca tira uma carta. **Vasculha-se quantas vezes a energia deixar, mas cada lugar uma vez só por pessoa, na partida toda** (`Survivor.searched`); os outros ainda podem vasculhar o mesmo lugar e achar itens. O que é gasto vai para o descarte, que é embaralhado quando o monte acaba.
- **Dados em 3D** (`packages/dice`) em toda rolagem: ordem dos turnos e ataques, na TV e no celular.
- **Horda mais leve no começo:** com o grupo no azul e no amarelo, as cartas de zumbi trazem pouca gente (veja "Equilíbrio").
- **Sem tempo nas jogadas** nem nas ofertas (quem ofereceu pode desistir). Só o dado da ordem (12 s) e o turno de quem caiu da rede (15 s) andam sozinhos.
- **Habilidades** (`CHARACTERS` e `ABILITY`): Íris cura +1 e reanima por 1 a menos; Tonho usa cada Tábuas 2 vezes; o primeiro passo de Dara na rodada é de graça; Ramiro joga +1 dado corpo a corpo; Lúcia vasculha sem barulho; Caíque faz 3 de barulho a até 3 passos, de graça, uma vez por rodada.
- **Descrições só nas cartas:** o celular não tem lista de itens nem de zumbis; toca-se na carta da mão para ler (estilo Masmorra do Rolê).
- **Celular deitado**, por causa da mão de cartas (ideia do usuário, recomendada pelo Claude).
- **Placas do lado de fora** (`gateMark`, `GATE_TILE`), encostadas na borda e no **meio** do trecho de rua: a verde "Saída" e uma vermelha por entrada da horda, com letra (A, B... pela ordem em `CityMap.entrances`) e quantos grupos chegam. `boardStyle` encolhe o tabuleiro só nos lados que têm placa (`signRoom`).
- **Peças de tamanho único**, sozinhas ou em grupo: não crescem nem encolhem com a lotação.
- **Mapa sem nomes de lugares** (poluíam a tela): cômodos se distinguem pela arte e pelo contorno, ruas pelas faixas de pedestre. Os textos da TV também não citam ruas.
- **Ruas divididas por faixas de pedestre**, como no Zombicide: cada cruzamento e cada trecho entre dois cruzamentos é um local. Há **no máximo um vizinho por lado**: andar é cima, direita, baixo ou esquerda.
- **Carros** (`Layout.cars`): quem está no mesmo trecho de rua pode vasculhar, com as mesmas regras dos cômodos.
- **Preparação em duas telas** (2026-12-31, a de antes estava poluída): primeiro a partida, depois os sobreviventes (`state.setup.step`). Missão, mapa e dificuldade são listas suspensas: o VIP abre uma no celular (ou alguém na TV, `onHostInput`), e ela aparece grande na TV para todos decidirem juntos (`state.setup.menu`; uma por vez, escolher fecha). "Voltar" não perde os personagens escolhidos. Só o VIP começa, e só na segunda tela. Vários formatos de mapa (L, + etc.), pedido do usuário em 2026-12-30.
- **Bots só para testar** (pedido do usuário, depois de decidir que não haveria): companheiros simples (`bot.ts`), sem estratégia fina. Para tirar, apague `decideBot` e `soloPlayers` de `server.ts`.
- Pontos da sala: na vitória todos empatam em 1º, inclusive quem morreu; na derrota ninguém pontua.
- Quem **sai da sala de vez** some do mapa, e os itens dele, inclusive os de missão, ficam no chão do local.

## Mapa

- Peças quadradas (`BLOCKS`, em `map.ts`), como no tabuleiro de verdade: prédios vistos por dentro e **meia rua** nas laterais. Lado a lado, as ruas se completam; lados abertos juntam dois blocos num prédio só (o Hospital).
- **Mapa (`MAPS`) = arrumação dos blocos** mais entradas e carros. As ruas saem sozinhas da grade (`streetsOf`): `s<coluna>-<linha>`, em meios blocos; as duas pares = cruzamento, uma ímpar = trecho. Medidas em blocos (1 = lado de um bloco).
- `Block.barriers` fecha um lado ao ar livre (a grade embaixo do posto), para não haver dois caminhos no mesmo lado. `wayTo` dá as direções até um local (o celular usa no lugar do nome da rua).
- **Nunca suponha onde fica um local.** `buildLayout` calcula tudo pela geometria: vizinhos ao ar livre são os retângulos que se encostam; cômodos se ligam por `openings` (vão livre) e à rua por `doors` (nos vãos das paredes da arte). A ordem que desempata é a de `layout.places` (de cima para baixo, da esquerda para a direita).
- O **prédio** (`placeOf(x).building`) reúne cômodos: abrir qualquer porta revela o prédio inteiro (uma carta por cômodo). Vasculhar olha só os zumbis do cômodo.
- Diferente do documento (que tem 15 locais): a Farmácia virou o Hospital, e as peças de antena ficam no Depósito, na Carceragem e na Oficina do Posto. Instala-se no Estúdio da Rádio.
- Mapa novo: escolha os blocos, as entradas e os carros e confira com `map.test.ts` (sem buracos nem sobreposição, portas com saída, um vizinho por lado, tudo alcançável). Bloco novo no jogo: meça na imagem onde ficam cômodos e portas.

## Mapas, missões e dificuldade

Três escolhas **independentes**: qualquer missão em qualquer mapa (decisão do Claude; o documento prendia uma arrumação a cada missão).

- `MAPS`: Quarteirão (4 x 2), Esquina (L), Cruz (+), Ferradura (U) e Zigue-zague (Z). Todos têm os mesmos 8 blocos, então toda missão funciona em todos. Quadrado vazio = `null` em `blocks`; ao lado dele há só meia rua (`streetsOf`), e na esquina interna um quarto do cruzamento fica fora do tabuleiro (`emptyCorner`: sem desenho, sem faixa e sem destaque).
- `MISSIONS`:
  - **Sinal de Rádio:** 3 Peças de Antena no Estúdio, 2 rodadas de transmissão, fuga pela saída.
  - **Último Ônibus:** Chave e 2 Galões no ônibus (Praça Central); "Partir" com todos os de pé ali já é a fuga. Menos da metade do grupo viva = derrota (`too_few`; quem saiu da sala não conta).
  - **Amostra Zero:** o primeiro Farejador, Gritador e Blindado eliminados deixam Amostras. Levar à Recepção do Hospital, 3 pesquisas (2 de energia, 2 de barulho, uma por pessoa por rodada) e fuga pela saída. O tipo que ainda não veio chega por carta própria nas rodadas 3, 4 e 5 (`TARGET_ROUNDS`).
- `DIFFICULTIES`: Fácil, Normal e Difícil mudam o número de grupos (-1, 0, +1; nunca menos de 1) e a rodada do Colosso (10, 8, 7).

## Eventos, Determinação, vigia e ausentes

- **Eventos** (`events.ts`, `EVENTS`, 12): uma carta por rodada, a partir da 2, e vale só nela. Quem muda regra consulta `hasEvent`.
- **Determinação** (`determination.ts`): na primeira entrega da missão a partida pausa e cada um escolhe um bônus até o fim (`PERKS`: Pressa, Resistência, Mira), em 45 s; quem não escolhe fica com Pressa. Desconectado não segura a pausa.
- **Vigia:** quem morreu, uma vez por rodada, faz 2 de barulho em qualquer local ou espia o próximo evento (só ele vê).
- **Ausente** (`takeover.ts`): depois de 2 rodadas inteiras fora, o jogo oferece o sobrevivente a quem está conectado há mais tempo; se recusar, vai ao próximo. O dono retoma ao voltar. A view traz `actingAs`.

## Arte dos blocos

- 36 blocos em `apps/web/public/ultima-sirene/blocos/<folha>-<posição>.webp`, recortados de 6 folhas do usuário (Gemini). As folhas originais foram apagadas, a pedido. `node games/ultima-sirene/tools/cut-sheets.mjs [folha]`, na raiz, recorta uma folha nova. **Gerou uma folha de novo? Salve como `folha-gerada-<n>.jpeg` na pasta `ultima-sirene`, rode o script com o número dela e apague a folha.** Se cômodos ou portas mudarem de lugar, ajuste `BLOCKS`.
- O piso claro das folhas 4 a 6 saiu azulado; o script o deixa bege.
- Folhas: 1 e 2 prédios inteiros com rua em volta, 3 praças e galpões, 4 shopping, 5 hospital e escritório, 6 fábrica. **Em uso: 8 blocos** (`BLOCKS`); os outros esperam as próximas missões.

## Arte das cartas, personagens e veículos

- 6 folhas do usuário (2026-12-30), recortadas em 84 desenhos e 16 rostos: `molduras/` (cartas vazias), `itens/`, `sobreviventes/`, `zumbis/`, `rostos/` (a cabeça de cada um, para tamanhos pequenos), `eventos/`, `simbolos/` (bônus, versos dos montes e objetivos), `veiculos/` e `hub-icon.webp`. Os prompts foram apagados, a pedido (os das folhas 1 a 6 estão no histórico do git, em `art-prompts.md`). As folhas originais foram apagadas, a pedido.
- `art.ts` dá o endereço de cada desenho e carrega tudo ao abrir o jogo (`usePreloadArt`; o celular não baixa os veículos, as armadilhas do mapa nem a mesa). `art.test.ts` confere que nenhum arquivo falta nem sobra. Se ele disser que falta um arquivo que existe, é o cache do Vitest com a lista antiga: rode `npx vitest --clearCache` nesta pasta. `glyphs.tsx` tem os componentes: `ItemArt` (fundo claro), `ItemGlyph` (com plaquinha clara, para qualquer fundo), `ZombieArt` (corpo; `look` alterna as versões), `ZombieGlyph` (rosto), `SurvivorArt`, `SurvivorFace`, `EventArt`, `PerkArt`.
- **Botões** (2026-12-31, folhas 7 a 9, também apagadas): `botoes/` (placas de metal vazias) e `acoes/` (20 ícones em estilo adesivo, `ActionIcon`). `plates.ts` estica as placas com `border-image`, sem deformar os cantos: `plate(cor, canto)` para botões e painéis e `menuPlate(aberta, altura)` para as listas, que têm o encaixe da seta. No elemento com placa não use `bg-`, `ring-` nem `rounded-`. O botão bloqueado usa a placa cinza (`off`). Verde, azul, laranja e cinza foram escurecidos no recorte (`shade`) para o texto branco aparecer. O quadrado azul da folha 8 ficou de fora, sem uso.
- **Armadilhas e missão do ônibus** (2026-12-31, folha 10; folha e prompt apagados, a pedido): cada armadilha tem dois desenhos, `itens/` (carta) e `armadilhas/` (vista de cima, no mapa), mais o estouro (`armadilhas/burst`) e `simbolos/bus`.
- **Dado e mesa** (2026-12-31, folha 11, apagada a pedido): `dados/1` a `dados/6` (metal cor de osso com furos de bala, caveira no 1, sirenes no 6) e `mesa.webp`, a mesa de madeira embaixo do mapa na TV. `tablePlate` (`plates.ts`) estica só as tábuas: os cantos, com os objetos, mantêm a proporção, e o `padding` é a borda de metal.
- **Folha gerada de novo:** salve como `arte-<n>.png` (ou `.jpeg`) na pasta `ultima-sirene`, rode `node games/ultima-sirene/tools/cut-art.mjs <n>` na raiz e apague a folha. O script tira o magenta também de onde ele só tinge (neblina, chuva, brilho, vidro). As posições foram medidas nas folhas atuais. O tênis (`perk-energy`) foi retocado à mão para apagar um "N" de marca: recortar a folha 4 desfaz isso.
- No mapa, os jogadores continuam com o avatar deles; o sobrevivente escolhido aparece na preparação, no painel, no placar final e no celular.

## Interpretações do Claude (confirmar se incomodar)

- Bots não escolhem personagem (recebem um dos que sobram), nunca começam a partida, aceitam toda oferta e não atiram onde há aliados. Sem nenhuma pessoa na sala, a partida acaba.
- Caixa Perdida tira 1 Bandagem e 1 Munição do monte e deixa num prédio sorteado; o Alarme de Carro toca numa rua com carro.
- O VIP começa a partida; quem não escolheu personagem recebe um livre por sorteio.
- O turno acaba sozinho sem energia (menos com Energético na mochila, escolha pendente, oferta sem resposta, ou a habilidade grátis de Dara ou Caíque ainda por usar). "Encerrar turno" não tem volta: com energia sobrando, pede confirmação.
- Quem é reanimado e ainda não jogou na rodada joga, mesmo que a sua posição já tenha passado.
- A ação do amarelo vale na hora em que se sobe. Caídos longe da saída não impedem a vitória, e zumbis na saída também não.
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
- `world.ts` (consultas e mudanças comuns: barulho, dano, queda, ofertas), `actions.ts` (ações), `combat.ts`, `horde.ts` (gritos, ataques, movimento, chegada), `match.ts` (missão, início, rodadas, transmissão), `turns.ts` (dado da ordem e vez de cada um), `rules.ts` (`parseInput`, `applyInput`, prazos), `options.ts`, `views.ts`, `events.ts`, `determination.ts`, `takeover.ts`, `bot.ts`, `server.ts` (um relógio só).
- **Cada ação tem uma função `...Error`** em `actions.ts`, usada para recusar o input e para o motivo do botão bloqueado (`options.ts`). O celular nunca calcula regra.
- A horda roda em etapas (`hordeStep`): o servidor muda o estado no começo de cada uma e o `log` conta o que houve; a TV só anima. Etapa sem acontecimento é pulada (`HORDE_STEP_MS`; a de andar dura 2 s). A chegada dura `CARD_SHOW_MS` (3 s) por carta.
- **Dados do ataque:** `state.diceUntil` (`DICE_SHOW_MS`, 2,6 s: o lançamento e um tempo para ler) segura os bots e o começo da horda, que fica com `hordeStep` nulo até lá.
- As cartas que a TV ainda não virou não aparecem antes no mapa nem no log (`beforeCards`).
- No `log`, `attacked.hits` é o valor que o dado precisa, não quantos acertaram (`hitCount`).

## Telas

- Preparação: `host-setup.tsx` e `controller-setup.tsx`, com as opções das listas em `setup-options.ts` (as mesmas na TV e no celular). Na TV as duas telas têm a altura exata da página, sem rolagem: o mapa e os desenhos dos sobreviventes encolhem em janela baixa, e o objetivo fica num quadro pequeno à direita do mapa.
- Mapa com a arte dos blocos (`city-art.tsx`, usada na TV e na preparação), que também desenha faixas, barreiras, carros (10 desenhos; cada formato de mapa começa por um diferente) e as placas de fora. Na TV: prédio que ninguém abriu fica escuro com um "?"; o olho verde marca onde dá para vasculhar (apagado onde quem está na vez já vasculhou); o tracejado verde, para onde quem está na vez pode ir; o contorno ciano com um selo redondo no canto da parede (`ObjectiveMark`), o lugar da missão (rádio, ônibus ou recepção do hospital).
- **Cartas** (`cards.tsx`): `ItemCard`, `ZombieCard`, `CardBack` e `DrawnCard` (sai do monte e vira), na TV e no celular. Crescem com a largura (`cqw`). A moldura é a imagem; os textos e desenhos ficam sobre os painéis dela (`PANEL`, medidas em % da arte).
- **Dados** (`dice.tsx`, `dice-skin.ts`): `useAttackDice` (anel verde = acerto, vermelho = fogo amigo), `useOrderDice` (TV) e `MyOrderDice` (celular). Um lançamento novo substitui o que está no ar (a cena é uma só). Enquanto os dados de um ataque voam, a TV mantém o mapa e o painel de antes (`useHeldView`) e adia os sons; o ataque entra na tela na hora, no lugar do aviso ou da carta que estava lá (`enqueue`).
- **Quem anda** (`host-walk.tsx`, caminhos em `walks.ts`, tempos em `WALK_MS`): zumbis deslizam em 1,1 s e jogadores em 0,6 s, com pulinhos. A peça parada de quem está andando some e só aparece na chegada. `zombies_moved.ids` diz quais zumbis andaram; o caminho de dois passos (Farejador) é um só. Com movimento reduzido no aparelho, a peça aparece direto no destino.
- **Mapas de 3 linhas** (`isTall`): os montes vão para o lado do mapa e as peças encolhem para 80% (`TALL_SCALE`).
- **Tutorial** (`tutorial.tsx`): 6 cenas sobre o mapa Quarteirão de verdade (`Camera` diz que ponto aparece no meio). Não fala de eventos nem da Determinação, que a tela explica na hora.
- **Sons** (48 MP3 da ElevenLabs, gerados pelo usuário, em `apps/web/public/ultima-sirene/sons/`; só na TV e no tutorial): `sounds.ts` diz o que cada evento toca (`soundsFor`) e o que toca quando vários chegam juntos (`burstSounds`: cada som uma vez; a sirene da rodada cobre o aviso da vez; no fim, só a causa e o resultado). Dados no lançamento, arma quando pousam, zumbi caindo logo depois; sem acerto, só as armas de fogo e a motosserra soam. Cartas soam quando aparecem. `use-game-sounds.ts` espaça os começos (`SOUND_GAP_MS`) e `AMBIENCE` toca em loop dos dados da ordem até o fim. Andar não tem som.
- `DrawnCard`: a opacidade anima no elemento de fora; no que gira, ela achata o 3D e mostra a frente espelhada.
- TV: `host.tsx`, `map-view.tsx`, `host-*.tsx`. As peças de cada local (`host-place.tsx`) são medidas em `--u` (`boardStyle`: uma fração do bloco), então acompanham o tabuleiro em qualquer tela; as que não cabem se sobrepõem (`pieceOverlap`), e um grupo grande num cruzamento da borda ocupa também o lado de fora (`pieceRoom`). A armadilha fica num disco claro de borda laranja no canto, ou em linha com as peças quando o local está cheio. Os montes ficam embaixo do mapa, e o log, embaixo dos jogadores, no painel da direita. Cartas tiradas aparecem grandes no centro (`host-draw.tsx`), em fila com os avisos de ataque (`use-log-feed.ts`), sem bloquear ninguém.
- Celular deitado (obrigatório): `controller-*.tsx`. Setas à esquerda (`controller-move.tsx`; o lado vem do servidor, `sideOf`), ações no meio, mão de cartas embaixo (`controller-hand.tsx`: sempre os 5 espaços, os vazios tracejados, e a contagem "Mochila 2/5") e a carta aberta em tamanho grande com o que dá para fazer com ela. **Sem mapa no celular** (decisão do usuário). Tocar em "Nível N" no cabeçalho mostra o que cada cor dá (`dangerGain`, tirado de `DANGERS`; hoje a laranja e a vermelha não dão nada novo). Um caminho por seta; seta com porta fechada abre a porta. A escolha aberta só fecha se deixar de ser possível (`controller-logic.ts`). No ataque, a arma é **sempre escolhida à mão**, mesmo com uma só (preenchê-la sozinha fazia a lista abrir e fechar); local e alvo únicos são preenchidos, mas ficam abertos se forem reabertos pelo resumo (`AttackSheet.reopened`). Resultado do ataque e cartas tiradas por mim entram numa fila (`controller-news.tsx`).

## Testes

`npx vitest run` nesta pasta: critérios de aceitação do documento, pelo número (`criteria.test.ts`), `missions.test.ts`, `events.test.ts`, regras, telas e partidas aleatórias (`fuzz-*.test.ts`). Em `test-helpers.ts`, `do` dá a vez a quem age e `kitted` põe todos na Biblioteca com itens. O critério 12 e a derrota por prazo saíram, sem limite de rodadas. Sala real em `apps/realtime/src/ultima-sirene-room.test.ts`.

Conferido no Chrome em 2026-12-29, com sala real e 5 bots: preparação, dados, turnos, cartas de casa, de itens e de chegada na TV (1920x1080 e 1280x720); celular deitado (780x360, 844x390 e 568x270).

Conferido no Chrome em 2026-12-30, com situações montadas (sem sala): preparação, mapas em Cruz, Ferradura e Zigue-zague, carta de evento, Determinação e tutorial na TV (1280x720); preparação, Determinação, vigia, ausente e pesquisa no celular (de 568x270 a 844x390).

Conferido no Chrome em 2026-12-30, com a arte nova e situações montadas: todas as cartas, mapa, preparação, Determinação, ataque e final na TV (1920x1080 e 1280x720); preparação, carta aberta, alvo, bônus, vigia e final no celular (780x360 e 568x270); todas as cenas do tutorial.

Conferido no Chrome em 2026-12-31, com situações montadas: placas, peças sozinhas e lotadas, selos das missões e armadilhas nos 5 mapas (1920x1080; Zigue-zague também em 1366x650), Mina explodindo, preparação; escolha de arma e painel de níveis no celular (780x360 e 568x270); tutorial. Também a mesa (Quarteirão e Cruz em 1920x1080, Ferradura em 1280x720) e os dados novos num ataque.

**Pendente:** jogar com gente, na TV e em celulares reais; ver no navegador a vitória, o Colosso, o fogo amigo e o Molotov (só testados nas regras); ouvir os sons.

**Equilíbrio (2026-12-29, 40 partidas só com bots por mesa):** o usuário achou o mapa lotado já no nível 1. Menos grupos por rodada (com 4 ou mais jogadores) e cartas mais fracas nos níveis 1 e 2 (hoje azul e amarelo); os níveis 3 e 4 não mudaram. **Medido antes das armadilhas e dos níveis novos**, que ainda não foram medidos.

| Jogadores | Zumbis no mapa, rodada 5 (antes → agora) | Rodada 10 | Vitórias dos bots |
| --- | --- | --- | --- |
| 2 | 4,5 → 3,1 | 6,7 → 4,6 | 26 → 33 |
| 3 | 8,3 → 5,8 | 14,6 → 9,1 | 23 → 38 |
| 4 | 16,3 → 8,2 | 29,1 → 12,7 | 19 → 35 |
| 5 | 19,8 → 9,8 | 34,7 → 18,4 | 23 → 39 |
| 6 | 27,6 → 12,9 | 39,7 → 21,1 | 26 → 38 |

**Depois das etapas 5 a 7 (2026-12-30):** a Determinação deixou o Normal mais fácil: só com bots, a Sinal de Rádio foi vencida em todas as partidas (60 com 2 jogadores, 48 com 4, 32 com 6), e as outras duas em quase todas (4 a 6 partidas por caso). No Difícil, com 4 jogadores, 23 de 25. Se ficar fácil demais, o primeiro número a mexer é `GROUPS_BY_PLAYERS`.

**Uma carta por cômodo (2027-01-01), 24 partidas só com bots no Normal, antes → agora:** vitórias com 2 jogadores 24 → 21, com 4 24 → 23, com 6 24 → 24; mortos por partida com 4 jogadores 0,04 → 0,33.
