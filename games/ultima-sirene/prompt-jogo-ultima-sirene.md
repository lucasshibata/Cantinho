# Prompt: implementar o jogo "Última Sirene"

Implemente no sistema existente um novo jogo de tabuleiro **cooperativo** de sobrevivência zumbi, para 2 a 6 jogadores, com partidas de cerca de 45 a 60 minutos. O nome é provisório.

**Contexto:** o sistema já tem arquitetura, salas, conexão e sincronização. Reutilize o que existe e siga os padrões dos jogos já implementados. Este documento define apenas as regras e o comportamento do jogo.

- **Host (computador ou TV):** tela pública com o mapa. Não recebe ações de jogo.
- **Celular:** controle individual. Todas as decisões acontecem nele.

Use somente os nomes, textos e valores deste documento. Não use nomes, personagens, cartas, mapas, ícones ou arte de jogos comerciais. Se uma situação não estiver prevista aqui, pergunte antes de inventar uma regra.

---

## 1. Premissa e objetivo

A cidade de Porto Cinza foi tomada por mortos-vivos. Os jogadores são sobreviventes abrigados em uma escola e precisam cumprir uma missão antes do prazo final. O sistema controla os zumbis.

Todos vencem ou perdem juntos.

- **Vitória:** cumprir a missão escolhida (seção 11).
- **Derrota:** todos os sobreviventes estarem caídos ou mortos ao mesmo tempo, ou a última rodada terminar sem a missão cumprida. O limite normal é de 12 rodadas.

## 2. Mapa

O mapa tem 15 locais em uma grade de 5 colunas por 3 linhas. Locais vizinhos na horizontal e na vertical são conectados. Não há diagonais.

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **A** | Farmácia (prédio) | Rua do Porto | Delegacia (prédio) | Rua da Estação | Estação de Rádio (prédio) |
| **B** | Avenida Oeste | Rua do Coreto | Praça Central | Rua dos Correios | Avenida Leste |
| **C** | Mercado (prédio) | Rua das Oficinas | Escola (prédio, início) | Rua da Serra | Posto de Combustível (prédio) |

- Os demais locais são ruas. Ruas vizinhas têm passagem livre.
- Cada conexão entre prédio e rua tem uma **porta**. São 14 portas, todas fechadas no início.
- **Entradas da horda:** A2, C4, B1 e B5.
- Não há limite de personagens ou zumbis por local.

### Portas

| Estado | Resistência | Passagem de pessoas e tiros |
|---|---|---|
| Aberta | - | Livre |
| Fechada | 3 | Bloqueada |
| Reforçada | 6 | Bloqueada |
| Destruída | - | Livre para sempre; não pode ser fechada |

Zumbis reduzem a resistência das portas. O dano permanece. Ao chegar a 0, a porta é destruída. Reforçar uma porta fechada define sua resistência em 6. Fechar uma porta aberta mantém a resistência que ela tinha.

### Distância

Para sobreviventes e tiros, a distância é o menor número de passos por passagens livres. O próprio local tem distância 0.

## 3. Preparação

1. O grupo escolhe missão e dificuldade.
2. Cada jogador escolhe um sobrevivente diferente. Todos começam na Escola (C3), com 6 de vida, 1 Cano de Ferro e o item inicial do personagem.
3. Embaralhe o estoque de cada prédio (seção 7) e o baralho de eventos.
4. Coloque 1 Errante **adormecido** na Farmácia, na Delegacia, na Estação de Rádio, no Mercado e no Posto. Ele não age até que uma porta do prédio seja aberta ou destruída, ou até sofrer dano.
5. Sorteie e mostre as entradas dos grupos que chegarão na rodada 1.

## 4. Sobreviventes

