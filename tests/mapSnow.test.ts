import { describe, expect, it } from "vitest";
import { FLAKES_PER_FLURRY, FLURRY_FLAKES, FLURRY_SIZE, flurryFlakes, snowFlurries, snowFlurryCount } from "../src/game/mapSnow";

// A view partway into the map, in map pixels: what a 1280×720 screen shows at zoom 4.
const view = { x: 592, y: 688, width: 320, height: 180 };

describe("snow over the map (12-weather §5)", () => {
  it("every flurry touches the visible part of the map, wherever the view has scrolled", () => {
    for (const time of [0, 1234, 98765]) {
      for (const flurry of snowFlurries(view, time)) {
        expect(flurry.x + FLURRY_SIZE).toBeGreaterThanOrEqual(view.x);
        expect(flurry.x).toBeLessThan(view.x + view.width);
        expect(flurry.y + FLURRY_SIZE).toBeGreaterThanOrEqual(view.y);
        expect(flurry.y).toBeLessThan(view.y + view.height);
      }
    }
  });

  it("snow falls thickly: about one flake for every 90 square map pixels, on a big screen as on a small one", () => {
    for (const size of [{ width: 320, height: 180 }, { width: 640, height: 360 }]) {
      const area = (size.width + FLURRY_SIZE) * (size.height + FLURRY_SIZE);
      expect(area / (snowFlurryCount(size) * FLAKES_PER_FLURRY)).toBeCloseTo(90, -1);
    }
  });

  it("a flurry's flakes and their shadows fit inside its picture, so none is cut off", () => {
    FLURRY_FLAKES.forEach((size, picture) => {
      expect(flurryFlakes(picture)).toHaveLength(FLAKES_PER_FLURRY);
      for (const { x, y } of flurryFlakes(picture)) {
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
        expect(Math.max(x, y) + size + 1).toBeLessThanOrEqual(FLURRY_SIZE * 2);
      }
    });
  });

  it("flakes fall, and the big near ones fall faster than the small far ones", () => {
    const before = snowFlurries(view, 1000);
    const after = snowFlurries(view, 1500);
    const drops = (size: number) => before.flatMap((flurry, i) => {
      const drop = (after[i]?.y ?? 0) - flurry.y;
      return FLURRY_FLAKES[flurry.picture] === size && drop > 0 ? [drop] : []; // the rest came round to the top
    });
    const average = (list: number[]) => list.reduce((sum, v) => sum + v, 0) / list.length;
    expect(drops(1).length + drops(2).length + drops(3).length).toBeGreaterThan(before.length * 0.8);
    expect(average(drops(3))).toBeGreaterThan(average(drops(1)));
  });

  it("the snow looks the same every time: no randomness, only the time", () => {
    expect(snowFlurries(view, 4321)).toEqual(snowFlurries(view, 4321));
  });
});
