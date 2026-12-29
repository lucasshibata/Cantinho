# Última Sirene

Contexto deste jogo (`games/ultima-sirene`). O funcionamento geral (salas, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** tabuleiro **cooperativo** de sobrevivência zumbi, 2 a 6 jogadores, com bots (sozinho: mesa de 4). Todos agem ao mesmo tempo (4 de energia, 120 s), depois a horda age. Todos vencem ou perdem juntos. Nome provisório. Nomes, textos e valores são os do documento: nada de jogos comerciais.

## Estado: etapas 1 a 4 de 7 (parada para teste jogável)

O documento do usuário, `prompt-jogo-ultima-sirene.md`, é a fonte das regras e manda parar na etapa 4 para um teste. O usuário confirmou (2026-12-29).

**Pronto:** mapa, portas, movimento, energia e fase simultânea; itens, combate e ferimentos; alerta, horda e chegada (com o Colosso na rodada 8); Missão 1 com vitória e as duas derrotas.

**Falta fazer** (nesta ordem, depois do teste do usuário):

1. **Etapa 5:**
   - os 12 eventos (seção 10), revelados a partir da rodada 2;
   - as habilidades dos 6 personagens (seção 4): hoje a escolha só muda o item inicial, e as telas não citam habilidade;
   - Determinação (seção 11), com pausa da partida e 45 s para escolher;
   - vigia (seção 8): hoje quem morre só assiste.
2. **Etapa 6:**
   - Missão 2 (Último Ônibus) e Missão 3 (Amostra Zero), **cada uma com a sua arrumação do mapa** (veja "Mapa"), que precisa ser combinada com o usuário, e a escolha da missão na preparação;
   - dificuldade e tempo da fase (seção 14);
   - desconexão (seção 13): depois de 2 rodadas fora, oferecer o sobrevivente a quem está conectado há mais tempo. Já funciona: contar como pronto após 15 s e voltar ao estado exato.
3. **Etapa 7:** animações e acabamento, arte, ícone do lobby (`hub-art.ts`), sons gravados e tutorial (`hasTutorial`).
4. Critérios de aceitação ligados a isso: o 11 para as Missões 2 e 3.

## Decisões do usuário (2026-12-29)

- **Mapa por peças:** blocos quadrados no estilo de tabuleiro, com meia rua nas laterais e lados abertos para juntar prédios; cada missão os arruma de outro jeito.
- **Bots só para testar** (pedido do usuário, depois de decidir que não haveria): companheiros simples (`bot.ts`), sem estratégia fina. Para tirar, apague `decideBot` e `soloPlayers` de `server.ts`.
- Pontos da sala: na vitória todos empatam em 1º, inclusive quem morreu; na derrota ninguém pontua.
- Quem **sai da sala de vez** some do mapa, e os itens dele, inclusive os de missão, ficam no chão do local.

## Mapa

- Peças quadradas (`BLOCKS`, em `map.ts`), como no tabuleiro de verdade: prédios vistos por dentro e **meia rua** nas laterais. Lado a lado, as ruas se completam; lados abertos juntam dois blocos num prédio só (o Hospital da Missão 1).
- **Missão = arrumação dos blocos** mais o nome e o retângulo de cada trecho de rua. Cada cômodo e cada trecho de rua é um local (30 na Missão 1, em 4 x 2 blocos), com medidas em blocos (1 = lado de um bloco).
- **Nunca suponha onde fica um local.** `buildLayout` calcula tudo pela geometria: vizinhos ao ar livre são os retângulos que se encostam; cômodos se ligam por `openings` (vão livre) e à rua por `doors` (nos vãos das paredes da arte). A ordem que desempata é a de `layout.places` (de cima para baixo, da esquerda para a direita).
- O **prédio** (`PLACES[x].building`) reúne cômodos: o estoque é um só, e abrir ou derrubar qualquer porta acorda os zumbis do prédio todo. Vasculhar olha só os zumbis do cômodo.
- Diferente do documento (que tem 15 locais): a Farmácia virou o Hospital, e as peças de antena ficam no Depósito, na Carceragem e na Oficina do Posto. Instala-se no Estúdio da Rádio.
- Missão nova: escolha os blocos, dê nome às ruas e confira com `map.test.ts` (sem buracos nem sobreposição, portas com saída, tudo alcançável). Bloco novo no jogo: meça na imagem onde ficam cômodos e portas.

## Arte dos blocos

- 36 blocos em `apps/web/public/ultima-sirene/blocos/<folha>-<posição>.webp`, recortados de 6 folhas do usuário (Gemini). As folhas originais foram apagadas, a pedido. `node games/ultima-sirene/tools/cut-sheets.mjs [folha]`, na raiz, recorta uma folha nova. **Gerou uma folha de novo? Salve como `folha-gerada-<n>.jpeg` na pasta `ultima-sirene`, rode o script com o número dela e apague a folha.** Se cômodos ou portas mudarem de lugar, ajuste `BLOCKS`.
- O piso claro das folhas 4 a 6 saiu azulado; o script o deixa bege.
- Folhas: 1 e 2 prédios inteiros com rua em volta, 3 praças e galpões, 4 shopping, 5 hospital e escritório, 6 fábrica. **Em uso: 8 blocos** (`BLOCKS`); os outros esperam as próximas missões.

## Interpretações do Claude (confirmar se incomodar)

- Bots não escolhem personagem (recebem um dos que sobram), nunca começam a partida, aceitam toda oferta e não atiram onde há aliados. Sem nenhuma pessoa na sala, a partida acaba.
- O VIP começa a partida; quem não escolheu personagem recebe um livre por sorteio.
- Largar é grátis, mas quem está Pronto precisa desmarcar antes de agir ou largar.
- Kit Médico cura as mesmas pessoas que a Bandagem: você ou alguém de pé no mesmo local.
- O barulho do Molotov conta como do sobrevivente (o documento só exclui o Despertador e a habilidade de Caíque).
- Itens comuns podem ser pegos do chão com zumbis no local; os de missão, não.
- Atacar com uma arma que está oferecida cancela a oferta e devolve a energia. A oferta também cai se alguém se move, cai ou perde o item.
- Escolha pendente (Lanterna ou inventário cheio) no fim da fase ou ao cair: fica a primeira opção, ou o item mais novo vai para o chão.
- Zumbi que passa por um local com sobreviventes de pé para ali, mesmo que o destino fosse outro.
- Porta destruída pelo primeiro zumbi já deixa passar os seguintes na mesma fase.
- Todos caídos é derrota na hora, sem esperar o fim da rodada.
- Sem ninguém conectado, só o relógio encerra a fase.
- "Reforçar porta" só aparece no celular para quem tem Tábuas.

## Código

- `constants.ts` (**todos os números ajustáveis**), `map.ts` (blocos, locais, missões, distâncias), `types.ts` (contrato entre servidor e telas).
- `world.ts` (consultas e mudanças comuns: barulho, dano, queda, ofertas), `actions.ts` (ações), `combat.ts`, `horde.ts` (gritos, ataques, movimento, chegada), `match.ts` (início, rodadas, transmissão, fim), `rules.ts` (`parseInput`, `applyInput`, prazos), `options.ts`, `views.ts`, `bot.ts`, `server.ts` (um relógio só).
- **Cada ação tem uma função `...Error`** em `actions.ts`, usada para recusar o input e para o motivo do botão bloqueado (`options.ts`). O celular nunca calcula regra.
- A horda roda em etapas (`hordeStep`): o servidor muda o estado no começo de cada uma e o `log` conta o que houve; a TV só anima. Etapa sem acontecimento é pulada. No máximo 13 s (`HORDE_STEP_MS`).
- No `log`, `attacked.hits` é o valor que o dado precisa, não quantos acertaram (`hitCount`).

## Telas

- Mapa com a arte dos blocos (`city-art.tsx`, usada na TV e na preparação). O resto é provisório: silhuetas em SVG em `glyphs.tsx` (zumbis diferentes pela forma), usadas na TV e no celular. Sons sintetizados.
- TV: `host.tsx`, `map-view.tsx`, `host-*.tsx`. As peças de cada local têm 3 tamanhos, conforme a lotação e o espaço (`placeSize`). As novidades ficam embaixo do mapa. Avisos de ataque entram em fila (`use-log-feed.ts`) e não bloqueiam ninguém.
- Celular em pé (obrigatório): `controller-*.tsx`, abas Agir, Itens e Zumbis. **Sem mapa no celular** (decisão do usuário): anda-se por 4 setas no topo da aba Agir (`controller-move.tsx`; o lado vem do servidor, `sideOf`). Seta com porta fechada abre a porta; com mais de um caminho naquele lado, pergunta qual. A escolha aberta só fecha se deixar de ser possível (`controller-logic.ts`).

## Testes

`npx vitest run` nesta pasta: critérios da seção 15 pelo número (`criteria.test.ts`; o 11 só para a Missão 1), regras, telas e partidas aleatórias (`fuzz-*.test.ts`). Sala real em `apps/realtime/src/ultima-sirene-room.test.ts`.

Conferido no Chrome com o mapa novo: TV 1920x1080 e 1280x720 (preparação, ações dos bots, horda) e celular de 390 e 320 px (setas). Antes da troca do mapa: oferta, ataque pelo celular, derrota e recarregar a página.

**Pendente, além da lista de etapas:** jogar com gente, na TV e em celulares reais; ver no navegador a vitória, o Colosso, o fogo amigo e o Molotov (só testados nas regras); um local lotado (6 pessoas e vários tipos de zumbi num cômodo pequeno); ouvir os sons.

**Equilíbrio (2026-12-29, mapa novo, 60 partidas só com bots):** 2 bots venceram 12 de 20 (média de 10,9 rodadas); 4 bots, 19 de 20 (7,6); 6 bots, 19 de 20 (7,6). No mapa antigo eram 59 de 60. Com 4 ou mais ainda parece fácil; decidir com o usuário depois do teste (os eventos da etapa 5 também mudam isso).
