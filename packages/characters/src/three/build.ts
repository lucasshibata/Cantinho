import * as THREE from "three";
import type { CharacterKind } from "../catalog";
import { add, at, ball, capsule, cone, cylinder, flat, pair, shade, toon } from "./parts";

/*
 * Chibi character: short legs, round body wearing the player's color, big head.
 * Every animal shares the skeleton below and adds its own details in LOOKS.
 * Units: the character is ~1.45 tall, stands on y = 0 and faces +z.
 */

const HEAD_R = 0.42;
const HEAD_Y = 1.02;
const EYE_DARK = "#24132f";
const CHEEK = "#ff8fb1";

/** Handles the animation rig needs. */
export interface CharacterParts {
  root: THREE.Group;
  /** Torso + head + arms (squashes and bobs). Legs stay on the ground. */
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  eyes: THREE.Object3D[];
  tail: THREE.Group | null;
}

interface DecorContext {
  head: THREE.Group;
  body: THREE.Group;
  /** Attach point on the back of the body (tails, shells, wings). */
  back: THREE.Group;
  skin: string;
  outfit: THREE.Color;
  /** Eyes drawn by `decorate` register here so they blink. */
  eyes: THREE.Object3D[];
  setTail(tail: THREE.Group): void;
}

interface Look {
  skin: string;
  hands?: string;
  feet?: string;
  headScale?: [number, number, number];
  /** Eyes are drawn by `decorate` (e.g. the frog's eyes on top of the head). */
  customEyes?: boolean;
  eyeY?: number;
  eyeSpread?: number;
  muzzle?: { color: string; nose: string; width?: number };
  /** Small nose straight on the face (no muzzle). */
  nose?: string;
  mouth?: "smile" | "wide" | "none";
  decorate?(ctx: DecorContext): void;
}

/** z of the head surface at (x, y), for placing things on the face. */
function surface(x: number, y: number, r = HEAD_R): number {
  return Math.sqrt(Math.max(0, r * r - x * x - y * y));
}

function eye(size = 1): THREE.Group {
  const group = new THREE.Group();
  add(
    group,
    at(ball(0.062 * size, flat(EYE_DARK), 16), 0, 0, 0, { sz: 0.6 }),
    at(ball(0.022 * size, flat("#ffffff"), 10), 0.018 * size, 0.024 * size, 0.03 * size),
  );
  return group;
}

/** Smile arc (∪). The geometry is flipped, not the mesh: `at()` resets mesh rotations. */
function smile(width = 0.045): THREE.Mesh {
  const geometry = new THREE.TorusGeometry(width, 0.013, 8, 18, Math.PI);
  geometry.rotateZ(Math.PI);
  return new THREE.Mesh(geometry, flat(EYE_DARK));
}

/* ---------- Reusable animal features ---------- */

function pointyEars(
  ctx: DecorContext,
  color: string,
  inner: string,
  {
    height = 0.26,
    radius = 0.13,
    spread = 0.25,
    tilt = 0.35,
    tip,
  }: {
    height?: number;
    radius?: number;
    spread?: number;
    tilt?: number;
    tip?: string;
  } = {},
): void {
  for (const ear of pair((side) => {
    const group = at(new THREE.Group(), side * spread, 0.3, -0.02, { rz: -side * tilt });
    add(
      group,
      at(cone(radius, height, toon(color)), 0, height / 2, 0, { sz: 0.55 }),
      at(cone(radius * 0.55, height * 0.65, toon(inner)), 0, height * 0.38, 0.045, { sz: 0.3 }),
    );
    if (tip)
      add(
        group,
        at(cone(radius * 0.45, height * 0.32, toon(tip)), 0, height * 0.86, 0, { sz: 0.6 }),
      );
    return group;
  })) {
    ctx.head.add(ear);
  }
}

function roundEars(
  ctx: DecorContext,
  color: string,
  inner: string,
  { radius = 0.12, x = 0.3, y = 0.3 }: { radius?: number; x?: number; y?: number } = {},
): void {
  for (const ear of pair((side) => {
    const group = at(new THREE.Group(), side * x, y, -0.02);
    add(
      group,
      at(ball(radius, toon(color)), 0, 0, 0, { sz: 0.6 }),
      at(ball(radius * 0.6, toon(inner)), 0, -radius * 0.05, radius * 0.4, { sz: 0.35 }),
    );
    return group;
  })) {
    ctx.head.add(ear);
  }
}

