# Magnatas

Contexto deste jogo (`games/magnatas`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** tabuleiro de 40 casas de compra, aluguel e negociação. 2 a 8 jogadores, com bots (sozinho: mesa de 4). Vence o último não falido ou, no modo com tempo (padrão, 60 min), o maior patrimônio. Nome provisório. Nomes, textos e valores são os do documento: nada de jogos comerciais.

## Regras

O documento do usuário, `prompt-jogo-magnatas.md`, é a fonte das regras. Aqui fica só o que ele não diz.

**Decisões do usuário** (2026-12-28):
- aceita bots; eles nunca propõem trocas, só respondem;
- o peão é o avatar da pessoa, com a cor que ela já tem na sala;
- pontos da sala: quem faliu é classificado pela ordem de queda (o último a falir fica logo abaixo de quem sobrou); quem desiste ou sai da sala fica sem colocação e sem pontos;
- o tutorial fica para quando a arte existir (`hasTutorial` desligado);
- **casas embaralhadas:** a cada partida todas as casas mudam de lugar, menos as 4 pontas. É diferente do documento;
- carta que tira algo é vermelha, carta que dá algo é azul (a cor não é do baralho);
- tabuleiro retangular e painel dos jogadores estreito, para ler os nomes.

**Interpretações do Claude** (confirmar se incomodar):
- as opções são escolhidas pelo VIP na fase `setup`, dentro do jogo, como nos outros jogos;
- com dupla, as "ações livres" e o novo início de turno são uma fase só: o botão principal vira "Rolar de novo";
- pagar $50 ou usar a Saída Livre leva à fase de rolar; uma dupla ali dá nova rolagem normalmente;
- o relógio das ações livres não recomeça a cada ação;
- Prêmio na Praça Livre: junta impostos, taxa e todo pagamento ao banco vindo de carta; os $50 da Detenção não entram;
- desistir (ou sair da sala) no meio: se devia algo, a dívida some; se era credor, a dívida com ele some; se liderava o leilão, o lance é anulado e o leilão recomeça;
- as propriedades de quem falhou com o banco vão a leilão mesmo com "Leilão ao recusar compra" desligado;
- dá para propor troca em que um lado não dá nada, mas não uma troca vazia;
- quem deve pode apertar "Resolver agora" para o jogo liquidar antes dos 90 s (necessário com o relógio desligado);
- quem não pode cobrir a dívida nem vendendo tudo vai à falência na hora, salvo se ainda pode negociar (é o turno dele, tem propostas e bens);
- sem nenhuma pessoa na partida (só bots restando), ela acaba e vale o maior patrimônio;
- o relógio da partida não para nas pausas;
- o sorteio das casas é livre: as cores de um grupo podem ficar longe umas das outras. O VIP pode desligar em "Casas embaralhadas" (ligado por padrão), que volta à ordem do documento;
- carta que só move o peão é roxa; ir ao Início conta como azul e ir para a Detenção como vermelha (`cardTone`).

## Código

- `constants.ts` (**todos os números ajustáveis**), `board.ts` (casas, grupos, custos, caminhos), `cards.ts`, `types.ts` (contrato entre servidor e telas).
- `property.ts`: consultas e contas puras (aluguel, patrimônio, o que bloqueia cada botão, liquidação). `flow.ts`: esperas, fila de tarefas, turno, dívida, falência. `trade.ts`: trocas. `rules.ts`: estado inicial, `parseInput`, `applyInput`, `onTimeout`, saídas e conexão. `standings.ts`, `views.ts`, `bot.ts`, `server.ts` (um relógio só).
- **Casa não é posição:** `state.layout[posição]` diz qual casa (`Space.id`) está ali. `Seat.position` e `Motion` são posições; propriedades, leilão, histórico e cartas usam o id da casa. Para ir de uma à outra: `spaceOn(layout, position)`. As pontas (0, 10, 20 e 30) têm os dois iguais. Nos testes, `Table` vem sem embaralhar.
- **Fila de tarefas** (`state.tasks`): o turno é uma fila de passos (`Task`); `pump` executa um por um até um deles esperar alguém ou uma animação. Efeitos entram na **frente** da fila.
- **Interrupções:** leilão, troca e dívida no meio de uma decisão guardam a decisão numa tarefa `resume` com o tempo que faltava; assim o relógio do turno pausa e tudo volta ao lugar.
- **Relógio:** `endsAt` da decisão; se quem decide caiu, vale `min(endsAt, droppedAt + 10 s)`, e voltar restaura o prazo original.
- Animações são esperas `show`: o servidor já mudou o estado, e o celular só libera a próxima ação quando elas acabam.
- Ação fora de hora ou repetida é recusada sem mudar nada: `bid` leva o preço visto, `build`/`sell` o nível visto, `counter`/`answer` o id da proposta.
- Os termos de uma troca só vão para os dois lados (`myTrade`); a TV sabe apenas que há uma negociação. Nunca ponha termos em `room.emit` nem no `log` antes do aceite.

## Telas

- Visual **provisório**, todo em código (`theme.ts`, `text.ts`); arte e sons gravados ainda vão ser gerados. Dado 3D de `packages/dice`.
- Medidas do tabuleiro em `host-logic.ts` (`BOARD_ASPECT`, `CORNER_*`), em % da largura. Os peões ficam na borda de dentro da casa, sobre a mesa, e nunca em cima do nome (`pawnSpot`, com teste); o centro reserva essa faixa (`PAWN_MARGIN`). Nas pontas ficam sobre o ícone.
- O Início fica no canto de baixo à esquerda e o sentido é horário.
- Celular em pé (obrigatório). Durante uma animação ele segura a última tela (`shownView`): dados e cartas aparecem primeiro na TV.
- TV: `host.tsx`, `host-center.tsx` (dados, frase, carta, escritura), `host-panel.tsx` (placar e histórico), `host-screens.tsx` (opções, ordem, leilão, final), `board-view.tsx` e `use-walk.ts` (o peão anda casa por casa). Celular: `controller*.tsx`, com contas puras em `controller-logic.ts`.

## Testes

`npx vitest run` nesta pasta: os 12 critérios do documento, cartas, dívidas, saídas em cada fase, 40 partidas só com bots e um teste de entradas aleatórias. Sala real em `apps/realtime/src/magnatas-room.test.ts`.

Conferido no Chrome (TV 1920x1080 e 1280x720, celulares de 320 e 390 px).

**Pendente:** arte, ícone do lobby, sons gravados (os atuais são sintetizados) e tutorial; jogar com gente, na TV e em celulares reais. No Clássico, partidas em que só os bots têm bens podem não acabar: eles não propõem trocas e raramente completam grupos.
