import { describe, expect, it } from "vitest";
import { height, newGame, TARGET_X } from "./sim";
import { buildingOffset, roadSurfaceHeight, speedBlur, streetStations, upcomingDelivery } from "./presentation";

describe("road and delivery placement", () => {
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