function floppyEars(ctx: DecorContext, color: string): void {
  for (const ear of pair((side) =>
    at(ball(0.15, toon(color)), side * 0.4, 0.02, -0.02, {
      sx: 0.6,
      sy: 1.45,
      sz: 0.45,
      rz: side * 0.35,
    }),
  )) {
    ctx.head.add(ear);
  }
}

function tail(ctx: DecorContext, ...parts: THREE.Object3D[]): void {
  const group = new THREE.Group();
  add(group, ...parts);
  ctx.back.add(group);
  ctx.setTail(group);
}

/* ---------- The 16 animals ---------- */

const LOOKS: Record<CharacterKind, Look> = {
  dog: {
    skin: "#c98a4b",
    muzzle: { color: "#f6e2c6", nose: "#3a2418" },
    decorate(ctx) {
      floppyEars(ctx, "#7a4a26");
      ctx.head.add(at(ball(0.1, toon("#f6e2c6")), -0.16, 0.08, 0.33, { sz: 0.35 }));
      tail(ctx, at(capsule(0.05, 0.16, toon(ctx.skin)), 0, 0.08, -0.04, { rx: -0.7 }));
    },
  },
  cat: {
    skin: "#a9b2c6",
    nose: "#ff8fb1",
    decorate(ctx) {
      pointyEars(ctx, ctx.skin, "#ffc2d4", { height: 0.22, radius: 0.14, spread: 0.24 });
      for (const side of [1, -1]) {
        for (const dy of [-0.06, -0.1]) {
          ctx.head.add(
            at(cylinder(0.006, 0.006, 0.18, flat("#4b4a63")), side * 0.26, dy, 0.33, {
              rz: Math.PI / 2 + side * (dy + 0.08) * 2,
            }),
          );
        }
      }
      for (const x of [-0.08, 0, 0.08]) {
        ctx.head.add(at(capsule(0.016, 0.06, toon("#7d869c")), x, 0.33, 0.22, { rx: 0.6 }));
      }
      tail(ctx, at(capsule(0.045, 0.34, toon(ctx.skin)), 0, 0.18, -0.06, { rx: -0.45 }));
    },
  },
  fox: {
    skin: "#f07b2c",
    muzzle: { color: "#fff4ea", nose: "#2a1a1a", width: 0.9 },
    decorate(ctx) {
      pointyEars(ctx, ctx.skin, "#fff4ea", { height: 0.3, radius: 0.14, tip: "#3a2418" });
      tail(
        ctx,
        at(ball(0.14, toon(ctx.skin)), 0, 0.1, -0.12, { sx: 0.8, sy: 0.8, sz: 1.7, rx: -0.6 }),
        at(ball(0.09, toon("#fff4ea")), 0, 0.24, -0.3, { sz: 1.2, rx: -0.6 }),
      );
    },
  },
  panda: {
    skin: "#f7f7f4",
    hands: "#26232b",
    feet: "#26232b",
    nose: "#26232b",
    decorate(ctx) {
      roundEars(ctx, "#26232b", "#3c3842", { radius: 0.12, x: 0.3, y: 0.31 });
      for (const side of [1, -1]) {
        ctx.head.add(
          at(ball(0.085, toon("#26232b")), side * 0.15, 0.03, surface(0.15, 0.03) - 0.04, {
            sx: 1,
            sy: 1.25,
            sz: 0.45,
            rz: side * -0.5,
          }),
        );
      }
    },
  },
  frog: {
    skin: "#6cc24a",
    feet: "#4f9c34",
    headScale: [1.15, 0.85, 1],
    customEyes: true,
    mouth: "wide",
    decorate(ctx) {
      for (const side of [1, -1]) {
        const bulge = at(new THREE.Group(), side * 0.17, 0.33, 0.12);
        const pupil = at(eye(1.05), 0, 0.01, 0.135);
        add(
          bulge,
          ball(0.13, toon(ctx.skin)),
          at(ball(0.095, toon("#ffffff")), 0, 0.01, 0.06),
          pupil,
        );
        ctx.eyes.push(pupil);
        ctx.head.add(bulge);
      }
      ctx.head.add(at(ball(0.06, toon("#a6e086")), 0, -0.2, 0.33, { sx: 2.4, sy: 0.6, sz: 0.4 }));
    },
  },
  monkey: {
    skin: "#8b5a3c",
    hands: "#f0c9a0",
    muzzle: { color: "#f0c9a0", nose: "#5a3424", width: 1.05 },
    decorate(ctx) {
      roundEars(ctx, ctx.skin, "#f0c9a0", { radius: 0.13, x: 0.42, y: 0.02 });
      for (const side of [1, -1]) {
        ctx.head.add(at(ball(0.13, toon("#f0c9a0")), side * 0.12, 0.06, 0.31, { sz: 0.5 }));
      }
      tail(ctx, at(capsule(0.04, 0.32, toon(ctx.skin)), 0, 0.14, -0.08, { rx: -0.9 }));
    },
  },
  lion: {
    skin: "#f4bd4f",
    muzzle: { color: "#fde8b5", nose: "#6b3b20" },
    decorate(ctx) {
      const mane = new THREE.Group();
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2;
        mane.add(
          at(
            ball(0.15, toon(i % 2 ? "#c0682a" : "#d97b30")),
            Math.cos(angle) * 0.4,
            Math.sin(angle) * 0.4,
            -0.1,
          ),
        );
      }
      ctx.head.add(mane);
      roundEars(ctx, ctx.skin, "#fde8b5", { radius: 0.09, x: 0.27, y: 0.3 });
      tail(
        ctx,
        at(capsule(0.03, 0.3, toon(ctx.skin)), 0, 0.12, -0.06, { rx: -0.6 }),
        at(ball(0.07, toon("#c0682a")), 0, 0.27, -0.16),
      );
    },
  },
  tiger: {
    skin: "#f59a32",
    muzzle: { color: "#fff6ea", nose: "#ff7f9c" },
    decorate(ctx) {
      roundEars(ctx, ctx.skin, "#fff6ea", { radius: 0.1, x: 0.29, y: 0.31 });
      const stripe = toon("#2b1d1d");
      ctx.head.add(at(capsule(0.022, 0.12, stripe), 0, 0.3, 0.28, { rx: 0.8 }));
      for (const side of [1, -1]) {
        ctx.head.add(
          at(capsule(0.02, 0.08, stripe), side * 0.1, 0.3, 0.27, { rx: 0.8, rz: side * 0.3 }),
        );
        for (const dy of [0.02, -0.08]) {
          ctx.head.add(
            at(capsule(0.02, 0.09, stripe), side * 0.39, dy, 0.12, {
              rz: Math.PI / 2,
              ry: side * 0.4,
            }),
          );
        }
      }
      tail(
        ctx,
        at(capsule(0.045, 0.3, toon(ctx.skin)), 0, 0.15, -0.05, { rx: -0.5 }),
        at(ball(0.05, stripe), 0, 0.28, -0.13),
      );
    },
  },
  koala: {
    skin: "#a3a9b1",
    decorate(ctx) {
      roundEars(ctx, ctx.skin, "#f4e4ea", { radius: 0.18, x: 0.4, y: 0.22 });
      ctx.head.add(
        at(ball(0.075, toon("#3b3440")), 0, -0.07, 0.41, { sx: 0.95, sy: 1.25, sz: 0.7 }),
      );
    },
  },
  pig: {
    skin: "#f9b2c6",
    decorate(ctx) {
      pointyEars(ctx, ctx.skin, "#f48aa8", { height: 0.16, radius: 0.12, spread: 0.28, tilt: 0.6 });
      const snout = at(new THREE.Group(), 0, -0.08, 0.4, { rx: Math.PI / 2 });
      add(
        snout,
        cylinder(0.1, 0.1, 0.07, toon("#f48aa8")),
        at(ball(0.022, flat("#8a3b52")), 0.035, -0.036, 0),
        at(ball(0.022, flat("#8a3b52")), -0.035, -0.036, 0),
      );
      ctx.head.add(snout);
      tail(
        ctx,
        at(
          new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.018, 8, 16), toon(ctx.skin)),
          0,
          0.06,
          -0.04,
        ),
      );
    },
  },
  octopus: {
    skin: "#b26ee8",
    headScale: [1, 1.12, 1],
    mouth: "smile",
    decorate(ctx) {
      for (const [x, y, z] of [
        [0.26, 0.26, 0.24],
        [-0.3, 0.2, 0.22],
        [0.08, 0.38, 0.17],
      ] as const) {
        ctx.head.add(at(ball(0.035, toon("#d9a7ff")), x, y, z, { sz: 0.4 }));
      }
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 + 0.5;
        const tentacle = at(new THREE.Group(), Math.cos(angle) * 0.3, -0.3, Math.sin(angle) * 0.3, {
          ry: -angle + Math.PI / 2,
        });
        add(
          tentacle,
          at(capsule(0.06, 0.14, toon(ctx.skin)), 0, -0.04, 0.05, { rx: 0.9 }),
          at(ball(0.055, toon(ctx.skin)), 0, -0.1, 0.13),
        );
        ctx.head.add(tentacle);
      }
    },
  },
  unicorn: {
    skin: "#fdf6ff",
    muzzle: { color: "#f3dcff", nose: "#c98bd9", width: 1.05 },
    decorate(ctx) {
      pointyEars(ctx, ctx.skin, "#ffc2e2", { height: 0.18, radius: 0.1, spread: 0.27, tilt: 0.5 });
      const horn = at(new THREE.Group(), 0, 0.36, 0.17, { rx: 0.35 });
      add(horn, at(cone(0.065, 0.3, toon("#ffd34d")), 0, 0.15, 0));
      for (let i = 0; i < 3; i++) {
        horn.add(
          at(
            new THREE.Mesh(
              new THREE.TorusGeometry(0.05 - i * 0.013, 0.008, 6, 16),
              toon("#f5b52f"),
            ),
            0,
            0.05 + i * 0.07,
            0,
            { rx: Math.PI / 2 },
          ),
        );
      }
      ctx.head.add(horn);
      const mane = ["#ff8fc8", "#b78bff", "#6fd8ff", "#ffd34d", "#ff8fc8"];
      mane.forEach((color, i) => {
        const angle = 0.4 + i * 0.42;
        ctx.head.add(
          at(ball(0.12, toon(color)), 0, Math.cos(angle) * 0.4, -Math.sin(angle) * 0.4 + 0.02, {
            sx: 0.75,
          }),
        );
      });
      tail(ctx, at(ball(0.12, toon("#b78bff")), 0, 0.02, -0.1, { sx: 0.7, sz: 1.5, rx: 0.5 }));
    },
  },
  penguin: {
    skin: "#2b2f4a",
    hands: "#2b2f4a",
    feet: "#ffa62b",
    decorate(ctx) {
      // White heart-shaped face (two lobes and a chin) with the eyes on top of it.
      for (const side of [1, -1]) {
        ctx.head.add(
          at(ball(0.19, toon("#ffffff")), side * 0.12, -0.02, 0.29, { sy: 1.05, sz: 0.6 }),
        );
        const e = at(eye(), side * 0.14, 0.05, 0.4);
        ctx.head.add(e);
        ctx.eyes.push(e);
      }
      ctx.head.add(at(ball(0.15, toon("#ffffff")), 0, -0.13, 0.33, { sx: 1.1, sy: 0.8, sz: 0.55 }));
      ctx.head.add(
        at(cone(0.06, 0.13, toon("#ffa62b")), 0, -0.07, 0.47, { rx: Math.PI / 2, sx: 1.3 }),
      );
    },
    customEyes: true,
    mouth: "none",
  },
  turtle: {
    skin: "#86cf7c",
    mouth: "wide",
    decorate(ctx) {
      const shell = at(new THREE.Group(), 0, 0.1, -0.12);
      add(
        shell,
        at(ball(0.36, toon("#5b8c3a")), 0, 0, 0, { sz: 0.75 }),
        at(
          new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 28), toon("#d7c27a")),
          0,
          0,
          0.06,
        ),
      );
      for (const [x, y] of [
        [0, 0.12],
        [0.15, -0.05],
        [-0.15, -0.05],
        [0, -0.18],
      ] as const) {
        shell.add(at(ball(0.1, toon("#7aab52")), x, y, -0.22, { sz: 0.35 }));
      }
      ctx.back.add(shell);
      for (const [x, y] of [
        [0.2, 0.24],
        [-0.12, 0.3],
      ] as const) {
        ctx.head.add(at(ball(0.045, toon("#6db462")), x, y, surface(x, y) - 0.02, { sz: 0.4 }));
      }
    },
  },
  dino: {
    skin: "#5cc47f",
    feet: "#3f9a5d",
    decorate(ctx) {
      ctx.head.add(
        at(ball(0.2, toon("#78d897")), 0, -0.12, 0.28, { sx: 1.45, sy: 0.75, sz: 0.85 }),
      );
      for (const side of [1, -1]) {
        ctx.head.add(at(ball(0.018, flat("#24402d")), side * 0.06, -0.06, 0.45));
      }
      ctx.head.add(at(smile(0.08), 0, -0.13, 0.445, { rx: -0.3 }));
      const spike = toon("#f6c445");
      [0.42, 0.3, 0.12].forEach((y, i) => {
        ctx.head.add(
          at(cone(0.07, 0.15, spike), 0, y + 0.04, -0.12 - i * 0.12, { rx: -0.4 - i * 0.35 }),
        );
      });
      for (let i = 0; i < 3; i++) {
        ctx.back.add(at(cone(0.06, 0.13, spike), 0, 0.5 - i * 0.16, -0.02, { rx: -1.2 }));
      }
      tail(ctx, at(cone(0.13, 0.42, toon(ctx.skin)), 0, -0.02, -0.18, { rx: -1.85 }));
    },
    mouth: "none",
  },
  bee: {
    skin: "#ffd23f",
    hands: "#2b2333",
    decorate(ctx) {
      for (const side of [1, -1]) {
        const antenna = at(new THREE.Group(), side * 0.12, 0.36, 0.05, { rz: -side * 0.35 });
        add(
          antenna,
          at(cylinder(0.012, 0.012, 0.22, toon("#2b2333")), 0, 0.11, 0),
          at(ball(0.045, toon("#2b2333")), 0, 0.23, 0),
        );
        ctx.head.add(antenna);
        ctx.back.add(
          at(ball(0.2, toon("#dff4ff", 0.75)), side * 0.2, 0.42, -0.06, {
            sx: 0.5,
            sy: 1,
            sz: 0.12,
            ry: side * 0.5,
            rz: -side * 0.6,
          }),
        );
      }
      ctx.head.add(
        at(
          new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.035, 8, 32), toon("#2b2333")),
          0,
          0.22,
          -0.02,
          { rx: Math.PI / 2 - 0.15 },
        ),
      );
      tail(ctx, at(cone(0.04, 0.1, toon("#2b2333")), 0, -0.12, -0.04, { rx: -Math.PI / 2 - 0.4 }));
    },
  },
};

