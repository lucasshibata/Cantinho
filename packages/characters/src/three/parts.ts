import * as THREE from "three";

/*
 * three.js helpers shared by the 3D games (bowling): cel-shaded materials, studio
 * lights and geometry cleanup. The player avatars are no longer 3D: they are images.
 */

let gradient: THREE.DataTexture | null = null;

/** 3-step ramp that gives the flat, cartoon shading. */
function toonGradient(): THREE.DataTexture {
  if (!gradient) {
    const data = new Uint8Array([120, 200, 255]);
    gradient = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
    gradient.minFilter = THREE.NearestFilter;
    gradient.magFilter = THREE.NearestFilter;
    gradient.generateMipmaps = false;
    gradient.needsUpdate = true;
  }
  return gradient;
}

const toonCache = new Map<string, THREE.MeshToonMaterial>();

/** Shared cel-shaded material. Never dispose it: it is cached. */
export function toon(color: THREE.ColorRepresentation, opacity = 1): THREE.MeshToonMaterial {
  const hex = new THREE.Color(color).getHexString();
  const key = `${hex}:${opacity}`;
  let material = toonCache.get(key);
  if (!material) {
    material = new THREE.MeshToonMaterial({
      color: `#${hex}`,
      gradientMap: toonGradient(),
      transparent: opacity < 1,
      opacity,
    });
    toonCache.set(key, material);
  }
  return material;
}

/** Soft three-light rig (sky, key and rim) for a scene. */
export function addStudioLights(target: THREE.Object3D): void {
  target.add(new THREE.HemisphereLight("#fff6ff", "#5a4a8a", 1.6));
  const key = new THREE.DirectionalLight("#ffffff", 2.2);
  key.position.set(2, 3, 4);
  target.add(key);
  const rim = new THREE.DirectionalLight("#9fe8ff", 1.2);
  rim.position.set(-3, 2, -2);
  target.add(rim);
}

/** Frees the geometries under `root`. Materials are cached and kept. */
export function disposeGeometries(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) node.geometry.dispose();
  });
}