| Nome | Profissão | Habilidade | Item inicial |
|---|---|---|---|
| Íris | Paramédica | Seus itens de cura recuperam +1, e reanimar custa 1 de energia a menos | Bandagem |
| Tonho | Mecânico | Cada item Tábuas usado por ele serve para 2 reforços | Tábuas |
| Dara | Entregadora | Seu primeiro Mover de cada rodada não custa energia (o custo extra de fuga continua valendo) | Energético |
| Ramiro | Segurança | Rola +1 dado em ataques corpo a corpo | Taco |
| Lúcia | Bibliotecária | Vasculhar não faz barulho | Lanterna |
| Caíque | Radioamador | Uma vez por rodada, sem gastar energia, põe 3 de barulho em um local a até 3 passos no mapa, ignorando portas | Despertador |

O inventário tem 5 espaços. Cada item ocupa 1.

## 5. Rodada

1. **Evento:** a partir da rodada 2, revele uma carta (seção 10).
2. **Sobreviventes:** todos agem ao mesmo tempo, com 4 de energia cada.
3. **Horda:** os zumbis agem (seção 9).
4. **Chegada:** novos zumbis entram (seção 9).
5. **Fim:** verifique caídos, vitória e derrota; zere o barulho; descarte a energia não usada; sorteie e mostre as entradas da próxima rodada.

### Fase simultânea

- Não há ordem de turno. Cada jogador age quando quiser, e o sistema processa **uma ação por vez**, na ordem de recebimento.
- Toda ação é validada no momento em que é processada. Se deixou de ser possível (ex.: o zumbi alvo já foi eliminado), ela é cancelada sem custo, com aviso.
- Ao terminar, o jogador toca em **Pronto**. Pode voltar atrás enquanto alguém ainda estiver agindo.
- A fase termina quando todos os sobreviventes de pé estiverem prontos ou após 120 s.

## 6. Ações

| Ação | Energia | Barulho | Regra |
|---|---|---|---|
| Mover | 1 | 0 | Vai para um local vizinho com passagem livre. Se houver zumbi ativo no local de saída, custa +1 (fuga) |
| Abrir porta | 1 | 1 | Porta fechada ou reforçada do local atual. O reforço é perdido, e a resistência cai para no máximo 3 |
| Fechar porta | 1 | 0 | Só se não houver zumbi em nenhum dos dois lados |
| Reforçar porta | 1 | 1 | Porta fechada do local atual. Gasta Tábuas |
| Vasculhar | 1 | 1 | Uma vez por rodada, em prédio sem zumbis e com estoque. Recebe 1 item |
| Atacar | 1 | Da arma | Seção 8 |
| Usar item | 1 | Do item | Aplica o efeito do item |
| Dar item | 1 | 0 | A um sobrevivente de pé no mesmo local, que precisa aceitar e ter espaço. Se recusar, a energia volta |
| Pegar item do chão | 1 | 0 | Pega 1 item do local |
| Reanimar | 2 | 0 | Sobrevivente caído no mesmo local. Volta com 2 de vida |
| Chamar atenção | 1 | 3 | Faz barulho no próprio local |
| Ação de missão | 1 | Da missão | Seção 11 |

Largar um item no chão é grátis. Com o inventário cheio, quem recebe um item escolhe qual fica no chão.

### Barulho

- Cada local acumula o barulho feito nele durante a rodada.
- O sistema também registra quanto barulho cada sobrevivente fez, para definir quem é atacado primeiro.
- O ataque à distância faz barulho no local do atirador. O Despertador e a habilidade de Caíque fazem barulho no local escolhido e não contam como barulho do sobrevivente.

## 7. Itens

### Armas

| Arma | Alcance | Dados | Acerta com | Dano por acerto | Barulho | Cargas |
|---|---|---|---|---|---|---|
| Cano de Ferro | 0 | 2 | 4+ | 1 | 1 | - |
| Faca | 0 | 2 | 4+ | 1 | 0 | - |
| Pé de Cabra | 0 | 2 | 4+ | 1 | 1 | - |
| Taco | 0 | 3 | 4+ | 1 | 1 | - |
| Machado | 0 | 2 | 4+ | 2 | 1 | - |
| Motosserra | 0 | 5 | 4+ | 2 | 4 | 4 |
| Pistola | 0 a 1 | 2 | 4+ | 1 | 2 | 6 |
| Espingarda | 0 a 1 | 4 | 4+ | 1 | 3 | 4 |
| Besta | 0 a 2 | 1 | 3+ | 2 | 0 | 5 |
| Rifle | 1 a 2 | 2 | 3+ | 2 | 3 | 5 |

