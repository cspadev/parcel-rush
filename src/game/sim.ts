// Pure game rules: no React, no three.js. The scene only draws this state.
export const TRACK_LENGTH = 3000;
export const ZONE_LEN = 600;
export const ZONES = [
  { name: "Steep Downhill Boulevard", short: "Downhill Blvd" },
  { name: "Town Plaza & Fountain", short: "Town Plaza" },
  { name: "Riverdale Park", short: "Riverdale Park" },
  { name: "The Zoo Shortcut", short: "Zoo Shortcut" },
  { name: "Final Delivery Drop", short: "Express Alley" },
] as const;

export const ROAD_HALF = 6.2; // rideable half-width incl. sidewalks
export const ACCEL = 8.5; // pedal m/s²
export const BRAKE = 11;
export const DRAG = 0.0018; // per v²
export const ROLL = 0.35;
export const GRAVITY = 9.8;
export const HOP_V = 3.8;
export const FAST_HOP_V = 8.2;
export const HOP_RAMP_SPEED = 45 / 3.6;
export const FAST_HOP_SPEED = 80 / 3.6;
export function jumpVelocity(speed: number) {
  const t = Math.max(0, Math.min(1, (speed - HOP_RAMP_SPEED) / (FAST_HOP_SPEED - HOP_RAMP_SPEED)));
  return HOP_V + (FAST_HOP_V - HOP_V) * t;
}
export const CAR_CLEARANCE = 1.65;
export const STEER = 0.32; // lateral speed per m/s forward
export const MAX_RISK = 5;
export const BASE_TIP = 10;
export const START_PACKAGES = 14;
export const BOOST_DURATION = 2.4;
export const BOOST_COOLDOWN = 6;
export const BOOST_ACCEL = 14;

export type ObKind =
  | "car" | "pedestrian" | "mower" | "goose" | "flamingo" | "cart"
  | "banana" | "bench" | "curb" | "fruit" | "sprinkler" | "dog" | "stream" | "gravel";

export interface Obstacle {
  id: number; kind: ObKind; s: number; x: number; vs: number; vx: number;
  w: number; d: number; hopable: boolean; hit: boolean; passed: boolean;
  jumped?: boolean;
}
export interface Target {
  id: number; s: number; side: -1 | 1; kind: "mailbox" | "porch" | "kiosk";
  delivered: boolean; result?: "perfect" | "good" | "miss";
}
export interface Popup { id: number; text: string; tone: "good" | "great" | "bad" | "info"; t: number }
export type SoundEvent = "toss" | "chime" | "good" | "crash" | "clang" | "shatter" | "hop" | "land" | "nearmiss" | "zone";

export interface Game {
  phase: "start" | "run" | "over" | "win";
  s: number; x: number; y: number; vy: number; v: number; vx: number; lean: number;
  damage: number; packages: number; tips: number; combo: number; risk: number;
  topSpeed: number; perfect: number; delivered: number; riskScore: number; nearMisses: number;
  time: number; zone: number; heat: number;
  boostTime: number; boostCooldown: number; boostHeld: boolean;
  obstacles: Obstacle[]; targets: Target[]; popups: Popup[]; sounds: SoundEvent[];
  shake: number; lastToss: { side: -1 | 1; t: number; result: string } | null;
  seed: number;
}

export interface Input { left: boolean; right: boolean; up: boolean; down: boolean; hop: boolean; tossL: boolean; tossR: boolean; boost?: boolean }

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function height(s: number): number {
  const c = Math.max(0, Math.min(TRACK_LENGTH, s));
  if (c < 600) {
    // A gentle crest, a frightening 52% chute, then a smooth run-out.
    const u = c / 600;
    return 210 * (1 - u) + 16 * Math.sin(2 * Math.PI * u);
  }
  if (c < 1200) return 0;
  if (c < 1800) return Math.sin(((c - 1200) / 600) * Math.PI * 3) * 3;
  if (c < 2400) return -((c - 1800) / 600) * 72;
  return -72 - ((c - 2400) / 600) * 105;
}
export function slope(s: number) { return (height(s + 1) - height(s - 1)) / 2; }
export function zoneAt(s: number) { return Math.min(4, Math.max(0, Math.floor(s / ZONE_LEN))); }

