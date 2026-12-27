# Noite de Trívia

Quiz ao vivo: a TV (ou o computador) mostra as perguntas e cada pessoa responde no próprio celular. O quiz inteiro vem de um **arquivo de texto (.txt)** que você mesmo escreve.

## Como rodar e jogar

1. No computador, na pasta do projeto: `pnpm install` (só na primeira vez) e `pnpm dev`. Detalhes, firewall e jogo na rede local estão no [README principal](../../README.md).
2. Abra o site na TV pelo **endereço de rede do computador** (ex.: `http://192.168.0.10:3000`), não por `localhost`, e crie uma sala.
3. Cada pessoa entra pelo QR code ou pelo código de 6 letras, no navegador do celular (mesma rede Wi-Fi). Até 12 pessoas.
4. No lobby, escolha **Noite de Trívia** e toque em Começar.
5. Na tela do jogo, envie o quiz: **Escolher arquivo**, arrastar o `.txt` para a tela ou **Colar o texto**. A prévia mostra título, rodadas, número de perguntas e duração estimada, sem revelar nada. Toque em **Começar**.

## Como escrever um quiz

O jeito mais fácil: toque em **Baixar modelo**, abra o `modelo-quiz.txt` no Bloco de Notas, troque as perguntas e salve. Se salvar de outro programa, escolha **texto simples (.txt)** com codificação **UTF-8** (senão os acentos se perdem). Documentos do Word (`.docx`) não servem.

```
# Linhas que começam com # são comentários
TITULO: Noite de Trívia
TEMPO: 20
PONTOS: 1000

RODADA: Geografia

P: Qual é a capital da Austrália?
A) Sydney
B) Melbourne
C) Camberra
D) Perth
RESPOSTA: C
EXPLICACAO: Camberra foi escolhida como meio-termo entre Sydney e Melbourne.

RODADA: Ciências
TEMPO: 15

P: Qual é o símbolo químico do ouro?
A) Ag
B) Au
C) Fe
D) Pb
RESPOSTA: B
PONTOS: 2000
```

### Campos

| Campo | Precisa? | Onde | O que vale |
| --- | --- | --- | --- |
| `TITULO:` | Sim | Topo | Nome do quiz, uma vez só |
| `RODADA:` | Não | Antes das perguntas dela | Nome da rodada. Perguntas sem rodada vão para a "Rodada 1" |
| `P:` | Sim | Começa cada pergunta | Até 200 caracteres |
| `A)` `B)` `C)` `D)` | Sim, as quatro | Depois do `P:` | Até 80 caracteres cada, sem textos repetidos |
| `RESPOSTA:` | Sim | Depois das opções | Só a letra: A, B, C ou D |
| `EXPLICACAO:` | Não | Dentro da pergunta | Aparece na TV depois da resposta |
| `TEMPO:` | Não | Topo, rodada ou pergunta | Segundos, de 5 a 120 (padrão 20) |
| `PONTOS:` | Não | Topo, rodada ou pergunta | De 0 a 10000 (padrão 1000) |
| `EMBARALHAR_PERGUNTAS:` | Não | Topo | SIM ou NAO (padrão NAO). Embaralha dentro de cada rodada |
| `EMBARALHAR_OPCOES:` | Não | Topo | SIM ou NAO (padrão NAO) |

Maiúsculas e acentos nos nomes dos campos tanto faz. Cada texto ocupa **uma linha só**. O arquivo pode ter até 1 MB.

### Onde colocar TEMPO e PONTOS

- **No topo** (antes da primeira `RODADA:` ou `P:`): vale para o quiz todo.
- **Logo depois de `RODADA:`**, antes da primeira pergunta dela: vale para a rodada.
- **Depois de um `P:`**: vale só para aquela pergunta.

O mais específico vence: pergunta, depois rodada, depois quiz.

### Erros comuns

Se houver algum problema, a TV lista **todos**, com o número da linha. Corrija, salve e envie de novo.

- **Falta uma opção ou a `RESPOSTA:`**: confira as cinco linhas depois do `P:`.
- **Opção escrita como `A-` ou `A.`**: o certo é `A)`.
- **`RESPOSTA: C.` ou o texto da opção**: escreva só a letra.
- **Texto quebrado em duas linhas**: junte em uma.
- **Opção depois da `RESPOSTA:`**: as quatro opções vêm antes. Se for outra pergunta, falta o `P:`.
- **Campo repetido**: por exemplo, dois `TEMPO:` na mesma pergunta.
- **Rodada sem perguntas** ou quiz sem `TITULO:`.

## Conduzindo a partida

Só a TV controla. A cada pergunta: primeiro só o enunciado, depois as quatro opções e o cronômetro. A pergunta acaba no fim do tempo ou quando todos os conectados responderam. Depois vêm o resultado e o placar (os 5 primeiros; no fim de cada rodada, todos).

- **Automático:** vem ligado: as telas entre as perguntas passam sozinhas, com a contagem no botão "Continuar". O botão **Automático** (na prévia do quiz e durante a partida) desliga e liga na hora; desligado, cada tela espera você.
- **Avançar:** botão na tela ou tecla **Espaço** (no automático, adianta).
- **Pausar e continuar:** o tempo congela.
- **Pular:** descarta a pergunta sem pontuar.
- **Encerrar:** vai direto para o pódio com os pontos atuais.
- **No pódio:** "Jogar de novo" (mesmo quiz, pontos zerados), "Carregar outro quiz" ou fechar e ir para o placar geral da sala.

Se o celular travar ou recarregar, a pessoa volta com os mesmos pontos. Quem entra no meio começa com 0 e joga a partir da próxima pergunta. Se a TV cair durante uma pergunta, o jogo fica pausado até você tocar em "Continuar".

## Pontuação

- Errou ou não respondeu: **0**.
- Acertou: de **100%** dos pontos (na hora) até **50%** (no último instante). Ex.: pergunta de 1000 pontos e 20 s, acerto em 5 s = **875**.
- Empate: vence quem tem mais acertos; depois, quem foi mais rápido nas certas; se ainda empatar, dividem a posição.
- No placar geral da sala, a trívia conta pela colocação: 10, 7, 5, 3, 2 e 1 pontos (quem não acertou nada não pontua).
