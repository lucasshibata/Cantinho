# Noite de Trívia: plano

Quiz ao vivo montado a partir de um `.txt`. TV = host; celular = 4 botões. O contrato é `types.ts` e
`constants.ts` (só o coordenador muda; precisou mudar, diga no relatório).

## Decisões

- O quiz é carregado **dentro do jogo** (fase `setup`, na TV): o lobby não tem opções por jogo.
- O servidor faz o parse. A TV só manda o texto, e recebe prévia sem respostas ou a lista de erros.
- Limite de 12 jogadores (o da sala), mínimo 1, sem bots. Apelido segue a regra da sala (1 a 16).
- Só a TV controla. `advance` vale em `round_intro`, `reveal`, `leaderboard` e `round_ranking`;
  `skip` em `reading` e `answering`; `pause`/`resume` nas mesmas duas; `finish` em qualquer fase
  entre `setup` e `final`; `replay`, `new_quiz` e `close` só no `final`. O resto é ignorado.
- O pódio não tem temporizador (sem `announceEnd`): `close` chama `room.endGame`.
- Placar da sala por colocação (`PLACE_POINTS`, 0 para quem não acertou nenhuma), somado entre os
  "Jogar de novo" da mesma sessão. A soma entra ao chegar ao `final`.
- Quem entra no meio começa com 0 e joga a partir da próxima pergunta (opção nova no `game-sdk`).

## Fluxo

`setup` -> `round_intro` -> `reading` (READING_MS) -> `answering` (tempo da pergunta) -> `reveal` ->
`leaderboard` (há mais perguntas na rodada) | `round_ranking` (fim de rodada, há mais rodadas) |
`final` (acabou) -> `close`.

- `reading`: só a pergunta. As opções não vão para ninguém antes de `answering`.
- `answering` acaba no tempo ou quando todos os conectados que podem jogar responderam (e há ao
  menos um). Sem ninguém conectado, espera o tempo.
- `skip` descarta respostas e vai direto para a próxima pergunta, `round_ranking` ou `final`.
- Pausa congela o tempo; o tempo pausado não conta na resposta. TV caiu em `reading`/`answering`:
  pausa com `host_away` e só volta com `resume`.

## Pontos

`Math.round(points * (1 - (t / T) / 2))`, `t` medido no servidor e limitado a [0, T]. Errou: 0.
Ordem: pontos, acertos, menor tempo total nas certas; empate total divide a posição.

## Embaralhar

No começo de cada partida (inclusive "Jogar de novo"), com `room.random()`: perguntas dentro da
rodada, opções dentro da pergunta (com `correct` remapeado). Letra, cor e forma são da **posição**.

## Divisão

| Agente | Arquivos |
| --- | --- |
| A, arquivo | `parser.ts`, `parser.test.ts`, `template.ts`, `host-setup.tsx`, `README.md` do jogo |
| B, servidor | `rules.ts`, `views.ts`, `server.ts`, testes; `game-sdk` e `apps/realtime` |
| C, telas | `host.tsx`, `host-*.tsx` (menos `host-setup.tsx`), `controller*.tsx`, `look.tsx`, `use-countdown.ts` |
