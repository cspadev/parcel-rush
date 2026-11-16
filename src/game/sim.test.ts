import { describe, it, expect } from "vitest";
import { grade, tipFor, newGame, step, toss, SWEET, START_PACKAGES, slope, height, BOOST_DURATION } from "./sim";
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
  it("the downhill chute exceeds a 50 percent grade with a 210m drop", () => {
    expect(slope(300)).toBeLessThan(-0.5);
    expect(height(0) - height(600)).toBe(210);
  });
  it("the faster descent reaches 100 km/h without pedaling", () => {
    const g = newGame(1); g.phase = "run"; g.obstacles = [];
    for (let i = 0; i < 25 * 60; i++) step(g, idle, 1 / 60);
    expect(g.topSpeed).toBeGreaterThan(100);
  });
  it("a short sprint adds power and ends even while Shift is held", () => {
    const g = newGame(1), baseline = newGame(1);
    for (const game of [g, baseline]) { game.phase = "run"; game.s = 700; game.obstacles = []; }
    step(g, { ...idle, boost: true }, 0.05);
    expect(g.boostTime).toBe(BOOST_DURATION);
    step(baseline, idle, 0.05);
    for (let i = 0; i < 60; i++) { step(g, { ...idle, boost: true }, 0.05); step(baseline, idle, 0.05); }
    expect(g.v).toBeGreaterThan(baseline.v + 20);
    expect(g.boostTime).toBe(0);
    expect(g.boostCooldown).toBeGreaterThan(0);
    for (let i = 0; i < 180; i++) step(g, { ...idle, boost: true }, 0.05);
    expect(g.boostTime).toBe(0);
    step(g, idle, 0.05); step(g, { ...idle, boost: true }, 0.05);
    expect(g.boostTime).toBe(2.4);
  });
  it("braking cancels the standing sprint", () => {
    const g = newGame(1); g.phase = "run"; g.obstacles = [];
    step(g, { ...idle, boost: true }, 0.05);
    step(g, { ...idle, down: true }, 0.05);
    expect(g.boostTime).toBe(0);
  });
  it("full-speed jumps are higher and can clear a car roof", () => {
    const g = newGame(1); g.phase = "run"; g.s = 700; g.v = 80 / 3.6; g.obstacles = [];
    step(g, idle, 0.016);
    step(g, { ...idle, hop: true }, 0.016);
    for (let i = 0; i < 20; i++) step(g, idle, 0.016);
    expect(g.y).toBeGreaterThan(1.65);
    g.obstacles = [{ id: 1, kind: "car", s: g.s + 0.5, x: g.x, vs: 0, vx: 0, w: 2, d: 4.2, hopable: false, hit: false, passed: false }];
    step(g, idle, 0.016);
    expect(g.damage).toBe(0);
    expect(g.obstacles[0]?.hit).toBe(false);
  });
  it("a low jump still collides with a car", () => {
    const g = newGame(1); g.phase = "run"; g.y = 1;
    g.obstacles = [{ id: 1, kind: "car", s: 0.5, x: g.x, vs: 0, vx: 0, w: 2, d: 4.2, hopable: false, hit: false, passed: false }];
    step(g, idle, 0.016);
    expect(g.damage).toBe(28);
  });
});
