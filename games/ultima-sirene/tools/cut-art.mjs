/**
 * Cuts the art sheets of the user (on magenta) into transparent `.webp` files.
 * From the root of the repository: `node games/ultima-sirene/tools/cut-art.mjs [sheet...]`
 * Reads `apps/web/public/ultima-sirene/(arte|folha-gerada)-<sheet>.(png|jpeg|jpg)`. The bounds below were measured on
 * the sheets in use: a sheet drawn again may need new ones.
 */
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

// `sharp` comes with Next.js: no dependency of our own.
const store = path.resolve("node_modules/.pnpm");
const folder = readdirSync(store).find((name) => name.startsWith("sharp@"));
if (!folder) throw new Error("sharp not found: run pnpm install");
const sharp = createRequire(import.meta.url)(path.join(store, folder, "node_modules/sharp"));

const DIR = path.resolve("apps/web/public/ultima-sirene");

/** Every measure below is in 1/1400 of the width of the sheet. */
const UNIT = 1400;
const even = (count, size) => Array.from({ length: count + 1 }, (_, i) => i * size);
/** Cells from the lines between them, left to right, top to bottom: [left, top, right, bottom]. */
const grid = (xs, ys) =>
  ys.slice(1).flatMap((bottom, r) => xs.slice(1).map((right, c) => [xs[c], ys[r], right, bottom]));

const FRAMES = "melee shooting healing utility mission zombie event back-items back-zombies back-events".split(" ");
const ITEMS =
  "fist pipe knife crowbar bat axe chainsaw pistol shotgun crossbow rifle bandage medkit energy ammo fuel planks molotov alarm vest flashlight antenna key canister sample".split(" ");
const PEOPLE =
  "iris tonho dara ramiro lucia caique walker-1 walker-2 walker-3 walker-4 sniffer-1 sniffer-2 screamer-1 screamer-2 armored colossus".split(" ");
const EMBLEMS =
  "silence car_alarm fog blackout rain box adrenaline hinges restless roadblock cry breath perk-energy perk-health perk-dice back-items back-zombies back-events radio sample".split(" ");
const VEHICLES = [...Array.from({ length: 10 }, (_, i) => `car-${i + 1}`), "bus", "barrier"];

/** Buttons and panels. `shade`: how much of its light it keeps, for white text to read over it. */
const LONG = [["main", 0.85], ["good", 0.82], ["bad", 1], ["open", 0.88], ["quiet", 1], ["on", 1], ["off", 0.68], ["menu", 1], ["menu-open", 1]];
/** The fifth one, blue, has no use in the game. */
const SQUARE = [["square-good", 0.8], ["square-open", 0.85], ["square-off", 0.7], ["square-quiet", 1], null, ["square-bad", 1], ["panel", 1], ["panel-on", 1]];
const ACTIONS =
  "energy noise health attack search shout give pickup revive door-open door-closed reinforce install research depart arrow menu check cancel end-turn".split(" ");

/** Items for the cards, then the same traps seen from above for the map. */
const TRAPS = [
  ["itens", "bear_trap"], ["itens", "wire"], ["itens", "mine"], ["simbolos", "bus"],
  ["armadilhas", "bear_trap"], ["armadilhas", "wire"], ["armadilhas", "mine"], ["armadilhas", "burst"],
];

/** The square around each face: left, top, side. */
const FACES = [
  [123, 20, 118], [476, 22, 118], [824, 30, 118], [1170, 20, 120], [119, 374, 120], [477, 374, 118],
  [835, 376, 120], [1130, 380, 124], [108, 728, 126], [493, 730, 122], [882, 795, 126], [1110, 788, 126],
  [104, 1074, 122], [468, 1074, 134], [814, 1072, 126], [1116, 1066, 170],
];

