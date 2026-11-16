import { describe, it, expect } from "vitest";
import { grade, tipFor, newGame, step, toss, SWEET, START_PACKAGES, slope, height, BOOST_DURATION, jumpVelocity, generate } from "./sim";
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
  it("ordinary hops peak below half a metre and only high speed clears car height", () => {
    expect(jumpVelocity(20 / 3.6)).toBe(3.8);
    expect(jumpVelocity(45 / 3.6)).toBe(3.8);
    expect(jumpVelocity(60 / 3.6)).toBeCloseTo(5.686, 2);
    expect(jumpVelocity(80 / 3.6)).toBe(8.2);
    expect(jumpVelocity(120 / 3.6)).toBe(8.2);
    expect(jumpVelocity(20 / 3.6) ** 2 / (2 * 9.8 * 1.6)).toBeLessThan(0.5);
    expect(jumpVelocity(60 / 3.6) ** 2 / (2 * 9.8 * 1.6)).toBeLessThan(1.65);
    expect(jumpVelocity(80 / 3.6) ** 2 / (2 * 9.8 * 1.6)).toBeGreaterThan(1.65);
  });
  for (const kind of ["curb", "car", "stream", "gravel"] as const) {
    it(`clearing a ${kind} fully recharges sprint once, after its rear edge`, () => {
      const g = newGame(1); g.phase = "run"; g.s = 700; g.v = 12; g.y = 2; g.vy = 0; g.boostCooldown = 5;
      g.obstacles = [{ id: 1, kind, s: 701, x: g.x, vs: 0, vx: 0, w: 3, d: 2, hopable: kind !== "car", hit: false, passed: false }];
      step(g, idle, 0.016);
      expect(g.obstacles[0]?.jumped).toBe(true);
      expect(g.boostCooldown).toBeGreaterThan(4);
      g.s = 703;
      step(g, idle, 0.016);
      expect(g.damage).toBe(0); expect(g.boostCooldown).toBe(0); expect(g.riskScore).toBe(25);
      g.boostCooldown = 4; step(g, idle, 0.016);
      expect(g.boostCooldown).toBeGreaterThan(3); expect(g.riskScore).toBe(25);
    });
  }
  it("dodging or hitting an obstacle does not recharge sprint", () => {
    for (const x of [0, 3]) {
      const g = newGame(1); g.phase = "run"; g.s = 700; g.v = 12; g.boostCooldown = 5;
      g.obstacles = [{ id: 1, kind: "curb", s: 701, x, vs: 0, vx: 0, w: 1, d: 1, hopable: true, hit: false, passed: false }];
      step(g, idle, 0.016); g.s = 703; step(g, idle, 0.016);
      expect(g.boostCooldown).toBeGreaterThan(4); expect(g.riskScore).toBe(0);
    }
  });
  it("the route contains three jumpable park streams and five gravel patches", () => {
    const { obstacles } = generate(1);
    const streams = obstacles.filter((o) => o.kind === "stream");
    expect(streams.map((o) => o.s)).toEqual([1340, 1570, 1730]);
    expect(streams.every((o) => o.hopable && o.w === 12.4 && o.d === 2.4)).toBe(true);
    expect(obstacles.filter((o) => o.kind === "gravel")).toHaveLength(5);
  });
  it("a normal-speed hop can clear a shallow stream end to end", () => {
    const g = newGame(1); g.phase = "run"; g.s = 1337; g.v = 12; g.x = 0; g.boostCooldown = 4;
    g.obstacles = [{ id: 1, kind: "stream", s: 1340, x: 0, vs: 0, vx: 0, w: 12.4, d: 2.4, hopable: true, hit: false, passed: false }];
    step(g, idle, 1 / 60);
    step(g, { ...idle, hop: true }, 1 / 60);
    for (let i = 0; i < 35; i++) step(g, idle, 1 / 60);
    expect(g.obstacles[0]?.passed).toBe(true);
    expect(g.damage).toBe(0); expect(g.boostCooldown).toBe(0);
  });
});
