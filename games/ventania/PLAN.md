# Ventania: plano

Estratégia e negociação para 3 a 6. TV = mapa e informações públicas; celular (em pé) = mão, trocas,
plano e votos. Usa a sala, o QR code, a reconexão e os bots que a plataforma já tem.

O contrato é `types.ts`, `constants.ts`, `map.ts`, `cards.ts`, `bundle.ts`, `texts.ts`, `look.tsx` e
`board-map.tsx`. **Só o coordenador muda esses arquivos** (exceção: o agente A pode propor números).
Precisou mudar algo? Não mude: contorne e diga no relatório.

## Adaptações do pedido à plataforma

- Colyseus e sala existentes no lugar de Socket.IO. Cronômetros com `room.schedule`, sorteios com
  `room.random` (nos testes, `createTestRoom(..., { seed })` reproduz a partida).
- `room.emit` é transmitido para **todos** os aparelhos: nada secreto em eventos. Recusas e avisos
  pessoais vão em `mine.notice`.
- Todo input leva `reqId`; repetido é ignorado (`seenRequests`).

## Fluxo

`intro` -> `placement` (fila em cobra) -> [ `wind` -> `fair` -> `planning` -> `resolution` ->
`round_end` -> (`storm_vote` -> `storm_result`)? ] x rodadas -> `final` -> placar da sala.

## Decisões (regras ambíguas: a opção mais simples)

1. Oficinas iniciais também valem 1 Prestígio: todos começam com 2.
2. Rede = ilhotas com oficina do jogador + pontas das pontes dele. O Bazar conta como ponta e dá para
   seguir por ele. Oficina de outro não bloqueia passagem.
3. Prestígio do Bazar: ao ter uma ponte que chega nele (inclusive na preparação).
4. Vento: com menos de 4 cartas, as 16 voltam a ser embaralhadas antes de revelar. A segunda carta
   igual à primeira volta ao baralho (que é embaralhado) e outra é comprada.
5. Setor em tempestade não produz, nem com Cata-vento. Quem ficou sem nada (por qualquer motivo)
   escolhe 1 recurso; se o tempo acabar, recebe o que tem em menor quantidade.
6. Banco sem limite de recursos. Sem limite de mão.
7. Ofertas: os dois lados precisam ter algo, e nenhum recurso aparece nos dois lados. Quem cria
   precisa ter o que oferece. Oferta cujo autor deixou de ter os recursos é cancelada. Máximo de 3
   abertas por jogador. Oferta dirigida só aparece para os dois. A primeira aceitação válida leva.
   Contraproposta: a original dirigida some; a pública só some para quem contrapropôs.
8. A TV mostra que A e B trocaram, sem o conteúdo.
9. Planejamento: a 2ª ação pode depender da 1ª (ponte e depois oficina na ponta). Ela é validada
   sobre o mapa com a 1ª aplicada. Nada é pago antes de resolver: "reservado" é a soma dos custos, então
   o reembolso é não cobrar. A mesma encomenda não entra duas vezes no plano.
10. Total de recursos público inclui o reservado (senão entregaria o plano).
11. Resolução: todas as 1ªs ações na ordem de iniciativa, depois as 2ªs. Cada uma é revalidada na hora.
12. Encomenda entregue fica marcada até o fim da rodada e só então é reposta.
13. Inventos: comprados na resolução, então só jogados na próxima Feira. Usados vão para o descarte,
    reembaralhado quando o monte acaba. Os efeitos valem até o fim da rodada.
14. Tempestade: a vitória é conferida antes da votação. Sem nenhum voto, sorteio entre os 8 setores.
    A TV mostra só o setor.
15. "Pronto" de todos os conectados encerra a fase. Desconectado não conta (desde que haja ao menos um
    humano conectado) e nunca é jogado pelo bot: o tempo passa. Na preparação, o servidor
    posiciona por ele. Sem nenhum humano conectado, os cronômetros param e voltam de onde estavam.
16. Quem sai de vez: construções ficam no mapa (ocupam lugar e não produzem), as ofertas somem, a vez é
    pulada e não pode vencer. Com menos de 2 lugares ativos, ou sem humanos, a partida acaba.
17. Final: Prestígio, encomendas entregues, recursos; empate total divide a vitória.

18. Balanceamento: vento 3 (forte) e 2 (brisa) por oficina, no lugar de 2 e 1 do pedido. Com 2 e 1, só
    0,4% das partidas simuladas chegavam a 12 de Prestígio; com 3 e 2, 57% (~11,6 rodadas, ~32 min).
19. Recusar uma oferta dirigida a encerra, e o autor é avisado em particular. Na resolução, falta de
    recurso aparece só como "Não deu para pagar".

## Divisão

| Agente     | Arquivos                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A, motor   | `network.ts`, `rules.ts`, `trade.ts`, `planning.ts`, `views.ts`, `server.ts`, `bot.ts`, testes, `simulate.test.ts`, teste de sala em `apps/realtime/src/ventania-room.test.ts` |
| B, TV      | `host.tsx`, `host-*.ts(x)`, `use-countdown.ts`, `rules-sheet.tsx`                                                                                                              |
| C, celular | `controller.tsx`, `controller-*.ts(x)`, `use-request-id.ts`                                                                                                                    |

O coordenador registrou o jogo (realtime, web, Dockerfile, README), valida tudo e escreve o `CLAUDE.md`.