const DIMS: Record<ObKind, [number, number, boolean]> = {
  car: [2.0, 4.2, false], pedestrian: [0.7, 0.7, false], mower: [1.0, 1.2, false],
  goose: [0.8, 0.9, false], flamingo: [0.8, 0.8, false], cart: [1.8, 1.4, false],
  banana: [0.6, 0.6, true], bench: [2.2, 0.8, true], curb: [4.5, 0.6, true],
  fruit: [1.4, 0.8, true], sprinkler: [0.6, 0.6, true], dog: [0.8, 1.0, false],
  stream: [12.4, 2.4, true], gravel: [2.8, 2.2, true],
};

export function generate(seed: number) {
  const r = rng(seed);
  const obstacles: Obstacle[] = [];
  let id = 1;
  const add = (kind: ObKind, s: number, x: number, vs = 0, vx = 0) => {
    const [w, d, hopable] = DIMS[kind];
    obstacles.push({ id: id++, kind, s, x, vs, vx, w, d, hopable, hit: false, passed: false });
  };
  const pick = <T,>(a: readonly [T, ...T[]]): T => a[Math.floor(r() * a.length)] ?? a[0];
  for (let s = 70; s < TRACK_LENGTH - 60; s += 14 + r() * 16) {
    const z = zoneAt(s);
    const x = (r() * 2 - 1) * 5;
    if (z === 0) {
      const k = pick(["car", "car", "carx", "pedestrian", "mower", "curb"] as const);
      if (k === "car") add("car", s, r() < 0.5 ? -2.2 : 2.2, -6 - r() * 5);
      else if (k === "carx") { const sx = r() < 0.5 ? -9 : 9; add("car", s, sx, 0, sx < 0 ? 5 : -5); }
      else if (k === "pedestrian") add("pedestrian", s, x, 0, (r() < 0.5 ? -1 : 1) * 1.4);
      else if (k === "mower") add("mower", s, x, 0, (r() < 0.5 ? -1 : 1) * 2.5);
      else add("curb", s, x * 0.5);
    } else if (z === 1) {
      const k = pick(["bench", "curb", "pedestrian", "pedestrian", "dog", "fruit"] as const);
      add(k, s, k === "curb" ? x * 0.5 : x, 0, k === "pedestrian" ? (r() < 0.5 ? -1 : 1) * 1.2 : k === "dog" ? (r() < 0.5 ? -1 : 1) * 3 : 0);
    } else if (z === 2) {
      const k = pick(["goose", "goose", "sprinkler", "pedestrian", "bench", "dog"] as const);
      add(k, s, x, 0, k === "goose" ? 0.01 : k === "pedestrian" ? 1.2 : k === "dog" ? 3 : 0);
    } else if (z === 3) {
      const k = pick(["flamingo", "flamingo", "cart", "banana", "banana", "fruit"] as const);
      add(k, s, x, 0, k === "flamingo" ? (r() * 2 - 1) * 3 : k === "cart" ? (r() < 0.5 ? -1 : 1) * 2 : 0);
    } else {
      const k = pick(["cart", "pedestrian", "banana", "curb", "dog"] as const);
      add(k, s, x, 0, k === "cart" ? 2 : k === "pedestrian" ? 1.3 : k === "dog" ? 3 : 0);
    }
  }
  for (const s of [1340, 1570, 1730]) add("stream", s, 0);
  for (const s of [260, 770, 1470, 2090, 2650]) add("gravel", s, r() < 0.5 ? -2.4 : 2.4);
  obstacles.sort((a, b) => a.s - b.s);
  const targets: Target[] = [];
  const kinds = ["mailbox", "porch", "porch", "kiosk", "porch"] as const;
  for (let i = 0; i < START_PACKAGES; i++) {
    const s = 120 + i * ((TRACK_LENGTH - 200) / START_PACKAGES) + r() * 40;
    targets.push({ id: i, s, side: r() < 0.5 ? -1 : 1, kind: kinds[zoneAt(s)] ?? "porch", delivered: false });
  }
  return { obstacles, targets };
}

export function newGame(seed = Date.now() % 100000): Game {
  const { obstacles, targets } = generate(seed);
  return {
    phase: "start", s: 0, x: 3, y: 0, vy: 0, v: 6, vx: 0, lean: 0,
    damage: 0, packages: START_PACKAGES, tips: 0, combo: 0, risk: 1,
    topSpeed: 0, perfect: 0, delivered: 0, riskScore: 0, nearMisses: 0,
    time: 0, zone: 0, heat: 0, obstacles, targets, popups: [], sounds: [], shake: 0, lastToss: null, seed,
    boostTime: 0, boostCooldown: 0, boostHeld: false,
  };
}

