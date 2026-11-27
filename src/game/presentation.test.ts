import { describe, expect, it } from "vitest";
import { height, newGame } from "./sim";
import { roadSurfaceHeight, speedBlur, upcomingDelivery } from "./presentation";

describe("road and delivery placement", () => {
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