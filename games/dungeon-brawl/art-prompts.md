# Masmorra do Rolê: prompts de arte

Guia para gerar numa IA de imagens (Gemini ou similar) as ilustrações das cartas e as faixas das linhas da lista de cartas do celular. **Andamento:** F01 a F04 prontas e no jogo (43 cartas; lista em `card-art.ts`). Faltam F05 a F11 e a folha das faixas.

## Fluxo

1. Gere cada folha com o **prompt base** + o bloco da folha (copie os dois juntos). Os prompts estão em inglês porque os geradores seguem melhor.
2. Coloque as folhas em `apps/web/public/dungeon-brawl/` (ex.: `icones_cartas_5.jpeg`); depois do recorte elas são apagadas.
3. O Claude recorta cada célula, remove o fundo magenta (chave de cor com limpeza das bordas, como nos ataques do Duelo Elemental), converte para `.webp` com transparência e salva em `apps/web/public/dungeon-brawl/cartas/<id>.webp` (ilustrações) e `apps/web/public/dungeon-brawl/faixas/<tipo>.webp` (faixas).
4. O `id` entra em `CARDS_WITH_ART` (`card-art.ts`). `card-view.tsx` desenha a ilustração no pergaminho da carta e `card-row.tsx` usa a miniatura no lugar do ícone do tipo; cartas sem arte continuam como estão. `card-row.tsx` usa a faixa do tipo como fundo da linha.

**Por que magenta e não "fundo transparente":** os geradores não devolvem transparência de verdade (desenham um xadrez falso ou um cenário). Um fundo de cor única, que não aparece em nenhum desenho, é removido com perfeição no recorte. O resultado final **não tem fundo**: só o personagem ou objeto, que fica por cima do pergaminho da carta.

## Prompt base (cole antes de cada folha)

```
Sprite sheet of separate game card illustrations, arranged in a strict grid of
{COLUMNS} columns and {ROWS} rows, all cells the same size, with wide empty gaps between cells.

Each cell contains ONE isolated subject only: the character or object, centered, whole
(nothing cropped by the cell edge), filling about 80% of the cell.
NO background, NO scenery, NO floor, NO ground shadow, NO frame, NO border, NO card shape,
NO text, NO letters, NO numbers, NO watermark.

The entire background of the image, including the gaps, is ONE flat solid magenta color
(#FF00FF), perfectly uniform, so it can be removed with a chroma key.
Do not use magenta, pink or purple-pink anywhere on the subjects, and do not let the magenta
glow or reflect on them.

Style: cartoon illustration for a humorous party card game, a parody of a medieval dungeon
crawler set in everyday Brazilian life. Thick dark brown outline around every subject,
flat cel shading with at most two flat tones per color, NO gradients, NO airbrush, NO glow,
bright saturated colors, expressive faces, readable silhouette at small size.
All cells share the same style, outline thickness and light direction (top left).

Cells, left to right, top to bottom:
```

Depois do prompt base, cole a lista da folha (as linhas numeradas). Troque `{COLUMNS}` e `{ROWS}` pelos números da folha.

Dicas:

- Se o gerador desenhar cenário ou chão, repita no fim: `Remember: isolated subjects on flat magenta #FF00FF, no scenery, no ground.`
- Se uma célula sair ruim, gere de novo só ela com o prompt base em `1 column and 1 row`.
- Em folhas de 12 células o gerador às vezes erra a contagem; se acontecer, divida em duas folhas de 6.

## Folhas das cartas (107 cartas em 11 folhas)

A ordem das células segue a lista; o `id` ao lado de cada linha é o nome do arquivo final. Não copie os `id` para o prompt, só o texto depois dos dois-pontos.

### F01: Monstros 1 a 12 (4 colunas x 3 linhas)

