// The people of the campaign's ending (22-campaign §7a): Allied officers, the Missouri's crew and the
// Japanese delegation. No one in particular, as for the commanders (06-commanders §1). Drawn facing
// right with the feet at (0, 0), in three sizes for how near they stand.

import { C, mix, shade, type Painter } from "../battle/paint";

export type FigureKind = "usArmy" | "usNavy" | "uk" | "whites" | "olive" | "sailor" | "civilian" | "japanese";

/** Everything that changes how a figure is drawn. */
export interface FigurePose {
  /** Walking: which of the four steps; null standing still. */
  readonly step: number | null;
  /** Leaning over the table with the pen. */
  readonly signing: boolean;
}

export const STANDING: FigurePose = { step: null, signing: false };

interface Uniform {
  readonly coat: string;
  readonly legs: string;
  readonly shoes: string;
  readonly shirt: string;
  /** Null for an open collar, as the US officers wore that day. */
  readonly tie: string | null;
  readonly belt: string | null;
  readonly hat: "peaked" | "sailor" | "top";
  readonly hatColor: string;
  readonly hatBand: string;
}

function uniformOf(kind: FigureKind): Uniform {
  const ink = C("battleInk");
  const white = C("battleStar");
  const leather = C("battleLeather");
  const tan = mix(C("battleSand"), C("battleKhaki"), 0.42);
  switch (kind) {
    case "usArmy":
      return { coat: tan, legs: shade(tan, 0.9), shoes: leather, shirt: shade(tan, 1.12), tie: null, belt: leather, hat: "peaked", hatColor: mix(tan, C("battleOlive"), 0.35), hatBand: C("battleOlive") };
    case "usNavy":
      return { coat: mix(tan, C("battleSand"), 0.4), legs: tan, shoes: ink, shirt: white, tie: null, belt: C("battleOlive"), hat: "peaked", hatColor: mix(tan, C("battleSand"), 0.5), hatBand: ink };
    case "uk":
      return { coat: C("battleBrown"), legs: shade(C("battleBrown"), 0.86), shoes: ink, shirt: tan, tie: shade(C("battleBrown"), 0.6), belt: leather, hat: "peaked", hatColor: C("battleBrown"), hatBand: C("battleSun") };
    case "whites":
      return { coat: white, legs: shade(white, 0.9), shoes: white, shirt: white, tie: null, belt: null, hat: "peaked", hatColor: white, hatBand: ink };
    case "olive":
      return { coat: C("battleOlive"), legs: shade(C("battleOlive"), 0.82), shoes: leather, shirt: tan, tie: ink, belt: leather, hat: "peaked", hatColor: C("battleOlive"), hatBand: C("battleBrown") };
    case "sailor":
      return { coat: white, legs: shade(white, 0.9), shoes: ink, shirt: white, tie: C("battleRoundel"), belt: null, hat: "sailor", hatColor: white, hatBand: shade(white, 0.82) };
    case "civilian":
      return { coat: mix(ink, C("battleShadeTint"), 0.35), legs: C("battleSteel"), shoes: ink, shirt: white, tie: C("battleSteel"), belt: null, hat: "top", hatColor: mix(ink, C("battleShadeTint"), 0.35), hatBand: C("battleSteel") };
    case "japanese": {
      const drab = mix(C("battleKhaki"), C("battleOlive"), 0.45);
      return { coat: drab, legs: shade(drab, 0.85), shoes: leather, shirt: white, tie: null, belt: leather, hat: "peaked", hatColor: drab, hatBand: C("battleSun") };
    }
  }
}

