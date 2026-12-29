# Prompt: implementar o jogo "Magnatas"

Implemente no sistema existente um novo jogo de tabuleiro de compra, aluguel e negociação de propriedades, para 2 a 8 jogadores. O nome provisório é **Magnatas**.

**Contexto:** o sistema já tem arquitetura, salas, conexão e sincronização. Reutilize o que existe e siga os padrões dos jogos já implementados. Este documento define apenas as regras e o comportamento do jogo.

- **Host (computador ou TV):** tela pública, vista por todos. Não recebe ações de jogo.
- **Celular:** controle individual de cada jogador. Todas as decisões acontecem nele.

Use somente os nomes, textos e valores deste documento. Não use nomes, logotipos, personagens ou arte de jogos comerciais. Se uma situação não estiver prevista aqui, pergunte antes de inventar uma regra.

---

## 1. Objetivo e fim de jogo

Vence quem for o último jogador não falido.

Modos, escolhidos antes da partida:

- **Clássico:** termina quando restar um jogador.
- **Tempo limite (padrão, 60 min):** ao fim do tempo, a rodada atual é concluída, para que todos tenham o mesmo número de turnos. Vence o maior patrimônio. Se restar um só jogador antes disso, ele vence na hora.

**Patrimônio** = dinheiro + preço das propriedades (metade do preço se hipotecadas) + custo pago pelas construções.

Desempate: mais dinheiro; depois, mais propriedades; persistindo, vitória compartilhada.

## 2. Preparação

- Cada jogador escolhe um peão e uma cor únicos e recebe **$1.500**.
- Todos começam na casa 0 (Início).
- A ordem dos turnos é sorteada e exibida no host.
- Os dois baralhos são embaralhados.
- Todas as propriedades pertencem ao banco, que tem dinheiro ilimitado.
- Não há limite no estoque de casas e hotéis.

## 3. Tabuleiro (40 casas, sentido horário)

| Nº | Casa | Tipo / grupo | Preço |
|---|---|---|---|
| 0 | Início | Canto | - |
| 1 | Beco do Lampião | Marrom | 60 |
| 2 | Envelope | Carta | - |
| 3 | Ladeira do Sabão | Marrom | 80 |
| 4 | Imposto de Renda | Pague 200 | - |
| 5 | Terminal Norte | Terminal | 200 |
| 6 | Rua das Pipas | Ciano | 100 |
| 7 | Rua do Coreto | Ciano | 100 |
| 8 | Manchete | Carta | - |
| 9 | Travessa do Realejo | Ciano | 120 |
| 10 | Detenção / Visita | Canto | - |
| 11 | Praça do Chafariz | Rosa | 140 |
| 12 | Companhia de Energia | Serviço | 150 |
| 13 | Rua dos Alfaiates | Rosa | 140 |
| 14 | Largo do Relógio | Rosa | 160 |
| 15 | Terminal Leste | Terminal | 200 |
| 16 | Avenida das Mangueiras | Laranja | 180 |
| 17 | Envelope | Carta | - |
| 18 | Rua do Mercado Velho | Laranja | 180 |
| 19 | Avenida dos Ipês | Laranja | 200 |
| 20 | Praça Livre | Canto, sem efeito | - |
| 21 | Rua do Teatro | Vermelho | 220 |
| 22 | Rua dos Músicos | Vermelho | 220 |
| 23 | Manchete | Carta | - |
| 24 | Avenida do Cinema | Vermelho | 240 |
| 25 | Terminal Sul | Terminal | 200 |
| 26 | Alameda do Farol | Amarelo | 260 |
| 27 | Companhia de Água | Serviço | 150 |
| 28 | Alameda das Gaivotas | Amarelo | 260 |
| 29 | Orla do Sol | Amarelo | 280 |
| 30 | Vá para a Detenção | Canto | - |
| 31 | Jardim das Araucárias | Verde | 300 |
| 32 | Jardim do Lago | Verde | 300 |
| 33 | Envelope | Carta | - |
| 34 | Parque dos Vinhedos | Verde | 320 |
| 35 | Terminal Oeste | Terminal | 200 |
| 36 | Manchete | Carta | - |
| 37 | Mirante da Serra | Azul | 360 |
| 38 | Taxa de Luxo | Pague 100 | - |
| 39 | Torre do Horizonte | Azul | 400 |

### Aluguel dos terrenos (percentual do preço)