/** Removes the magenta, also where it only tints the drawing: fog, glow and glass become see-through. */
function key(pixels, width, height) {
  const out = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const rgb = [pixels[i * 3], pixels[i * 3 + 1], pixels[i * 3 + 2]];
    const magenta = Math.max(0, Math.min(rgb[0], rgb[2]) - rgb[1]) / 252;
    const alpha = Math.min(1, Math.max(0, (1 - magenta - 0.08) / 0.84));
    const solid = Math.max(0.05, 1 - magenta);
    [255, 0, 255].forEach((back, c) => {
      const color = alpha === 1 ? rgb[c] : (rgb[c] - (1 - solid) * back) / solid;
      out[i * 4 + c] = Math.min(255, Math.max(0, Math.round(color)));
    });
    out[i * 4 + 3] = Math.round(alpha * 255);
  }
  return out;
}

/** The box of what is drawn inside a cell (pixels). */
function bounds({ data, width }, [left, top, right, bottom]) {
  const box = [right, bottom, left, top];
  for (let y = top; y < bottom; y++)
    for (let x = left; x < right; x++) {
      if (data[(y * width + x) * 4 + 3] < 60) continue;
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x + 1);
      box[3] = Math.max(box[3], y + 1);
    }
  return box;
}

async function load(sheet) {
  const file = ["arte", "folha-gerada"]
    .flatMap((name) => ["png", "jpeg", "jpg"].map((ext) => path.join(DIR, `${name}-${sheet}.${ext}`)))
    .find(existsSync);
  if (!file) return null;
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const scale = width / UNIT;
  const px = (box) => box.map((v, i) => Math.min(i % 2 ? height : width, Math.max(0, Math.round(v * scale))));
  return { data: key(data, width, height), width, height, px, scale };
}

const part = (art, [left, top, right, bottom]) =>
  sharp(art.data, { raw: { width: art.width, height: art.height, channels: 4 } }).extract({
    left,
    top,
    width: right - left,
    height: bottom - top,
  });

function save(image, folderName, name) {
  mkdirSync(path.join(DIR, folderName), { recursive: true });
  return image.webp({ quality: 90, alphaQuality: 95 }).toFile(path.join(DIR, folderName, `${name}.webp`));
}

/** Fades the sides and the bottom, for a drawing that was cut by its cell. */
async function feather(image) {
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const soft = width * 0.14;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const near = Math.min(x, width - 1 - x, height - 1 - y) / soft;
      if (near < 1) data[(y * width + x) * 4 + 3] *= near * near * (3 - 2 * near);
    }
  return sharp(data, { raw: { width, height, channels: 4 } });
}

/** Fog and rain were painted with some of the magenta: their pinks become blue-gray. */
async function cool(image) {
  const { data, info } = await image.raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (Math.min(r, b) <= g) continue;
    data[i] = Math.min(r, g);
    data[i + 1] = Math.round((g + Math.min(r, b)) / 2);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } });
}

