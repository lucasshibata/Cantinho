# Última Sirene: prompts de arte

**Tudo gerado e no jogo (2026-12-30).** Fica como referência para refazer alguma folha.

6 imagens para gerar (84 desenhos). Cada bloco abaixo é um prompt completo: copie inteiro, sem juntar com nada.

| Folha | O que tem | Grade | Proporção da imagem | Salvar como |
| --- | --- | --- | --- | --- |
| 1 | Molduras das cartas: 7 frentes e 3 versos, vazios | 5 x 2 | 16:9 | `arte-1.png` |
| 2 | Itens que vão dentro das cartas (25) | 5 x 5 | 1:1 | `arte-2.png` |
| 3 | Sobreviventes (6) e zumbis (10) | 4 x 4 | 1:1 | `arte-3.png` |
| 4 | Eventos (12), bônus (3), símbolos dos versos (3) e objetivos (2) | 5 x 4 | 5:4 | `arte-4.png` |
| 5 | Carros (10), ônibus e bloqueio, vistos de cima | 3 x 4 | 3:2 | `arte-5.png` |
| 6 | Ícone do lobby | 1 | 1:1 | `arte-6.png` |

Salve em `apps/web/public/ultima-sirene/` (PNG de preferência; JPEG também serve), na maior resolução que o gerador der.

**Dicas**

- Nas folhas 2 a 5, anexe um dos blocos do mapa (`apps/web/public/ultima-sirene/blocos/1-1.webp`) como referência de estilo.
- Confira se a folha tem a quantidade certa de desenhos, na ordem da lista, sem nenhum encostar no vizinho.
- Se o gerador se perder numa folha grande, peça metade das linhas por vez: troque a grade e o total no começo do prompt e deixe só os itens dessas linhas.
- Se só um desenho sair ruim, não refaça a folha: peça "1 column and 1 row, 1 cell in total" só com ele.
- O fundo é magenta porque a cor não aparece em nenhum desenho. Não peça fundo transparente: o gerador desenha um xadrez falso.

## Folha 1: molduras das cartas (vazias)

Ordem: frentes de corpo a corpo, disparo, cura, utilidade e missão; frentes de zumbi e evento; versos de itens, zumbis e eventos. O jogo escreve os textos e põe os desenhos por cima.

```
A sheet of 10 EMPTY playing card templates for a zombie survival board game, arranged in a strict grid of 5 columns and 2 rows. All cards are exactly the same size, upright, in 5:7 proportion (width:height), with rounded corners, seen perfectly flat from the front, not rotated, not overlapping, with wide empty gaps between them and around the edges of the image.

BACKGROUND: the whole image behind the cards, including all gaps, is ONE flat solid pure magenta color (#FF00FF), perfectly uniform, so it can be removed with a chroma key. No shadows, glow or reflections on the magenta. Do not use magenta, pink or purple anywhere on the cards.

STYLE: hand-drawn 2D cartoon board game art, clean thin dark navy outlines, flat muted colors with at most two flat tones per color, no gradients, no glow, no photorealism. Worn look: a few scratches, dents and strips of tape on the borders only. The thick outer border of every card is dark navy.

THE CARDS ARE BLANK: no text, no letters, no numbers, no icons, no symbols, no pictures, no characters, no objects inside. The large panels are plain flat areas, because the game will place text and illustrations on top of them.

LAYOUT A (cards 1 to 5, identical in every measure, only colors and border details change):
- top 17% of the card: a plain header band in the main color;
- next 43%: a wide, empty picture window with a thin inner frame, filled with a plain flat light tint of the main color;
- bottom 40%: an empty plain cream paper panel (#FDF6E3).

LAYOUT B (card 6): top 13% header band in the main color; next 42% an empty plain cream paper panel; bottom 45% an empty plain dark navy panel.

LAYOUT C (card 7): top 17% header band in the main color; next 50% an empty picture window filled with a plain flat light tint of the main color; bottom 33% an empty plain cream paper panel.

LAYOUT D (cards 8 to 10, card backs): one decorative full-card design, symmetrical, with a wide ornamental border and a simple subtle flat pattern, and a large EMPTY plain circle in the exact center, 60% of the card width, with nothing inside it.

Cards, left to right, top to bottom:
1. Layout A, main color rust orange-brown; border details like riveted scrap metal.
2. Layout A, main color deep blue; border details like gunmetal plates with bolts.
3. Layout A, main color emerald green; border details like a clean first aid case.
4. Layout A, main color teal; border details like canvas straps and stitches.
5. Layout A, main color golden yellow; border details like a military document folder with metal corners.
6. Layout B, main color dark blood red; border details like cracked concrete and scratched claw marks.
7. Layout C, main color indigo blue; border details like a torn emergency notice held by tape.
8. Layout D, main color dark teal; a survival backpack fabric theme, with seams and buckles in the border.
9. Layout D, main color dark blood red; cracked concrete theme, with claw scratches in the border.
10. Layout D, main color indigo blue; emergency warning theme, with diagonal hazard stripes in the border.

Exactly 10 cards, 5 per row, all blank, on flat magenta #FF00FF.
```