/** Nearest: about 38 pixels tall, with a face, buttons, ribbons and hands. */
export function drawNear(p: Painter, kind: FigureKind, pose: FigurePose): void {
  const u = uniformOf(kind);
  const lo = mix(shade(u.coat, 0.78), C("battleShadeTint"), 0.18);
  const hi = mix(u.coat, C("battleLightTint"), 0.35);
  const legLo = mix(shade(u.legs, 0.74), C("battleShadeTint"), 0.18);
  const skin = C("battleSkin");
  const skinLo = shade(skin, 0.78);
  // Legs: the far one darker, swinging as he walks.
  const swing = pose.step === null ? 0 : ([4, 1, -4, -1][pose.step % 4] ?? 0);
  const leg = (x: number, foot: number, color: string) => {
    p.line(x, -16, x + foot, -3, color, 4);
    p.rect(x + foot - 2, -2, 6, 2, u.shoes);
  };
  leg(1, pose.signing ? 2 : -swing, legLo);
  leg(-1, pose.signing ? -2 : swing, u.legs);
  if (kind === "civilian") for (const x of [-2, 0]) p.line(x, -14, x + (pose.signing ? -2 : swing), -3, shade(u.legs, 1.25));
  // From the hips up he leans over the table to sign: each part a little further forward.
  const at = (h: number) => (pose.signing ? Math.round((h - 15) * 0.42) : 0);
  const drop = pose.signing ? 2 : 0;
  // The coat, with its skirt, a lit front and a shaded back.
  for (let h = 14; h < 28; h++) {
    const half = h < 17 ? 5 : h > 25 ? 4 : 5;
    const x = at(h) - half;
    p.rect(x, -h - 1 + drop, half * 2, 1, u.coat);
    p.rect(x, -h - 1 + drop, 2, 1, lo);
    p.rect(x + half * 2 - 3, -h - 1 + drop, 1, 1, hi);
  }
  if (kind === "civilian") {
    // The tailcoat, open over a grey waistcoat and a white shirt front.
    p.rect(-6, -17, 3, 7, u.coat);
    for (let h = 18; h < 28; h++) p.rect(at(h) + 1, -h - 1 + drop, 3, 1, h < 22 ? C("battleSteel") : u.shirt);
  } else {
    for (let h = 17; h < 26; h += 3) p.px(at(h) + 3, -h - 1 + drop, C("battleBrass"));
    if (u.belt) p.rect(at(18) - 5, -19 + drop, 10, 2, u.belt);
    if (u.belt) p.px(at(18) + 3, -19 + drop, C("battleBrass"));
    if (kind !== "sailor") {
      // Ribbons over the pocket, and a shoulder strap.
      p.rect(at(24) - 1, -25 + drop, 3, 1, C("battleSun"));
      p.rect(at(24) - 1, -24 + drop, 3, 1, C("battleRoundel"));
      p.rect(at(27) - 3, -28 + drop, 4, 1, C("battleBrass"));
    }
  }
  // Collar and tie, then the neck and the head.
  const hx = at(31);
  const top = -28 + drop * 2;
  p.rect(at(27), -28 + drop, 4, 2, u.shirt);
  if (u.tie) p.rect(at(26) + 2, -27 + drop, 1, 4, u.tie);
  p.rect(hx - 1, top - 1, 4, 2, skinLo);
  p.rect(hx - 3, top - 8, 7, 7, skin);
  p.rect(hx - 3, top - 8, 2, 5, mix(C("battleInk"), C("battleLeather"), kind === "civilian" || kind === "japanese" ? 0.15 : 0.6));
  p.rect(hx - 1, top - 5, 1, 2, skinLo);
  p.px(hx + 2, top - 6, C("battleInk"));
  p.px(hx + 4, top - 5, skin);
  p.rect(hx + 1, top - 2, 2, 1, skinLo);
  if (u.hat === "top") {
    p.rect(hx - 3, top - 16, 7, 8, u.hatColor);
    p.rect(hx - 3, top - 10, 7, 1, u.hatBand);
    p.rect(hx + 1, top - 16, 1, 6, C("battleSteel"));
    p.rect(hx - 5, top - 9, 11, 1, u.hatColor);
  } else if (u.hat === "sailor") {
    p.rect(hx - 3, top - 11, 7, 2, u.hatColor);
    p.rect(hx - 4, top - 9, 9, 2, u.hatBand);
  } else {
    p.rect(hx - 5, top - 12, 10, 2, u.hatColor);
    p.rect(hx - 4, top - 10, 8, 2, u.hatBand);
    p.rect(hx + 2, top - 8, 5, 1, C("battleInk"));
    p.px(hx + 3, top - 11, C("battleBrass"));
  }
  // The near arm: at his side, swinging, or reaching out to the page.
  if (pose.signing) {
    p.line(at(25) - 1, -24 + drop, at(25) + 4, -20, lo, 3);
    p.line(at(25) + 4, -20, at(25) + 9, -23, u.coat, 3);
    p.rect(at(25) + 10, -25, 3, 3, skin);
  } else {
    const hand = pose.step === null ? 0 : -Math.round(swing * 0.8);
    p.line(-2, -25, -2 + hand, -16, lo, 3);
    p.line(-1, -25, -1 + hand, -16, u.coat, 1);
    p.rect(-3 + hand, -15, 3, 2, skin);
    if (kind === "japanese") {
      p.line(1, -26, 3, -22, C("battleBrass"));
      p.line(3, -22, 0, -20, C("battleBrass"));
    }
  }
}

