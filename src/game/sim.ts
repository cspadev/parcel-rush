// Pure game rules: no React, no three.js. The scene only draws this state.
export const TRACK_LENGTH = 3000;
export const ZONE_LEN = 600;
export type LevelId = "city" | "zoo" | "village" | "all";
export const LEVELS: { id: LevelId; name: string; subtitle: string }[] = [
  { id: "city", name: "City", subtitle: "Suburban Downhill" },
  { id: "zoo", name: "Zoo", subtitle: "Wild Safari" },
  { id: "village", name: "Village", subtitle: "Countryside Chaos" },
  { id: "all", name: "All", subtitle: "Continuous Ride" },
];
export function trackLength(level: LevelId) { return level === "all" ? TRACK_LENGTH * 3 : TRACK_LENGTH; }
export function worldAt(s: number, level: LevelId): Exclude<LevelId, "all"> {
  if (level !== "all") return level;
  return s < TRACK_LENGTH ? "city" : s < TRACK_LENGTH * 2 ? "zoo" : "village";
}
export function worldName(g: Game) {
  const world = worldAt(g.s, g.level);
  return world === "city" ? (ZONES[g.zone] ?? ZONES[0]).name : world === "zoo" ? "Wild Safari Zoo" : "Countryside Chaos";
}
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
export const REFILL_INTERVAL = 600;
export const ASSIST_AHEAD = 55;
export const ASSIST_BEHIND = 8;
export const BOOST_DURATION = 2.4;
export const BOOST_COOLDOWN = 6;
export const BOOST_ACCEL = 14;
export const DOG_LUNGE_SPEED = 3.6;
export const DOG_NOTICE_DISTANCE = 30;
export const CHECKPOINT_INTERVAL = 600;
export const CHECKPOINT_TIME = 40;
export const LOW_TIME_WARNING = 10;
export const WEATHER_DURATION = { sun: 38, rain: 28, storm: 24 } as const;
export type Weather = keyof typeof WEATHER_DURATION;
export const DOWNHILL_LENGTH = 600;
export const DOWNHILL_DROP = 210;
export const CLIMB_START = 700;
export const CLIMB_END = 1100;
export const CLIMB_RISE = 48;
export const TOW_SPEED = 18;
export const TOW_GAP = 4;
export const TOW_PULLOVER_DISTANCE = 18;
export const TOW_DROPOFF_CLEARANCE = 0.85; // rider collision radius plus a safe passing gap
/** Parked uphill lift cars: start station, lane and possible stopping stations. */
export const TOW_RELAY: [number, number, number[]][] = [[660, 2.2, [780, 840]], [820, -2.2, [930, 990]], [980, 2.2, [1060, CLIMB_END]]];
/** A parked lift car pulls out once the rider is this close behind it. */
export const TOW_PULL_OUT = 30;

/** Two-button scheme: Action (throw toward a locked side, else jump) and Alt (hitch when a car is in reach, else sprint). */
export function resolveButtons(g: Game, inp: Input): Input {
  if (inp.action === undefined && inp.alt === undefined) return inp;
  const out: Input = { ...inp };
  const pressed = Boolean(inp.action) && !g.held.action;
  if (inp.action) {
    const t = assistedDelivery(g);
    const dir = inp.left && !inp.right ? -1 : inp.right && !inp.left ? 1 : 0;
    if (pressed && t && dir === t.side) out.toss = true;
    else out.hop = true;
  }
  const canHitch = g.towing !== null || hitchCandidate(g) !== null;
  out.hitch = Boolean(inp.hitch) || (Boolean(inp.alt) && canHitch);
  out.boost = Boolean(inp.boost) || (Boolean(inp.alt) && !canHitch);
  return out;
}
const DOWNHILL_WAVE = 16;

function climbHeight(s: number) {
  if (s <= CLIMB_START || s >= 1200) return 0;
  const t = s <= CLIMB_END ? (s - CLIMB_START) / (CLIMB_END - CLIMB_START) : (1200 - s) / (1200 - CLIMB_END);
  return CLIMB_RISE * t * t * (3 - 2 * t);
}

function openingDescent(s: number) {
  if (s >= DOWNHILL_LENGTH) return 0;
  const u = s / DOWNHILL_LENGTH;
  return DOWNHILL_DROP * (1 - u) + DOWNHILL_WAVE * Math.sin(2 * Math.PI * u);
}