## Folha 2: itens das cartas

```
A sprite sheet of 25 separate item illustrations for the cards of a zombie survival board game, arranged in a strict grid of 5 columns and 5 rows, 25 cells in total, all cells the same size, with wide empty gaps between them.

Each cell contains ONE isolated object only, centered, complete, not touching or crossing the cell edges, filling about 80% of the cell. Long objects are placed diagonally, from bottom left to top right, to fill the cell. No people, no hands unless requested, no scenery, no floor, no shadow on the background, no frame, no card, no cell lines, no text, no letters, no numbers, no brand logos.

BACKGROUND: the whole image, including all gaps and the holes inside the objects, is ONE flat solid pure magenta color (#FF00FF), perfectly uniform, so it can be removed with a chroma key. No glow or reflection of magenta on the objects. Do not use magenta, pink or purple on any object.

STYLE: hand-drawn 2D cartoon board game art, clean dark navy outline of the same thickness around every object, flat slightly muted colors, cel shading with at most two flat tones per color, no gradients, no glow, no photorealism. Used and worn, improvised survival gear. Light from the top left. Simple bold shapes that stay readable at very small size. No blood.

Cells, left to right, top to bottom:
Row 1:
1. a clenched fist wrapped in cloth strips, seen from the front, cut at the wrist by a sleeve cuff
2. a rusty iron pipe with a bent threaded joint at one end
3. a kitchen knife with a wide blade and a taped handle
4. a red crowbar with a curved claw end
5. a wooden baseball bat with tape on the grip and a few nails
Row 2:
6. a red fire axe with a wooden handle
7. an orange chainsaw with a long toothed bar
8. a black semi-automatic pistol, side view
9. a pump-action shotgun with a wooden stock, side view
10. a wooden crossbow with a loaded bolt
Row 3:
11. a hunting rifle with a scope, side view
12. a roll of white bandage, partly unrolled
13. a white first aid case with a red cross
14. a tall energy drink can, green and yellow, with a lightning bolt shape
15. an open olive green ammo box full of brass bullets
Row 4:
16. a red metal fuel jerrycan with a spout
17. a stack of three wooden planks with a few loose nails
18. a glass bottle with orange liquid and a burning rag in the neck
19. a round twin-bell alarm clock, ringing, with small motion lines
20. a dark blue protective tactical vest with pockets
Row 5:
21. a yellow handheld flashlight, turned off, no light beam
22. a broken piece of a metal radio antenna with a small dish and loose cables
23. a bus ignition key on a ring with a plain yellow tag
24. a blue plastic water-drum style jug filled with diesel, with a handle and a black cap
25. a sealed glass laboratory tube with bright green liquid, inside a metal holder

Exactly 25 isolated objects, 5 per row, on flat magenta #FF00FF.
```

## Folha 3: sobreviventes e zumbis

Os zumbis servem às cartas e às peças do mapa. Os Errantes têm 4 versões e o Farejador e o Gritador, 2, para um bando não parecer feito de cópias.