let popId = 1;
function pop(g: Game, text: string, tone: Popup["tone"]) { g.popups.push({ id: popId++, text, tone, t: g.time }); }

export const TARGET_X = 7.4;
/** Distance ahead of the player where the parcel lands perfectly. */
export const SWEET = 9;
export const GREEN = 2.5;
export const YELLOW = 6;

/** Timing of a toss toward a target: dz = target.s - player.s */
export function grade(dz: number): "perfect" | "good" | "miss" {
  const off = Math.abs(dz - SWEET);
  if (off <= GREEN) return "perfect";
  if (off <= YELLOW) return "good";
  return "miss";
}

export function tipFor(result: "perfect" | "good", risk: number, combo: number, airborne: boolean) {
  let t = BASE_TIP * (result === "perfect" ? 2 : 1) * risk * (1 + combo * 0.25);
  if (airborne) t *= 2;
  return Math.round(t);
}

export function nextTarget(g: Game, side?: -1 | 1) {
  let best: Target | null = null;
  for (const t of g.targets) {
    if (t.delivered || (side && t.side !== side)) continue;
    const dz = t.s - g.s;
    if (dz < -3 || dz > 60) continue;
    if (!best || t.s < best.s) best = t;
  }
  return best;
}

export function toss(g: Game, side: -1 | 1) {
  if (g.packages <= 0) { pop(g, "OUT OF PARCELS", "bad"); return; }
  g.packages--;
  g.sounds.push("toss");
  const t = nextTarget(g, side);
  const airborne = g.y > 0.25;
  const result = t ? grade(t.s - g.s) : "miss";
  g.lastToss = { side, t: g.time, result };
  if (!t || result === "miss") {
    g.combo = 0;
    g.sounds.push(Math.random() < 0.5 ? "shatter" : "clang");
    pop(g, Math.random() < 0.5 ? "CRASH! Flowerpot down" : "CLANG! Fence hit", "bad");
    return;
  }
  t.delivered = true; t.result = result;
  const tip = tipFor(result, g.risk, g.combo, airborne);
  g.combo++; g.delivered++; g.tips += tip;
  if (result === "perfect") { g.perfect++; g.sounds.push("chime"); pop(g, `BULLSEYE +$${tip}`, "great"); }
  else { g.sounds.push("good"); pop(g, `Delivered +$${tip}`, "good"); }
  if (airborne) pop(g, "AIRBORNE STUNT TOSS ×2", "great");
}

const prevIn = { hop: false, tossL: false, tossR: false };

