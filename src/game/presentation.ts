import { height, ASSIST_BEHIND, TARGET_X, type Game, type LevelId } from "./sim";

// Absolute stations are also React keys: advancing the window never moves a surviving object.
export function streetStations(riderS: number, spacing: number) {
  const first = Math.floor((riderS - 48) / spacing) * spacing;
  const last = Math.ceil((riderS + 384) / spacing) * spacing;
  return Array.from({ length: Math.round((last - first) / spacing) + 1 }, (_, i) => first + i * spacing);
}

// Place the nearest actual facade beyond the whole delivery stop, not just its centre.
export function buildingOffset(side: -1 | 1, minX: number, maxX: number) {
  const setback = TARGET_X + 4.1;
  return side === 1 ? setback - minX : -setback - maxX;
}

// Match the road's three-metre tessellation exactly, even across a crest.
export function roadSurfaceHeight(s: number, level: LevelId = "city") {
  const start = Math.floor(s / 3) * 3;
  const fraction = (s - start) / 3;
  return height(start, level) * (1 - fraction) + height(start + 3, level) * fraction;
}

// Match the terrain's raised outer verge, not the road centre height.
export function terrainSurfaceHeight(x: number, s: number, level: LevelId) {
  const verge = Math.max(0, Math.min(1, (Math.abs(x) - 9) / 51)) * 0.6;
  return roadSurfaceHeight(s, level) + verge;
}

export function buildingGround(x: number, s: number, minX: number, maxX: number, minZ: number, maxZ: number, level: LevelId) {
  let top = -Infinity;
  let bottom = Infinity;
  // Sample every terrain row under the entire rotated footprint.
  const stations = [s - maxZ, s - minZ];
  for (let at = Math.ceil((s - maxZ) / 3) * 3; at < s - minZ; at += 3) stations.push(at);
  for (const at of stations) for (const edge of [minX, maxX]) {
    const y = terrainSurfaceHeight(x + edge, at, level);
    top = Math.max(top, y); bottom = Math.min(bottom, y);
  }
  return { top, bottom };
}

export function speedBlur(kmh: number) {
  return Math.max(0, Math.min(1, (kmh - 110) / 30));
}

export function upcomingDelivery(g: Game) {
  return g.targets
    .filter((t) => !t.delivered && t.s - g.s >= -ASSIST_BEHIND && t.s - g.s <= 180)
    .sort((a, b) => a.s - b.s)[0] ?? null;
}