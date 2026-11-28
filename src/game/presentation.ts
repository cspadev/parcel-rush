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

export function speedBlur(kmh: number) {
  return Math.max(0, Math.min(1, (kmh - 110) / 30));
}

export function upcomingDelivery(g: Game) {
  return g.targets
    .filter((t) => !t.delivered && t.s - g.s >= -ASSIST_BEHIND && t.s - g.s <= 180)
    .sort((a, b) => a.s - b.s)[0] ?? null;
}