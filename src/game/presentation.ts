import { height, type Game } from "./sim";

// Match the road's three-metre tessellation exactly, even across a crest.
export function roadSurfaceHeight(s: number) {
  const start = Math.floor(s / 3) * 3;
  const fraction = (s - start) / 3;
  return height(start) * (1 - fraction) + height(start + 3) * fraction;
}

export function upcomingDelivery(g: Game) {
  return g.targets
    .filter((t) => !t.delivered && t.s - g.s >= -3 && t.s - g.s <= 180)
    .sort((a, b) => a.s - b.s)[0] ?? null;
}