- Armas com cargas são encontradas cheias. Cada ataque gasta 1 carga.
- Armas de alcance 0 são corpo a corpo. As outras são de disparo.
- Com o Pé de Cabra no inventário, abrir portas não faz barulho.

### Outros itens

| Item | Efeito |
|---|---|
| Bandagem | Recupera 2 de vida do usuário ou de alguém de pé no mesmo local. É gasta |
| Kit Médico | Recupera 4 de vida. É gasto |
| Energético | Usar não custa energia. Dá +2 de energia nesta rodada. É gasto |
| Munição | Recarrega totalmente uma arma de disparo. É gasta |
| Combustível | Recarrega totalmente a Motosserra. É gasto |
| Tábuas | Permite 1 reforço de porta. É gasto |
| Coquetel Molotov | Alvo a até 1 de distância: causa 3 de dano a todos os zumbis e sobreviventes de pé no local. Barulho 3 no local atingido. É gasto |
| Despertador | Põe 4 de barulho no próprio local ou em um a 1 de distância. É gasto |
| Colete | Passivo. Absorve os primeiros 3 pontos de dano e é destruído |
| Lanterna | Passiva. Ao vasculhar, veja 2 itens, escolha 1 e devolva o outro ao fim do estoque |

A vida nunca passa do máximo.

### Estoque de cada prédio

| Prédio | Itens |
|---|---|
| Farmácia | 3 Bandagens, 2 Kits Médicos, 1 Energético, 1 Faca |
| Delegacia | 2 Pistolas, 1 Espingarda, 1 Rifle, 2 Munições, 1 Colete |
| Estação de Rádio | 1 Lanterna, 2 Despertadores, 1 Bandagem, 1 Munição, 1 Pé de Cabra, 1 Colete |
| Mercado | 1 Faca, 1 Taco, 1 Besta, 2 Energéticos, 1 Bandagem, 1 Coquetel Molotov |
| Escola | 1 Taco, 1 Bandagem, 1 Lanterna, 1 Despertador, 2 Tábuas, 1 Munição |
| Posto | 2 Combustíveis, 2 Coquetéis Molotov, 1 Motosserra, 1 Machado, 1 Tábuas |

Mostre no mapa quantos itens restam em cada prédio, sem dizer quais.

## 8. Combate e ferimentos

### Ataque

1. O jogador escolhe arma, local ao alcance e o primeiro zumbi alvo.
2. O sistema rola os dados de seis faces. Cada resultado igual ou maior que o da arma é um acerto.
3. Os acertos vão para o alvo até eliminá-lo. Os restantes passam para os outros zumbis do local, do menos ao mais resistente (menor vida atual).
4. O dano que sobra de um mesmo acerto é perdido. O dano nos zumbis permanece entre as rodadas.

**Fogo amigo:** em ataques de disparo contra um local com outros sobreviventes de pé, cada resultado natural 1 causa 1 de dano a um deles, sorteado. Avise antes de confirmar.

### Caído e morto

- Com 0 de vida, o sobrevivente fica **caído**: não age, não é atacado, não atrai zumbis e mantém os itens.
- Se não for reanimado até o fim da **rodada seguinte**, morre.
- Se cair pela segunda vez na partida, morre na hora.
- Ao morrer, seus itens, inclusive os de missão, ficam no chão do local.

### Vigia

O jogador cujo sobrevivente morreu vira **vigia** e continua participando. Uma vez por rodada, na fase dos sobreviventes, escolhe uma opção:

- pôr 2 de barulho em qualquer local; ou
- espiar a próxima carta de evento.

