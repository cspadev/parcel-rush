import { describe, expect, it } from "vitest";
import { height, newGame, TARGET_X } from "./sim";
import { buildingGround, buildingOffset, roadSurfaceHeight, speedBlur, streetStations, terrainSurfaceHeight, upcomingDelivery } from "./presentation";

describe("road and delivery placement", () => {
  it("grounds the full house footprint on descents and climbs, not just its centre", () => {
    for (const level of ["city", "zoo", "village", "all"] as const) for (const s of [300, 900]) {
      const ground = buildingGround(20, s, -8, 8, -12, 12, level);
      expect(ground.top - ground.bottom).toBeGreaterThan(2);
      for (let z = -12; z <= 12; z += 0.5) for (const x of [12, 28]) {
        const terrain = terrainSurfaceHeight(x, s - z, level);
        expect(ground.top + 1e-8).toBeGreaterThanOrEqual(terrain);
        expect(ground.bottom - 1e-8).toBeLessThanOrEqual(terrain);
      }
    }
  });
  it("includes the terrain's raised outer verge", () => {
    expect(terrainSurfaceHeight(60, 300, "city")).toBeCloseTo(height(300) + 0.6);
    expect(terrainSurfaceHeight(-60, 300, "city")).toBeCloseTo(height(300) + 0.6);
    expect(terrainSurfaceHeight(9, 300, "city")).toBe(height(300));
  });
  it("keeps houses at the same absolute stations when crossing the former 32m relocation boundary", () => {
    const before = streetStations(319.9, 32);
    const after = streetStations(320.1, 32);
    expect(before).toContain(320);
    expect(after).toContain(320);
    for (const s of [320, 352, 384, 416, 448, 480]) {
      expect(before).toContain(s);
      expect(after).toContain(s);
    }
    expect(Math.min(...after)).toBeLessThan(320 - 48);
    expect(Math.max(...after)).toBeGreaterThan(320 + 340);
  });
  it("keeps both asymmetric and oversized house bounds entirely behind the mailboxes", () => {
    for (const [minX, maxX] of [[-17, 23], [-4, 8], [-30, 30]]) {
      if (minX === undefined || maxX === undefined) throw new Error("Missing bounds");
      expect(buildingOffset(1, minX, maxX) + minX).toBeCloseTo(11.5);
      expect(buildingOffset(-1, minX, maxX) + maxX).toBeCloseTo(-11.5);
      expect(buildingOffset(1, minX, maxX) + minX - (TARGET_X + 0.3)).toBeGreaterThan(3);
    }
  });
  it("tracks the same surface at both ends of a steep road segment", () => {
    expect(roadSurfaceHeight(300)).toBe(height(300));
    expect(roadSurfaceHeight(301.5)).toBe((height(300) + height(303)) / 2);
    expect(roadSurfaceHeight(303)).toBe(height(303));
  });
  it("finds a delivery before the original sixty-metre timing window", () => {
    const g = newGame(1);
    g.s = 300;
    g.targets = [{ id: 1, s: 460, side: -1, kind: "mailbox", delivered: false }];
    expect(upcomingDelivery(g)?.id).toBe(1);
    for (const target of g.targets) target.delivered = true;
    expect(upcomingDelivery(g)).toBeNull();
  });
  it("keeps the scene sharp through 110 km/h and reaches full blur only at 140", () => {
    expect(speedBlur(90)).toBe(0);
    expect(speedBlur(110)).toBe(0);
    expect(speedBlur(125)).toBe(0.5);
    expect(speedBlur(140)).toBe(1);
    expect(speedBlur(160)).toBe(1);
  });
});