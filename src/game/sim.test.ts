import { describe, it, expect } from "vitest";
import { grade, tipFor, newGame, step, toss, SWEET, START_PACKAGES } from "./sim";
const idle = { left: false, right: false, up: false, down: false, hop: false, tossL: false, tossR: false };
describe("delivery rules", () => {
  it("green zone is a bullseye", () => { expect(grade(SWEET)).toBe("perfect"); expect(grade(SWEET + 20)).toBe("miss"); });
  it("airborne toss doubles the tip", () => { expect(tipFor("perfect", 1, 0, true)).toBe(2 * tipFor("perfect", 1, 0, false)); });
  it("mistimed toss resets combo and uses a parcel", () => {
    const g = newGame(1); g.phase = "run"; g.combo = 3; g.targets = []; toss(g, 1);
    expect(g.combo).toBe(0); expect(g.packages).toBe(START_PACKAGES - 1);
  });
  it("collision damages cargo and resets streak", () => {
    const g = newGame(1); g.phase = "run"; g.combo = 2; g.risk = 2;
    g.obstacles = [{ id: 1, kind: "pedestrian", s: 0.5, x: g.x, vs: 0, vx: 0, w: 0.7, d: 0.7, hopable: false, hit: false, passed: false }];
    step(g, idle, 0.016);
    expect(g.damage).toBeGreaterThan(0); expect(g.combo).toBe(0); expect(g.risk).toBe(1);
  });
  it("downhill coasting reaches 60+ km/h", () => {
    const g = newGame(1); g.phase = "run"; g.obstacles = [];
    for (let i = 0; i < 25 * 60; i++) step(g, { ...idle, up: true }, 1 / 60);
    expect(g.topSpeed).toBeGreaterThan(60);
  });
});
