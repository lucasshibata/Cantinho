import * as THREE from "three";

/*
 * Tiny modelling kit: toon materials (cached, shared by every character) and
 * primitive helpers. Characters are built only from spheres, capsules and cones.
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
const flatCache = new Map<string, THREE.MeshBasicMaterial>();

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

/** Unlit material (eyes, highlights). Cached too. */
export function flat(color: THREE.ColorRepresentation): THREE.MeshBasicMaterial {
  const hex = new THREE.Color(color).getHexString();
  let material = flatCache.get(hex);
  if (!material) {
    material = new THREE.MeshBasicMaterial({ color: `#${hex}` });
    flatCache.set(hex, material);
  }
  return material;
}

export function ball(radius: number, material: THREE.Material, segments = 24): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radius, segments, Math.max(8, Math.round(segments * 0.7))),
    material,
  );
}

export function capsule(radius: number, length: number, material: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 6, 14), material);
}

export function cone(radius: number, height: number, material: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(new THREE.ConeGeometry(radius, height, 18), material);
}

export function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  material: THREE.Material,
): THREE.Mesh {
  return new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 20), material);
}

export interface Placement {
  rx?: number;
  ry?: number;
  rz?: number;
  /** Uniform scale. */
  s?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

/** Positions (and optionally rotates/scales) an object, then returns it. */
export function at<T extends THREE.Object3D>(
  object: T,
  x: number,
  y: number,
  z: number,
  placement: Placement = {},
): T {
  object.position.set(x, y, z);
  object.rotation.set(placement.rx ?? 0, placement.ry ?? 0, placement.rz ?? 0);
  const s = placement.s ?? 1;
  object.scale.set(placement.sx ?? s, placement.sy ?? s, placement.sz ?? s);
  return object;
}

/** Adds `children` to `parent` and returns the parent. */
export function add(parent: THREE.Object3D, ...children: THREE.Object3D[]): THREE.Object3D {
  for (const child of children) parent.add(child);
  return parent;
}

/** Same object mirrored on the x axis (left/right pairs). */
export function pair(make: (side: 1 | -1) => THREE.Object3D): [THREE.Object3D, THREE.Object3D] {
  return [make(1), make(-1)];
}

export function shade(color: THREE.ColorRepresentation, factor: number): THREE.Color {
  return new THREE.Color(color).multiplyScalar(factor);
}

/** Frees the geometries under `root`. Materials are cached and kept. */
export function disposeGeometries(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) node.geometry.dispose();
  });
}
