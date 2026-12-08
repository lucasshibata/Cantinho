import { AVATARS } from "@party-games/protocol";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CHARACTERS, characterFor } from "./catalog";
import { CharacterRig, type Mood } from "./three/rig";

describe("catalog", () => {
  it("has one distinct character for every avatar", () => {
    const kinds = AVATARS.map((avatar) => CHARACTERS[avatar].kind);
    expect(new Set(kinds).size).toBe(AVATARS.length);
  });

  it("falls back for unknown avatars", () => {
    expect(characterFor("🍕").kind).toBe("dog");
  });
});

describe("CharacterRig", () => {
  it.each(AVATARS.map((avatar) => [CHARACTERS[avatar].kind, avatar] as const))(
    "builds and animates the %s",
    (_kind, avatar) => {
      const rig = new CharacterRig(characterFor(avatar).kind, "#3b82f6", 0.5);
      let meshes = 0;
      rig.object.traverse((node) => {
        if (node instanceof THREE.Mesh) meshes += 1;
      });
      expect(meshes).toBeGreaterThan(10);

      for (const mood of ["idle", "pump", "cheer", "sad"] satisfies Mood[]) {
        rig.mood = mood;
        rig.pump();
        for (let i = 0; i < 30; i++) rig.update(1 / 60);
      }
      rig.object.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(rig.object);
      // Feet on the ground, roughly 1.2 to 2 units tall, nothing NaN.
      expect(box.min.y).toBeGreaterThan(-0.2);
      expect(box.max.y).toBeGreaterThan(1.2);
      expect(box.max.y).toBeLessThan(2.2);
      expect(Number.isFinite(box.min.x + box.max.x + box.min.z + box.max.z)).toBe(true);
      rig.dispose();
    },
  );

  it("reports the pump stroke depth", () => {
    const rig = new CharacterRig("dog", "#ef4444");
    expect(rig.pumpDepth).toBe(0);
    rig.pump();
    rig.update(0.1);
    rig.update(0.04);
    expect(rig.pumpDepth).toBeGreaterThan(0.9);
    // Steps are capped at 0.1 s, like a real frame loop after a hiccup.
    for (let i = 0; i < 5; i++) rig.update(0.1);
    expect(rig.pumpDepth).toBe(0);
  });
});
