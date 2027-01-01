# Poker

Contexto deste jogo (`games/poker`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** Texas Hold'em sem limite, com fichas virtuais (sem dinheiro, saque ou rake). A TV é a mesa; o celular mostra as cartas e os botões. 2 a 9 jogadores, aceita bots (sozinho: mesa de 4), tem tutorial e aceita quem chega no meio. Textos, cartas e sons próprios: **não copie marca, arte nem sons de salas online**.

## Regras

- **Modos:** *Cash* (blinds fixos, recompra livre até as fichas iniciais, só acaba quando o líder encerra ou não sobra humano) e *Torneio* (blinds sobem por tempo, ante opcional, vence quem ficar com todas as fichas). Opções em `constants.ts`; as fichas iniciais valem pelo menos 10 big blinds.
- **Líder:** o VIP; sem VIP conectado, o primeiro humano conectado. Configura, pausa, encerra (depois da mão atual) e remove jogadores (o removido só assiste e não volta).
- **Botão e blinds:** o big blind anda sempre para o próximo jogador; o small fica onde estava o big, e o botão onde estava o small. Se o lugar ficou vazio, o small ou o botão ficam "mortos". Mano a mano, o botão paga o small, age primeiro no pré-flop e por último depois.
- **Blinds perdidos (Cash):** quem estava fora quando o big ou o small passou volta postando um big blind (vale como aposta) e o small como dinheiro morto. Quem entra com a mesa jogando posta um big blind.
- **Apostas:** aumento mínimo = aposta atual + último aumento completo. All-in menor que isso não reabre a aposta para quem já agiu, a não ser que a soma complete um aumento. A parte que ninguém cobriu volta ao dono.
- **Potes:** em camadas pela contribuição de quem segue na mão. Ficha que sobra na divisão vai ao primeiro vencedor à esquerda do botão. Naipe não desempata.
- **Showdown:** começa pelo último agressor do river (sem aposta, pelo primeiro à esquerda do botão); os seguintes só mostram se ganham ou empatam algum pote. Quem não mostrou pode mostrar no fim da mão. Em all-in sem apostas possíveis todos abrem e as cartas saem devagar (`RUNOUT_MS`).
- **Tempo:** acabou, passa se puder, senão desiste. 2 vezes seguidas (ou 1, se caiu) deixam a pessoa "ausente" até tocar em algo ou reconectar: vez de 3 s; no Cash fica fora das próximas mãos, no Torneio segue pagando blinds. **Não usa `ABSENT_GRACE_MS`**: só o relógio da vez.
- **Sair no meio da mão** (de vez, não uma queda) vale como desistir, mesmo em all-in; a aposta fica e o resto das fichas sai da mesa.
- **TV caiu:** pausa e volta do mesmo ponto. Pausa do líder e da TV se somam.
- **Pontos da sala:** Cash pelo lucro (fichas finais menos tudo o que comprou); Torneio pela colocação. Removidos ficam com 0.

## Código

- `types.ts` é o contrato (telas e servidor). `state.ts` é o estado do servidor, com o baralho: **nunca** chega a um cliente. `views.ts` monta o que cada um vê, e há teste de vazamento em todas as views e eventos.
- Motor puro: `evaluator.ts` e `hand-names.ts` (mãos), `pots.ts`, `betting.ts` (o que vale e aplicar a ação), `table.ts` (botão, blinds e dívidas), `hand.ts` (andamento da mão), `settle.ts` (potes e showdown), `match.ts` (entre as mãos), `seating.ts` (entrar, sair, recomprar), `rules.ts` (`applyInput`, `advance`, pausa), `scoring.ts`, `bot.ts`. `server.ts` só tem o relógio e os eventos.
- **Conservação:** pilhas + fichas na mão = `totalBought - chipsOut`, conferida nos testes a cada passo.
- **Um relógio só** (`state.clock`): distribuição, vez, pausa entre rodadas, resultado e final. Pausado, `left` guarda o que faltava.
- `act` leva `seq` (= `turnSeq`), para um toque duplo não jogar a vez seguinte. `raise.to` é o total da rodada, não o acréscimo. `options` já vem calculado do servidor: o celular não faz conta de regra.
- Embaralhar usa `room.random`, que no servidor é seguro (`apps/realtime/src/secure-random.ts`, `crypto`).
- A ação antecipada (`pre`) só aparece na view do próprio jogador.

## Telas

- **Cartas** (`card-view.tsx`) são a `PlayingCard` de `packages/ui/src/cards/` (a mesma do Truco), em **quatro cores** (espadas preto, copas vermelho, ouros azul, paus verde). `width` é o único tamanho.
- **TV** (`host*.tsx`): caixa medida em `em` que segue a tela (`host-layout.ts` tem os lugares), animações por diferença entre views (`host-motion.ts`). Os textos dos eventos ficam em `text.ts`, usados também no celular.
- **Celular** (`controller*.tsx`, em pé): segurar as cartas para espiar (`controller-peek.tsx`; cancela o `touchstart` com um ouvinte nativo, senão o toque longo do Android vibra como ao selecionar texto); escondidas, elas não existem nem no texto da página. Contas da barra e dos atalhos em `controller-logic.ts`. Confirmação para tudo o que põe todas as fichas e para desistir podendo passar. Folha "Mesa" do líder em `controller-menu.tsx`, ranking em `ranking-sheet.tsx`.
- **Sons** (`sounds.ts`, puro, com teste): 13 MP3 em `apps/web/public/poker/sons/`, gerados na ElevenLabs, só na TV e no tutorial. `use-game-sounds.ts` lê o `log` e toca em sequência o que chega junto. Trocou um arquivo, confira `volume` e `offset`.
- **Arte** (`art.ts`, com teste de que todo arquivo existe e é usado): folhas do usuário recortadas em `apps/web/public/poker/` (molduras, fichas, objetos, mesa, cenários, ícone do lobby e a coruja) e `apps/web/public/baralho/` (compartilhada com o Truco). `frame(id)` dá a moldura 9-slice de botões e painéis: não ponha `bg-`, `ring-` nem `rounded-` no mesmo elemento. `gold` e `turn` são claras e pedem texto escuro. A cor da ficha e o tamanho do pote seguem o big blind (`chipArt`, `potArt`).
- **Coruja** (`Mascot`, em `look.tsx`): `poseFor` escolhe a pose só com informação pública; nunca a ligue às cartas de alguém.

## Testes

Regras em `*.test.ts` ao lado; `apps/realtime/src/poker-room.test.ts` numa sala de verdade (cartas secretas, reconexão, queda da TV, entrada no meio).
