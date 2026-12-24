import { describe, expect, it } from "vitest";
import { GOBLIN, SEAT_FRAME, TV_ART_URLS, goblinPose, seatFrame } from "./tv-art";

describe("arte da TV", () => {
  it("cada peça tem o próprio arquivo", () => {
    expect(new Set(TV_ART_URLS).size).toBe(TV_ART_URLS.length);
  });

  it("o goblin reage ao fim da briga e à caridade", () => {
    expect(goblinPose("setup", null)).toBe("waiting");
    expect(goblinPose("door", "won")).toBe("cheering");
    expect(goblinPose("door", "caught")).toBe("beaten");
    expect(goblinPose("charity", "won")).toBe("overloaded");
    expect(Object.keys(GOBLIN)).toHaveLength(6);
  });

  it("na moldura, a briga vale mais que a vez", () => {
    const idle = { active: false, fighting: false, helping: false };
    expect(seatFrame(idle)).toBe(SEAT_FRAME.normal);
    expect(seatFrame({ ...idle, active: true })).toBe(SEAT_FRAME.active);
    expect(seatFrame({ ...idle, active: true, fighting: true })).toBe(SEAT_FRAME.fighting);
    expect(seatFrame({ ...idle, helping: true })).toBe(SEAT_FRAME.helping);
  });
});
