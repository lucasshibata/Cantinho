# Rota Estelar

Contexto deste jogo (`games/rota-estelar`). O funcionamento geral (salas, bots, contrato, convenções) está no `CLAUDE.md` da raiz. Mudou algo aqui? Atualize este arquivo e registre em `HISTORICO.md`.

**Resumo:** tabuleiro com a estrutura do ludo e tema espacial. 2 a 4 jogadores, 4 naves cada; vence quem levar todas ao Portal. Aceita bots (sozinho: mesa de 4), tem tutorial. Nome provisório. Arte, textos e sons originais: não copie outros aplicativos de ludo nem franquias de ficção científica.

## Regras

- **Tabuleiro** (`board.ts`): cruz de 15 x 15, órbita de 52 casas no sentido horário. Posições: 0 cima esquerda, 1 cima direita, 2 baixo direita, 3 baixo esquerda; lançamento nas casas 0, 13, 26 e 39. Com 2 jogadores, posições 0 e 2. Casas seguras: 0, 8, 13, 21, 26, 34, 39, 47.
- **Progresso** de cada nave: -1 no planeta, 0 a 50 na órbita, 51 a 55 no túnel de luz, 56 no Portal.
- **Turno:** lança o dado; havendo movimento, é obrigatório. Só o 6 tira nave do planeta. No Portal só entra com o número exato. Naves da mesma cor podem dividir a casa.
- **Ajuda silenciosa** (`DRY_ROLLS`): sem nenhuma nave em jogo (só no planeta ou no Portal), depois de 4 lançamentos seguidos sem 6 o próximo é sempre 6. Vale para todos, bots inclusive, e nada na tela conta. A conta (`Seat.dry`) zera com um 6 ou com uma nave em jogo. Pedido do usuário, que passou de 10 lançamentos sem sair do planeta.
- **Captura:** parar em casa comum manda todas as adversárias dali ao planeta. Nunca em casa segura, no túnel ou no Portal; passar por cima não captura.
- **Lança de novo:** tirou 6 (mesmo sem movimento), capturou ou chegou ao Portal; no máximo 1 por jogada. O terceiro 6 seguido do turno é anulado e passa a vez. Quem leva a última nave não lança de novo.
- **Fim:** no primeiro que terminar; os outros ficam por naves no Portal, depois pela soma do progresso, e o empate divide a posição.
- **Tempo:** 20 s para lançar e 20 s para escolher. Acabou: o jogo lança ou move a nave válida mais avançada. 3 turnos seguidos com algo feito pelo relógio, ou sair da sala, removem o jogador e as naves dele. Quem cai só depende do relógio (não usa `ABSENT_GRACE_MS`). Restou um jogando: acaba.
- **Opcionais (desligadas; o VIP marca antes de começar):** `quick` (2 naves, uma já na plataforma), `field` (2 ou mais naves da mesma cor em casa comum bloqueiam passagem e parada dos outros) e `fullRanking` (segue até restar um).

**Decisões do usuário** onde o documento não dizia (2026-12-28):
- aceita bots, com mesa de 4 para quem joga sozinho; sem nenhum humano na partida (todos saíram ou foram removidos), ela acaba;
- se todas as opções dão no mesmo (todas no planeta, ou na mesma casa), uma nave se move sozinha;
- na classificação completa, quem já terminou mantém a colocação mesmo saindo;
- removido fica sem colocação e sem pontos da sala.

## Código

