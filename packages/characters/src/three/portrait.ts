import * as THREE from "three";
import { characterFor } from "../catalog";
import { CharacterRig } from "./rig";

/*
 * Static portraits for avatars everywhere in the UI. A page may show dozens of avatars,
 * and browsers allow only a handful of WebGL contexts, so every portrait is rendered by
 * one shared offscreen renderer into a PNG data URL and cached per avatar + color.
 */

const SIZE = 256;

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
const cache = new Map<string, Promise<string>>();
let queue: Promise<unknown> = Promise.resolve();

export function addStudioLights(target: THREE.Object3D): void {
  target.add(new THREE.HemisphereLight("#fff6ff", "#5a4a8a", 1.6));
  const key = new THREE.DirectionalLight("#ffffff", 2.2);
  key.position.set(2, 3, 4);
  target.add(key);
  const rim = new THREE.DirectionalLight("#9fe8ff", 1.2);
  rim.position.set(-3, 2, -2);
  target.add(rim);
}

function setup(): {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
} {
  if (!renderer || renderer.getContext().isContextLost()) {
    renderer?.dispose();
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.setClearColor(0x000000, 0);
  }
  if (!scene) {
    scene = new THREE.Scene();
    addStudioLights(scene);
  }
  if (!camera) {
    camera = new THREE.PerspectiveCamera(25, 1, 0.1, 20);
    camera.position.set(0.35, 1.15, 3.5);
    camera.lookAt(0, 1.02, 0);
  }
  return { renderer, scene, camera };
}

function renderNow(avatar: string, color: string): string {
  const { renderer: r, scene: s, camera: c } = setup();
  const rig = new CharacterRig(characterFor(avatar).kind, color, 0.37);
  rig.object.rotation.y = 0.1;
  rig.update(0);
  s.add(rig.object);
  try {
    r.render(s, c);
    return r.domElement.toDataURL("image/png");
  } finally {
    rig.dispose();
  }
}

/**
 * PNG data URL of the character for `avatar` wearing `color`.
 * Rejects when WebGL is unavailable (callers keep the emoji fallback).
 */
export function renderPortrait(avatar: string, color: string): Promise<string> {
  const key = `${avatar}|${color}`;
  let result = cache.get(key);
  if (!result) {
    // One render per macrotask keeps long avatar lists from freezing the page.
    result = queue.then(
      () =>
        new Promise<string>((resolve, reject) => {
          setTimeout(() => {
            try {
              resolve(renderNow(avatar, color));
            } catch (error) {
              reject(error);
            }
          }, 0);
        }),
    );
    // Failures stay cached: without WebGL every retry would fail the same way.
    queue = result.catch(() => undefined);
    cache.set(key, result);
  }
  return result;
}
