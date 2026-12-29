/**
 * Cuts the sheets of the user (3 x 2 blocks on magenta) into `blocos/<sheet>-<position>.webp`.
 * From the root of the repository: `node games/ultima-sirene/tools/cut-sheets.mjs [sheet...]`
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
const SIZE = 480;
/** Cut from each side of a block, so no magenta is left. */
const INSET = 0.008;
/** From this sheet on, the shared floor is bluish gray: warmed up here. */
const WARM_FROM = 4;

/** Stretches of the image that are not background. */
function stretches(length, magentaShare) {
  const found = [];
  let start = -1;
  for (let i = 0; i <= length; i++) {
    const drawn = i < length && magentaShare(i) < 0.9;
    if (drawn && start < 0) start = i;
    if (!drawn && start >= 0) {
      if (i - start > 50) found.push([start, i]);
      start = -1;
    }
  }
  return found;
}

/** Light grays with a touch of blue become beige; colors are left alone. */
function warm(pixels) {
  for (let i = 0; i < pixels.length; i += 3) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const light = (r + g + b) / 3;
    if (light <= 140 || b - r <= 2 || b - r >= 32 || Math.abs(g - (r + b) / 2) >= 9) continue;
    const mix = Math.min(1, (light - 140) / 25);
    [1, 0.965, 0.9].forEach((tone, c) => {
      pixels[i + c] = Math.round(pixels[i + c] * (1 - mix) + light * tone * mix);
    });
  }
}

async function cut(sheet) {
  const file = path.join(DIR, `folha-gerada-${sheet}.jpeg`);
  if (!existsSync(file)) return console.log(`sheet ${sheet}: not found`);
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const magenta = (x, y) => {
    const i = (y * width + x) * 3;
    return data[i] > 200 && data[i + 1] < 90 && data[i + 2] > 200;
  };
  const share = (count, test) => {
    let sum = 0;
    for (let i = 0; i < count; i++) if (test(i)) sum++;
    return sum / count;
  };
  const columns = stretches(width, (x) => share(height, (y) => magenta(x, y)));
  const rows = stretches(height, (y) => share(width, (x) => magenta(x, y)));
  let position = 0;
  for (const [top, bottom] of rows) {
    for (const [left, right] of columns) {
      position++;
      const inset = Math.ceil((right - left) * INSET);
      const block = await sharp(file)
        .extract({ left: left + inset, top: top + inset, width: right - left - 2 * inset, height: bottom - top - 2 * inset })
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      if (sheet >= WARM_FROM) warm(block.data);
      await sharp(block.data, { raw: { width: block.info.width, height: block.info.height, channels: 3 } })
        .resize(SIZE, SIZE, { fit: "fill", kernel: "lanczos3" })
        .webp({ quality: 88 })
        .toFile(path.join(DIR, "blocos", `${sheet}-${position}.webp`));
    }
  }
  console.log(`sheet ${sheet}: ${position} blocks`);
}

mkdirSync(path.join(DIR, "blocos"), { recursive: true });
const asked = process.argv.slice(2).map(Number);
for (const sheet of asked.length ? asked : [1, 2, 3, 4, 5, 6]) await cut(sheet);