1. `pombo-de-praca`: a fat, smug city pigeon with a crumb of popcorn in its beak and a tiny crown of breadcrumbs, puffing its chest.
2. `boleto-vencido`: a living paper bill with angry eyes and a toothy mouth, a big red stamp on its belly, coins orbiting it.
3. `sindico-do-apocalipse`: a towering apartment building manager in a cardigan with a clipboard, glowing angry eyes, a giant whistle, holding a rolled-up fine like a scepter.
4. `mosquito-de-madrugada`: a huge mosquito with tiny pajamas, bloodshot eyes and a needle nose, buzzing sound lines around it.
5. `vira-lata-pidao`: a scruffy caramel mutt with enormous pleading puppy eyes, sitting and holding a stolen sock.
6. `barata-voadora`: a giant flying cockroach with wings spread, a confident grin, diving forward.
7. `telemarketing`: a call center agent with a headset, six arms each holding a phone, an over-wide fake smile.
8. `crianca-birrenta`: a small kid throwing a tantrum lying on the floor, kicking and screaming, holding a candy bar, tears flying.
9. `flanelinha`: a street parking attendant waving an orange flannel cloth, cap backwards, whistle in mouth, palm out asking for money.
10. `tiozao-do-zap`: a mustached uncle in a polo shirt staring at a phone, little flowers and "good morning" sparkle icons spilling out of the screen.
11. `fiscal-de-camelo`: an inspector in a beige vest with a magnifying glass and a stamp, suspicious squint, a shopping bag of seized fake sunglasses.
12. `ex-mal-resolvido`: a moody ghostly figure holding a phone with an unanswered heart message, dramatic sad eyes, a single rose.

### F02: Monstros 13 a 24 (4 colunas x 3 linhas)

1. `gamba-do-quintal`: an opossum standing on hind legs with a sly grin, green stink clouds coming off it.
2. `motoboy-apressado`: a delivery motorbike rider leaning into a turn, big delivery box on the back, speed lines.
3. `fila-do-posto`: a long snake made of tired people in a queue, each holding a numbered ticket, the head yawning.
4. `cunhado-palestrinha`: a brother-in-law at a barbecue holding a skewer like a pointer, lecturing with a raised finger, mouth wide open.
5. `coach-de-prosperidade`: a motivational coach in a shiny suit with a headset microphone, arms wide open, a stack of course books.
6. `pagodeiro-do-vizinho`: a samba musician with a tantan drum and a cavaquinho, sunglasses, musical notes blasting out.
7. `gerente-do-banco`: a bank manager in a tie with a too-friendly smile, sliding forward a contract and a pen, credit cards fanned in the other hand.
8. `cachorro-do-vizinho`: a big angry neighbor's dog with spiked collar, barking, foam on the mouth, a sign hanging from the collar that is blank.
9. `vendedor-de-consorcio`: a salesman in a cheap suit with a briefcase overflowing with brochures, finger guns, toothy grin.
10. `enxame-de-marimbondos`: an angry swarm of wasps forming a big menacing face, with a broken paper nest at the center.
11. `atendente-de-cartorio`: a very slow notary clerk with huge glasses, half asleep over a tall pile of stamped papers, holding a rubber stamp.
12. `fantasma-da-assembleia`: a translucent ghost in an old suit holding a meeting agenda and a gavel, a long bureaucratic scroll trailing.

### F03: Monstros 25 a 30 e Monstros errantes (3 colunas x 3 linhas)

1. `sogra-de-plantao`: a mother-in-law with hair curlers and a rolling suitcase, arms crossed, judging eyebrow raised.
2. `onibus-lotado`: an overcrowded city bus as a monster, arms and legs sticking out of the windows, headlights as angry eyes.
3. `granizo-no-carro-novo`: a storm cloud monster raining ice balls, with a dented little car under it.
4. `trio-eletrico-desgovernado`: a carnival sound truck as a monster, giant speakers as eyes, confetti and music notes exploding from it.
5. `leao-do-imposto`: a lion in a tax inspector's tie and glasses, holding a fishing net made of paper forms, roaring.
6. `fatura-do-cartao`: a giant living credit card with sharp teeth and a very long receipt tongue unrolling to the floor.
7. `monstro-penetra`: a party crasher in a too-big blazer sneaking in on tiptoe, holding a paper plate full of party snacks.
8. `monstro-visita-sem-aviso`: a smiling visitor ringing a doorbell, carrying a steaming pot of black beans.
9. `monstro-parente-de-surpresa`: a relative arriving with three suitcases, a pillow under the arm and a fishing hat.

