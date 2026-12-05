import { describe, expect, it } from "vitest";
import { rainDropCount, rainDrops, RAIN_STREAK } from "../src/game/mapRain";

// A view partway into the map, in map pixels: what a 1280×720 screen shows at zoom 4.
const view = { x: 592, y: 688, width: 320, height: 180 };

describe("rain over the map (12-weather §5)", () => {
  it("every streak falls inside the visible part of the map, wherever the view has scrolled", () => {
    for (const time of [0, 1234, 98765]) {
      for (const drop of rainDrops(view, time)) {
        expect(drop.x).toBeGreaterThanOrEqual(view.x);
        expect(drop.x).toBeLessThan(view.x + view.width);
        expect(drop.y + RAIN_STREAK.height).toBeGreaterThanOrEqual(view.y);
        expect(drop.y).toBeLessThan(view.y + view.height);
      }
    }
  });

  it("rain is as heavy on a big screen as on a small one: one drop per 700 square map pixels", () => {
    expect(rainDropCount({ width: 320, height: 180 })).toBe(82);
    expect(rainDropCount({ width: 640, height: 360 })).toBe(329);
    expect(rainDrops(view, 0)).toHaveLength(82);
  });

  it("drops fall: a moment later each is lower, unless it ran off the bottom and came back at the top", () => {
    const before = rainDrops(view, 1000);
    const after = rainDrops(view, 1050);
    let fell = 0;
    before.forEach((drop, i) => {
      const later = after[i];
      if (later && later.y > drop.y) fell++;
    });
    expect(fell).toBeGreaterThan(before.length * 0.8);
  });

  it("the rain looks the same every time: no randomness, only the time", () => {
    expect(rainDrops(view, 4321)).toEqual(rainDrops(view, 4321));
  });
});
