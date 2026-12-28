# Ventania

Contexto deste jogo (`games/ventania`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** Estratégia e negociação em turnos, inspirado em Catan: ilhas voadoras numeradas, 2 dados por turno, bases e pontes nas nuvens, trocas no celular e um dragão que bloqueia ilhas e rouba. Até 12 de Prestígio. Aceita bots. Jogadores: 3 a 6.

## Regras

- **Mapa** (`map.ts`): ilhas hexagonais em linhas, com a caverna no centro exato; 23 com 3 ou 4 jogadores (`small`), 31 com 5 ou 6 (`large`). Menos que isso pode faltar nuvem na preparação (as 19 do Catan só garantem 6 bases; 4 jogadores precisam de 8). Cada ilha tem um recurso e um número de 2 a 12, **nunca 7** (com 2 dados, 1 não sai e 7 é o dragão); sorteio por partida, evitando 6 e 8 vizinhos.
- **Nuvens:** só existem onde **exatamente 3 ilhas** se encontram, então toda base toca 3 ilhas (pedido do usuário; no Catan as bordas tocam 1 ou 2). Uma base por nuvem e nunca em nuvens vizinhas.
- **Pontes de nuvem:** ligam duas nuvens vizinhas, uma por caminho. Rede = nuvens com base minha + pontas das minhas pontes; base alheia não bloqueia a passagem.
- **Bases** (3 níveis, melhoradas no lugar): Posto (1 recurso por ilha, 1 Prestígio), Vila (2 e 2), Cidadela (3 e 4).
- **Preparação** em cobra: 1 Posto + 1 ponte por vez, duas vezes, **sem limite de tempo** para quem está conectado (pedido do usuário; quem cai na vez tem os 20 s de sempre e o servidor posiciona). A TV e o celular dizem em que rodada está (`placementRound`). O segundo Posto rende 1 recurso de cada ilha vizinha.
- **Turno:** rolar (`roll`) -> `dice` (produção de todos) -> `turn` (90 s; trocar, construir, entregar encomendas, comprar e usar inventos, na ordem que quiser) -> encerrar.
- **Saiu 7:** quem tem mais de 7 recursos paga metade, arredondada para baixo (`tribute`, todos ao mesmo tempo); quem rolou move o Guardião dos Céus (`guardian`) para outra ilha, que não produz enquanto ele estiver lá, e rouba 1 recurso ao acaso de alguém com base ao lado.
- **Caverna do Guardião:** a ilha sem recurso (o deserto do Catan; substituiu o Grande Bazar). O Guardião começa ali e pode voltar.
- **Trocas:** ofertas só entre quem está na vez e os outros. Só quem está na vez oferece para todos. Banco: 3 por 1.
- **Encomendas:** 3 abertas, 1 a 3 de Prestígio; a entregue é reposta no fim do turno. **Inventos:** 1 por turno, nunca no turno da compra; a Flauta move o Guardião sem tributo.
- **Fim:** quem chega a 12 de Prestígio vence na hora; no máximo 15 rodadas. Desempate: encomendas, depois recursos.

## Técnica

- Contrato em `types.ts` (leia o bloco SECRETS); **todos os números** em `constants.ts` (custos das encomendas em `cards.ts`).
- Módulos: `network.ts` (consultas ao mapa), `build.ts` (construir e comprar), `trade.ts` (ofertas, banco, inventos), `rules.ts` (máquina de estados e `parseInput`), `views.ts`, `bot.ts`, `server.ts`. Visual comum em `look.tsx` e `board-map.tsx` (o mapa em SVG, na TV e no celular). TV em `host*.tsx`, celular em `controller*.tsx`.
- **Sigilo:** `room.emit` chega a todos os aparelhos, então eventos só levam fatos públicos; recusas e avisos pessoais vão em `mine.notice`. Mão, inventos, ofertas dirigidas, o que foi roubado ou pago só saem na `mine` do dono. `secrecy.test.ts` confere.
- Todo input leva `reqId` (um por intenção, `use-request-id.ts`); o servidor ignora repetidos.
- **Queda:** se cai quem a mesa espera, vale a tolerância comum (`ABSENT_GRACE_MS`, 20 s; `absent` na view); depois o servidor segue (rola, devolve o Guardião à caverna, encerra) **sem gastar os recursos do ausente**, e os próximos turnos dele passam rápido até ele voltar. Sem nenhum humano conectado, os relógios param. Quem sai de vez deixa bases e pontes no mapa, sem produzir, e não pode vencer.
- Bot com oferta que uma pessoa ainda pode aceitar espera 12 s antes de encerrar o turno (`BOT_OFFER_WAIT_MS`).
- Celular em pé (`orientation: "portrait"`), categoria `classic`, sem tutorial da plataforma (decisão do usuário): a fase `intro` mostra as regras.
- **Desfazer no celular:** tocar de novo no que está escolhido no mapa (nuvem, ponte, ilha) tira a seleção (`toggled`); na preparação, "Trocar nuvem" fica fixo ao lado de "Confirmar".
- Placar da sala: Prestígio + `WINNER_BONUS`.
- **Equilíbrio** (240 partidas só de bots): ~10,7 rodadas; com 4 a 6 jogadores, 95% ou mais acabam pela meta; com 3, só 35% (os outros param na rodada 15). Relatório: `npx vitest run simulate.test.ts --silent=false --reporter=verbose` (`SIM_GAMES=n` muda a quantidade; o padrão é 240).
- **Arte** (pixel art gerada pelo usuário com prompts do Claude, 84 `.webp` em `apps/web/public/ventania/`; caminhos em `art.ts`, e `art.test.ts` confere se cada arquivo existe): `mapa/` (as 5 ilhas e a caverna na mesma caixa de 248x234, nuvem, `ponte` branca que o mapa tinge com a cor do jogador por um filtro SVG, 3 bases, `ficha` do número), `recursos/`, `guildas/` (símbolos creme sobre o disco da cor do jogador), `inventos/`, `objetos/`, `encomendas/` (uma por `id` de `cards.ts`: encomenda nova precisa de arte), `cenario` (com um véu escuro chapado, mais forte no celular, para o texto branco ficar legível), `guardiao/` (7 poses do mesmo dragão, uma por situação: dorme na caverna, alerta nas ilhas, ruge no 7, voa quando é movido, cobra o tributo, rouba na escolha da vítima; `cabeca` nos ícones de texto), `dados/` (faces montadas pelo Claude com uma face vazia e um pontinho), `molduras/` e `hub-icon`. Números e textos são sempre do código. O Tecido é vermelho (era rosa, que sumiria no recorte do magenta).
- **Dados em 3D** (`packages/dice`, seção "Dados 3D" do `CLAUDE.md` da raiz): lançados na TV e nos celulares; a soma, a produção, o brilho das ilhas e o som do Guardião esperam eles pousarem. Faces em `dice-skin.ts`.
- **Molduras** (`frameStyle`, em `look.tsx`): `border-image` em 9-slice sobre borda de largura 0, então a moldura **não ocupa espaço** e o `padding` é que afasta o texto dela. `Paper` usa o pergaminho (`gold` destaca), `Action` usa os botões. O tamanho dos cantos vem de `--vt-frame` (a TV define o seu em `host.tsx`).
- **Céu da TV** (`host-scenery.tsx`): balão, dirigível e uma nuvem de vento passam atrás dos painéis; parados com movimento reduzido.
- **Sons** (`sounds.ts`, puro, com teste): 16 MP3 em `apps/web/public/ventania/sons/`, gerados pelo usuário na ElevenLabs (prompts do Claude), só na TV. `soundsFor(event, wait)` devolve os sons e o `hold`: a vez e a vitória esperam o som da jogada que as trouxe (`use-game-sounds.ts`). O que a rolagem traz (`landedSound`: rugido no 7, colheita) toca quando os dados pousam, em `DicePanel`. `volume` e `offset` foram medidos em cada arquivo: ao trocar um MP3, confira os dois. `troca` e `ponte` vieram muito baixos e são os mais amplificados.
- Testes: `*.test.ts` ao lado e `apps/realtime/src/ventania-room.test.ts` (sala real). **Falta jogar com gente, na TV e em celulares reais** (toque no mapa, ritmo das trocas, equilíbrio).
