# Andarilhos

Contexto deste jogo (`games/andarilhos`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** viagem tranquila e competitiva por um Japão antigo e fictício, da vila de Asagiri ao santuário de Hoshimine, inspirada na mecânica de Tokaido. 2 a 5 jogadores, aceita bots (sozinho: mesa de 4), tem tutorial. Nomes, viajantes e visual são originais: **não use nomes nem arte do Tokaido**.

## Regras

- **Vez:** joga quem está mais atrás; numa parada dividida, quem chegou primeiro sai primeiro; na hospedaria (e na vila) é o contrário (`byTurn`, em `queries.ts`). Anda para qualquer casa livre à frente, até a próxima hospedaria. Continuou em último, joga de novo.
- **Vagas:** 1 por casa; as marcadas como `double` têm 2, só se a partida **começou** com 4 ou 5 jogadores.
- **Trechos:** 4, de 12 paradas cada, fechados por 3 hospedarias e pelo destino. Ninguém passa de uma hospedaria. Quem chega primeiro já escolhe o prato com o cardápio cheio, por isso sai por último. Decisão do usuário (2027-01-01): em Tokaido, a parada dividida também é invertida.
- **Paradas, viajantes, prêmios e valores:** em `config.ts`.
- **Lembrança:** entra na primeira coleção que ainda não tem a categoria dela e vale 1, 3, 5 ou 7, conforme quantas já estão ali.
- **Fim:** premiação uma a uma, depois a classificação. Desempate por prêmios (sem contar o santuário); ainda empatados, dividem a colocação.

Decididas na implementação (o pedido não dizia):

- O destino também serve refeição (4 refeições por viagem).
- Com 0 moedas não dá para parar no Mercado nem no Santuário (a Mercadora pode ir ao Mercado, porque ganha 1 ao chegar). Comprar e comer são opcionais; no Santuário a oferta mínima é 1.
- Pintura completa: a parada continua permitida, mas não dá nada; num encontro, vira 3 pontos (`ENCOUNTER_FALLBACK_POINTS`).
- Ranking de oferendas: dois em 1º ganham 10 cada, e o seguinte é o 3º (4 pontos). O 5º que ofereceu ganha 2.
- O cardápio é sorteado quando a primeira pessoa chega e prefere pratos que ainda não apareceram na viagem.
- **Sem relógio de turno.** O líder (VIP; se cair, a primeira pessoa conectada) aciona a jogada automática: na hora se a pessoa caiu, ou depois de `AUTO_PLAY_AFTER_MS` (30 s). Por isso o jogo **não** usa `ABSENT_GRACE_MS`. A jogada é a que um bot faria.
- Quem sai da sala de vez libera a casa e fica fora da premiação. Restou um: vai direto para a premiação.

## Código

- `config.ts`: **todos os números e o conteúdo** (caminho, lembranças, pratos, encontros, viajantes, prêmios, tempos). Balanceie aqui. Os pesos da estratégia dos bots ficam no topo de `bot.ts`.
- Regras: `queries.ts` (vez e casas), `rules.ts` (escolha, turnos, premiação, saída), `stops.ts` (chegada, comprar, oferecer, comer), `scoring.ts`, `auto-play.ts`, `input.ts`, `views.ts`, `server.ts` (um timer por `stepSeq`).
- Fases: `pick` -> `move` -> `walk` -> `decide` (mercado, santuário ou refeição) -> `show` -> ... -> `awards` -> `final`.
- Tudo é público, menos os 2 viajantes oferecidos a cada um. Na premiação, o resultado só sai do servidor depois do suspense.

## Telas

- **Arte** (`art.ts`, com teste de que todo arquivo existe e é usado): folhas do usuário recortadas em `apps/web/public/andarilhos/`; quase todo arquivo tem o nome do id que desenha, então **conteúdo novo em `config.ts` pede um desenho novo**. As telas usam os componentes de `look.tsx`. `frame(id)` dá a moldura 9-slice: não ponha `bg-`, `ring-` nem `rounded-` no mesmo elemento.
- **Peão:** 3 poses na mesma caixa (112x176). A roupa é cinza no desenho, e uma máscara (`peca/*-roupa.webp`) é pintada com a cor do jogador em `mix-blend-multiply`; as duas passadas alternam a cada casa.
- **Mapa:** um fundo por trecho (primavera a inverno); o lado esquerdo de cada um já vem esmaecido no arquivo e cobre o fim do anterior.
- **Sons gravados**, só na TV e no tutorial (`sounds.ts`, com teste; `use-game-sounds.ts`): 20 MP3 e um ambiente de campo em loop, gerados pelo usuário na ElevenLabs (prompts do Claude), em `apps/web/public/andarilhos/sons/`. Volumes medidos nos arquivos: trocou um, meça de novo. Vez, passos e paradas seguem a tela, não o servidor. O que acontece junto (encontro, pintura, habilidade) toca em sequência (`outcomeSounds`). `passo` e `ambiente` vieram quase mudos e são amplificados (4,5 e 5 vezes).
- **TV** (`host*.tsx`): arena de 100 x 51 `em` (`host-logic.ts`); a câmera segue quem joga, e `use-walk.ts` anda a peça casa por casa. O cartão da parada cobre o mapa.
- **Celular** (`controller*.tsx`, em pé): "Minha viagem" abre no retrato do alto. Toques nos primeiros 350 ms de uma tela nova são ignorados.

## Balanceamento

Medido em 4.000 partidas só de bots: cada viajante fica a até 1,2 ponto da média da mesa, e vence de 0,86 a 1,12 vez o esperado. Depende de como os bots jogam, então **refaça depois de jogar com gente**. Média de 53 turnos com 2 jogadores e 87 com 5.

## Falta

Ouvir na TV, jogar com gente, ver na TV e em celulares reais.