```
A sprite sheet of 16 separate full-body characters for a zombie survival board game, arranged in a strict grid of 4 columns and 4 rows, 16 cells in total, all cells the same size, with wide empty gaps between them.

Each cell contains ONE isolated character only, centered, complete from head to feet, not touching or crossing the cell edges, filling about 85% of the cell height. No scenery, no floor, no shadow on the background, no base, no frame, no cell lines, no text, no letters, no numbers, no logos.

BACKGROUND: the whole image, including all gaps and the spaces between arms and legs, is ONE flat solid pure magenta color (#FF00FF), perfectly uniform, so it can be removed with a chroma key. No glow or reflection of magenta on the characters. Do not use magenta, pink or purple on any character.

STYLE: hand-drawn 2D cartoon board game art, clean dark navy outline of the same thickness around every character, flat slightly muted colors, cel shading with at most two flat tones per color, no gradients, no glow, no photorealism. Chunky proportions: big head and hands, short sturdy body, about 3 heads tall. Three-quarter front view, light from the top left. Every character needs a very different silhouette, readable at very small size. Spooky and fun, suitable for teenagers: torn clothes and greenish gray skin on the zombies, but no blood, no gore, no exposed organs.

Cells, left to right, top to bottom:
Row 1, survivors, all adults, alert and determined, holding no weapons:
1. a woman paramedic, brown skin, dark curly hair in a bun, teal medical uniform with reflective stripes, medical shoulder bag
2. a burly middle-aged man, mechanic, tan skin, thick gray mustache, cap, stained blue overalls, tool belt
3. a young woman, delivery courier, dark skin, braids, yellow windbreaker, running shoes, large square orange delivery backpack
4. a big muscular man, security guard, light brown skin, shaved head, short beard, black uniform shirt, radio on the shoulder
Row 2:
5. survivor: a slim older woman, librarian, light skin, short gray hair, round glasses, green cardigan, satchel full of books
6. survivor: a skinny young man, radio amateur, brown skin, messy hair, large headphones, orange hoodie, backpack with a long antenna
7. zombie walker: hunched office worker with a loose tie, arms reaching forward
8. zombie walker: woman in a torn waitress apron, head tilted, dragging one leg
Row 3:
9. zombie walker: chubby man in a torn striped shirt, one shoe missing, arms hanging
10. zombie walker: old man in torn pajamas and slippers, mouth open
11. zombie sniffer: very thin and fast, crouched on all fours like a hound, oversized nose sniffing the air, long fingers
12. zombie sniffer: thin, in a torn hooded sweatshirt, crouched low and ready to leap, oversized nose
Row 4:
13. zombie screamer: huge head thrown back, enormous wide-open mouth, swollen throat, tiny body
14. zombie screamer: long-haired, both hands on the cheeks, enormous wide-open mouth, swollen throat
15. zombie armored: riot police gear, helmet with cracked visor, heavy chest plate, large cracked shield with no writing
16. zombie colossus: gigantic hulking brute, tiny head, massive shoulders and fists, torn shirt, a chain around the torso, filling the whole cell

Exactly 16 isolated characters, 4 per row, on flat magenta #FF00FF.
```

## Folha 4: eventos, bônus e símbolos

```
A sprite sheet of 20 separate illustrated emblems for the cards of a zombie survival board game, arranged in a strict grid of 5 columns and 4 rows, 20 cells in total, all cells the same size, with wide empty gaps between them.

Each cell contains ONE compact isolated emblem only: a single object or a small tight group of objects, centered, complete, not touching or crossing the cell edges, filling about 80% of the cell. No scenery behind, no floor, no shadow on the background, no frame, no circle or badge around it, no cell lines, no text, no letters, no numbers.

BACKGROUND: the whole image, including all gaps, is ONE flat solid pure magenta color (#FF00FF), perfectly uniform, so it can be removed with a chroma key. No glow, no transparency and no reflection of magenta on the emblems. Smoke, fog, light and water are drawn as solid flat shapes with outlines. Do not use magenta, pink or purple on any emblem.

STYLE: hand-drawn 2D cartoon board game art, clean dark navy outline of the same thickness around every emblem, flat slightly muted colors, cel shading with at most two flat tones per color, no gradients, no glow, no photorealism. Light from the top left. Simple bold shapes that stay readable at small size. No blood, no gore.

Cells, left to right, top to bottom:
Row 1:
1. strange silence: a lonely street lamp with a crow sitting on it
2. car alarm: a small red car with flashing headlights and sound waves
3. fog: a road sign with a blank face, half covered by thick solid fog clouds
4. blackout: a broken light bulb with an unplugged cord
5. heavy rain: a dark storm cloud with thick raindrops and a lightning bolt
Row 2:
6. lost box: an open wooden supply crate with a bandage roll and bullets sticking out
7. adrenaline: an anatomical-cartoon heart shape crossed by a lightning bolt
8. old hinges: a wooden door hanging crooked from a broken rusty hinge
9. restless horde: three gray-green zombie hands reaching up together
10. blocked road: a striped orange and white barricade with a traffic cone and a tire
Row 3:
11. distant scream: a gray-green zombie head in profile, screaming, with sound waves
12. catching breath: a water canteen with a folded blanket
13. haste: a running shoe with small wings and speed lines
14. toughness: a sturdy metal shield with a red heart on it
15. aim: a round red and white target with a bullet hole in the exact center
Row 4:
16. a full olive green survival backpack with a rolled sleeping bag on top, front view
17. a front-facing zombie head, gray-green skin, one eye bigger than the other, crooked teeth
18. a red emergency siren lamp on a metal base, with solid flat light rays
19. a radio studio microphone with a small broadcasting antenna behind it
20. a laboratory microscope with a green test tube beside it

Exactly 20 isolated emblems, 5 per row, on flat magenta #FF00FF.
```