export function step(g: Game, inp: Input, dtRaw: number) {
  if (g.phase !== "run") return;
  const dt = Math.min(dtRaw, 0.05);
  g.time += dt;
  g.boostTime = Math.max(0, g.boostTime - dt);
  g.boostCooldown = Math.max(0, g.boostCooldown - dt);
  if (inp.boost && !g.boostHeld && g.boostCooldown === 0 && !inp.down) {
    g.boostTime = BOOST_DURATION;
    g.boostCooldown = BOOST_DURATION + BOOST_COOLDOWN;
    g.sounds.push("hop");
    pop(g, "STAND & SPRINT!", "great");
  }
  g.boostHeld = Boolean(inp.boost);
  if (inp.down) g.boostTime = 0;
  // forward
  const sl = slope(g.s);
  let a = -GRAVITY * sl * 0.9 - DRAG * g.v * g.v - ROLL;
  if (inp.up) a += ACCEL * Math.max(0.25, 1 - g.v / 20);
  if (inp.down) a -= BRAKE;
  if (g.boostTime > 0) a += BOOST_ACCEL;
  if (g.y > 0) a = -DRAG * g.v * g.v;
  g.v = Math.max(inp.down ? 0 : 2, g.v + a * dt);
  g.s += g.v * dt;
  // lateral
  const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  const targetVx = steer * (2.5 + g.v * STEER) * (inp.down ? 0.6 : 1);
  g.vx += (targetVx - g.vx) * (1 - Math.exp(-8 * dt));
  g.x += g.vx * dt;
  if (Math.abs(g.x) > ROAD_HALF) { g.x = Math.sign(g.x) * ROAD_HALF; g.vx = 0; }
  g.lean += (-steer * Math.min(0.5, 0.15 + g.v * 0.015) - g.lean) * (1 - Math.exp(-6 * dt));
  // hop
  if (inp.hop && !prevIn.hop && g.y <= 0) { g.vy = jumpVelocity(g.v); g.sounds.push("hop"); }
  if (g.y > 0 || g.vy > 0) {
    g.vy -= GRAVITY * 1.6 * dt; g.y += g.vy * dt;
    if (g.y <= 0) { g.y = 0; g.vy = 0; g.sounds.push("land"); }
  }
  if (inp.tossL && !prevIn.tossL) toss(g, -1);
  if (inp.tossR && !prevIn.tossR) toss(g, 1);
  prevIn.hop = inp.hop; prevIn.tossL = inp.tossL; prevIn.tossR = inp.tossR;

  const kmh = g.v * 3.6;
  g.topSpeed = Math.max(g.topSpeed, kmh);
  g.heat = Math.min(1, Math.max(0, (kmh - 45) / 65));
  const z = zoneAt(g.s);
  if (z !== g.zone) { g.zone = z; g.sounds.push("zone"); pop(g, `ZONE ${z + 1}: ${(ZONES[z] ?? ZONES[0]).name.toUpperCase()}`, "info"); }
  g.shake = Math.max(0, g.shake - dt * 2);

  // obstacles
  for (const o of g.obstacles) {
    if (Math.abs(o.s - g.s) > 140) continue;
    o.s += o.vs * dt;
    if (o.kind === "goose" && o.s - g.s < 30) o.x += Math.sign(g.x - o.x) * 2.2 * dt; // aggressive
    else if (!(o.kind === "car" && o.vs === 0 && o.s - g.s > 35)) o.x += o.vx * dt;
    if (o.kind !== "car" && Math.abs(o.x) > ROAD_HALF) { o.x = Math.sign(o.x) * ROAD_HALF; o.vx = -o.vx; }
    if (o.hit) continue;
    const dz = Math.abs(o.s - g.s); const dx = Math.abs(o.x - g.x);
    const clearance = o.kind === "car" ? CAR_CLEARANCE : o.kind === "stream" ? 0.12 : o.kind === "gravel" ? 0.08 : o.hopable ? 0.45 : o.kind === "pedestrian" ? 1.85 : o.kind === "flamingo" ? 1.7 : 1.1;
    if (dz < o.d / 2 + 0.6 && dx < o.w / 2 + 0.35) {
      if (g.y > clearance) { o.jumped = true; continue; }
      o.hit = true;
      const dmg = o.kind === "car" ? 28 : o.hopable ? 10 : 16;
      g.damage = Math.min(100, g.damage + dmg);
      g.v *= o.kind === "car" ? 0.3 : 0.55;
      g.combo = 0; g.risk = 1; g.shake = 1;
      g.sounds.push("crash");
      pop(g, `WIPEOUT! -${dmg}% cargo`, "bad");
      if (g.damage >= 100) { g.phase = "over"; return; }
    } else if (!o.passed && o.s < g.s - o.d / 2 - 0.6) {
      o.passed = true;
      if (o.jumped) {
        g.boostCooldown = 0;
        g.riskScore += 25;
        g.sounds.push("chime");
        pop(g, "CLEAN JUMP · SPRINT RECHARGED", "great");
      } else if (dx < o.w / 2 + 1.6 && !o.hopable && g.v > 6) {
        g.risk = Math.min(MAX_RISK, +(g.risk + 0.25).toFixed(2));
        g.nearMisses++; g.riskScore += Math.round(50 * g.risk);
        g.sounds.push("nearmiss");
        pop(g, `NEAR MISS! x${g.risk.toFixed(2)}`, "good");
      }
    }
  }
  // speed builds risk too
  if (kmh > 60) g.riskScore += Math.round(dt * kmh);
  g.popups = g.popups.filter((p) => g.time - p.t < 1.6);
  if (g.s >= TRACK_LENGTH) {
    g.phase = "win";
    const bonus = Math.round(g.tips * 0.25 + Math.max(0, 100 - g.damage));
    g.tips += bonus;
  }
}