### F04: Maldições (5 colunas x 2 linhas)

1. `maldicao-wifi-caiu`: a wifi router with a crying face and a big red X on the antennas, a broken wifi symbol above it.
2. `maldicao-conta-de-luz`: an electricity bill on fire with lightning bolts, a melting air conditioner beside it.
3. `maldicao-multa-do-sindico`: a fine ticket nailed to a door with a big angry stamp, a whistle hanging from the nail.
4. `maldicao-calcada-molhada`: a sneaker slipping on a wet yellow floor sign, water splashes, a banana peel.
5. `maldicao-gripe-de-verao`: a thermometer with a sad face, a scarf around it, a sweaty beer glass and tissues.
6. `maldicao-grupo-da-familia`: a phone buried under a mountain of chat bubbles, flower stickers and notification badges.
7. `maldicao-esqueci-a-senha`: a giant padlock with a confused face and question marks, a tiny key lost on the ground.
8. `maldicao-teste-de-dna`: a pharmacy test tube with a DNA helix twisting out of it in surprise, a tiny pie chart flag.
9. `maldicao-pneu-furado`: a flat car tire with a nail, a rain cloud over it, a bald spare tire crying next to it.
10. `maldicao-fila-do-banco`: a bank queue rope barrier wrapping around a pen on a chain and a broken phone.

### F05: Modificadores (5 colunas x 2 linhas)

Modificadores mudam o monstro, então a ilustração é um acessório ou estado que se "veste" no monstro.

1. `mod-bombado`: a giant flexing arm with a sweatband and a dumbbell.
2. `mod-de-ressaca`: a dizzy face with an ice pack on the head and swirly eyes, a glass of water with fizzing tablet.
3. `mod-mau-humor`: an angry storm cloud wearing a frown, a coffee cup with steam shaped like a skull.
4. `mod-fome-de-segunda`: a stomach growling with a hungry mouth, an empty lunchbox open beside it.
5. `mod-cargo-de-chefia`: an office chair with a name plate, a tie and a coffee mug that says nothing (blank).
6. `mod-turbinado`: an energy drink can with lightning bolts, shaking hands and bulging eyes.
7. `mod-soninho`: a sleepy nightcap with a big yawn bubble and floating Z shapes (drawn as shapes, not letters).
8. `mod-sem-bateria`: a phone battery icon with one red bar, a tangled charger cable lying limp.
9. `mod-resfriadao`: a giant sneeze cloud with tissues flying, a red nose.
10. `mod-fantasia-de-bebe`: a baby bonnet, a pacifier and a rattle, cute and pastel.

### F06: Classes e raças (4 colunas x 2 linhas)

Personagens de corpo inteiro, de frente, em pose heroica e engraçada.

1. `classe-brigao`: a burly bar brawler with rolled sleeves, a broken stool leg as a club, bandage on the nose.
2. `classe-despachante`: a fixer with a leather folder full of stamped documents, a pen behind the ear, winking.
3. `classe-catador`: a can collector with a huge sack of shiny aluminum cans on the back and a welding visor pushed up.
4. `classe-camelo`: a street vendor with a folding table on the back covered in sunglasses, phone cases and toys.
5. `raca-elfo`: an agile elf with very long ears, running shoes and a headband, mid-sprint.
6. `raca-draconato`: a scaly dragon-folk with small wings and strong arms, carrying a fridge on one shoulder.
7. `raca-goblin`: a small green goblin with huge pockets stuffed with cards and junk, sly grin.
8. `raca-humano`: a perfectly ordinary person in t-shirt and flip-flops, giving a thumbs up, oddly confident.

### F07: Itens 1 a 10 (5 colunas x 2 linhas)

Só o objeto, sem ninguém usando.