Vigias não contam para "todos prontos".

## 9. Zumbis

| Tipo | Vida | Movimento | Dano | Dano em portas | Comportamento |
|---|---|---|---|---|---|
| Errante | 1 | 1 | 1 | 1 | Segue o alerta |
| Farejador | 1 | 2 | 1 | 1 | Persegue o sobrevivente de pé com menos vida |
| Gritador | 2 | 1 | 0 | 1 | Atrai os outros |
| Blindado | 3 | 1 | 2 | 3 | Segue o alerta |
| Colosso | 10 | 1 | 3 | 6 | Segue o alerta. Só aparece uma vez |

### Alerta

- **Alerta de um local** = barulho acumulado + 1 por sobrevivente de pé nele. Só conta se for maior que 0.
- Cada zumbi que segue o alerta escolhe o local com o maior valor de **alerta menos distância**. Empates: menor distância, depois ordem do código (A1, A2...).
- Para zumbis, atravessar passagem livre vale 1, porta fechada vale 3 e porta reforçada vale 5. Eles usam o caminho de menor custo. Empates: ordem do código.
- O Farejador ignora o barulho. Empates na vida: sobrevivente mais próximo, depois ordem de entrada na sala.

### Ordem da fase da horda

1. **Gritadores:** se houver sobrevivente de pé a até 2 de distância (custos acima), põem 3 de barulho no local do mais próximo e não se movem nesta fase. Os demais seguem o alerta.
2. **Alvos:** calcule de uma vez o destino de todos os zumbis.
3. **Ataques:** zumbis que já estão com sobreviventes de pé atacam e não se movem.
4. **Movimento:** os outros se movem, começando pelos mais próximos do destino. Quem encontra uma porta fechada ou reforçada para, usa todo o movimento restante e causa seu dano à porta uma vez.
5. Quem chega a um local com sobreviventes não ataca nesta rodada. **Exceção:** o Farejador ataca se ainda tiver movimento, gastando 1.

Ataques de zumbis acertam sempre. Distribua um ataque por vez entre os sobreviventes de pé no local, em ciclo, começando por quem fez mais barulho na rodada. Empates: mais vida, depois ordem de entrada na sala. Se todos caírem, os ataques restantes são perdidos.

### Chegada

Grupos por rodada, conforme o número inicial de jogadores: 2 jogadores = 2 grupos; 3 ou 4 = 3; 5 ou 6 = 4.

Cada grupo tem uma entrada sorteada na rodada anterior. Mais de um grupo pode usar a mesma. Na chegada, role 1 dado por grupo:

| Dado | Rodadas 1 a 3 | Rodadas 4 a 6 | Rodadas 7 a 9 | Rodada 10 em diante |
|---|---|---|---|---|
| 1 | 1 Errante | 2 Errantes | 3 Errantes | 4 Errantes |
| 2 | 1 Errante | 2 Errantes | 2 Farejadores | 3 Farejadores |
| 3 | 1 Errante | 3 Errantes | 1 Gritador + 1 Errante | 1 Gritador + 2 Errantes |
| 4 | 1 Errante | 1 Farejador | 1 Blindado | 1 Blindado + 1 Farejador |
| 5 | 2 Errantes | 1 Gritador | 1 Blindado | 2 Blindados |
| 6 | 1 Farejador | 1 Blindado | 1 Blindado + 2 Errantes | 2 Blindados + 2 Errantes |

- Na rodada 8, o **Colosso** entra junto com o primeiro grupo.
- Zumbis que acabaram de chegar só agem na rodada seguinte.
- O limite é de 40 zumbis no mapa. Os excedentes não entram. O Colosso sempre entra.

## 10. Eventos

São 12 cartas. O efeito dura só a rodada atual, salvo indicação. Se o baralho acabar, embaralhe-o de novo.

