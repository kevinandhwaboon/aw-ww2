// Figures for the campaign's ending, each drawn once on its own small canvas and finished as the battle
// scenes finish theirs (08-art-pipeline §18 "Polish"): lit and shaded edges and a navy outline. Kept and
// reused, since the film shows dozens of men, ships and aircraft at once.

import { rimLight } from "../battle/colors";
import { C, mix, Painter } from "../battle/paint";

/** A picture and where its origin (a man's feet, a ship's waterline, an aircraft's middle) sits in it. */
export interface Sprite {
  readonly canvas: HTMLCanvasElement;
  readonly ox: number;
  readonly oy: number;
}

export interface SpriteBox {
  readonly w: number;
  readonly h: number;
  readonly ox: number;
  readonly oy: number;
}

export interface Finish {
  /** Lights and shades the figure's own edges; 3D models already have theirs. */
  readonly rim?: boolean;
  readonly outline?: boolean;
  /** 0 to 1: how far the figure fades into the sky's haze with distance. */
  readonly haze?: number;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas not available");
  ctx.imageSmoothingEnabled = false;
  return ctx;
}

export class SpriteStore {
  private readonly made = new Map<string, Sprite>();

  /** The sprite kept under `key`, drawn by `draw` with the origin at (0, 0) the first time. */
  get(key: string, box: SpriteBox, finish: Finish, draw: (p: Painter) => void): Sprite {
    const known = this.made.get(key);
    if (known) return known;
    const canvas = document.createElement("canvas");
    canvas.width = box.w;
    canvas.height = box.h;
    const ctx = context(canvas);
    ctx.save();
    ctx.translate(box.ox, box.oy);
    draw(new Painter(ctx));
    ctx.restore();
    if (finish.rim) {
      const img = ctx.getImageData(0, 0, box.w, box.h);
      rimLight(img.data, box.w, box.h, C("battleLightTint"), C("battleShadeTint"));
      ctx.putImageData(img, 0, 0);
    }
    if (finish.haze) {
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.globalAlpha = finish.haze;
      ctx.fillStyle = mix(C("battleSkyLow"), C("battleSkyTop"), 0.3);
      ctx.fillRect(0, 0, box.w, box.h);
      ctx.restore();
    }
    if (finish.outline) this.outline(canvas, ctx, box, finish.haze ?? 0);
    const sprite = { canvas, ox: box.ox, oy: box.oy };
    this.made.set(key, sprite);
    return sprite;
  }

  /** A one-pixel navy line round the figure, behind it. */
  private outline(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, box: SpriteBox, haze: number): void {
    const shape = document.createElement("canvas");
    shape.width = box.w;
    shape.height = box.h;
    const s = context(shape);
    s.drawImage(canvas, 0, 0);
    s.globalCompositeOperation = "source-in";
    s.fillStyle = mix(mix(C("battleShadeTint"), C("battleInk"), 0.35), C("battleSkyLow"), haze);
    s.fillRect(0, 0, box.w, box.h);
    ctx.save();
    ctx.globalCompositeOperation = "destination-over";
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) ctx.drawImage(shape, dx, dy);
    ctx.restore();
  }
}

/** Draws a sprite with its origin at (x, y), on whole pixels so it stays crisp. */
export function blit(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, flip = false): void {
  if (!flip) {
    ctx.drawImage(s.canvas, Math.round(x) - s.ox, Math.round(y) - s.oy);
    return;
  }
  ctx.save();
  ctx.translate(Math.round(x), 0);
  ctx.scale(-1, 1);
  ctx.drawImage(s.canvas, -s.ox, Math.round(y) - s.oy);
  ctx.restore();
}