- `rules.ts` (motor puro: `applyInput`, `advance`, `removePlayer`, `moveOptions`), `standings.ts` (colocação e pontos), `views.ts`, `bot.ts`, `server.ts` (um relógio só), `constants.ts` (**todos os números ajustáveis**).
- Fases: `setup` -> `roll` -> `reveal` (o dado pousa) -> `choose` (só se houver escolha) -> `show` (a nave anda, ou o motivo de nada andar) -> `roll` de novo ou do próximo ... -> `final` -> placar da sala. `stepSeq` muda a cada fase e identifica o relógio e o plano dos bots; `advance` é o que acontece quando o tempo da fase acaba.
- O servidor move a nave na hora e fica em `show` o tempo da animação (`STEP_MS` por casa, `RETURN_MS` se houve captura, `SHOW_MS` para ler).
- `moveOptions` junta naves equivalentes numa opção só; o input `move` aceita qualquer uma delas.
- Tudo é público neste jogo: a view do celular é a da TV mais o que a pessoa pode fazer.
- Bots: pontuam cada jogada (captura, Portal, túnel, casa segura, perigo até 6 casas atrás) com um pouco de ruído (`BOT_NOISE`).

## Telas

- **Naves em código** (`ship.tsx`, mapas de caracteres espelhados): Foguete, Disco, Caça e Cápsula, um modelo por cor. **O usuário quer manter as naves assim**: não peça arte delas ao gerar assets.
- **Resto da arte** (pixel art gerada pelo usuário em 3 folhas, com prompts do Claude; 46 recortes e o cenário, `.webp` em `apps/web/public/rota-estelar/`, caminhos em `art.ts`; `art.test.ts` confere se cada arquivo existe e se nenhum sobra): planetas, plataformas, túneis, casa, estação, Portal, faces do dado, efeitos, medalhas, molduras e a **lontra astronauta** em 10 poses na mesma caixa (204x186). Os pontos do dado foram desenhados por cima da face em branco. Em código ficam as setas, os círculos das naves nos planetas e os números. O ícone do lobby também saiu do código, com as naves.
- `board-art.tsx` monta o tabuleiro em SVG; embaixo de cada casa há um quadrado chapado (cores de `theme.ts`), para ler o tabuleiro antes de a imagem chegar. Amarelo é só para destaque e vez, nunca cor de jogador.
- **Lontra** (`poseFor`): reage ao resultado depois que a nave pousa (susto na captura, tonta no terceiro 6, dorme se quem está na vez caiu); na TV fica à direita, no celular aparece com o aviso. **Efeitos** (`burstFor`): fumaça no lançamento, explosão na captura, clarão no Portal. O escudo marca o campo de força.
- `Board` (`board-view.tsx`) é o mesmo na TV, no celular e no tutorial; ocupa a largura do pai e mede tudo em `cqw`. Cores diferentes na mesma casa se dividem; naves iguais viram uma com a quantidade. Escolhas numeradas na nave e no destino (vermelho = captura).
- `use-flight.ts` anda a nave casa por casa e segura capturadas, textos e sons até ela pousar. Quem abre a tela no meio vê o tabuleiro parado.
- Dado 3D (`dice.tsx`): na TV pousa no painel da esquerda; no celular, na barra da vez.
- Celular em pé (obrigatório): barra da vez, tabuleiro e, embaixo, "Lançar o dado", os botões numerados ou o aviso. Também dá para tocar na nave ou no destino.
- **Sons gravados**, só na TV e no tutorial (`sounds.ts`, `use-game-sounds.ts`): 14 MP3 da ElevenLabs em `apps/web/public/rota-estelar/sons/` (3 gerados pelo MCP e 11 pelo usuário, com prompts do Claude). Volumes medidos nos arquivos: trocou um, meça de novo. O resultado soa quando a nave pousa (`outcomeSounds`), menos o foguete, que soa ao sair do planeta; casa comum só tem o som do passo. "Lança de novo!" espera o som do pouso. A chegada (`finished`) só toca na classificação completa, se a partida continua; no fim toca a vitória.

## Testes

`rules.test.ts` (coordenadas e os 9 cenários do documento) e `server.test.ts` (relógio, saídas e 64 partidas só com bots, com e sem as opcionais), `art.test.ts` e `sounds.test.ts` (arquivos e qual som toca em cada jogada). Telas conferidas no Chrome. **Falta jogar com gente, ouvir na TV e ver em celulares reais.**
