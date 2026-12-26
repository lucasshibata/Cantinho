import { describe, expect, it } from "vitest";
import { AUTO_INTERVAL_MIN_S, BALL_SPIN_MS, CARD_SIZE, MAX_NUMBER } from "./constants";
import { TRADITIONAL_PHRASES } from "./phrases";
import { VOICE_URLS, announcementPlan, notYetPlan, shoutPlan } from "./voice-clips";
import { LETTER_TIMES, MISSING_TIMES, NUMBER_TIMES, PHRASE_TIMES } from "./voice-times";

const all = Array.from({ length: MAX_NUMBER }, (_, i) => i + 1);

describe("locutor gravado do Bingo", () => {
  it("todo número tem gravação, e só as frases escritas têm frase gravada", () => {
    expect(Object.keys(NUMBER_TIMES).map(Number)).toEqual(all);
    expect(Object.keys(PHRASE_TIMES)).toEqual(Object.keys(TRADITIONAL_PHRASES));
    expect(new Set(VOICE_URLS).size).toBe(VOICE_URLS.length);
    for (const [start, end] of [LETTER_TIMES, NUMBER_TIMES, PHRASE_TIMES].flatMap((t) => Object.values(t))) {
      expect(end).toBeGreaterThan(start);
    }
  });

  it("fala letra, número e frase em sequência, sem um pedaço cobrir o outro", () => {
    const { clips, duration } = announcementPlan(22, { traditional: true, volume: 1 });
    expect(clips.map((c) => c.src)).toEqual([
      "/bingo/voz/letra-i.mp3",
      "/bingo/voz/numero-22.mp3",
      "/bingo/voz/frase-22.mp3",
    ]);
    const [, end] = LETTER_TIMES.I;
    expect(clips[1]?.delay).toBeGreaterThan((clips[0]?.delay ?? 0) + end - LETTER_TIMES.I[0]);
    expect(clips[2]?.delay).toBeGreaterThan(clips[1]?.delay ?? 0);
    expect(duration).toBeGreaterThan(clips[2]?.delay ?? 0);
    expect(new Set(clips.map((c) => c.channel)).size).toBe(3);
  });

  it("no automático mais rápido, toda fala termina antes de a próxima bolinha aparecer", () => {
    for (const n of all) {
      const { duration } = announcementPlan(n, { traditional: true, volume: 1 });
      expect(BALL_SPIN_MS / 1000 + duration).toBeLessThan(AUTO_INTERVAL_MIN_S);
    }
  });

  it('"Ainda não!" tem gravação para tudo que pode faltar, até a cartela cheia', () => {
    const most = CARD_SIZE * CARD_SIZE - 1;
    expect(Object.keys(MISSING_TIMES)).toHaveLength(most);
    for (let missing = 1; missing <= most; missing++) {
      const plan = notYetPlan(missing, 1);
      expect(plan?.clips.map((c) => c.src)).toEqual([
        "/bingo/voz/ainda-nao.mp3",
        `/bingo/voz/faltam-${String(missing).padStart(2, "0")}.mp3`,
      ]);
    }
    expect(notYetPlan(0, 1)).toBeNull();
    expect(notYetPlan(most + 1, 1)).toBeNull();
  });

  it("o grito de BINGO é uma gravação só, no volume escolhido", () => {
    expect(shoutPlan(1).clips.map((c) => c.src)).toEqual(["/bingo/voz/grito-bingo.mp3"]);
    expect(shoutPlan(0).clips[0]?.volume).toBe(0);
  });

  it("sem frase quando está desligada ou o número não tem; o volume vale para todos", () => {
    expect(announcementPlan(22, { traditional: false, volume: 1 }).clips).toHaveLength(2);
    expect(announcementPlan(7, { traditional: true, volume: 1 }).clips).toHaveLength(2);
    for (const clip of announcementPlan(22, { traditional: true, volume: 0 }).clips) {
      expect(clip.volume).toBe(0);
    }
  });
});