export type ObKind =
  | "car" | "pedestrian" | "mower" | "goose" | "flamingo" | "cart"
  | "banana" | "bench" | "curb" | "fruit" | "sprinkler" | "dog" | "stream" | "gravel" | "tractor" | "pickup" | "barrel";

export interface Obstacle {
  id: number; kind: ObKind; s: number; x: number; vs: number; vx: number;
  w: number; d: number; hopable: boolean; hit: boolean; passed: boolean;
  jumped?: boolean;
  reacted?: boolean;
  towStop?: number;
  towStopped?: boolean;
  towStarted?: boolean;
  towLane?: number;
}
export interface Target {
  id: number; s: number; side: -1 | 1; kind: "mailbox" | "porch" | "kiosk";
  delivered: boolean; result?: "perfect" | "good" | "miss";
}
export interface Popup { id: number; text: string; tone: "good" | "great" | "bad" | "info"; t: number }
export type SoundEvent = "toss" | "chime" | "good" | "crash" | "clang" | "shatter" | "hop" | "land" | "nearmiss" | "zone" | "honk" | "yell" | "thunder" | "bark" | "goose-call" | "flamingo-call";

export interface Game {
  level: LevelId; trackLength: number; packageCount: number;
  refills: { s: number; collected: boolean }[];
  held: { hop: boolean; tossL: boolean; tossR: boolean; toss: boolean; action?: boolean };
  phase: "start" | "run" | "over" | "win";
  s: number; x: number; y: number; vy: number; v: number; vx: number; lean: number;
  damage: number; packages: number; tips: number; combo: number; risk: number;
  topSpeed: number; perfect: number; delivered: number; riskScore: number; nearMisses: number;
  time: number; zone: number; heat: number;
  checkpoint: number; checkpointTime: number; endReason: "damage" | "time" | null;
  weather: Weather; weatherTime: number; nextThunder: number; lightning: number;
  boostTime: number; boostCooldown: number; boostHeld: boolean;
  towing: number | null;
  obstacles: Obstacle[]; targets: Target[]; popups: Popup[]; sounds: SoundEvent[];
  shake: number; lastToss: { side: -1 | 1; t: number; result: string; flight?: { x: number; s: number; y: number; targetX: number; targetS: number } } | null;
  seed: number;
}

export interface Input { left: boolean; right: boolean; up: boolean; down: boolean; hop: boolean; tossL: boolean; tossR: boolean; toss?: boolean; boost?: boolean; hitch?: boolean; action?: boolean; alt?: boolean }

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function height(s: number, level: LevelId = "city"): number {
  if (level === "all") {
    if (s <= TRACK_LENGTH) return height(s, "city");
    const zooOffset = height(TRACK_LENGTH, "city") - height(0, "zoo");
    if (s <= TRACK_LENGTH * 2) return zooOffset + height(s - TRACK_LENGTH, "zoo");
    const villageOffset = zooOffset + height(TRACK_LENGTH, "zoo") - height(0, "village");
    return villageOffset + height(s - TRACK_LENGTH * 2, "village");
  }
  const c = Math.max(0, Math.min(TRACK_LENGTH, s));
  if (level === "zoo") return openingDescent(c) + climbHeight(c) - c * 0.024 + Math.sin(c / 150) * Math.sin(c / TRACK_LENGTH * Math.PI) * 4;
  if (level === "village") return openingDescent(c) + climbHeight(c) - c / 60 + Math.sin(c / 170) * Math.sin(c / TRACK_LENGTH * Math.PI) * 9;
  if (c < 600) {
    // A gentle crest, a frightening 52% chute, then a smooth run-out.
    return openingDescent(c);
  }
  if (c < 1200) return climbHeight(c);
  if (c < 1800) return Math.sin(((c - 1200) / 600) * Math.PI * 3) * 3;
  if (c < 2400) return -((c - 1800) / 600) * 72;
  return -72 - ((c - 2400) / 600) * 105;
}
export function slope(s: number, level: LevelId = "city") { return (height(s + 1, level) - height(s - 1, level)) / 2; }
export function zoneAt(s: number) { return Math.min(4, Math.max(0, Math.floor(Math.max(0, s) % TRACK_LENGTH / ZONE_LEN))); }

