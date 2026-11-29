import { describe, it, expect } from "vitest";
import { grade, tipFor, newGame, step, toss, autoToss, worldAt, SWEET, START_PACKAGES, slope, height, BOOST_DURATION, jumpVelocity, generate, WEATHER_DURATION, CHECKPOINT_TIME } from "./sim";
const idle = { left: false, right: false, up: false, down: false, hop: false, tossL: false, tossR: false };
describe("uphill car hitching", () => {
  function setup(stop = 850) {
    const g = newGame(1); g.phase = "run"; g.s = 700; g.x = 2.2; g.v = 12;
    g.obstacles = [{ id: 900, kind: "car", s: 708, x: 2.2, vs: 18, vx: 0, w: 2, d: 4.2, hopable: false, hit: false, passed: false, towStop: stop }];
    return g;
  }
  it("adds a climb after each world's fast opening descent", () => {
    for (const level of ["city", "zoo", "village"] as const) {
      expect(height(1100, level) - height(700, level)).toBeGreaterThan(30);
      expect(slope(900, level)).toBeGreaterThan(0.1);
      expect(height(0, level) - height(600, level)).toBeGreaterThanOrEqual(210);
    }
  });
  it("holding hitch follows a moving car uphill without cargo damage", () => {
    const g = setup();
    step(g, { ...idle, hitch: true }, 0.05);
    expect(g.towing).toBe(900); expect(g.v).toBe(18);
    for (let i = 0; i < 60; i++) step(g, { ...idle, hitch: true }, 0.05);
    expect(g.s).toBeCloseTo(758.9); expect(g.x).toBe(2.2); expect(g.damage).toBe(0);
    expect((g.obstacles[0]?.s ?? 0) - g.s).toBe(4);
  });
  it("drivers stop before or at the summit and force the player to pedal alone", () => {
    for (const stop of [850, 1000, 1100]) {
      const g = setup(stop);
      step(g, { ...idle, hitch: true }, 0.05);
      expect(g.towing).toBe(900);
      g.s = stop - 5;
      const car = g.obstacles[0]; if (!car) throw new Error("Missing car"); car.s = stop - 1;
      step(g, { ...idle, hitch: true }, 0.05);
      expect(g.towing).toBe(900);
      for (let i = 0; i < 20; i++) step(g, { ...idle, hitch: true }, 0.05);
      expect(car.s).toBe(stop); expect(car.vs).toBe(0); expect(car.towStopped).toBe(true);
      expect(g.towing).toBeNull(); expect(g.damage).toBe(0);
      const position = g.s;
      for (let i = 0; i < 60; i++) step(g, { ...idle, up: true, left: true, hitch: true }, 0.05);
      expect(g.s).toBeGreaterThan(position + 10); expect(g.towing).toBeNull();
    }
  });
  it("letting go, braking, jumping or steering releases the car", () => {
    for (const action of [{}, { down: true }, { hop: true }, { left: true }, { right: true }]) {
      const g = setup(); step(g, { ...idle, hitch: true }, 0.05);
      step(g, { ...idle, hitch: Object.keys(action).length > 0, ...action }, 0.05);
      expect(g.towing).toBeNull();
    }
  });
  it("stopping lift cars pull over on either side and leave a safe riding gap inside the road", () => {
    for (const level of ["city", "zoo", "village", "all"] as const) {
      for (const side of [-1, 1]) {
        const g = setup(850); g.level = level; g.x = side * 2.2;
        const car = g.obstacles[0]; if (!car) throw new Error("Missing car");
        car.x = g.x; car.s = 836; g.s = 832;
        step(g, { ...idle, alt: true }, 0.05);
        expect(g.towing).toBe(car.id);
        expect(side * car.x).toBeGreaterThan(2.2);
        expect(g.x).toBe(side * 2.2);
        for (let i = 0; i < 200 && g.towing !== null; i++) step(g, { ...idle, alt: true }, 0.05);
        expect(car.towStopped).toBe(true);
        expect(g.towing).toBeNull();
        expect(Math.abs(car.x) + car.w / 2).toBeLessThan(6.2);
        expect(Math.abs(g.x) + 0.35).toBeLessThan(6.2);
        expect(side * g.x).toBeLessThan(side * car.x);
        expect(Math.abs(car.x - g.x)).toBeGreaterThan(car.w / 2 + 0.35);
        for (let i = 0; i < 200; i++) step(g, { ...idle, up: true, alt: true }, 0.05);
        expect(g.s).toBeGreaterThan(car.s + car.d / 2 + 0.6);
        expect(g.damage).toBe(0);
        expect(car.hit).toBe(false);
        expect(g.sounds).not.toContain("crash");
        expect(g.boostTime).toBe(0);
      }
    }
  });
  it("parked lift cars still collide when the rider steers into them", () => {
    const g = setup(); const car = g.obstacles[0]; if (!car) throw new Error("Missing car");
    car.towStopped = true; car.vs = 0; g.s = car.s - 0.5;
    step(g, idle, 0.05);
    expect(g.damage).toBe(28);
    expect(car.hit).toBe(true);
  });
  it("does not hitch an oncoming, distant, stopped or airborne car", () => {
    for (const state of ["oncoming", "distant", "stopped", "airborne"] as const) {
      const g = setup(); const car = g.obstacles[0]; if (!car) throw new Error("Missing car");
      if (state === "oncoming") { delete car.towStop; car.vs = -8; }
      if (state === "distant") car.s += 40;
      if (state === "stopped") { car.towStopped = true; car.vs = 0; }
      if (state === "airborne") g.y = 2;
      step(g, { ...idle, hitch: true }, 0.05); expect(g.towing).toBeNull();
    }
  });
  it("every world has a relay of three lift cars along its climb", () => {
    for (const level of ["city", "zoo", "village", "all"] as const) {
      const cars = generate(4, level).obstacles.filter((o) => o.towStop !== undefined);
      expect(cars).toHaveLength(level === "all" ? 9 : 3);
      cars.forEach((car) => { expect(car.towStop!).toBeGreaterThan(car.s); expect(car.towStop! % 3000).toBeLessThanOrEqual(1100); });
    }
  });
  it("a parked lift car waits until the rider is close, then pulls out", () => {
    const g = newGame(1, "city"); g.phase = "run"; g.s = 500; g.v = 10;
    g.obstacles = [{ id: 901, kind: "car", s: 600, x: 2.2, vs: 18, vx: 0, w: 2, d: 4.2, hopable: false, hit: false, passed: false, towStop: 900 }];
    const car = g.obstacles[0]!;
    step(g, idle, 0.05); expect(car.s).toBe(600);
    g.s = 580; step(g, idle, 0.05); expect(car.s).toBeGreaterThan(600);
  });
  it("one action button: jumps alone, throws toward the locked side, and Alt hitches before boosting", () => {
    const g = newGame(1, "city"); g.phase = "run"; g.s = 100; g.v = 10; g.obstacles = [];
    g.targets = [{ ...g.targets[0]!, s: 120, side: 1, delivered: false }];
    const pk = g.packages;
    step(g, { ...idle, action: true, left: true }, 0.016);
    expect(g.packages).toBe(pk); expect(g.vy).toBeGreaterThan(0);
    const h = newGame(1, "city"); h.phase = "run"; h.s = 100; h.v = 10; h.obstacles = [];
    h.targets = [{ ...h.targets[0]!, s: 120, side: 1, delivered: false }];
    step(h, { ...idle, action: true, right: true }, 0.016);
    expect(h.packages).toBe(pk - 1); expect(h.vy).toBe(0);
    const b = newGame(1, "city"); b.phase = "run"; b.s = 100; b.v = 10; b.obstacles = [];
    step(b, { ...idle, alt: true }, 0.016); expect(b.boostTime).toBeGreaterThan(0);
    const c = newGame(1, "city"); c.phase = "run"; c.s = 704; c.x = 2.2; c.v = 15;
    c.obstacles = [{ id: 902, kind: "car", s: 712, x: 2.2, vs: 18, vx: 0, w: 2, d: 4.2, hopable: false, hit: false, passed: false, towStop: 1000 }];
    step(c, { ...idle, alt: true }, 0.016); expect(c.towing).toBe(902); expect(c.boostTime).toBe(0);
  });
});
describe("animal collisions and fast downhill worlds", () => {
  for (const [kind, sound] of [["dog", "bark"], ["goose", "goose-call"], ["flamingo", "flamingo-call"]] as const) {
    it(`${kind} sounds once on collision, but not on a cleared jump`, () => {
      for (const y of [0, 3]) {
        const g = newGame(1); g.phase = "run"; g.s = 700; g.v = 6; g.y = y;
        g.obstacles = [{ id: 1, kind, s: 700.5, x: g.x, vs: 0, vx: 0, w: 0.8, d: 1, hopable: false, hit: false, passed: false }];
        step(g, idle, 0.016);
        expect(g.sounds.filter((event) => event === sound)).toHaveLength(y === 0 ? 1 : 0);
        expect(g.damage).toBe(y === 0 ? 16 : 0);
        g.sounds.length = 0;
        step(g, idle, 0.016);
        expect(g.sounds).not.toContain(sound);
      }
    });
  }
  for (const level of ["zoo", "village"] as const) {
    it(`${level} has a steep opening and reaches 100 km/h while coasting`, () => {
      expect(height(0, level) - height(600, level)).toBeGreaterThan(200);
      expect(slope(300, level)).toBeLessThan(-0.5);
      const g = newGame(1, level); g.phase = "run"; g.obstacles = [];
      for (let i = 0; i < 25 * 60; i++) step(g, idle, 1 / 60);
      expect(g.topSpeed).toBeGreaterThan(100);
      expect(g.phase).toBe("run");
    });
  }
  it("All keeps continuous heights and includes steep Zoo and Village descents", () => {
    for (const boundary of [3000, 6000]) {
      expect(height(boundary - 0.00001, "all")).toBeCloseTo(height(boundary + 0.00001, "all"), 3);
      expect(slope(boundary + 300, "all")).toBeLessThan(-0.5);
      expect(height(boundary, "all") - height(boundary + 600, "all")).toBeGreaterThan(200);
    }
  });
});
describe("single throw and selectable rides", () => {
  it("one throw chooses the nearest forward target on either side", () => {
    for (const side of [-1, 1] as const) {
      const g = newGame(1); g.phase = "run"; g.x = -side * 3;
      g.targets = [{ id: 1, s: 9, side, kind: "mailbox", delivered: false }, { id: 2, s: 12, side: side === 1 ? -1 : 1, kind: "mailbox", delivered: false }];
      autoToss(g); expect(g.lastToss?.side).toBe(side); expect(g.targets[0]?.delivered).toBe(true); expect(g.targets[1]?.delivered).toBe(false);
    }
  });
  it("one-button throwing saves parcels when no drop-off is in range", () => {
    const g = newGame(1); g.targets = [{ id: 1, s: 70, side: -1, kind: "mailbox", delivered: false }];
    g.x = 3; g.combo = 4; autoToss(g);
    expect(g.lastToss).toBe(null); expect(g.combo).toBe(4); expect(g.packages).toBe(14); expect(g.delivered).toBe(0);
  });
  it("holding the single throw action throws once and a fresh ride has independent input edges", () => {
    for (let i = 0; i < 2; i++) {
      const g = newGame(1); g.phase = "run"; g.obstacles = [];
      g.targets = [{ id: 1, s: 9, side: 1, kind: "mailbox", delivered: false }, { id: 2, s: 12, side: -1, kind: "mailbox", delivered: false }];
      step(g, { ...idle, toss: true }, 0.016); step(g, { ...idle, toss: true }, 0.016);
      expect(g.packages).toBe(13);
      step(g, idle, 0.016); step(g, { ...idle, toss: true }, 0.016); expect(g.packages).toBe(12);
    }
  });
  it("Zoo and Village each have a full 3km ride with themed obstacles and destinations", () => {
    const zoo = newGame(1, "zoo"), village = newGame(1, "village");
    expect(zoo.trackLength).toBe(3000); expect(village.trackLength).toBe(3000);
    expect(zoo.targets.every((t) => t.kind === "kiosk")).toBe(true);
    expect(village.targets.every((t) => t.kind === "mailbox")).toBe(true);
    expect(zoo.obstacles.some((o) => o.kind === "flamingo")).toBe(true);
    for (const kind of ["tractor", "pickup", "barrel", "dog"]) expect(village.obstacles.some((o) => o.kind === kind)).toBe(true);
  });
  it("All joins City, Zoo and Village continuously over 9km with 42 parcels", () => {
    const g = newGame(1, "all"); g.phase = "run"; g.obstacles = [];
    expect(g.trackLength).toBe(9000); expect(g.packages).toBe(42); expect(g.targets).toHaveLength(42);
    expect(worldAt(2999, "all")).toBe("city"); expect(worldAt(3000, "all")).toBe("zoo"); expect(worldAt(6000, "all")).toBe("village");
    g.s = 3000; step(g, idle, 0.016); expect(g.phase).toBe("run");
    g.s = 6000; step(g, idle, 0.016); expect(g.phase).toBe("run");
    g.s = 9000; step(g, idle, 0.016); expect(g.phase).toBe("win");
    expect(height(3000, "all")).toBeCloseTo(height(3000.00001, "all"), 3);
    expect(height(6000, "all")).toBeCloseTo(height(6000.00001, "all"), 3);
  });
});
describe("delivery rules", () => {
  it("wild dog packs appear in City, Zoo, Village and each part of All", () => {
    for (const level of ["city", "zoo", "village", "all"] as const) {
      const dogs = generate(1, level).obstacles.filter((o) => o.kind === "dog");
      for (const offset of level === "all" ? [0, 3000, 6000] : [0]) {
        for (const s of [380, 392, 1120, 1132, 2220, 2232]) {
          expect(dogs.some((o) => o.s === offset + s)).toBe(true);
        }
      }
    }
  });
  it("wild dogs lunge toward the rider within 30m but do not retarget in the final 10m", () => {
    const g = newGame(1); g.phase = "run"; g.s = 700; g.v = 2; g.x = 3;
    const dog = { id: 1, kind: "dog" as const, s: 720, x: -3, vs: 0, vx: -2, w: 0.8, d: 1, hopable: false, hit: false, passed: false };
    g.obstacles = [dog];
    step(g, idle, 0.05); expect(dog.vx).toBe(3.6); expect(dog.x).toBeCloseTo(-2.82);
    g.x = -5; dog.s = g.s + 8;
    step(g, idle, 0.05); expect(dog.vx).toBe(3.6);
    dog.s = g.s + 40; dog.vx = -2;
    step(g, idle, 0.05); expect(dog.vx).toBe(-2);
  });
  it("dog collisions damage cargo, while jumping above the dog avoids damage", () => {
    for (const y of [0, 1.5]) {
      const g = newGame(1); g.phase = "run"; g.s = 700; g.y = y;
      g.obstacles = [{ id: 1, kind: "dog", s: 700.5, x: g.x, vs: 0, vx: 0, w: 0.8, d: 1, hopable: false, hit: false, passed: false }];
      step(g, idle, 0.016); expect(g.damage).toBe(y === 0 ? 16 : 0);
    }
  });
  it("assisted throws reach both sides from 55m ahead to 8m behind, without making them perfect", () => {
    for (const distance of [-8, 0, 25, 55]) {
      const g = newGame(1); g.s = 100;
      g.targets = [{ id: 1, s: g.s + distance, side: -1, kind: "mailbox", delivered: false }];
      autoToss(g); expect(g.delivered).toBe(1); expect(g.perfect).toBe(0); expect(g.packages).toBe(13);
      expect(g.lastToss?.flight?.targetS).toBe(100 + distance);
      expect(g.lastToss?.flight?.targetX).toBe(-7.4);
    }
  });
  it("refill gates restore all parcels across the road once, including high-speed crossings", () => {
    const g = newGame(1); g.phase = "run"; g.s = 599; g.v = 40; g.x = -6; g.packages = 0; g.obstacles = [];
    step(g, idle, 0.05); expect(g.packages).toBe(14); expect(g.refills[0]?.collected).toBe(true);
    g.packages = 3; step(g, idle, 0.05); expect(g.packages).toBe(3);
    expect(g.refills.map((r) => r.s)).toEqual([600, 1200, 1800, 2400]);
    expect(newGame(1, "all").refills).toHaveLength(14);
  });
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

describe("weather, reactions and checkpoints", () => {
  it("cycles from sunshine to rain to thunderstorms and back to sunshine", () => {
    const g = newGame(1); g.phase = "run"; g.obstacles = [];
    g.weatherTime = WEATHER_DURATION.sun - 0.01; step(g, idle, 0.02);
    expect(g.weather).toBe("rain");
    g.weatherTime = WEATHER_DURATION.rain - 0.01; step(g, idle, 0.02);
    expect(g.weather).toBe("storm");
    g.weatherTime = WEATHER_DURATION.storm - 0.01; step(g, idle, 0.02);
    expect(g.weather).toBe("sun");
  });
  it("a storm schedules lightning and one thunder sound at each strike", () => {
    const g = newGame(1); g.phase = "run"; g.obstacles = [];
    g.weather = "storm"; g.weatherTime = 4.99; g.nextThunder = 5;
    step(g, idle, 0.02);
    expect(g.lightning).toBeGreaterThan(0.9);
    expect(g.sounds.filter((sound) => sound === "thunder")).toHaveLength(1);
    expect(g.nextThunder).toBe(11.5);
  });
  it("crossing each 600m checkpoint restores the countdown to 40 seconds", () => {
    const g = newGame(1); g.phase = "run"; g.obstacles = [];
    g.s = 599; g.v = 40; g.checkpointTime = 5;
    step(g, idle, 0.05);
    expect(g.s).toBeGreaterThan(600);
    expect(g.checkpoint).toBe(2);
    expect(g.checkpointTime).toBe(CHECKPOINT_TIME);
    expect(g.phase).toBe("run");
  });
  it("running out of checkpoint time ends the ride with a timeout reason", () => {
    const g = newGame(1); g.phase = "run"; g.obstacles = []; g.checkpointTime = 0.01;
    step(g, idle, 0.02);
    expect(g.phase).toBe("over");
    expect(g.endReason).toBe("time");
    expect(g.checkpointTime).toBe(0);
  });
  it("a close vehicle honks once and a close pedestrian yells once", () => {
    for (const kind of ["car", "pedestrian"] as const) {
      const g = newGame(1); g.phase = "run"; g.obstacles = []; g.s = 700; g.v = 10;
      g.obstacles = [{ id: 1, kind, s: 708, x: g.x + 2, vs: 0, vx: 0, w: 2, d: 2, hopable: false, hit: false, passed: false }];
      step(g, idle, 0.016);
      const expected = kind === "car" ? "honk" : "yell";
      expect(g.sounds.filter((sound) => sound === expected)).toHaveLength(1);
      expect(g.obstacles[0]?.reacted).toBe(true);
      g.sounds.length = 0; step(g, idle, 0.016);
      expect(g.sounds.filter((sound) => sound === expected)).toHaveLength(0);
    }
  });
});
