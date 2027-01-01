# Tutoriais animados

Antes de uma partida iniciada no lobby, a TV mostra em loop as cenas do tutorial do jogo e os
celulares mostram os controles e o botão "Estou pronto!" (fase `tutorial` da sala). Este guia é
para quem escreve o tutorial de um jogo. Referência: `games/most-likely/tutorial.tsx`.

## O arquivo

`games/<id>/tutorial.tsx` exporta por padrão um `GameTutorial` (`types.ts`):

- `goal`: como se vence, em uma frase;
- `scenes`: 3 a 6 cenas; cada uma ensina **uma** ideia;
- `controls`: 2 a 5 gestos do celular (só o que o dedo faz; a orientação do celular já aparece sozinha);
- `art` (opcional): imagens usadas nas cenas, carregadas pela TV logo no começo.

Cena: `title` (curto), `caption` (uma frase), `beats` (ms em que cada passo começa, o primeiro é 0),
`durationMs` e `Stage`, um componente que é **função pura de `beat`**. Nada de `useState`, `useEffect`,
timers ou `@keyframes` em loop: o passo muda e as transições de CSS levam cada coisa ao lugar novo.
Os limites (tamanho dos textos, duração, 55 s no total) estão em `check.ts`.

## Peças (`stage.tsx`)

- `Actor`: tudo o que se move. `x`/`y` em % da tela (centro do ator). Deixe-o **montado a cena
  inteira** com a mesma `key` e mude as props com o passo; `show={false}` esconde sem desmontar.
  Fora da tela: `y={-30}`. `delay` escalona vários atores no mesmo passo.
- `Phone`: celular com tela própria (dentro dele `x`, `y` e `cqw` são relativos ao celular).
  Use `landscape` nos jogos deitados.
- `Finger`: a mão que toca (`x`, `y` = ponta do dedo; `down` aperta).
- `Tag`: etiqueta ("+2", "Dobrou!"). `CAST`/`CastFace`: os quatro jogadores de mentira.

## Dados

Dados que rolam usam o lançamento 3D do jogo (`useDiceThrow` de `@party-games/dice`), a única exceção
ao "nada de estado": a `rollKey` sai do `beat` (`null` antes de rolar) e nunca use `onMount`, senão a
folha de `/dev/tutoriais` lança tudo de uma vez. O primeiro lançamento de uma cena começa em 900 ms ou
mais (dá tempo de baixar a cena 3D), e o passo que mostra o resultado vem pelo menos 1,5 s depois
(`DICE_THROW_MS` e uma folga).

## Regras de desenho

- Medidas só em `cqw`, `cqh`, `%` e `em`. **Nunca `rem` nem `px`** (a TV muda o `rem`). Componentes do
  jogo que usam `rem`/`px` precisam receber o tamanho por fora (variável CSS, `className`, `style`).
- Use as peças e a arte reais do jogo (cartas, dados, vidros, mascote), não substitutos genéricos.
- Texto do palco com pelo menos `1.3em`; no celular desenhado, pelo menos `1em`. Lê-se do sofá.
- Poucas coisas por cena, grandes, com um foco por vez. O resto fica apagado (`opacity`).
- Cores chapadas, sem degradê; ícones com `Icon`, sem emoji; fundo claro ou escuro com bom contraste.
- Os números vêm das constantes do jogo (`constants.ts`), nunca digitados à mão. Confira a regra no
  código (`rules.ts` e o que ele usa), não na memória: um tutorial que ensina errado é pior que nenhum.
- O exemplo mostrado precisa ser uma jogada **válida** e as contas precisam fechar.
- Sons: os do próprio jogo (`sounds.ts`) quando houver; senão um `SoundCue`. No máximo um por passo.
- Textos em pt-BR, diretos, falando com "você". Sem travessão.

## Conferir

`/dev/tutoriais` (só em desenvolvimento) lista os jogos. `?jogo=<id>&tela=folha` mostra todos os
passos parados (`&cena=<id>&passo=<n>` amplia um); `tela=tv` e `tela=celular` são as telas reais.
`apps/web/src/games/tutorials.test.ts` confere os limites e desenha todos os passos.
