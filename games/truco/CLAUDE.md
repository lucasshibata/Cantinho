# Truco

Contexto deste jogo (`games/truco`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** Truco Paulista e Truco Mineiro completos, a 12 tentos. A TV é a mesa; cada um vê as cartas no celular. 2x2 ou 3x3 (mínimo de 4 lugares, completados com bots), parceiros alternados. Aceita bots e tem tutorial. Sem apostas; textos com clima de boteco. **As duas variantes são obrigatórias** (pedido do usuário): toda mudança de regra vale para as duas e é testada nas duas.

## Regras

- **Mesa:** 4 ou 6 lugares (`minPlayers` 4 e `tableSizes`: com 1 a 3 pessoas a sala completa com bots até 4; com 5, até 6). Sem 1x1, decisão do usuário. O time é o índice do lugar % 2.
- **Baralho**, escolhido na preparação (`options.deck`, vale para as duas variantes): **cheio** (`full`, padrão), 40 cartas, força 4 5 6 7 Q J K A 2 3; **vazio** (`short`), só Q J K A 2 3 mais as manilhas fixas no Mineiro (27 cartas) ou 24 cartas no Paulista, onde depois do 3 a manilha é a Q. As manilhas ficam por cima. 3 cartas cada, melhor de 3 vazas.
- **Empates:** 1ª empatada, vence quem ganhar a 2ª; 2ª ou 3ª empatada, vence quem ganhou a 1ª; 1ª e 2ª empatadas, a 3ª decide; três empates, ninguém pontua. Iguais do mesmo time não são empate.
- **Encoberta** só da 2ª vaza em diante; perde para qualquer aberta. A identidade dela é esquecida ao jogar: não sai em view, evento nem estado da mesa.
- **Aumentos** só na própria vez, e o time do último aumento aceito não pede de novo. Responde só o adversário seguinte a quem pediu; aumentar na resposta aceita o anterior. Correr dá o valor de antes do pedido.

| | Paulista | Mineiro |
| --- | --- | --- |
| Manilhas | valor seguinte ao da vira; ouros < espadas < copas < paus | fixas: 7 ouros < A espadas < 7 copas < 4 paus; sem vira |
| Mão e aumentos | 1; 3, 6, 9, 12 | 2; 4, 6, 10, 12 |
| Mão especial (um time) | 11: joga valendo 3 ou corre e dá 1 | 10: joga valendo 4 ou corre e dá 2 |
| Os dois times lá | 11 a 11: cartas cegas até para o dono, leva a partida | 10 a 10: vale 4, cartas visíveis |

Na mão especial não há truco; decide o primeiro do time a partir do "mão", vendo as cartas dos parceiros.

**Decisões onde o pedido não dizia:**
- no empate, abre a próxima vaza o **último** que jogou a carta igual à maior; todas encobertas é empate, e abre quem já tinha aberto;
- relógio esgotado: na vez, joga aberta a carta mais fraca; respondendo ou decidindo, corre;
- quem cai volta com as mesmas cartas; se a mesa depende dele, depois de 20 s (ou do relógio) o cérebro dos bots joga; quem sai de vez é jogado pelo bot até o fim;
- a revanche acontece dentro do jogo (tela final de 20 s): o placar da sala só sai no fim, contando partidas vencidas e depois tentos da última (`roomScores`). A revanche sorteia o distribuidor de novo;
- TV fora do ar: tudo congela (`paused`), inclusive o prazo do ausente, e retoma de onde parou.

## Código

- `types.ts` (contrato), `constants.ts` (**todos os números**, `VARIANT_RULES`), `deck.ts`, `scoring.ts` (vaza, mão, placar), `rules.ts` (motor puro), `views.ts`, `bot.ts`, `server.ts` (relógios, pausa, ausentes).
- Fases: `setup` -> (`decision`) -> `playing` -> `trick_end` -> ... -> `hand_end` -> `final`. Um pedido de truco é `pending` dentro de `playing`. `turnSeq` muda a cada ação esperada.
- `slot` (0 a 2) identifica a carta na mão: é o que permite jogar às cegas no 11 a 11.
- **Sugestões dos parceiros nunca viram evento**: eventos vão para todos os celulares. Só saem na `PlayerView` do próprio time.
- `log` (8 últimos eventos) vai nas views; sons, balões e destaques da TV saem dele.
- `announceEnd(null)` cancela a contagem do placar geral na revanche e na pausa.
- Provocações: `TAUNTS`, com 5 s entre duas e 5 por minuto por pessoa.

## Telas

- **Cartas** (`card-view.tsx`): são a `PlayingCard` de `packages/ui/src/cards/` (a mesma do Poker), em duas cores, com moldura dourada na manilha.
- **TV** (`host*.tsx`): mesa em elipse, medidas em `em` pela altura da tela; variante sempre visível à esquerda; vira e manilha (ou as 4 fixas) à direita. Time A azul, Time B laranja, sempre com o nome.
- **Celular** (`controller*.tsx`, em pé obrigatório): cartas sempre abertas, as próprias e as dos parceiros na mão de 11/10 (decisão do usuário: não é preciso segurar para ver; só o 11 a 11 fica virado); arrastar para cima joga (ou tocar e "Jogar"). Gesto e vibração em `controller-logic.ts`.
- **Sons** (`sounds.ts`, `use-game-sounds.ts`, só na TV e no tutorial): 18 MP3 em `apps/web/public/truco/sons/`, da ElevenLabs: 9 efeitos e 9 falas da voz "Brian". `volume` e `offset` medidos nos arquivos. `LAND` e `RESULT` acompanham as animações `tr-fly` e `tr-rise`. O tutorial usa os mesmos sons e vozes.
- **Arte** (`art.ts`, com teste de que todo arquivo existe e é usado): folhas do usuário recortadas em `apps/web/public/truco/` (molduras, objetos, mesa, cenários, ícone do lobby e o galo) e `apps/web/public/baralho/` (compartilhada com o Poker). `frame(id)` e `teamFrame(team)` dão a moldura 9-slice: não ponha `bg-`, `ring-` nem `rounded-` no mesmo elemento. `yellow`, `orange` e `balloon` são claras e pedem texto escuro. Os tentos são feijões na cor do time.
- **Galo** (`Mascot`, em `look.tsx`): `poseFor` escolhe a pose só com informação pública.

## Testes

`deck`, `rules`, `server` (reconexão, ausência, pausa, vazamento de cartas), `bot`, `simulate` (partidas inteiras nas duas variantes e nos dois baralhos, com 4 e 6), `sounds`, `host-logic`, `controller-logic`. Conferido no Chrome com sala real: Paulista 2x2 (3 pessoas e um bot), Mineiro 1x1 (modo que não existe mais) até a revanche e Mineiro 3x3. **Falta jogar com gente, ouvir os sons na TV e ver em celulares reais** (toque e vibração).