| Situação | Aluguel | Exemplo: preço 200 |
|---|---|---|
| Terreno sem construção | 10% | 20 |
| Grupo completo, terreno sem construção | 20% | 40 |
| 1 casa | 50% | 100 |
| 2 casas | 150% | 300 |
| 3 casas | 300% | 600 |
| 4 casas | 400% | 800 |
| Hotel | 500% | 1.000 |

### Custo por construção (cada casa, ou a troca de 4 casas por hotel)

- Marrom e Ciano: 50
- Rosa e Laranja: 100
- Vermelho e Amarelo: 150
- Verde e Azul: 200

### Terminais e serviços

- **Terminais:** 25, 50, 100 ou 200, conforme o dono tenha 1, 2, 3 ou 4 terminais.
- **Serviços:** 4 × a soma dos dados se o dono tiver um; 10 × se tiver os dois. Se o jogador chegou por carta, use a última rolagem dele.
- Terminais e serviços hipotecados contam para essas quantidades, mas não cobram aluguel.

## 4. Turno

1. **Início do turno:** se estiver na Detenção, aplique a seção 8. Caso contrário, o jogador pode administrar bens e negociar, e então rola 2 dados.
2. **Movimento:** o peão avança a soma dos dados. Ao passar ou parar no Início, recebe **$200**.
3. **Resolução da casa:** aplique o efeito (seção 5).
4. **Ações livres:** o jogador pode construir, vender construções, hipotecar, quitar hipotecas e negociar.
5. **Dupla:** se os dados forem iguais, volta ao passo 1 e rola de novo. Na **terceira dupla seguida** do mesmo turno, vai direto para a Detenção, sem mover pelo resultado.
6. **Fim:** o jogador toca em "Encerrar turno".

Ir para a Detenção encerra o turno imediatamente, mesmo após uma dupla.

## 5. Efeito das casas

- **Propriedade sem dono:** o jogador compra pelo preço ou recusa. Se recusar, começa um leilão. Pode levantar dinheiro com hipotecas e vendas antes de decidir.
- **Propriedade de outro jogador:** o aluguel é cobrado automaticamente. O dono recebe mesmo estando na Detenção.
- **Propriedade hipotecada ou do próprio jogador:** nada acontece.
- **Imposto ou taxa:** paga ao banco.
- **Envelope ou Manchete:** compra uma carta do baralho e aplica o efeito.
- **Vá para a Detenção:** move direto para a casa 10, preso, sem receber os $200.
- **Detenção por movimento normal:** apenas visita, sem efeito.
- **Praça Livre:** sem efeito.

## 6. Leilão

- Participam todos os jogadores não falidos, inclusive quem recusou a compra e quem está preso.
- O lance mínimo é $10. Os botões aumentam o lance atual em +10, +50 ou +100.
- Ninguém pode dar lance acima do dinheiro que tem em mãos, nem cobrir o próprio lance.
- O contador começa em 15 s. Cada lance válido faz o contador voltar a 6 s, se estiver abaixo disso.
- Lances simultâneos: vale o primeiro processado. O outro jogador vê o novo valor e pode tentar de novo.
- Quem vencer paga ao banco e recebe a propriedade. Sem lances, ela continua com o banco.

## 7. Construções, hipotecas e trocas

### Construir

- Somente no próprio turno, com o grupo de cor completo e nenhuma propriedade do grupo hipotecada.
- A construção é uniforme: a diferença entre terrenos do mesmo grupo nunca passa de 1 nível. Os níveis são 0 a 4 casas e hotel (nível 5).
- Máximo de um hotel por terreno. Terminais e serviços não recebem construções.

### Vender construções

- O banco paga metade do custo por nível. A venda também precisa ser uniforme.
- Permitido no próprio turno ou ao quitar uma dívida.

### Hipotecar

- O jogador recebe metade do preço da propriedade, que deixa de cobrar aluguel.
- Só é possível se não houver construções em nenhum terreno do grupo.
- Para quitar: valor da hipoteca + 10%, arredondado para cima.
- Os outros terrenos do grupo completo continuam com o aluguel de 20%.

### Trocas

- Só o jogador do turno inicia propostas, para um jogador por vez, com no máximo 3 propostas por turno.
- Podem incluir dinheiro, propriedades e cartas "Saída Livre", dos dois lados.
- O destinatário aceita, recusa ou faz uma contraproposta. Contrapropostas não contam para o limite de 3.
- Não é possível trocar um terreno se houver construções em qualquer terreno do grupo.
- Propriedades hipotecadas podem ser trocadas e continuam hipotecadas, sem taxa na transferência.
- Ao aceitar, valide de novo se os dois lados ainda têm tudo o que foi oferecido e transfira tudo de uma vez.
- Não há empréstimos, promessas futuras nem isenção de aluguel.

