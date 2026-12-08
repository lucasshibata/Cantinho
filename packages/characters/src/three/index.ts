/** Three.js side of the characters. Import lazily: it pulls in three (~600 kB). */
export { buildCharacter, type CharacterParts } from "./build";
export { addStudioLights, renderPortrait } from "./portrait";
export { CharacterRig, createCharacter, type Mood } from "./rig";
export { disposeGeometries, toon } from "./parts";