1. `capacete-de-panela`: a cooking pot worn as a helmet, chin strap made of a dish towel, a few rice grains stuck to it.
2. `colete-de-isopor`: a vest made of white styrofoam blocks tied with string.
3. `chinelo-de-dedo`: a flip-flop flying through the air with speed lines, like a thrown weapon.
4. `geladeira-nas-costas`: an old fridge with backpack straps, magnets on the door.
5. `vassoura-de-duas-maos`: a thick piassava broom held like a battle staff.
6. `capacete-de-obra`: a yellow construction hard hat with a scratched sticker.
7. `chapeu-de-festa-junina`: a straw hat from a June festival with colorful patches and a fake braid.
8. `touca-de-banho`: a shiny chrome shower cap like a knight's helmet.
9. `viseira-de-soldador`: a dark welding visor with sparks bouncing off it.
10. `coroa-de-papelao`: a cardboard crown with crayon jewels and glitter.

### F08: Itens 11 a 20 (5 colunas x 2 linhas)

1. `bone-aba-reta`: a flat-brim cap with a shiny sticker still on the brim.
2. `jaqueta-de-courino`: a fake leather jacket, slightly peeling, popped collar.
3. `colete-refletivo`: a neon orange reflective safety vest with bright stripes.
4. `cobertor-de-oncinha`: a leopard print blanket worn as a cape.
5. `armadura-de-latas`: a chest armor made of flattened soda cans riveted together.
6. `freezer-horizontal`: a big chest freezer with shoulder straps, frost on the lid.
7. `chuteira-furada`: a worn soccer cleat with a hole at the toe and a patch.
8. `galocha-de-pedreiro`: a pair of rubber work boots with dried cement splashes.
9. `meia-com-sandalia`: a sandal worn over a white tube sock.
10. `patins-de-quatro-rodas`: retro quad roller skates with colorful wheels and laces.

### F09: Itens 21 a 30 (5 colunas x 2 linhas)

1. `tenis-da-feira`: a knockoff sneaker with a slightly wrong swoosh-like logo (a made-up squiggle).
2. `patinete-eletrico`: an electric scooter with a battery indicator showing almost empty.
3. `rolo-de-macarrao`: a wooden rolling pin held like a club, dusted with flour.
4. `panela-de-pressao`: a pressure cooker letting out a jet of steam from the valve.
5. `frigideira-de-ferro`: a heavy cast iron frying pan, dented from battle.
6. `tampa-de-lixeira`: a round metal trash can lid used as a shield, with a strap handle.
7. `violao-desafinado`: an acoustic guitar with one broken string curling out, held like an axe.
8. `escada-de-pedreiro`: a paint-splattered wooden ladder used as a weapon.
9. `carrinho-de-supermercado`: a shopping cart with one wonky wheel, used as a battering ram.
10. `churrasqueira-portatil`: a portable charcoal grill with a sizzling steak, smoke puffs.

### F10: Poções (5 colunas x 2 linhas)

Bebidas e comidas como poções de RPG, cada uma num recipiente diferente.

1. `pocao-energetico`: a suspicious energy drink in a corked bottle with a lightning label and bubbles.
2. `pocao-sebo-nas-canelas`: a jar of grease with little running legs.
3. `pocao-cafe-coado`: a cloth coffee strainer dripping into an enamel mug, steam.
4. `pocao-marmita`: an aluminum lunch box overflowing with rice, beans and a fried egg.
5. `pocao-caldo-de-cana`: a tall cup of sugarcane juice with a piece of cane as a straw.
6. `pocao-feijoada`: a clay pot of black bean stew with sausage, steam rising.
7. `pocao-desculpa-esfarrapada`: a torn note paper with a dog chewing a sword (small dog, cute).
8. `pocao-olha-o-rapa`: a cloth bundle tied up fast with a running motion trail.
9. `pocao-rifa-do-bairro`: a raffle ticket stub and a breakfast basket with a bow.
10. `pocao-fofoca-quente`: a steaming teacup with whispering lips coming out of the steam.

### F11: Subir de nível (3 colunas x 2 linhas)