## 8. Detenção

No início do turno, o jogador preso escolhe uma opção:

- **Pagar $50** e rolar normalmente.
- **Usar uma carta "Saída Livre"** e rolar normalmente.
- **Tentar uma dupla:** se conseguir, sai e avança a soma, mas **não** ganha nova rolagem. Se falhar, permanece preso; ainda pode fazer as ações livres e encerra o turno.

Na terceira tentativa sem sucesso, paga $50 obrigatoriamente e avança a soma dessa rolagem. Se não tiver o dinheiro, resolve a dívida primeiro (seção 10).

O jogador preso continua podendo receber aluguel, construir, negociar e participar de leilões.

## 9. Cartas

Cada baralho tem 12 cartas. Depois de usada, a carta vai para o fim do baralho. "Saída Livre" fica com o jogador até ser usada ou trocada. Se a carta mover o peão, resolva também a casa de destino. Avançar passando pelo Início rende $200; recuar não rende.

### Manchete

1. "Feriado na cidade": avance até o Início e receba $200.
2. "Estreia concorrida": avance até a Avenida do Cinema.
3. "Vista premiada": avance até a Torre do Horizonte.
4. "Baldeação": avance até o próximo terminal. Se tiver dono, pague o dobro do aluguel.
5. "Rua interditada": recue 3 casas.
6. "Flagrado pelo fiscal": vá para a Detenção, sem receber $200.
7. "Saída Livre": guarde esta carta para sair da Detenção.
8. "Reforma obrigatória": pague $40 por casa e $100 por hotel que possuir.
9. "Startup vendida": receba $150.
10. "Multa de trânsito": pague $20.
11. "Patrocinador do festival": pague $25 a cada jogador.
12. "Ações em alta": receba $60.

### Envelope

1. "Herança inesperada": receba $100.
2. "Erro do banco a seu favor": receba $200.
3. "Conta do dentista": pague $50.
4. "Mensalidade escolar": pague $100.
5. "É seu aniversário": receba $10 de cada jogador.
6. "Restituição de imposto": receba $30.
7. "Segundo lugar no concurso de bolos": receba $10.
8. "Saída Livre": guarde esta carta para sair da Detenção.
9. "Intimação": vá para a Detenção, sem receber $200.
10. "Conserto do telhado": pague $40.
11. "Venda de garagem": receba $50.
12. "De volta ao começo": avance até o Início e receba $200.

Nas cartas 1 (Manchete) e 12 (Envelope), o total recebido é $200, sem somar o bônus de passagem.

## 10. Dívidas e falência

O saldo nunca fica negativo. Se faltar dinheiro para um pagamento obrigatório, o jogo pausa o fluxo e o devedor entra em **Quitar dívida**, mesmo fora do seu turno:

- Pode vender construções e hipotecar propriedades. Se for o jogador do turno, também pode negociar.
- Mostre no celular quanto falta e o máximo que pode ser levantado com vendas e hipotecas.
- Quando houver dinheiro suficiente, o pagamento é feito e o jogo continua.
- Tempo: 90 s. Se esgotar, o sistema liquida só o necessário: primeiro hipoteca propriedades livres, da mais barata para a mais cara; depois vende construções, da mais barata para a mais cara, respeitando a uniformidade; por fim, hipoteca os terrenos que ficaram livres.
- Se nem a liquidação total cobrir a dívida, o jogador vai à falência.

**Falência com outro jogador:** as construções são vendidas ao banco por metade do custo. O credor recebe todo o dinheiro, as propriedades (hipotecas mantidas) e as cartas "Saída Livre".

**Falência com o banco:** o dinheiro e as construções voltam ao banco, as cartas "Saída Livre" voltam aos baralhos, e as propriedades são leiloadas uma a uma, sem hipoteca.

**Falência com vários credores (carta "Patrocinador"):** o dinheiro, já com a venda das construções, é dividido igualmente entre os credores, arredondado para baixo. O resto segue a regra de falência com o banco.

Na carta "É seu aniversário", cada pagador é tratado separadamente, na ordem dos turnos.

O jogador falido sai da ordem de turnos e continua como espectador. Se era o turno dele, passa ao próximo.

## 11. O que cada tela mostra

### Host (TV)