function buildFace(head: THREE.Group, look: Look): THREE.Object3D[] {
  const eyes: THREE.Object3D[] = [];
  const eyeY = look.eyeY ?? 0.05;
  const spread = look.eyeSpread ?? 0.15;
  if (!look.customEyes) {
    for (const side of [1, -1]) {
      const e = at(eye(), side * spread, eyeY, surface(spread, eyeY) - 0.015);
      head.add(e);
      eyes.push(e);
    }
  }
  for (const side of [1, -1]) {
    head.add(
      at(ball(0.06, toon(CHEEK)), side * 0.25, -0.09, surface(0.25, -0.09) - 0.02, {
        sy: 0.6,
        sz: 0.3,
      }),
    );
  }

  if (look.muzzle) {
    const width = look.muzzle.width ?? 1;
    const z = surface(0, -0.1) - 0.05;
    head.add(
      at(ball(0.16, toon(look.muzzle.color)), 0, -0.1, z, { sx: 1.25 * width, sy: 0.85, sz: 0.75 }),
    );
    head.add(
      at(ball(0.05, toon(look.muzzle.nose)), 0, -0.05, z + 0.11, { sx: 1.35, sy: 0.9, sz: 0.8 }),
    );
    if (look.mouth !== "none") head.add(at(smile(0.04), 0, -0.12, z + 0.112, { rx: -0.25 }));
    return eyes;
  }
  if (look.nose) head.add(at(ball(0.03, toon(look.nose)), 0, -0.06, surface(0, -0.06)));
  if (look.mouth === "wide") head.add(at(smile(0.085), 0, -0.1, surface(0, -0.1) - 0.005));
  else if (look.mouth !== "none") head.add(at(smile(0.042), 0, -0.13, surface(0, -0.13) - 0.005));
  return eyes;
}

