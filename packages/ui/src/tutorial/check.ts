import type { GameTutorial, TutorialScene } from "./types";

/** Limits that keep a tutorial short and readable from the couch. */
export const TUTORIAL_LIMITS = {
  scenes: [3, 6],
  controls: [2, 5],
  sceneMs: [4000, 12000],
  /** Whole loop. */
  totalMs: 55000,
  /** The last beat needs time to be understood. */
  lastBeatMs: 1500,
  /** Two beats closer than this read as one. */
  beatGapMs: 250,
  title: 32,
  caption: 100,
  goal: 110,
  controlLabel: 32,
  controlDetail: 80,
} as const;

function checkScene(scene: TutorialScene): string[] {
  const problems: string[] = [];
  const at = `cena "${scene.id}"`;
  const { sceneMs, lastBeatMs, beatGapMs, title, caption } = TUTORIAL_LIMITS;
  if (scene.title.length > title) problems.push(`${at}: título longo (${scene.title.length})`);
  if (scene.caption.length > caption)
    problems.push(`${at}: legenda longa (${scene.caption.length})`);
  if (scene.durationMs < sceneMs[0] || scene.durationMs > sceneMs[1])
    problems.push(`${at}: duração fora do limite (${scene.durationMs})`);
  if (scene.beats[0] !== 0) problems.push(`${at}: o primeiro beat precisa ser 0`);
  if (scene.beats.length < 3) problems.push(`${at}: poucos beats para uma animação`);
  scene.beats.forEach((ms, i) => {
    const before = scene.beats[i - 1];
    if (before !== undefined && ms - before < beatGapMs)
      problems.push(`${at}: beats ${i - 1} e ${i} fora de ordem ou colados`);
  });
  if (scene.durationMs - (scene.beats.at(-1) ?? 0) < lastBeatMs)
    problems.push(`${at}: falta tempo depois do último beat`);
  for (const { beat } of scene.sounds ?? []) {
    if (beat < 0 || beat >= scene.beats.length) problems.push(`${at}: som num beat que não existe`);
  }
  return problems;
}

/** Everything wrong with a tutorial (empty when it is fine). Used by the tests. */
export function checkTutorial(tutorial: GameTutorial): string[] {
  const { scenes, controls, totalMs, goal, controlLabel, controlDetail } = TUTORIAL_LIMITS;
  const problems = tutorial.scenes.flatMap(checkScene);
  const count = tutorial.scenes.length;
  if (count < scenes[0] || count > scenes[1]) problems.push(`número de cenas: ${count}`);
  if (tutorial.controls.length < controls[0] || tutorial.controls.length > controls[1])
    problems.push(`número de controles: ${tutorial.controls.length}`);
  if (new Set(tutorial.scenes.map((s) => s.id)).size !== count) problems.push("cenas com id repetido");
  const total = tutorial.scenes.reduce((sum, s) => sum + s.durationMs, 0);
  if (total > totalMs) problems.push(`tutorial longo demais (${total} ms)`);
  if (tutorial.goal.length > goal) problems.push(`objetivo longo (${tutorial.goal.length})`);
  for (const control of tutorial.controls) {
    if (control.label.length > controlLabel) problems.push(`controle "${control.label}": longo`);
    if (control.detail.length > controlDetail)
      problems.push(`controle "${control.label}": detalhe longo (${control.detail.length})`);
  }
  return problems;
}