/** In the ranks behind: about 27 pixels tall. */
export function drawRank(p: Painter, kind: FigureKind): void {
  const u = uniformOf(kind);
  const lo = mix(shade(u.coat, 0.78), C("battleShadeTint"), 0.18);
  const skin = C("battleSkin");
  p.rect(-3, -11, 3, 10, u.legs);
  p.rect(0, -11, 3, 10, shade(u.legs, 0.78));
  p.rect(-3, -1, 3, 1, u.shoes);
  p.rect(0, -1, 4, 1, u.shoes);
  p.rect(-4, -20, 8, 9, u.coat);
  p.rect(-4, -19, 2, 8, lo);
  p.rect(2, -19, 2, 8, lo);
  p.px(-4, -11, skin);
  p.px(3, -11, skin);
  if (u.belt) p.rect(-2, -13, 4, 1, u.belt);
  p.rect(-1, -20, 2, 2, u.shirt);
  if (u.tie) p.rect(0, -19, 1, 3, u.tie);
  if (kind !== "sailor" && kind !== "civilian") p.rect(1, -17, 2, 1, C("battleSun"));
  p.rect(-2, -25, 5, 5, skin);
  p.rect(-2, -25, 1, 4, mix(C("battleInk"), C("battleLeather"), 0.5));
  p.px(1, -23, C("battleInk"));
  if (u.hat === "top") {
    p.rect(-2, -31, 5, 6, u.hatColor);
    p.rect(-3, -26, 7, 1, u.hatColor);
  } else if (u.hat === "sailor") {
    p.rect(-2, -27, 5, 2, u.hatColor);
  } else {
    p.rect(-3, -28, 7, 2, u.hatColor);
    p.rect(-2, -26, 5, 1, u.hatBand);
    p.rect(1, -25, 3, 1, C("battleInk"));
  }
}

/** The crew watching from the turret's roof: about 16 pixels tall; `seated` ones let their legs hang over the edge. */
export function drawFar(p: Painter, kind: FigureKind, seated: boolean): void {
  const u = uniformOf(kind);
  const lo = mix(shade(u.coat, 0.8), C("battleShadeTint"), 0.15);
  const y = seated ? 6 : 0;
  p.rect(-2, y - 7, 2, 6, u.legs);
  p.rect(0, y - 7, 2, 6, shade(u.legs, 0.78));
  p.rect(-2, y - 1, 4, 1, u.shoes);
  p.rect(-2, y - 12, 5, 5, u.coat);
  p.rect(-2, y - 12, 1, 5, lo);
  p.px(0, y - 11, u.tie ?? lo);
  p.rect(-1, y - 15, 3, 3, C("battleSkin"));
  p.rect(-1, y - 16, 3, 1, u.hatColor);
}
