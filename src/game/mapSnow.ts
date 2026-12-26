// The snow over the map while it snows (12-weather §5): a thick fall of flakes near and far, blown
// sideways by the wind. Flakes are drawn in flurries: one picture holds several flakes (painted once,
// in MapScene) and is moved to its place every frame, so a heavy snowfall takes few pictures and stays
// cheap to draw on a handheld PC, like the rain (mapRain.ts).
// Each flurry's place is a function of the time only, so nothing is stored between frames.

import type { RainView } from "./mapRain";

/** A flurry picture's sides, in map pixels. */
export const FLURRY_SIZE = 16;
/** Flakes in each flurry. */
export const FLAKES_PER_FLURRY = 4;
/** The flurry pictures: the size of their flakes in half map pixels, far to near. Two of each, so no pattern repeats to the eye. */
export const FLURRY_FLAKES = [1, 2, 3, 1, 2, 3] as const;
/** One flake for this many square map pixels of the view. */
const AREA_PER_FLAKE = 90;

/** Where a flurry's picture goes, top-left corner in map pixels, and which picture it is. */
export interface SnowFlurry {
  readonly x: number;
  readonly y: number;
  readonly picture: number;
}

/** Fractions that spread points evenly with no visible rows. */
const spread = (i: number) => ({ x: (i * 0.7548776662) % 1, y: (i * 0.5698402909) % 1 });

/** Where each flake sits in a flurry picture, in half map pixels from its top-left corner. */
export function flurryFlakes(picture: number): { readonly x: number; readonly y: number }[] {
  const size = FLURRY_FLAKES[picture] ?? 1;
  const room = FLURRY_SIZE * 2 - size - 1; // and a pixel for the shadow
  return Array.from({ length: FLAKES_PER_FLURRY }, (_, i) => {
    const at = spread(1 + i + picture * 17);
    return { x: Math.floor(at.x * room), y: Math.floor(at.y * room) };
  });
}

/** How many flurries fall over a view this size, counting the ones partly past its edge. */
export function snowFlurryCount(view: Pick<RainView, "width" | "height">): number {
  return Math.round(((view.width + FLURRY_SIZE) * (view.height + FLURRY_SIZE)) / (AREA_PER_FLAKE * FLAKES_PER_FLURRY));
}

const wrap = (value: number, size: number) => ((value % size) + size) % size;

/**
 * The flurries over the view at a moment: spread by fixed number patterns, not randomness, falling
 * and blowing to the right with a little sway. Each leaves the view whole before it comes back round,
 * so no flake blinks out. On half map pixels, so the flakes stay crisp.
 */
export function snowFlurries(view: RainView, time: number): SnowFlurry[] {
  const out: SnowFlurry[] = [];
  const count = snowFlurryCount(view);
  const width = view.width + FLURRY_SIZE, height = view.height + FLURRY_SIZE;
  for (let i = 0; i < count; i++) {
    const picture = i % FLURRY_FLAKES.length;
    const size = FLURRY_FLAKES[picture] ?? 1;
    const seed = spread(i);
    const fall = 0.006 + size * 0.011 + ((i * 31) % 7) * 0.0015; // map pixels per millisecond: near flakes fastest
    const sway = Math.sin(time / 900 + i) * (1 + size);
    const x = wrap(seed.x * width + time * fall * 0.55 + sway, width) - FLURRY_SIZE;
    const y = wrap(seed.y * height + time * fall, height) - FLURRY_SIZE;
    out.push({ x: Math.floor((view.x + x) * 2) / 2, y: Math.floor((view.y + y) * 2) / 2, picture });
  }
  return out;
}