1. `nivel-pix-errado`: a phone with a money arrow and coins flying out of the screen, a surprised emoji face (drawn, not text).
2. `nivel-promocao`: a tiny trophy on a desk with a new name plate and confetti.
3. `nivel-cashback`: three tiny coins bouncing back into an open hand.
4. `nivel-vovo-mandou`: an envelope with a heart sticker and a folded banknote peeking out.
5. `nivel-restituicao`: a tax form with a green check and a small pile of coins.
6. `nivel-sorteio-condominio`: a raffle drum with a ball coming out and a parking cone.

## Faixas das linhas (cartas fechadas no celular)

Hoje cada carta da lista do celular (mão, caridade, venda, equipamentos) é uma linha com um bloco de cor chapada por tipo (`KIND_STYLE` em `labels.ts`). Esta folha troca esses blocos por **faixas ilustradas**, uma por tipo de carta. A faixa é o fundo da linha: o nome e o resumo da carta são escritos por cima pelo código.

Requisitos que o prompt já cobre:

- **Faixa larga (6:1)**: no celular a linha tem cerca de 340 x 60 px.
- **Medalhão vazio à esquerda**: ali entra o ícone do tipo (ou, quando existir, a miniatura da ilustração da carta).
- **Miolo liso e escuro o bastante para texto branco**: todas as linhas passam a usar texto branco com contorno, inclusive os tipos que hoje são claros (item, poção, modificador, subir de nível).
- **Enfeites só nas pontas, miolo uniforme na horizontal**: a faixa é esticada com 9-slice (`border-image`): as pontas ficam fixas e o miolo estica, então ele precisa ser igual de ponta a ponta.

### Prompt da folha de faixas (1 coluna x 9 linhas)

```
Sprite sheet of 9 separate horizontal banner plates for a mobile card game UI,
stacked in ONE column of 9 rows, all exactly the same size, each banner with a 6:1
width-to-height ratio, with wide empty gaps between them.

The entire background of the image, including the gaps, is ONE flat solid magenta color
(#FF00FF), perfectly uniform, for chroma key removal. No magenta or pink on the banners.

Every banner follows the same layout:
- A round empty medallion socket at the far left (about the banner height), dark inside, plain.
- A long flat central panel occupying about 70% of the width, in ONE dark flat tone,
  with NO pattern, NO texture detail, NO ornaments and NO lighting change from left to right,
  so white text on top of it is easy to read and the middle can be stretched horizontally.
- Small decorative ornaments only on the outer frame and at the right end.
- A thick dark brown outline around the banner, slightly rounded corners.
- Flat cel shading, at most two flat tones per color, NO gradients, NO glow, NO text,
  NO letters, NO numbers.
Style: cartoon fantasy dungeon game UI, chunky and readable, humorous tone.

Banners, top to bottom:
1. Monster: dark red cracked stone plate, claw scratches on the frame, small fangs at the right end.
2. Curse: deep purple wooden plate, thin chains on the frame, a little skull charm at the right end.
3. Modifier: burnt orange riveted brass plate, small lightning bolt rivets at the right end.
4. Class: deep blue painted wooden sign, rope wrapped on the frame, a small graduation cap carving at the right end.
5. Race: forest green wooden plank, vines and leaves on the frame, a small leaf knot at the right end.
6. Wandering monster: crimson street sign plate, little paw prints on the frame, a bent signpost tip at the right end.
7. Item: warm dark brown leather strap with gold rivets, a small buckle at the right end.
8. Potion: dark teal glazed ceramic tile, tiny bubbles on the frame, a cork stopper at the right end.
9. Level up: dark golden-olive plate with a gold trim, small stars at the right end.
```

Ordem das faixas e arquivo final (`apps/web/public/dungeon-brawl/faixas/<tipo>.webp`): `monster`, `curse`, `modifier`, `class`, `race`, `wandering`, `item`, `potion`, `level_up`.

Se o miolo sair com textura ou com variação de cor, gere de novo pedindo `the central panel must be a single flat color`; o código consegue pintar o miolo por cima, mas a faixa fica melhor sem isso.