function buildLimb(
  x: number,
  y: number,
  radius: number,
  length: number,
  limb: THREE.Material,
  end: THREE.Material,
  endScale: THREE.Vector3Tuple,
  endOffset: number,
): THREE.Group {
  const pivot = at(new THREE.Group(), x, y, 0);
  add(
    pivot,
    at(capsule(radius, length, limb), 0, -(length / 2 + radius * 0.4), 0),
    at(ball(radius * 1.15, end), 0, -(length + radius * 0.9), endOffset, {
      sx: endScale[0],
      sy: endScale[1],
      sz: endScale[2],
    }),
  );
  return pivot;
}

/** Builds the meshes of one character. `outfit` is the player's color. */
export function buildCharacter(
  kind: CharacterKind,
  outfit: THREE.ColorRepresentation,
): CharacterParts {
  const look = LOOKS[kind];
  const outfitColor = new THREE.Color(outfit);
  const root = new THREE.Group();
  const body = new THREE.Group();
  const head = at(new THREE.Group(), 0, HEAD_Y, 0);
  const back = at(new THREE.Group(), 0, 0.42, -0.26);
  let tailGroup: THREE.Group | null = null;

  const outfitMat = toon(outfitColor);
  const pants = toon(shade(outfitColor, 0.72));
  const shoes = toon(look.feet ?? shade(outfitColor, 0.45));
  const hands = toon(look.hands ?? look.skin);

  // Legs (pivot at the hip) stay out of `body` so the body can squash over them.
  const legL = buildLimb(0.13, 0.3, 0.095, 0.1, pants, shoes, [1, 0.62, 1.35], 0.04);
  const legR = buildLimb(-0.13, 0.3, 0.095, 0.1, pants, shoes, [1, 0.62, 1.35], 0.04);

  add(
    body,
    at(ball(0.33, outfitMat, 28), 0, 0.5, 0, { sx: 1, sy: 1.05, sz: 0.88 }),
    // Collar and a round "badge" make the outfit read as clothes, not skin.
    at(
      new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24), toon(shade(outfitColor, 1.25))),
      0,
      0.8,
      0,
      {
        rx: Math.PI / 2,
      },
    ),
    at(ball(0.06, toon("#ffffff")), 0.12, 0.6, 0.27, { sz: 0.3 }),
    back,
  );

  const armL = buildLimb(0.28, 0.66, 0.075, 0.18, outfitMat, hands, [1, 1, 1], 0);
  const armR = buildLimb(-0.28, 0.66, 0.075, 0.18, outfitMat, hands, [1, 1, 1], 0);
  add(body, armL, armR);

  const headShape = look.headScale ?? [1.05, 0.95, 1];
  head.add(
    at(ball(HEAD_R, toon(look.skin), 32), 0, 0, 0, {
      sx: headShape[0],
      sy: headShape[1],
      sz: headShape[2],
    }),
  );
  const eyes = buildFace(head, look);
  look.decorate?.({
    head,
    body,
    back,
    skin: look.skin,
    outfit: outfitColor,
    eyes,
    setTail: (group) => {
      tailGroup = group;
    },
  });
  body.add(head);
  add(root, legL, legR, body);

  return { root, body, head, armL, armR, legL, legR, eyes, tail: tailGroup };
}
