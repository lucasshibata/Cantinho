import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FACE_TEXT_SIZE, type DiceSkin, type DieFace } from "./skin";
import { FACE_TO_CAMERA, faceTurn, simulateThrow, type Throw } from "./throw";
import { DICE_GATHER_MS, DICE_THROW_MS, DICE_TUMBLE_MS } from "./timing";

/*
 * The 3D side of a throw: one transparent canvas over the whole page, shared by every game and
 * hidden while no die is flying. Seen from straight above, so a die that reaches its place looks
 * exactly like the still image in the page, which takes over from there. Import lazily (three).
 */

export interface ThrownDie {
  /** Id of the face it must land on. */
  face: string;
  /** Element in the page where it ends. */
  slot: HTMLElement;
}

const TEXTURE_SIZE = 256;
/** Dice in the air: a fraction of the smaller side of the screen, in CSS px. */
const FLYING_SIZE = { ratio: 0.15, min: 60, max: 170 };
const SHADOW_OPACITY = 0.35;
/** A die lying flat ends this thin, so its sides do not show when the image takes over. */
const FLAT = 0.02;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`die face not found: ${url}`));
    image.src = url;
  });
}

/** Writes like the page does, including `font-size-adjust` (a canvas ignores it). */
function drawText(ctx: CanvasRenderingContext2D, text: string, color: string): void {
  const style = getComputedStyle(document.body);
  let size = TEXTURE_SIZE * FACE_TEXT_SIZE;
  ctx.font = `${size}px ${style.fontFamily}`;
  const adjust = Number.parseFloat(style.getPropertyValue("font-size-adjust"));
  const xHeight = ctx.measureText("x").actualBoundingBoxAscent / size;
  if (adjust > 0 && xHeight > 0) size *= adjust / xHeight;
  ctx.font = `${size}px ${style.fontFamily}`;
  ctx.textAlign = "center";
  ctx.fillStyle = color;
  const box = ctx.measureText(text);
  const middle = (box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2;
  ctx.fillText(text, TEXTURE_SIZE / 2, TEXTURE_SIZE / 2 + middle);
}

async function faceMaterial(face: DieFace, skin: DiceSkin): Promise<THREE.MeshLambertMaterial> {
  const image = await loadImage(face.url);
  if (face.text) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TEXTURE_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("no 2d canvas");
  ctx.fillStyle = skin.edge;
  ctx.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  ctx.drawImage(image, 0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  if (face.text) drawText(ctx, face.text, skin.textColor ?? "#000");
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return new THREE.MeshLambertMaterial({ map: texture });
}

const skinMaterials = new Map<DiceSkin, Promise<THREE.MeshLambertMaterial[]>>();

function loadSkin(skin: DiceSkin): Promise<THREE.MeshLambertMaterial[]> {
  let materials = skinMaterials.get(skin);
  if (!materials) {
    materials = Promise.all(skin.faces.map((face) => faceMaterial(face, skin)));
    // A failed download may work next time.
    materials.catch(() => skinMaterials.delete(skin));
    skinMaterials.set(skin, materials);
  }
  return materials;
}

const easeInOut = (t: number): number => t * t * (3 - 2 * t);
const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));

/** Center (in units) and size (1 = as big as in the air). */
interface Place {
  x: number;
  y: number;
  size: number;
}

interface FlyingDie {
  /** Placed and flattened; the mesh inside only turns. */
  holder: THREE.Group;
  mesh: THREE.Mesh;
  slot: HTMLElement;
  turn: THREE.Quaternion;
  upright: THREE.Quaternion;
  /** Last known place, for a slot that left the page in the middle of the throw. */
  place: Place;
}

