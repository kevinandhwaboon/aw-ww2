// The rain over the map (12-weather §5): short slanted streaks, falling fast. Each streak is one small
// picture (painted once, in MapScene) moved to its place every frame. Drawing each streak square by square every
// frame made rain the heaviest thing on screen, enough to slow a handheld PC down.
// Each drop's place is a function of the time only, so nothing is stored between frames.

/**
 * The streak picture's size, in map pixels: one wide plus the slant, five long. The upper three pixels
 * are in the left column and the lower two in the right, the slant the drops fall at.
 */
export const RAIN_STREAK = { width: 2, height: 5 } as const;
/** One drop for this many square map pixels of the view. */
const AREA_PER_DROP = 700;

/** Where each drop's streak picture goes, top-left corner in map pixels. */
export interface RainDrop {
  readonly x: number;
  readonly y: number;
}

/** The part of the map on screen, in map pixels. */
export interface RainView {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** How many drops fall over a view this size. */
export function rainDropCount(view: Pick<RainView, "width" | "height">): number {
  return Math.round((view.width * view.height) / AREA_PER_DROP);
}

/**
 * The drops over the view at a moment: spread by fixed number patterns, not randomness, each falling
 * at its own speed and drifting left as it falls, wrapping around the view. Whole map pixels, so the
 * streaks stay crisp.
 */
export function rainDrops(view: RainView, time: number): RainDrop[] {
  const out: RainDrop[] = [];
  const count = rainDropCount(view);
  for (let i = 0; i < count; i++) {
    const seedX = ((i * 7919) % 1009) / 1009;
    const seedY = ((i * 104729) % 997) / 997;
    const fall = 0.12 + ((i * 31) % 7) * 0.01; // map pixels per millisecond
    const y = (seedY * view.height + time * fall) % view.height;
    const x = (((seedX * view.width - y * 0.25) % view.width) + view.width) % view.width;
    out.push({ x: Math.floor(view.x + x), y: Math.floor(view.y + y) - RAIN_STREAK.height });
  }
  return out;
}