- Tabuleiro completo, com peões, cor do dono, construções e hipotecas.
- Placar com dinheiro, quantidade de propriedades e situação de cada jogador (preso, desconectado, falido).
- Jogador do turno em destaque e uma frase dizendo o que o jogo está esperando (ex.: "Ana está decidindo se compra Orla do Sol").
- Animação dos dados, do movimento, das cartas e das transferências de dinheiro.
- Leilão em tela cheia: propriedade, lance atual, líder e contador.
- Aviso de negociação em andamento, sem os termos. Depois de aceita, mostra o resultado.
- Histórico curto dos últimos eventos e tempo restante da partida.
- Tela final com classificação e patrimônio detalhado.

Os textos devem ser legíveis a cerca de 3 metros.

### Celular

- **Sempre visível:** dinheiro, posição atual, de quem é o turno e acesso a "Minhas propriedades".
- **No seu turno:** só as ações válidas no momento, com a principal em destaque (Rolar, Comprar, Encerrar turno). Ao chegar a vez, vibrar, se houver suporte.
- **Fora do turno:** consultar qualquer propriedade ou jogador, responder a trocas e dar lances em leilões.
- **Propriedades:** agrupadas por cor, com aluguel atual e botões de construir, vender, hipotecar e quitar. Se um botão estiver bloqueado, explique o motivo.
- **Confirmação extra:** aceitar troca, hipotecar e vender construção.

O resultado dos dados e das cartas aparece primeiro no host. O celular libera a próxima ação quando a animação termina.

## 12. Tempo e desconexão

| Situação | Tempo | Ação automática |
|---|---|---|
| Rolar os dados | 45 s | Rola |
| Escolha na Detenção | 45 s | Tenta a dupla |
| Comprar ou recusar | 45 s | Recusa e inicia o leilão |
| Responder a uma troca | 45 s | Recusa |
| Ações livres | 60 s | Encerra o turno (ou rola de novo, se tirou dupla) |

- O contador do turno pausa durante leilões, respostas a trocas e quitação de dívidas de outro jogador.
- Jogador desconectado mantém bens e lugar. Suas decisões seguem a tabela, com tempo reduzido a 10 s. Ele não dá lances em leilões.
- Ao reconectar, volta ao estado exato da partida, incluindo decisões pendentes.
- Um jogador pode desistir, com confirmação. Aplica-se a falência com o banco.

## 13. Opções da partida

Definidas no lobby e exibidas a todos:

| Opção | Padrão | Alternativas |
|---|---|---|
| Modo | Tempo limite, 60 min | 30 ou 90 min; Clássico |
| Dinheiro inicial | 1.500 | 1.000; 2.000 |
| Leilão ao recusar compra | Ligado | Desligado: a propriedade fica com o banco |
| Prêmio na Praça Livre | Desligado | Ligado: impostos, taxas e multas de cartas pagos ao banco acumulam para quem parar lá |
| Limites de tempo | Normal | Desligado, exceto em leilões e para desconectados |

## 14. Critérios de aceitação

Cubra com testes, no mínimo:

1. Passar pelo Início rende $200 uma única vez; ir para a Detenção não rende.
2. A terceira dupla seguida leva à Detenção sem mover o peão pelo resultado.
3. Sair da Detenção com dupla não dá nova rolagem.
4. O aluguel está correto em todos os níveis, com grupo completo e com propriedade hipotecada.
5. Construção e venda não uniformes são recusadas.
6. Hipotecar ou trocar terreno de grupo com construções é recusado.
7. Dois lances simultâneos no leilão resultam em um só líder, e ninguém ultrapassa o próprio saldo.
8. Troca cujos bens mudaram antes do aceite é cancelada sem transferência parcial.
9. Dívida quitável não causa falência; dívida impossível causa, com destino correto dos bens.
10. Ações fora de hora, repetidas ou de outro jogador são ignoradas sem alterar a partida.
11. Reconectar no meio de um turno, leilão, troca ou dívida restaura a tela correta.
12. No tempo limite, a rodada termina antes do cálculo do vencedor.

## Ordem sugerida

1. Tabuleiro, turnos, movimento, compra e aluguel.
2. Detenção, cartas e impostos.
3. Construções, hipotecas, dívidas e falência.
4. Leilões e trocas.
5. Tempo, desconexão, opções e fim de jogo.
6. Animações e acabamento.

Antes de começar, veja como os jogos existentes estão implementados e apresente um plano curto, com as dúvidas que tiver sobre as regras.