1. **Silêncio estranho:** chega 1 grupo a menos.
2. **Alarme de carro:** uma rua sorteada recebe 4 de barulho.
3. **Neblina:** o alcance máximo das armas é 1.
4. **Queda de energia:** Vasculhar custa 2.
5. **Chuva forte:** cada ação faz 1 de barulho a menos, com mínimo de 0.
6. **Caixa perdida:** um prédio sorteado recebe no estoque 1 Bandagem e 1 Munição.
7. **Adrenalina:** cada sobrevivente de pé recebe +1 de energia.
8. **Dobradiças velhas:** toda porta fechada perde 1 de resistência; as reforçadas não são afetadas.
9. **Horda inquieta:** Errantes têm movimento 2, mas ainda não atacam ao chegar.
10. **Rua bloqueada:** uma entrada sorteada não funciona. Os grupos dela são sorteados entre as outras três.
11. **Grito distante:** 1 Gritador chega em uma entrada sorteada, além dos grupos normais.
12. **Fôlego:** cada sobrevivente de pé recupera 1 de vida.

## 11. Missões

Itens de missão ficam visíveis no mapa. Para pegar, entregar ou instalar um, use a Ação de missão (1 de energia por item), em local sem zumbis. Eles ocupam 1 espaço e podem ser dados ou largados.

### Missão 1: Sinal de Rádio (recomendada para começar)

1. Pegue as 3 Peças de Antena: uma na Delegacia, uma no Mercado e uma no Posto.
2. Instale as 3 na Estação de Rádio (A5).
3. A transmissão começa na rodada seguinte à última instalação e dura 2 rodadas. No início da fase dos sobreviventes de cada uma, A5 recebe 5 de barulho.
4. **Vitória:** no fim da segunda rodada de transmissão, há ao menos 1 sobrevivente de pé em A5. Se não houver ninguém no fim de uma das duas, a transmissão recomeça do zero na rodada seguinte.

### Missão 2: Último Ônibus

1. Pegue a Chave na Delegacia e os 2 Galões, um no Mercado e outro no Posto.
2. Entregue os 3 itens na Avenida Leste (B5). Cada entrega faz 1 de barulho.
3. **Vitória:** com tudo entregue, um jogador usa a Ação de missão "Partir" em B5. É preciso que não haja zumbis em B5, que todos os sobreviventes de pé estejam lá e que eles sejam ao menos metade do grupo inicial, arredondada para cima. Caídos em B5 embarcam, mas não contam para a metade. Caídos em outros locais são deixados para trás: mostre um aviso e peça confirmação.

### Missão 3: Amostra Zero

1. Elimine 1 Farejador, 1 Gritador e 1 Blindado. O primeiro eliminado de cada tipo deixa uma Amostra no local.
2. Entregue as 3 Amostras na Farmácia (A1).
3. **Vitória:** conclua 3 pesquisas em A1. Cada pesquisa é uma Ação de missão que custa 2 de energia e faz 2 de barulho, com limite de 1 por sobrevivente por rodada.

### Determinação

Na primeira entrega ou instalação de item de missão, cada sobrevivente vivo escolhe um bônus até o fim da partida:

- +1 de energia por rodada, a partir da próxima;
- +2 de vida máxima, recuperando 2 (caídos recebem só o máximo); ou
- +1 dado em todos os ataques.

## 12. O que cada tela mostra

### Host (TV)

- Mapa completo com portas e resistência, sobreviventes, quantidade de zumbis por tipo, barulho de cada local e itens de missão.
- Entradas que receberão grupos no fim da rodada, com a quantidade de grupos.
- Rodada atual e limite, evento ativo e progresso da missão.
- Painel dos sobreviventes: vida, energia restante, estado e se está pronto.
- Animação curta dos ataques. Nesta fase simultânea, as animações entram em fila e **não bloqueiam** as ações nos celulares.
- Na fase da horda, sequência clara: gritos, ataques, movimento, portas e chegada. Agrupe movimentos iguais para a fase durar no máximo 15 s.
- Tela final com resultado e estatísticas: zumbis eliminados, dano sofrido, reanimações e barulho feito.