class DiceScene {
  private readonly renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly geometry = new RoundedBoxGeometry(1, 1, 1, 4, 0.13);
  private readonly shadowMaterial = new THREE.ShadowMaterial({ opacity: SHADOW_OPACITY });
  private readonly sun = new THREE.DirectionalLight("#ffffff");
  private dice: FlyingDie[] = [];
  private path: Throw | null = null;
  private startedAt = 0;
  private frame = 0;
  /** CSS px of a die in the air: one unit of the scene. */
  private unit = 1;
  private width = 1;
  private height = 1;

  constructor() {
    const canvas = this.renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.dice = "";
    canvas.style.cssText =
      "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1000;display:none";
    document.body.append(canvas);
    this.renderer.shadowMap.enabled = true;

    // A face lying flat gets ambient + sun = PI, which draws the texture in its exact colors.
    const slant = new THREE.Vector3(-4, 5, 11);
    const sunShare = 1.5;
    this.sun.position.copy(slant);
    this.sun.intensity = sunShare / slant.clone().normalize().z;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.radius = 4;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), this.shadowMaterial);
    floor.receiveShadow = true;
    this.scene.add(new THREE.AmbientLight("#ffffff", Math.PI - sunShare), this.sun, floor);
  }

  /** Sends textures and shaders to the graphics card, so the first throw does not stutter. */
  prepare(materials: readonly THREE.MeshLambertMaterial[]): void {
    for (const { map } of materials) if (map) this.renderer.initTexture(map);
    const sample = new THREE.Mesh(this.geometry, [...materials]);
    sample.castShadow = true;
    this.scene.add(sample);
    this.renderer.compile(this.scene, this.camera);
    this.scene.remove(sample);
  }

  throw(dice: readonly ThrownDie[], skin: DiceSkin, materials: THREE.Material[], at: number): void {
    this.clear();
    this.resize(dice);
    const places = dice.map((die) => this.placeOf(die.slot));
    const mean = (pick: (p: { x: number; y: number }) => number) =>
      places.reduce((sum, p) => sum + pick(p), 0) / places.length;
    const halfW = this.width / this.unit / 2;
    const halfH = this.height / this.unit / 2;
    this.path = simulateThrow({
      count: dice.length,
      halfW,
      halfH,
      target: {
        x: THREE.MathUtils.clamp(
          mean((p) => p.x),
          1.5 - halfW,
          halfW - 1.5,
        ),
        y: THREE.MathUtils.clamp(
          mean((p) => p.y),
          1 - halfH,
          halfH - 1,
        ),
      },
      random: Math.random,
    });
    const landed = this.path.frames.at(-1) ?? [];
    this.dice = dice.map((die, i) => {
      const face = Math.max(
        0,
        skin.faces.findIndex((f) => f.id === die.face),
      );
      const mesh = new THREE.Mesh(this.geometry, materials);
      mesh.castShadow = true;
      const holder = new THREE.Group();
      holder.add(mesh);
      this.scene.add(holder);
      return {
        holder,
        mesh,
        slot: die.slot,
        turn: faceTurn(landed[i]?.rotation ?? new THREE.Quaternion(), face),
        place: places[i] ?? { x: 0, y: 0, size: 1 },
        upright: FACE_TO_CAMERA[face] ?? new THREE.Quaternion(),
      };
    });
    this.startedAt = at;
    this.renderer.domElement.style.display = "block";
    this.loop();
  }

  clear(): void {
    cancelAnimationFrame(this.frame);
    for (const die of this.dice) this.scene.remove(die.holder);
    this.dice = [];
    this.path = null;
    this.renderer.domElement.style.display = "none";
  }

  private readonly loop = (): void => {
    this.draw(performance.now() - this.startedAt);
    // After the last frame the dice stay put until `clear`, while the page shows its images.
    this.frame = requestAnimationFrame(this.loop);
  };

  private resize(dice: readonly ThrownDie[]): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.width, this.height, false);
    const slot = Math.max(...dice.map((die) => die.slot.getBoundingClientRect().width));
    const { ratio, min, max } = FLYING_SIZE;
    const flying = Math.min(max, Math.max(min, Math.min(this.width, this.height) * ratio));
    this.unit = Math.max(1, flying, slot);

    // The top of a die lying down (z = 1) is where one unit measures exactly `unit` px.
    const halfH = this.height / this.unit / 2;
    const halfW = this.width / this.unit / 2;
    const distance = Math.max(halfW, halfH, 5) * 2.2;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfH / distance));
    this.camera.aspect = this.width / this.height;
    this.camera.far = distance + 10;
    this.camera.position.set(0, 0, distance + 1);
    this.camera.updateProjectionMatrix();

    const reach = Math.hypot(halfW, halfH) + 3;
    const view = this.sun.shadow.camera;
    view.left = view.bottom = -reach;
    view.right = view.top = reach;
    view.near = -reach;
    view.far = reach + 25;
    view.updateProjectionMatrix();
  }

  /** Where a slot is now (the page may have scrolled). */
  private placeOf(slot: HTMLElement): Place {
    const box = slot.getBoundingClientRect();
    return {
      x: (box.left + box.width / 2 - this.width / 2) / this.unit,
      y: (this.height / 2 - box.top - box.height / 2) / this.unit,
      size: box.width / this.unit,
    };
  }

  private draw(elapsed: number): void {
    const frames = this.path?.frames;
    if (!frames) return;
    const at = clamp01(elapsed / DICE_TUMBLE_MS) * (frames.length - 1);
    const from = frames[Math.floor(at)];
    const to = frames[Math.ceil(at)];
    const gather = clamp01((elapsed - DICE_TUMBLE_MS) / DICE_GATHER_MS);
    const move = easeInOut(gather);
    this.dice.forEach((die, i) => {
      const a = from?.[i];
      const b = to?.[i];
      if (!a || !b) return;
      const { holder, mesh } = die;
      const part = at - Math.floor(at);
      holder.position.lerpVectors(a.position, b.position, part);
      mesh.quaternion.slerpQuaternions(a.rotation, b.rotation, part).multiply(die.turn);
      holder.scale.setScalar(1);
      if (gather === 0) return;
      if (die.slot.isConnected) die.place = this.placeOf(die.slot);
      const { place } = die;
      const size = THREE.MathUtils.lerp(1, place.size, move);
      const thick = size * THREE.MathUtils.lerp(1, FLAT, move);
      holder.scale.set(size, size, thick);
      mesh.quaternion.slerp(die.upright, move);
      holder.position.set(
        THREE.MathUtils.lerp(holder.position.x, place.x, move),
        THREE.MathUtils.lerp(holder.position.y, place.y, move),
        THREE.MathUtils.lerp(holder.position.z, 1 - thick / 2, move),
      );
    });
    this.shadowMaterial.opacity = SHADOW_OPACITY * (1 - move);
    this.renderer.render(this.scene, this.camera);
  }
}

let shared: DiceScene | null = null;
/** The throw on screen; a new one replaces it. */
let current = 0;

/** Loads the faces and gets the scene ready; call it early so the first throw starts on time. */
export async function prepareDice(skin: DiceSkin): Promise<void> {
  const materials = await loadSkin(skin);
  shared ??= new DiceScene();
  shared.prepare(materials);
}

/**
 * Throws the dice; `at` (`performance.now()`) is when the throw began, so a late download shortens
 * it instead of delaying the result. Returns how to take the dice off the screen.
 */
export async function throwDice(
  dice: readonly ThrownDie[],
  skin: DiceSkin,
  at: number,
  isCancelled: () => boolean,
): Promise<() => void> {
  const materials = await loadSkin(skin);
  if (isCancelled() || dice.length === 0 || performance.now() - at > DICE_THROW_MS / 2)
    return () => undefined;
  shared ??= new DiceScene();
  const scene = shared;
  const id = ++current;
  scene.throw(dice, skin, materials, at);
  return () => {
    if (id === current) scene.clear();
  };
}
