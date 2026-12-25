# Rei das Lendas: plano de construção

Jogo de dados e briga de lendas para 2 a 6 lugares, inspirado na mecânica de um jogo de
tabuleiro de "rei da montanha" com dados. Nome, cartas e arte são originais: seis criaturas
mitológicas (Fênix, Hidra, Minotauro, Hipogrifo, Cérbero e Quimera) brigam para dominar o Olimpo.
Até 2026-12-17 se chamava Rei da Praça (monstros gigantes na Praça da cidade); só mudaram nome,
id e textos. No código as criaturas continuam se chamando `Monster`/`monster`.
Categoria `classic`, aceita bots (sozinho: mesa de 4), celular deitado (`orientation: "landscape"`).
**Arte**: em `apps/web/public/rei-das-lendas/`, caminhos e medidas em `art.ts`; usada em
`die-view.tsx`, `card-view.tsx`, `monster-badge.tsx`, `host-board.tsx`, `host-market.tsx`, `token.tsx` e `dice-cup.tsx`.

## Regras (o servidor decide tudo; números em `constants.ts`)

- **Escolha das lendas** (`picking.ts`, antes da vez 1): todos ao mesmo tempo, a primeira escolha a
  chegar trava a criatura, sem troca; quem não escolhe em `PICK_MS` recebe uma livre por sorteio.
- Cada monstro: Vida (começa e vai até 10), Fama (estrelas; vence com 20) e Energia (raios, moeda das cartas).
- **Vez**: rola 6 dados (`BASE_DICE`) até 3 vezes (`BASE_ROLLS`). Entre rolagens, toca nos dados que
  quer **trocar** (marcados rolam de novo; os outros ficam). Pode parar antes ("Resolver"). Na última
  rolagem resolve sozinho.
- Faces: `1`, `2`, `3`, Pancada (`smash`), Coração (`heart`), Raio (`energy`).
- **Resolução** (nesta ordem): trincas de números dão Fama (três "2" = 2; cada dado igual a mais = +1);
  corações curam (não cura quem está no Olimpo); raios dão energia; pancadas dão dano:
  quem está no Olimpo (ou no Santuário) bate em todos de fora; quem está fora bate em quem está dentro.
- **Olimpo**: começar a vez dentro dela dá +2 Fama. Entrar dá +1 Fama. Se o Olimpo está vazia no fim
  da resolução, quem está jogando entra. Quem está dentro e apanha (e sobrevive) **escolhe no
  celular, em segredo e sem limite de tempo**, se foge ou fica. Se fugir, o atacante entra no lugar.
- Com 5 ou 6 monstros vivos no começo da partida há dois lugares (Olimpo e Santuário, `TWO_SPOTS_FROM`).
  Quando sobram 4 ou menos vivos, o Santuário fecha (quem estava nela sai, no começo da vez seguinte).
- **Compra**: depois de resolver, compra cartas da vitrine (3 abertas) com energia, ou paga 2
  para trocar a vitrine. Cartas "Já" valem na hora e vão para o descarte; cartas "Fixo" ficam com o monstro.
- **Fim**: alguém vivo com 20 de Fama, ou só um monstro vivo. Vida 0 = fora da partida.
- Placar da sala (`endGame`): Fama final de cada um + `WINNER_BONUS` para quem venceu.

## O que o celular acrescenta (por que é divertido no celular)

1. **Copo de dados no celular**: arrastar o copo para cima e soltar rola os dados (um gesto curto,
   sem chacoalhar: chacoalhar foi o que tirou o Enche Balão do projeto). O botão "Rolar" também funciona.
2. **Marcar dados para trocar com o polegar**: os dados ficam grandes no celular deitado; tocar marca/desmarca.
   A TV mostra ao vivo o que vai ser trocado (o input `mark` vai ao servidor).
3. **Prévia calculada pelo servidor**: "Se parar agora: +2 Fama, 3 de dano no Olimpo" (`preview`).
4. **Fugir ou ficar, em segredo**: quem está no Olimpo e apanhou decide no próprio celular,
   sem limite de tempo; a TV só mostra "Capivara está decidindo..." até todos responderem.
5. **Vitrine de cartas no celular**: texto inteiro da carta, custo com desconto, "Comprar" e "Trocar vitrine".

## Celular deitado e tamanhos de tela

- Registro com `orientation: "landscape"` (igual Dobradinha/Calçadão): o shell usa a largura toda
  e mostra o `RotatePrompt` se o celular estiver em pé; o jogo também tem layout em pé.
- Deitado (3 colunas): status do monstro à esquerda (vida, fama, energia, lugar, cartas Fixo),
  bandeja de dados + copo no centro, prévia/vitrine à direita (na compra a vitrine ocupa o centro).
- Em pé: uma coluna que rola por dentro (`overflow-y-auto` + `touch-manipulation`, nunca `controls`).
- Tamanho dos dados por variável CSS `--die` com `clamp` em `dvh`/`vw` (deitado limitado pela
  altura; em pé pela largura). Alvo mínimo de toque 44 px. Conferir em: 568x320 (menor),
  667x375, 740x360, 844x390, 932x430, 1024x768 (tablet) e as mesmas em pé.

## Divisão do trabalho

- **Coordenador (feito antes dos agentes)**: este plano, `types.ts` (contrato), `constants.ts`,
  `cards.ts`, `package.json`, `tsconfig.json`, registros (realtime, web, next.config, Dockerfile,
  README), ícone `heart` no `@party-games/ui`.
- **Agente 1, motor**: `dice.ts`, `effects.ts`, `rules.ts`, `views.ts`, `server.ts`,
  `test-helpers.ts` e testes (`dice/effects/rules/views/server/simulate.test.ts`).
- **Agente 2, bot + TV**: `bot.ts` (+ `bot.test.ts`), `host.tsx` e partes (`host-*.tsx`),
  `die-view.tsx`, `card-view.tsx`, `monster-badge.tsx` (compartilhados com o celular).
- **Agente 3, celular**: `controller.tsx` e partes (`controller-*.tsx`), `dice-cup.tsx`
  (gesto de rolar), `rules-sheet.tsx`. Usa `die-view.tsx`/`card-view.tsx`/`monster-badge.tsx`
  do Agente 2 (assinaturas fixadas abaixo; até existirem, pode criar só se ainda não existirem).

### Componentes visuais compartilhados (assinaturas fixas)

```ts
// die-view.tsx
export function DieView(props: { face: Face | null; kept?: boolean; rolling?: boolean;
  size?: string /* CSS length, default "var(--die)" */; onClick?: () => void; disabled?: boolean }): JSX.Element
// card-view.tsx
export function CardView(props: { cardId: string; cost?: number; compact?: boolean;
  affordable?: boolean; onClick?: () => void }): JSX.Element
// monster-badge.tsx
export function MonsterBadge(props: { player: PublicPlayer | undefined; monsterIndex: number;
  size?: "sm" | "md" | "lg" }): JSX.Element
```

### Funções do bot usadas pelo servidor (assinaturas fixas)

```ts
// bot.ts
export function chooseBotInput(state: State, botId: string, random: () => number): Input | null
export function decideBot(state: State, botId: string, random: () => number): BotPlan<Input> | null
```

`server.ts` usa `decideBot` no `defineGame` e `chooseBotInput` no piloto automático.