Os textos devem ser legíveis a cerca de 3 metros. Diferencie os zumbis por silhueta e ícone, não só por cor. Mantenha a violência estilizada, sem imagens explícitas.

### Celular

- **Sempre visível:** vida, energia, local atual, inventário e botão Pronto.
- **Ações:** só as válidas, com custo e barulho antes de confirmar. Se uma ação comum estiver bloqueada, explique o motivo.
- **Movimento:** minimapa com os locais acessíveis em destaque.
- **Ataque:** arma, local, alvo e chance de acerto por dado; depois, o resultado.
- **Fora da fase dos sobreviventes:** consulta do mapa, dos itens e das regras dos zumbis.
- **Alertas:** vibrar, se houver suporte, ao sofrer dano, cair ou receber uma oferta de item.
- **Confirmação extra:** fogo amigo, Molotov que atinja aliados e a ação "Partir".

## 13. Tempo e desconexão

- Aos 30 s finais da fase, avise em todos os celulares. Ao fim, todos são marcados como prontos.
- Oferta de item sem resposta em 15 s é recusada.
- Escolha de Determinação sem resposta em 45 s: +1 de energia por rodada. A partida pausa durante essa escolha.
- Quem se desconecta mantém o sobrevivente no mapa, sem agir, e conta como pronto após 15 s.
- Após 2 rodadas completas desconectado, o jogador conectado há mais tempo recebe a opção de controlar também esse sobrevivente. O dono retoma o controle ao voltar.
- Ao reconectar, o jogador volta ao estado exato da partida.

## 14. Dificuldade

| Opção | Fácil | Normal | Difícil |
|---|---|---|---|
| Rodadas | 14 | 12 | 11 |
| Grupos por rodada | 1 a menos | Padrão | 1 a mais |
| Entrada do Colosso | Rodada 10 | Rodada 8 | Rodada 7 |

O tempo da fase dos sobreviventes também é configurável: 90 s, 120 s (padrão), 180 s ou sem limite. A quantidade de grupos nunca fica abaixo de 1, exceto com o evento "Silêncio estranho".

Mantenha os valores de zumbis, armas, eventos e chegadas em dados configuráveis, para facilitar o balanceamento.

## 15. Critérios de aceitação

Cubra com testes, no mínimo:

1. Duas ações simultâneas sobre o mesmo alvo ou item são processadas em sequência, sem duplicar item nem cobrar pela ação inválida.
2. Sair de um local com zumbi ativo custa 2 de energia.
3. O alvo da horda respeita alerta menos distância, incluindo o custo das portas e os desempates.
4. O Despertador desvia Errantes, mas não Farejadores.
5. Zumbis danificam portas corretamente e só passam depois de destruí-las.
6. Quem chega a um local não ataca na mesma rodada, exceto o Farejador com movimento restante.
7. Os ataques são distribuídos em ciclo a partir de quem fez mais barulho.
8. Um caído morre no fim da rodada seguinte se não for reanimado, e na hora na segunda queda.
9. Itens de missão de um morto ficam no chão e podem ser recuperados.
10. Zumbis adormecidos não agem até serem despertados.
11. Cada missão tem ao menos um teste de vitória, e as duas derrotas são testadas.
12. Se a missão for cumprida no fim da última rodada, o grupo vence.
13. Reconectar em qualquer fase restaura a tela correta.
14. Com a mesma semente aleatória e as mesmas ações, a partida gera o mesmo resultado.

## Ordem sugerida

1. Mapa, portas, movimento, energia e fase simultânea.
2. Itens, combate e ferimentos.
3. Alerta, comportamento da horda e chegada.
4. Missão 1 completa, com vitória e derrota. **Pare aqui para um teste jogável.**
5. Eventos, habilidades, Determinação e vigia.
6. Missões 2 e 3, dificuldade e desconexão.
7. Animações e acabamento.

Antes de começar, veja como os jogos existentes estão implementados e apresente um plano curto, com as dúvidas que tiver sobre as regras.