const DIMS: Record<ObKind, [number, number, boolean]> = {
  car: [2.0, 4.2, false], pedestrian: [0.7, 0.7, false], mower: [1.0, 1.2, false],
  goose: [0.8, 0.9, false], flamingo: [0.8, 0.8, false], cart: [1.8, 1.4, false],
  banana: [0.6, 0.6, true], bench: [2.2, 0.8, true], curb: [4.5, 0.6, true],
  fruit: [1.4, 0.8, true], sprinkler: [0.6, 0.6, true], dog: [0.8, 1.0, false],
  stream: [12.4, 2.4, true], gravel: [2.8, 2.2, true],
  tractor: [2.4, 4.5, false], pickup: [2.0, 4.7, false], barrel: [0.8, 0.8, true],
};

export function generate(seed: number, level: LevelId = "city") {
  const r = rng(seed);
  const obstacles: Obstacle[] = [];
  let id = 1;
  const add = (kind: ObKind, s: number, x: number, vs = 0, vx = 0) => {
    const [w, d, hopable] = DIMS[kind];
    obstacles.push({ id: id++, kind, s, x, vs, vx, w, d, hopable, hit: false, passed: false });
  };
  const pick = <T,>(a: readonly [T, ...T[]]): T => a[Math.floor(r() * a.length)] ?? a[0];
  const length = trackLength(level);
  for (let s = 70; s < length - 60; s += 14 + r() * 16) {
    const z = zoneAt(s);
    const x = (r() * 2 - 1) * 5;
    const world = worldAt(s, level);
    if (world === "village") {
      const k = pick(["tractor", "pickup", "barrel", "dog", "goose", "mower", "pedestrian", "gravel"] as const);
      add(k, s, x, k === "tractor" ? 3 : k === "pickup" ? -4 : 0, k === "dog" ? 2 : k === "pedestrian" ? 1 : 0);
    } else if (world === "zoo") {
      const k = pick(["flamingo", "flamingo", "goose", "cart", "banana", "fruit", "bench", "sprinkler", "pedestrian"] as const);
      add(k, s, x, 0, k === "flamingo" || k === "goose" ? (r() < 0.5 ? -1 : 1) * 2 : k === "cart" ? 1 : k === "pedestrian" ? 1.2 : 0);
    } else if (z === 0) {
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
  for (let offset = 0; offset < length; offset += TRACK_LENGTH) {
    // A relay of parked lift cars: each pulls out as the rider approaches, so a stopped driver can be swapped for the next.
    for (const [start, x, stops] of TOW_RELAY) {
      add("car", offset + start, x, TOW_SPEED);
      const towCar = obstacles[obstacles.length - 1];
      if (towCar) towCar.towStop = offset + (stops[Math.floor(r() * stops.length)] ?? CLIMB_END);
    }
    // Wild packs enter from opposite verges in every world, not just the park.
    for (const s of [380, 1120, 2220]) {
      add("dog", offset + s, -5.8, 0, 2);
      add("dog", offset + s + 12, 5.8, 0, -2);
    }
    for (const s of [1340, 1570, 1730]) add("stream", offset + s, 0);
    for (const s of [260, 770, 1470, 2090, 2650]) add("gravel", offset + s, r() < 0.5 ? -2.4 : 2.4);
  }
  obstacles.sort((a, b) => a.s - b.s);
  const targets: Target[] = [];
  const kinds = ["mailbox", "porch", "porch", "kiosk", "porch"] as const;
  for (let offset = 0; offset < length; offset += TRACK_LENGTH) for (let i = 0; i < START_PACKAGES; i++) {
    const s = offset + 120 + i * ((TRACK_LENGTH - 200) / START_PACKAGES) + r() * 40;
    const world = worldAt(s, level);
    targets.push({ id: targets.length, s, side: r() < 0.5 ? -1 : 1, kind: world === "zoo" ? "kiosk" : world === "village" ? "mailbox" : kinds[zoneAt(s)] ?? "porch", delivered: false });
  }
  return { obstacles, targets };
}

export function newGame(seed = Date.now() % 100000, level: LevelId = "city"): Game {
  const { obstacles, targets } = generate(seed, level);
  return {
    level, trackLength: trackLength(level), packageCount: targets.length,
    refills: Array.from({ length: Math.floor((trackLength(level) - 1) / REFILL_INTERVAL) }, (_, i) => ({ s: (i + 1) * REFILL_INTERVAL, collected: false })),
    held: { hop: false, tossL: false, tossR: false, toss: false },
    phase: "start", s: 0, x: 3, y: 0, vy: 0, v: 6, vx: 0, lean: 0,
    damage: 0, packages: targets.length, tips: 0, combo: 0, risk: 1,
    topSpeed: 0, perfect: 0, delivered: 0, riskScore: 0, nearMisses: 0,
    time: 0, zone: 0, heat: 0, obstacles, targets, popups: [], sounds: [], shake: 0, lastToss: null, seed,
    checkpoint: 1, checkpointTime: CHECKPOINT_TIME, endReason: null,
    weather: "sun", weatherTime: 0, nextThunder: 5, lightning: 0,
    boostTime: 0, boostCooldown: 0, boostHeld: false,
    towing: null,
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

export function toss(g: Game, side: -1 | 1, assistedTarget?: Target) {
  if (g.packages <= 0) { pop(g, "OUT OF PARCELS", "bad"); return; }
  g.packages--;
  g.sounds.push("toss");
  const t = assistedTarget ?? nextTarget(g, side);
  const airborne = g.y > 0.25;
  const timing = t ? grade(t.s - g.s) : "miss";
  const result = assistedTarget && timing === "miss" ? "good" : timing;
  g.lastToss = { side, t: g.time, result, flight: { x: g.x, s: g.s, y: g.y, targetX: side * TARGET_X, targetS: t && result !== "miss" ? t.s : g.s + SWEET } };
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

export function autoToss(g: Game) {
  const target = assistedDelivery(g);
  if (!target) { pop(g, "NO DROP-OFF IN RANGE", "info"); return; }
  toss(g, target.side, target);
}

export function assistedDelivery(g: Game) {
  return g.targets.filter((t) => !t.delivered && t.s - g.s >= -ASSIST_BEHIND && t.s - g.s <= ASSIST_AHEAD).sort((a, b) => a.s - b.s)[0] ?? null;
}

export function hitchCandidate(g: Game) {
  if (g.y > 0 || g.vy > 0) return null;
  return g.obstacles.find((o) => o.towStop !== undefined && !o.towStopped && !o.hit && o.s - g.s >= TOW_GAP - 0.5 && o.s - g.s <= 12 && Math.abs(o.x - g.x) <= 2.6) ?? null;
}

export function step(g: Game, rawInp: Input, dtRaw: number) {
  if (g.phase !== "run") return;
  const inp = resolveButtons(g, rawInp);
  const altHeld = Boolean(rawInp.alt);
  const dt = Math.min(dtRaw, 0.05);
  g.time += dt;
  g.weatherTime += dt;
  g.lightning = Math.max(0, g.lightning - dt * 3.2);
  if (g.weatherTime >= WEATHER_DURATION[g.weather]) {
    g.weather = g.weather === "sun" ? "rain" : g.weather === "rain" ? "storm" : "sun";
    g.weatherTime = 0;
    g.nextThunder = 5;
    pop(g, g.weather === "sun" ? "SUNSHINE RETURNS" : g.weather === "rain" ? "RAIN ROLLING IN" : "THUNDERSTORM!", g.weather === "storm" ? "bad" : "info");
  }
  if (g.weather === "storm" && g.weatherTime >= g.nextThunder) {
    g.lightning = 1;
    g.nextThunder += 6.5;
    g.sounds.push("thunder");
  }
  g.checkpointTime = Math.max(0, g.checkpointTime - dt);
  if (g.checkpointTime <= 0) { g.phase = "over"; g.endReason = "time"; pop(g, "CHECKPOINT MISSED", "bad"); return; }
  g.boostTime = Math.max(0, g.boostTime - dt);
  g.boostCooldown = Math.max(0, g.boostCooldown - dt);
  if (inp.boost && !g.boostHeld && g.boostCooldown === 0 && !inp.down) {
    g.boostTime = BOOST_DURATION;
    g.boostCooldown = BOOST_DURATION + BOOST_COOLDOWN;
    g.sounds.push("hop");
    pop(g, "STAND & SPRINT!", "great");
  }
  g.boostHeld = Boolean(inp.boost) || altHeld;
  if (inp.down) g.boostTime = 0;
  // Tow traffic advances exactly once, including its final braking approach.
  for (const car of g.obstacles) {
    if (car.towStop === undefined || car.towStopped || Math.abs(car.s - g.s) > 140) continue;
    if (!car.towStarted && car.s - g.s > TOW_PULL_OUT) continue;
    car.towStarted = true;
    car.towLane ??= car.x;
    car.vs = Math.min(TOW_SPEED, Math.max(2, (car.towStop - car.s) * 2));
    car.s = Math.min(car.towStop, car.s + car.vs * dt);
    const side = car.towLane < 0 ? -1 : 1;
    const shoulder = side * (ROAD_HALF - car.w / 2 - 0.15);
    const pullOver = Math.max(0, Math.min(1, 1 - (car.towStop - car.s) / TOW_PULLOVER_DISTANCE));
    car.x = car.towLane + (shoulder - car.towLane) * pullOver * pullOver * (3 - 2 * pullOver);
    if (car.s >= car.towStop) { car.towStopped = true; car.vs = 0; }
  }
  let tow = g.obstacles.find((o) => o.id === g.towing) ?? null;
  if (tow && (!inp.hitch || inp.down || inp.hop || inp.left || inp.right || tow.towStopped || tow.hit)) {
    if (tow.towStopped) {
      // Drop off on the inward side of the parked car, not behind its bumper.
      const side = tow.x < 0 ? -1 : 1;
      g.x = Math.max(-ROAD_HALF + 0.35, Math.min(ROAD_HALF - 0.35, tow.x - side * (tow.w / 2 + TOW_DROPOFF_CLEARANCE)));
      g.vx = 0;
      pop(g, "DRIVER STOPPED · PEDAL ON!", "info");
    }
    g.towing = null; tow = null;
  }
  if (!tow && inp.hitch && !inp.down && !inp.hop && !inp.left && !inp.right) {
    tow = hitchCandidate(g);
    if (tow) { g.towing = tow.id; g.boostTime = 0; pop(g, "CAUGHT A LIFT!", "good"); }
  }
  // forward
  const sl = slope(g.s, g.level);
  let a = -GRAVITY * sl * 0.9 - DRAG * g.v * g.v - ROLL;
  if (inp.up) a += ACCEL * Math.max(0.25, 1 - g.v / 20);
  if (inp.down) a -= BRAKE;
  if (g.boostTime > 0) a += BOOST_ACCEL;
  if (g.y > 0) a = -DRAG * g.v * g.v;
  g.v = Math.max(inp.down ? 0 : 2, g.v + a * dt);
  g.s += g.v * dt;
  if (tow) { g.v = tow.vs; g.s = tow.s - TOW_GAP; g.x = tow.towLane ?? tow.x; g.vx = 0; }
  while (g.checkpoint * CHECKPOINT_INTERVAL <= g.s && g.checkpoint * CHECKPOINT_INTERVAL < g.trackLength) {
    g.checkpoint++;
    g.checkpointTime = CHECKPOINT_TIME;
    g.sounds.push("zone");
    pop(g, `CHECKPOINT · +${CHECKPOINT_TIME}s`, "great");
  }
  for (const refill of g.refills) {
    if (!refill.collected && g.s >= refill.s) {
      refill.collected = true;
      const added = g.packageCount - g.packages;
      g.packages = g.packageCount;
      if (added > 0) { g.sounds.push("chime"); pop(g, `PARCEL REFILL +${added}`, "great"); }
    }
  }
  // lateral
  const steer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  const targetVx = steer * (2.5 + g.v * STEER) * (inp.down ? 0.6 : 1);
  g.vx += (targetVx - g.vx) * (1 - Math.exp(-8 * dt));
  g.x += g.vx * dt;
  if (Math.abs(g.x) > ROAD_HALF) { g.x = Math.sign(g.x) * ROAD_HALF; g.vx = 0; }
  g.lean += (-steer * Math.min(0.5, 0.15 + g.v * 0.015) - g.lean) * (1 - Math.exp(-6 * dt));
  // hop
  if (inp.hop && !g.held.hop && g.y <= 0) { g.vy = jumpVelocity(g.v); g.sounds.push("hop"); }
  if (g.y > 0 || g.vy > 0) {
    g.vy -= GRAVITY * 1.6 * dt; g.y += g.vy * dt;
    if (g.y <= 0) { g.y = 0; g.vy = 0; g.sounds.push("land"); }
  }
  if (inp.toss && !g.held.toss) autoToss(g);
  else {
    if (inp.tossL && !g.held.tossL) toss(g, -1);
    if (inp.tossR && !g.held.tossR) toss(g, 1);
  }
  g.held = { hop: inp.hop, tossL: inp.tossL, tossR: inp.tossR, toss: Boolean(inp.toss), action: Boolean(rawInp.action) };

  const kmh = g.v * 3.6;
  g.topSpeed = Math.max(g.topSpeed, kmh);
  g.heat = Math.min(1, Math.max(0, (kmh - 45) / 65));
  const z = zoneAt(g.s);
  if (z !== g.zone) { g.zone = z; g.sounds.push("zone"); pop(g, worldName(g).toUpperCase(), "info"); }
  g.shake = Math.max(0, g.shake - dt * 2);

  // obstacles
  for (const o of g.obstacles) {
    if (Math.abs(o.s - g.s) > 140) continue;
    if (o.towStop === undefined) o.s += o.vs * dt;
    const ahead = o.s - g.s;
    if (o.kind === "dog" && !o.hit && !o.passed && ahead > 10 && ahead < DOG_NOTICE_DISTANCE) {
      // Commit to the lunge for the final 10m so a late dodge can still escape.
      o.vx = Math.sign(g.x - o.x) * DOG_LUNGE_SPEED;
      o.x += o.vx * dt;
    } else if (o.kind === "goose" && o.s - g.s < 30) o.x += Math.sign(g.x - o.x) * 2.2 * dt; // aggressive
    else if (!(o.kind === "car" && o.vs === 0 && o.s - g.s > 35)) o.x += o.vx * dt;
    if (o.kind !== "car" && Math.abs(o.x) > ROAD_HALF) { o.x = Math.sign(o.x) * ROAD_HALF; o.vx = -o.vx; }
    if (o.hit) continue;
    if (o.id === g.towing) continue;
    const dz = Math.abs(o.s - g.s); const dx = Math.abs(o.x - g.x);
    const vehicle = o.kind === "car" || o.kind === "pickup" || o.kind === "tractor";
    if (!o.reacted && ahead > 0 && ahead < (vehicle ? 16 : 12) && dx < (vehicle ? 4.2 : 3) && g.v > 6) {
      if (vehicle || o.kind === "pedestrian") {
        o.reacted = true;
        g.sounds.push(vehicle ? "honk" : "yell");
        if (o.kind === "pedestrian") pop(g, "HEY! WATCH IT!", "info");
      }
    }
    const clearance = o.kind === "tractor" ? 2.6 : vehicle ? CAR_CLEARANCE : o.kind === "stream" ? 0.12 : o.kind === "gravel" ? 0.08 : o.kind === "barrel" ? 0.9 : o.hopable ? 0.45 : o.kind === "pedestrian" ? 1.85 : o.kind === "flamingo" ? 1.7 : 1.1;
    if (dz < o.d / 2 + 0.6 && dx < o.w / 2 + 0.35) {
      if (g.y > clearance) { o.jumped = true; continue; }
      o.hit = true;
      const dmg = vehicle ? 28 : o.hopable ? 10 : 16;
      g.damage = Math.min(100, g.damage + dmg);
      g.v *= vehicle ? 0.3 : 0.55;
      g.combo = 0; g.risk = 1; g.shake = 1;
      g.sounds.push("crash");
      if (o.kind === "dog") g.sounds.push("bark");
      else if (o.kind === "goose") g.sounds.push("goose-call");
      else if (o.kind === "flamingo") g.sounds.push("flamingo-call");
      pop(g, `WIPEOUT! -${dmg}% cargo`, "bad");
      if (g.damage >= 100) { g.phase = "over"; g.endReason = "damage"; return; }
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
  if (g.s >= g.trackLength) {
    g.phase = "win";
    const bonus = Math.round(g.tips * 0.25 + Math.max(0, 100 - g.damage));
    g.tips += bonus;
  }
}