const SHEETS = {
  async 1(art) {
    const cells = grid([0, 290, 563, 837, 1111, 1400], [0, 394, 788]);
    for (const [i, cell] of cells.entries())
      await save(part(art, bounds(art, art.px(cell))).resize(250, 350, { fit: "fill" }), "molduras", FRAMES[i]);
  },
  async 2(art) {
    for (const [i, cell] of grid(even(5, 280), even(5, 280)).entries())
      await save(part(art, bounds(art, art.px(cell))), "itens", ITEMS[i]);
  },
  async 3(art) {
    for (const [i, cell] of grid(even(4, 350), [0, 357, 710, 1055, 1400]).entries()) {
      const name = PEOPLE[i];
      await save(part(art, bounds(art, art.px(cell))), i < 6 ? "sobreviventes" : "zumbis", name);
      const [left, top, side] = FACES[i];
      const face = art.px([left, top, left + side, top + side]);
      await save(part(art, face).resize(128, 128, { fit: "fill" }), "rostos", name);
    }
  },
  async 4(art) {
    // Squares of magenta on white: each cell is the inside of its square.
    for (const [i, name] of EMBLEMS.entries()) {
      const left = 27 + (i % 5) * 275.7;
      const top = 27 + Math.floor(i / 5) * 274;
      const image = part(art, bounds(art, art.px([left, top, left + 244, top + 243])));
      const done = name === "fog" ? await feather(await cool(image)) : name === "rain" ? await cool(image) : image;
      await save(done, i < 12 ? "eventos" : "simbolos", name);
    }
  },
  async 5(art) {
    for (const [i, cell] of grid([0, 450, 935, 1400], [0, 235, 465, 720, 933]).entries()) {
      const box = bounds(art, art.px(cell));
      if (i >= 10) {
        await save(part(art, box), "veiculos", VEHICLES[i]);
        continue;
      }
      // Cars keep their sizes: all in the middle of the same canvas (`CAR_CANVAS` in city-art.tsx).
      const [width, height] = [Math.round(360 * art.scale), Math.round(232 * art.scale)];
      const input = await part(art, box).png().toBuffer();
      const canvas = sharp({ create: { width, height, channels: 4, background: "#0000" } });
      const placed = await canvas.composite([{ input, gravity: "center" }]).png().toBuffer();
      await save(sharp(placed), "veiculos", VEHICLES[i]);
    }
  },
  async 6(art) {
    await save(part(art, bounds(art, [0, 0, art.width, art.height])).resize(256, 256, { fit: "fill" }), ".", "hub-icon");
  },
  // The sizes of 7 and 8 are the ones `plates.ts` slices.
  async 7(art) {
    for (const [i, cell] of grid([0, 481, 919, 1400], [0, 267, 520, 787]).entries()) {
      const [name, shade] = LONG[i];
      const image = part(art, bounds(art, art.px(cell))).resize(450, 150, { fit: "fill" });
      await save(image.linear([shade, shade, shade, 1], [0, 0, 0, 0]), "botoes", name);
    }
  },
  async 8(art) {
    for (const [i, cell] of grid([0, 376, 700, 1023, 1400], [0, 394, 787]).entries()) {
      if (!SQUARE[i]) continue;
      const [name, shade] = SQUARE[i];
      const image = part(art, bounds(art, art.px(cell))).resize(300, 300, { fit: "fill" });
      await save(image.linear([shade, shade, shade, 1], [0, 0, 0, 0]), "botoes", name);
    }
  },
  async 9(art) {
    // Squares of magenta on white, as in 4.
    for (const [i, name] of ACTIONS.entries()) {
      const left = 26 + (i % 5) * 277.6;
      const top = 26 + Math.floor(i / 5) * 276.8;
      const image = part(art, bounds(art, art.px([left, top, left + 237, top + 237])));
      await save(image.resize(128, 128, { fit: "inside" }), "acoes", name);
    }
  },
  async 10(art) {
    for (const [i, cell] of grid(even(4, 350), even(2, 350)).entries())
      await save(part(art, bounds(art, art.px(cell))).resize(256, 256, { fit: "inside", withoutEnlargement: true }), ...TRAPS[i]);
  },
  // Six faces of the die in a row, and the table under them. One pixel less on each side: no pink edge.
  async 11(art) {
    const trim = ([left, top, right, bottom]) => [left + 1, top + 1, right - 1, bottom - 1];
    for (const [i, cell] of grid([0, 272, 486, 700, 914, 1128, 1400], [0, 446]).entries())
      await save(part(art, trim(bounds(art, art.px(cell)))).resize(256, 256, { fit: "fill" }), "dados", String(i + 1));
    // The size `tablePlate` slices.
    await save(part(art, trim(bounds(art, art.px([0, 446, 1400, 1400])))).resize(920, 516, { fit: "fill" }), ".", "mesa");
  },
};

const asked = process.argv.slice(2).map(Number);
for (const sheet of asked.length ? asked : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
  const art = await load(sheet);
  if (!art) console.log(`sheet ${sheet}: not found`);
  else {
    await SHEETS[sheet](art);
    console.log(`sheet ${sheet}: done`);
  }
}
