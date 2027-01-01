# Porto Sino

Contexto deste jogo (`games/porto-sino`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** blefe e dedução em um porto fictício, inspirado na mecânica de Coup. Aceita bots, tem tutorial. Jogadores: 2 a 6. Sozinho: mesa de 4. Nome, personagens e visual são originais: **não use nomes nem arte do Coup**.

## Regras

- **Baralho (15):** Tesoureiro, Sombra, Contrabandista, Espiã e Guardiã, 3 de cada. Cada um começa com 2 cartas (influências) e 2 moedas; com 2 jogadores, quem começa recebe 1. Quem começa é sorteado.
- **Ações gerais:** Bico (+1), Ajuda do Porto (+2, o Tesoureiro bloqueia), Golpe (paga 7, sem reação; obrigatório com 10 ou mais).
- **Personagens:** Tesoureiro (+3), Sombra (paga 3, o alvo perde 1 influência; a Guardiã bloqueia), Contrabandista (rouba até 2; Contrabandista e Espiã bloqueiam), Espiã (compra 2, fica com a mesma quantidade, devolve 2), Guardiã (só bloqueia).
- **Ordem:** declaração, contestação, bloqueio, contestação do bloqueio, efeito. Qualquer um contesta; só o alvo bloqueia roubo e Sombra; qualquer adversário bloqueia a Ajuda.
- **Contestação:** tinha a carta, quem contestou perde 1, e a carta volta ao baralho, que é embaralhado antes de comprar outra. Não tinha, perde 1 e a ação (ou o bloqueio) cai. Sombra desmascarada devolve as 3 moedas; bloqueada, não.
- Dá para perder as 2 influências na mesma jogada. Quem perde escolhe a carta, que fica aberta; com uma só, a perda é automática.

Decididas na implementação (o pedido não dizia):

- As moedas de quem é eliminado voltam ao banco. Alvo eliminado no meio da ação: ela termina sem efeito (a Sombra não devolve as moedas).
- Não dá para roubar de quem tem 0 moedas (a opção some).
- Quem sai da sala de vez abre as cartas. Se era o alvo durante uma janela, o custo volta; se era quem bloqueava, o bloqueio cai.

## Tempo, pausa e ausências

- O líder (VIP) escolhe o tempo de turno (30, 45, 60 ou 90 s) e de reação (8, 15 ou 25 s). Escolher a carta perdida: 20 s (sorteia). Espiã: 30 s (fica com as próprias).
- Sem resposta vale "deixar passar"; no turno, Bico, ou Golpe num alvo sorteado se for obrigatório.
- Desconectado por mais de `ABSENT_GRACE_MS` (20 s) vira `away`: passa na hora e o turno dele dura 2,5 s, até voltar.
- O líder pausa pelo celular (coroa), mesmo eliminado; a TV cair também pausa. As duas pausas são independentes.
- Tela final de 25 s, com "Revanche" e "Ir para o placar". Os pontos de cada partida (último 1, vencedor N) somam para o placar da sala.

## Arquitetura

- `rules.ts`: a máquina de estados, em funções que mudam o `State` e juntam eventos em `ctx.events`. `proceed(step)` continua a jogada depois de uma perda ou de um momento na tela (`block_window`, `effect`, `end`). `state.ts`: tipos do servidor, baralho e relógio único (`setClock`). `server.ts`: um timer que segue o relógio, tolerância e pausa.
- Fases: `setup`, `turn`, `react`, `reveal`, `lose`, `exchange`, `show`, `final`.
- **Janelas:** cada uma tem um `seq`, que vai em toda reação. Vale a primeira que chega; um toque atrasado nunca cai na janela seguinte ("Deixar passar" atrasado é ignorado sem aviso).
- **Segredos:** a TV só recebe a contagem de cartas ocultas. Durante o suspense `reveal.honest` é `null` para todos, e a resposta (`truth`) fica só no servidor. Os botões de ação e reação nunca dependem da mão (com teste).
- **Bots** (`bot.ts`): leem só a própria mão e as cartas abertas; contestam sempre que já viram as 3 cópias.

## Telas

- TV (`host*.tsx`): arena em `em` (`host-layout.ts`), histórico à esquerda, guia à direita, mesa no meio com o anúncio, a contagem e a carta do suspense.
- Celular (`controller*.tsx`, em pé): segurar para espiar (a face não existe no DOM enquanto escondida); na perda a carta é escolhida por posição; na Espiã as cartas só abrem em "Ver cartas". Os botões ignoram toques nos primeiros 350 ms.

## Arte e sons (pendentes)

- **Cartas:** preencha `CHARACTER_ART` em `look.tsx` (imagem 2:3 em `apps/web/public/porto-sino/`); TV, celular e tutorial mudam juntos. O nome é escrito pelo código. O verso, as cores e os ícones também ficam em `look.tsx`.
- **Ícone do lobby:** uma linha em `apps/web/src/games/hub-art.ts`.
- **Sons:** `sounds.ts` liga cada evento a um som sintetizado; para gravados, devolva um `SoundClip` e use `playClip` em `use-game-sounds.ts`.
- Falta jogar com gente e testar em celulares reais.