## Folha 5: carros e ônibus, vistos de cima

```
A sprite sheet of 12 separate vehicles and road objects for the map of a board game, arranged in a strict grid of 3 columns and 4 rows, 12 cells in total. All cells are the same size and twice as wide as they are tall, with wide empty gaps between them.

VIEW: strict top-down view, exactly from above, like a floor plan: only roofs, hoods, trunks and windshields are visible, never the sides or the wheels' faces. No perspective, no isometric angle. Every vehicle is perfectly horizontal, with its FRONT POINTING TO THE RIGHT.

Each cell contains ONE isolated subject only, centered, complete, not touching or crossing the cell edges, filling about 90% of the cell width. No road, no scenery, no shadow on the background, no frame, no cell lines, no text, no letters, no numbers, no logos, no people.

BACKGROUND: the whole image, including all gaps, is ONE flat solid pure magenta color (#FF00FF), perfectly uniform, so it can be removed with a chroma key. No reflection of magenta on glass or metal. Do not use magenta, pink or purple on any subject.

STYLE: hand-drawn 2D cartoon board game map art, clean thin dark navy outlines, flat slightly muted colors with at most two flat tones per color, no gradients, no glow, no photorealism. Abandoned look: dust, scratches, a cracked windshield, a few leaves. Windows are dark blue-gray.

Vehicles 1 to 10 all have the same length and width, about 2 times longer than wide.

Cells, left to right, top to bottom:
Row 1:
1. red sedan
2. blue hatchback
3. yellow taxi with a blank roof sign
Row 2:
4. green pickup truck with a few boxes in the open bed
5. white van with a roof rack
6. black and white police car with a red and blue light bar
Row 3:
7. white ambulance with an orange stripe and a red cross on the roof
8. orange station wagon with suitcases tied on the roof
9. gray sedan with the driver door and the trunk open
Row 4:
10. burned-out dark car wreck, rusty, with no glass
11. a long yellow city bus with two roof hatches, about 2.6 times longer than wide
12. a long straight road barricade, a horizontal row of orange and white striped barriers

Exactly 12 isolated subjects, 3 per row, on flat magenta #FF00FF.
```

## Folha 6: ícone do lobby

Esta é em pixel art e já vem com moldura, como os ícones dos outros jogos.

```
A single square game icon in detailed 16-bit pixel art, with crisp visible square pixels, dark outlines and rich saturated colors.

The icon is a square illustration inside a thick pixel art frame with rounded corners, made of dark red metal with small bolts and a lighter red inner edge. The scene fills the frame completely.

SCENE: a big red emergency siren lamp shining in the foreground, held up high by a determined survivor with large headphones, an orange hoodie and a backpack with an antenna. Behind the survivor, three funny gray-green cartoon zombies reach out their arms. In the background, dark city buildings under a deep teal night sky with a big pale yellow moon. Simple composition, few large elements, readable when reduced to 80 pixels. Spooky and fun, no blood, no gore.

No text, no letters, no numbers, no watermark.

The icon is centered, seen perfectly flat from the front, filling about 85% of the image. Everything outside the frame is ONE flat solid pure magenta color (#FF00FF), perfectly uniform, with no shadow and no glow, so it can be removed with a chroma key. Do not use magenta, pink or purple anywhere in the icon.
```

## Nomes dos arquivos (para o Claude, no recorte)

Na ordem das células, da esquerda para a direita e de cima para baixo:

1. `molduras/`: melee, shooting, healing, utility, mission, zombie, event, back-items, back-zombies, back-events
2. `itens/` (`ItemKind`): fist, pipe, knife, crowbar, bat, axe, chainsaw, pistol, shotgun, crossbow, rifle, bandage, medkit, energy, ammo, fuel, planks, molotov, alarm, vest, flashlight, antenna, key, canister, sample
3. `sobreviventes/` (`CharacterId`): iris, tonho, dara, ramiro, lucia, caique; `zumbis/` (`ZombieKind`): walker-1 a walker-4, sniffer-1, sniffer-2, screamer-1, screamer-2, armored, colossus
4. `eventos/` (`EventId`): silence, car_alarm, fog, blackout, rain, box, adrenaline, hinges, restless, roadblock, cry, breath; `simbolos/`: perk-energy, perk-health, perk-dice, back-items, back-zombies, back-events, radio, sample
5. `veiculos/`: car-1 a car-10, bus, barrier
6. `hub-icon.webp`

As cartas de zumbi usam os desenhos dos tipos que chegam; a carta em que ninguém aparece usa `eventos/silence`. A frente de utilidade é verde-azulada, e não roxa como hoje em `cards.tsx`, para o roxo não ser apagado junto com o magenta.
