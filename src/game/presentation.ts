import { height, ASSIST_BEHIND, type Game, type LevelId } from "./sim";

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