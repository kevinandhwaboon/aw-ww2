// The campaign's ending drawn (22-campaign §7a): Tokyo Bay under Mount Fuji, the Missouri at anchor,
// the signing on her deck and the flyover, in the battle scenes' pixel style and colors
// (08-art-pipeline §18). Every color is an art-pack color, through the battle scenes' C().

import { setGameNations } from "../artPack";
import { gulls, SCENE } from "../battle/backdrops";
import { setBattleWeather } from "../battle/colors";
import { BATTLE_VIEW, drawMesh, project, screenPoint, type V3 } from "../battle/angled/mesh";
import { beamAt, deckAt, essex, fletcher, iowa, type ShipModel } from "../battle/angled/shipModels";
import { C, mix, Painter, shade } from "../battle/paint";
import type { Look, Pose } from "../battle/rig";
import { battleshipRig } from "../battle/ships";
import { drawFar, drawNear, drawRank, STANDING, type FigureKind, type FigurePose } from "./figures";
import { carrierFighter, FLYOVER_VIEW, heavyBomber, MUZZLES, navyShades, TURRET_ROOF, TURRET_VIEW, turretLayers, type AircraftModel } from "./models";
import { blit, SpriteStore, type Sprite } from "./sprites";
import { SHOTS, SIGNERS, shotAt, type ShotId } from "./plan";

const { width: W, height: H, top: TOP, bottom: BOTTOM } = SCENE;

/** Fade in and out over this many ms at the edges of each shot. */
const FADE = 600;

const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const hash = (i: number, salt: number) => {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The US Navy's ships, in haze grey and navy blue rather than the US player's army green. */
function navyLook(): Look {
  return { team: navyShades(), nation: "us", paratrooper: false, suit: 0, submerged: false, dugIn: false, beached: false };
}

const NO_SALVO = { firing: -1, recoil: 0 };
type ShipKind = "battleship" | "destroyer" | "carrier";

/**
 * Masts and yards, as heights above the deck at their foot: too thin for the models' polygons to
 * show at every size, so they're drawn over them as lines.
 */
const SPARS: Record<ShipKind, readonly { x: number; from: number; to: number; yard: number }[]> = {
  battleship: [{ x: -10, from: 6, to: 33, yard: 28 }],
  destroyer: [{ x: 13, from: 14, to: 30, yard: 25 }],
  carrier: [],
};

function spars(p: Painter, kind: ShipKind, m: ShipModel, scale: number): void {
  if (!m.deck) return;
  for (const s of SPARS[kind]) {
    const d = deckAt(m.deck, s.x);
    const at = (y: number, z: number) => screenPoint([s.x, y, d + z], BATTLE_VIEW, 0, m.lift * scale, false, scale);
    for (const [a, b] of [[at(0, s.from), at(0, s.to)], [at(-5, s.yard), at(5, s.yard)]] as const) p.line(a.x, a.y, b.x, b.y, C("battleSteelDark"));
  }
}

const restPose = (t: number): Pose => ({ t, index: 0, fire: null, ct: null, atAir: false, hp: 10 });

/** The flyover's formations, far to near: where each leader starts, how fast it crosses and how it's drawn. */
const FORMATIONS: readonly { big: boolean; x: number; y: number; scale: number; speed: number; haze: number; count: number }[] = [
  { big: false, x: 150, y: 40, scale: 0.26, speed: 0.022, haze: 0.42, count: 7 },
  { big: false, x: 60, y: 56, scale: 0.26, speed: 0.022, haze: 0.42, count: 7 },
  { big: true, x: 20, y: 34, scale: 0.24, speed: 0.024, haze: 0.4, count: 5 },
  { big: false, x: -50, y: 48, scale: 0.26, speed: 0.024, haze: 0.42, count: 7 },
  { big: true, x: -110, y: 62, scale: 0.24, speed: 0.024, haze: 0.4, count: 5 },
  { big: false, x: 150, y: 88, scale: 0.48, speed: 0.042, haze: 0.2, count: 5 },
  { big: true, x: 40, y: 70, scale: 0.46, speed: 0.044, haze: 0.18, count: 3 },
  { big: false, x: -190, y: 100, scale: 0.48, speed: 0.046, haze: 0.2, count: 5 },
  { big: true, x: -230, y: 78, scale: 0.92, speed: 0.082, haze: 0, count: 3 },
  { big: false, x: -20, y: 118, scale: 1.15, speed: 0.115, haze: 0, count: 3 },
  { big: false, x: -640, y: 104, scale: 1.15, speed: 0.115, haze: 0, count: 5 },
];

export class EndingRenderer {
  private readonly p: Painter;
  private readonly sprites = new SpriteStore();

  constructor(readonly canvas: HTMLCanvasElement) {
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas not available");
    ctx.imageSmoothingEnabled = false;
    this.p = new Painter(ctx);
  }

  /** Draws the film at `t` ms. */
  render(t: number): void {
    // The ships and uniforms are the US's and Japan's; a clear morning, as it was.
    setGameNations(["us", "japan"]);
    setBattleWeather({ season: "summer", snowing: false, raining: false });
    const { shot, local } = shotAt(t);
    const { ctx } = this.p;
    ctx.save();
    ctx.fillStyle = C("battlePanel");
    ctx.fillRect(0, 0, W, H);
    ctx.beginPath();
    ctx.rect(0, TOP, W, BOTTOM - TOP);
    ctx.clip();
    this.draw(shot.id, local);
    ctx.restore();
    // Black bars top and bottom, and a fade at each cut.
    const last = shot === SHOTS[SHOTS.length - 1];
    const fade = Math.min(1, local / FADE, last ? 1 : (shot.length - local) / FADE);
    if (fade < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - Math.max(0, fade);
      ctx.fillStyle = C("battlePanel");
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  private draw(id: ShotId, t: number): void {
    switch (id) {
      case "title":
      case "end":
        this.dawnSky(t, id === "end" ? 0.55 : 0.85);
        return;
      case "bay":
        this.bay(t);
        return;
      case "signing":
        this.signing(t);
        return;
      case "flyover":
        this.flyover(t);
        return;
    }
  }

  // ---- The title and end cards: the bay at first light, darkened behind the words ----

  private dawnSky(t: number, dim: number): void {
    this.bay(t, false);
    const { ctx } = this.p;
    ctx.save();
    ctx.globalAlpha = dim;
    ctx.fillStyle = C("battlePanel");
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // ---- What the shots share: sky, clouds, Fuji, the sea and the fleet ----

  private sky(bottom: number): void {
    const { p } = this;
    const bands = 12;
    for (let i = 0; i < bands; i++) {
      const y = TOP + Math.floor(((bottom - TOP) * i) / bands);
      const next = TOP + Math.floor(((bottom - TOP) * (i + 1)) / bands);
      const color = mix(C("battleSkyTop"), C("battleSkyLow"), i / (bands - 1));
      // The lowest bands warm toward the morning light.
      p.rect(0, y, W, next - y, mix(color, C("battleLightTint"), Math.max(0, i - 7) * 0.1));
    }
  }

  /** A cloud with a lit top and a shaded underside, about `w` wide each way from its middle. */
  private cloud(x: number, y: number, w: number, seed: number): void {
    const { p } = this;
    const light = C("battleCloud");
    const mid = mix(light, C("battleSkyLow"), 0.35);
    const dark = mix(light, C("battleSkyTop"), 0.45);
    const puffs = Array.from({ length: 6 }, (_, i) => ({
      x: x + ((i - 2.5) / 2.5) * w * 0.72,
      r: w * (0.17 + hash(i, seed) * 0.2) * (1.2 - Math.abs(i - 2.5) * 0.2),
      up: hash(i, seed + 9) * w * 0.12,
    }));
    for (const q of puffs) p.ellipse(q.x, y + 2, q.r * 1.5, q.r * 0.8, dark);
    for (const q of puffs) p.ellipse(q.x, y - 1 - q.up, q.r * 1.45, q.r * 0.85, mid);
    for (const q of puffs) p.ellipse(q.x - 1, y - 1 - q.up - q.r * 0.25, q.r * 1.2, q.r * 0.7, light);
  }

  /** Mount Fuji: a lit western slope and a shaded eastern one, snow in the gullies, haze at its foot. */
  private fuji(cx: number, base: number, k = 1): void {
    const { p } = this;
    const far = mix(C("battleSeaDeep"), C("battleSkyLow"), 0.58);
    const litSide = mix(far, C("battleLightTint"), 0.2);
    const darkSide = mix(far, C("battleSeaDeep"), 0.22);
    const X = (x: number) => cx + x * k;
    const Y = (y: number) => base - y * k;
    p.poly([[X(-96), base], [X(-52), Y(17)], [X(-13), Y(48)], [X(13), Y(48)], [X(52), Y(17)], [X(96), base]], far);
    p.poly([[X(-96), base], [X(-52), Y(17)], [X(-13), Y(48)], [X(-3), Y(48)], [X(-20), Y(20)], [X(-44), base]], litSide);
    p.poly([[X(7), Y(48)], [X(13), Y(48)], [X(52), Y(17)], [X(96), base], [X(40), base], [X(22), Y(22)]], darkSide);
    // Ridges running down the flanks.
    for (const [a, b, h] of [[-8, -34, 38], [-2, -8, 40], [5, 16, 40], [10, 40, 38]] as const) p.line(X(a), Y(h), X(b), Y(8), mix(far, C("battleSeaDeep"), 0.12));
    const snow = C("battleSnowLight");
    const snowLo = C("battleSnowDark");
    p.poly([[X(-13), Y(48)], [X(13), Y(48)], [X(27), Y(36)], [X(20), Y(33)], [X(15), Y(37)], [X(9), Y(27)], [X(3), Y(36)], [X(-4), Y(29)], [X(-10), Y(36)], [X(-17), Y(30)], [X(-27), Y(37)]], snow);
    p.poly([[X(4), Y(48)], [X(13), Y(48)], [X(27), Y(36)], [X(20), Y(33)], [X(15), Y(37)], [X(9), Y(27)], [X(5), Y(36)]], snowLo);
    p.rect(X(-9), Y(48), 18 * k, 1, snowLo);
    // Haze pooling at the foot, on the mountain itself.
    const { ctx } = p;
    ctx.save();
    for (let h = 0; h < 18; h += 2) {
      const half = h < 17 ? 96 - (44 * h) / 17 : 52;
      ctx.globalAlpha = 0.5 * (1 - h / 18);
      p.rect(X(-half + 3), Y(h) - 2, (half * 2 - 6) * k, 2, mix(C("battleSkyLow"), C("battleLightTint"), 0.3));
    }
    ctx.restore();
  }

  private shore(base: number): void {
    const { p } = this;
    const hill = mix(mix(C("battleTreeDark"), C("battleSeaDeep"), 0.4), C("battleSkyLow"), 0.42);
    for (let x = 0; x < W; x += 2) {
      const h = 2 + Math.sin(x / 23) * 1.6 + Math.sin(x / 9 + 2) * 1.1 + Math.sin(x / 57 + 1) * 2;
      if (h > 0.5) p.rect(x, base - Math.round(h), 2, Math.round(h), hill);
    }
  }

  /** Open water from `top` down: paler far off, with swells that lengthen toward the viewer and glints. */
  private sea(top: number, bottom: number, t: number): void {
    const { p } = this;
    const span = bottom - top;
    const rows = Math.min(12, Math.max(3, Math.floor(span / 5)));
    for (let i = 0; i < rows; i++) {
      const u = i / (rows - 1);
      const y = top + Math.floor((span * i) / rows);
      const color = u < 0.35 ? mix(mix(C("battleSea"), C("battleSkyLow"), 0.38), C("battleSea"), u / 0.35) : mix(C("battleSea"), C("battleSeaDeep"), (u - 0.35) * 0.42);
      p.rect(0, y, W, top + Math.floor((span * (i + 1)) / rows) - y, color);
    }
    const count = Math.round(span * 1.5);
    for (let i = 0; i < count; i++) {
      const u = hash(i, 21);
      const y = top + 2 + u * u * (span - 3);
      const near = (y - top) / Math.max(40, span);
      const x = (hash(i, 22) * (W + 40) + t * (0.002 + near * 0.006)) % (W + 40) - 20;
      const pulse = Math.sin(t / 700 + i * 2.4);
      const len = Math.round((3 + near * 13) * (0.65 + pulse * 0.35));
      p.rect(x, y, len, 1, i % 3 === 0 ? mix(C("battleSea"), C("battleSeaDeep"), 0.55) : C("battleSeaLight"));
      if (i % 9 === 0 && pulse > 0.75) p.rect(x + 1, y - 1, Math.max(1, len / 3), 1, C("battleFoam"));
    }
  }

  private shipModel(kind: ShipKind): ShipModel {
    const T = navyShades();
    return kind === "battleship" ? iowa(T, NO_SALVO) : kind === "destroyer" ? fletcher(T, NO_SALVO) : essex(T);
  }

  /** A ship of the fleet at a distance: the battle scenes' own model, drawn small. */
  private fleetShip(kind: ShipKind, x: number, y: number, scale: number, haze: number, flip = false): void {
    const box = { w: Math.ceil(210 * scale) + 6, h: Math.ceil(90 * scale) + 6, ox: Math.ceil(105 * scale) + 3, oy: Math.ceil(75 * scale) + 3 };
    const s = this.sprites.get(`${kind}|${scale}|${haze}`, box, { outline: scale > 0.3, haze }, (p) => {
      const m = this.shipModel(kind);
      // Only what stands above the water.
      p.ctx.beginPath();
      p.ctx.rect(-box.ox, -box.oy, box.w, box.oy + 1);
      p.ctx.clip();
      for (const layer of m.layers) drawMesh(p, layer, BATTLE_VIEW, 0, m.lift * scale, false, scale);
      if (scale > 0.3) spars(p, kind, m, scale);
    });
    const { p } = this;
    // Its dark reflection, broken by the swell.
    const half = 86 * scale;
    const dark = mix(C("battleSea"), C("battleSeaDeep"), 0.6);
    for (let i = 0; i < Math.max(1, Math.round(9 * scale)); i++) p.rect(x - half + (i % 2) * 3 + i, y + 1 + i, half * 2 - i * 3, 1, i % 2 ? mix(dark, C("battleSea"), 0.5) : dark);
    blit(p.ctx, s, x, y, flip);
    p.rect(x - half, y + 1, half * 2, 1, mix(C("battleSeaLight"), C("battleFoam"), 0.3));
  }

  // ---- Tokyo Bay: the fleet at anchor, Fuji beyond, the launch coming out ----

  private bay(t: number, launch = true): void {
    const { p } = this;
    const horizon = SCENE.horizon - 6;
    this.sky(horizon);
    for (const [i, c] of ([[40, 40, 26], [150, 30, 34], [250, 58, 20], [360, 38, 30]] as const).entries()) {
      this.cloud(((c[0] + t / 260 + 60) % (W + 120)) - 60, c[1], c[2], i + 1);
    }
    this.fuji(300, horizon);
    this.shore(horizon);
    this.sea(horizon, BOTTOM, t);
    // The fleet, rank behind rank to the horizon.
    for (const [kind, x, y, scale, haze, flip] of [
      ["destroyer", 24, 3, 0.16, 0.5, false], ["battleship", 66, 4, 0.2, 0.45, true], ["destroyer", 112, 3, 0.15, 0.5, false],
      ["carrier", 160, 5, 0.22, 0.42, false], ["destroyer", 214, 3, 0.16, 0.5, true], ["battleship", 262, 4, 0.18, 0.5, false],
      ["destroyer", 318, 5, 0.18, 0.45, false], ["carrier", 362, 4, 0.18, 0.5, true],
    ] as const) this.fleetShip(kind, x, horizon + y, scale, haze, flip);
    this.fleetShip("destroyer", 62, horizon + 24, 0.5, 0.14);
    this.fleetShip("destroyer", 344, horizon + 17, 0.36, 0.22, true);
    gulls(p, 60, 200, 60, t);
    // The Missouri, at anchor.
    this.missouri(200, 188, t);
    if (launch) this.launch(t);
  }

  /** USS Missouri: haze grey over navy blue, her crew in whites along the rail, the sea lapping her side. */
  private missouri(x: number, y: number, t: number, ladder = true): void {
    const { p } = this;
    const { ctx } = p;
    const model = this.shipModel("battleship");
    const s = this.sprites.get("missouri", { w: 230, h: 110, ox: 114, oy: 88 }, { outline: true }, (q) => {
      battleshipRig.draw(q, restPose(0), navyLook());
      spars(q, "battleship", model, 1);
      // Manning the rail: a man in whites every few feet, from the fantail to the forecastle.
      if (!model.deck) return;
      for (let mx = -84; mx < 80; mx += 4) {
        if (hash(mx, 31) < 0.12) continue;
        const at = screenPoint([mx, -beamAt(model.deck, mx) + 0.6, deckAt(model.deck, mx)], BATTLE_VIEW, 0, model.lift);
        q.rect(at.x, at.y - 3, 1, 3, C("battleStar"));
        q.px(at.x, at.y - 4, C("battleSkin"));
      }
    });
    // Her reflection: long dark strokes under the hull, shifting with the swell.
    for (let i = 0; i < 13; i++) {
      const wob = Math.round(Math.sin(t / 500 + i * 1.3) * 3);
      ctx.save();
      ctx.globalAlpha = 0.5 - i * 0.032;
      p.rect(x - 88 + i * 3 + wob, y + 2 + i, 168 - i * 7, 1, i % 3 === 2 ? navyShades().mid : C("battleSeaDeep"));
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, y + 3);
    ctx.clip();
    blit(ctx, s, x, y);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, y + 3);
    ctx.clip();
    ctx.translate(x, y);
    battleshipRig.water?.(p, restPose(t), navyLook(), false);
    ctx.restore();
    if (!ladder) return;
    // The accommodation ladder down to the water, where the launch comes alongside.
    p.line(x - 34, y - 13, x - 14, y + 1, C("battleWood"), 2);
    p.line(x - 34, y - 17, x - 14, y - 3, C("battleStar"));
    p.rect(x - 14, y + 1, 7, 2, C("battleWood"));
  }

  /** The launch, from the left to the battleship's side, with the delegation's top hats aboard. */
  private launch(t: number): void {
    const { p } = this;
    const u = ease(Math.min(1, t / 8500));
    const x = 6 + u * 158;
    const y = 209 + Math.round(Math.sin(t / 300));
    if (u < 1) {
      // The wake spreading behind, and the bow wave.
      for (let i = 0; i < 22; i++) {
        const flick = hash(i, Math.floor(t / 90)) > 0.35;
        if (!flick) continue;
        p.rect(x - 2 - i * 3, y + 2 + (i % 3), 3, 1, i < 9 ? C("battleFoam") : C("battleSeaLight"));
        if (i > 6) p.px(x - 2 - i * 3, y + 5 + i / 6, C("battleSeaLight"));
      }
      p.line(x + 34, y + 1, x + 38, y + 3, C("battleFoam"));
    }
    p.rect(x + 1, y + 4, 32, 1, C("battleSeaDeep"));
    const s = this.sprites.get("launch", { w: 50, h: 34, ox: 5, oy: 26 }, { rim: true, outline: true }, (q) => {
      const grey = navyShades().hi;
      // The men first, then the hull in front of them: two in top hats, two in uniform, the coxswain aft.
      const man = (mx: number, coat: string, hat: "top" | "cap" | "sailor", hatColor: string) => {
        q.rect(mx - 1, -11, 4, 6, coat);
        q.rect(mx, -14, 3, 3, C("battleSkin"));
        if (hat === "top") {
          q.rect(mx, -18, 3, 4, hatColor);
          q.rect(mx - 1, -15, 5, 1, hatColor);
        } else q.rect(mx - 1, -15, hat === "cap" ? 5 : 4, 1, hatColor);
      };
      const drab = mix(C("battleKhaki"), C("battleOlive"), 0.45);
      man(4, C("battleStar"), "sailor", C("battleStar"));
      man(11, C("battleInk"), "top", C("battleInk"));
      man(16, C("battleInk"), "top", C("battleInk"));
      man(21, drab, "cap", shade(drab, 0.7));
      man(26, drab, "cap", shade(drab, 0.7));
      q.poly([[0, -6], [30, -6], [37, -8], [33, 0], [30, 4], [3, 4], [0, 0]], grey);
      q.rect(1, 0, 31, 4, navyShades().lo);
      q.rect(0, -6, 32, 1, C("battleWood"));
      q.rect(6, -3, 4, 1, shade(grey, 0.7));
      q.rect(16, -3, 4, 1, shade(grey, 0.7));
      q.line(2, -6, 2, -14, C("battleSteelDark"));
    });
    blit(p.ctx, s, x, y);
  }

  // ---- The deck: the table, the delegation, the Allied officers, the crew on the turret ----

  private signing(t: number): void {
    const rail = 108;
    const horizon = 88;
    // The bay beyond the rail.
    this.sky(horizon);
    this.cloud(196 + t / 500, 36, 24, 2);
    this.cloud(268 + t / 500, 52, 17, 5);
    this.fuji(318, horizon, 1.05);
    this.shore(horizon);
    this.sea(horizon, rail + 2, t);
    this.fleetShip("carrier", 352, horizon + 6, 0.24, 0.38);
    this.fleetShip("destroyer", 226, horizon + 5, 0.22, 0.42);
    this.fleetShip("battleship", 286, horizon + 12, 0.34, 0.26, true);
    this.deck(rail);

    // The Allied officers in two ranks behind the table, under the guns.
    const ranks: readonly FigureKind[] = ["usNavy", "uk", "usArmy", "whites", "usNavy", "olive", "usArmy"];
    const rank = (x: number, y: number, i: number) => this.man("rank", ranks[i % ranks.length] ?? "usArmy", x, y);
    for (let i = 0; i < 15; i++) rank(128 + i * 10, 134, i * 3 + 1);
    this.turret(68, 116);
    for (let i = 0; i < 13; i++) rank(123 + i * 11, 145, i * 2);
    for (let i = 0; i < 9; i++) rank(14 + i * 11, 158, i * 4 + 2);
    for (let i = 0; i < 8; i++) rank(9 + i * 12, 171, i * 5);

    const tx = 162;
    const ty = 178;
    this.microphone(tx + 38, ty + 3);
    // The delegation, standing to the right; each signer walks to the table, signs and goes back.
    const back: readonly FigureKind[] = ["civilian", "japanese", "japanese", "civilian", "japanese"];
    back.forEach((kind, i) => this.man("near", kind, 286 + i * 18, 190, STANDING, true));
    const home = [
      { x: 276, kind: "civilian" as const },
      { x: 296, kind: "civilian" as const },
      { x: 314, kind: "japanese" as const },
      { x: 332, kind: "japanese" as const },
      { x: 350, kind: "japanese" as const },
    ];
    const feet = ty + 27;
    interface Move { x: number; pose: FigurePose; away: boolean }
    const moveOf = (from: number, to: number, s: { walk: number; sign: number; back: number } | undefined): Move => {
      const step = Math.floor(t / 150) % 4;
      if (!s || t < s.walk || t > s.back + 1400) return { x: from, pose: STANDING, away: false };
      if (t < s.sign) return { x: from + (to - from) * ease((t - s.walk) / (s.sign - s.walk)), pose: { step, signing: false }, away: false };
      if (t < s.back) return { x: to, pose: { step: null, signing: true }, away: false };
      return { x: to + (from - to) * ease((t - s.back) / 1400), pose: { step, signing: false }, away: true };
    };
    const signs: number[] = [];
    // Whoever is at the table stands beside its end, so the table is drawn first.
    this.table(tx, ty);
    [...home].reverse().forEach((d) => {
      const i = home.indexOf(d);
      const m = moveOf(d.x, tx + 78, i === 0 ? SIGNERS[0] : i === 2 ? SIGNERS[1] : undefined);
      this.man("near", d.kind, m.x, feet, m.pose, !m.away);
      if (m.pose.signing) signs.push(tx + 54);
    });
    // An Allied officer signs last, from the left.
    const m = moveOf(128, tx - 6, SIGNERS[2]);
    this.man("near", "usArmy", 108, feet - 4);
    this.man("near", "uk", 90, feet - 4);
    this.man("near", "usNavy", m.x, feet, m.pose, m.away);
    if (m.pose.signing) signs.push(tx + 14);
    for (const x of signs) this.pen(x, ty, t);
  }

  /** Scrubbed teak planking running fore and aft, wider toward the viewer, with the lifelines at its edge. */
  private deck(top: number): void {
    const { p } = this;
    const teak = mix(C("battleWood"), C("battleSand"), 0.52);
    const seam = mix(shade(teak, 0.66), C("battleShadeTint"), 0.15);
    let y = top + 4;
    for (let row = 0; y < BOTTOM; row++) {
      const h = Math.round(2 + row * 0.28);
      const far = Math.max(0, 1 - (y - top) / 70) * 0.18;
      // Each strake is laid from planks of slightly different color, their ends staggered.
      let x = -Math.floor(hash(row, 41) * 70);
      for (let k = 0; x < W; k++) {
        const len = 52 + Math.floor(hash(row * 7 + k, 42) * 46);
        const tone = mix(shade(teak, 0.93 + hash(row * 5 + k, 43) * 0.14), C("battleSkyLow"), far);
        p.rect(x, y, len, h, tone);
        if (h > 3) p.rect(x, y, len, 1, mix(tone, C("battleLightTint"), 0.22));
        if (h > 3 && hash(row + k, 44) > 0.4) p.rect(x + len * 0.3, y + Math.floor(h / 2), len * 0.25, 1, shade(tone, 0.92));
        p.rect(x + len - 1, y, 1, h, seam);
        if (h > 3) p.px(x + len - 3, y + Math.floor(h / 2), seam);
        x += len;
      }
      p.rect(0, y + h, W, 1, seam);
      y += h + 1;
    }
    // The waterway, the deck edge and the lifelines on their stanchions.
    const T = navyShades();
    p.rect(0, top + 2, W, 2, T.lo);
    p.rect(0, top + 1, W, 1, T.hi);
    for (let x = 6; x < W; x += 24) {
      p.rect(x, top - 13, 1, 15, T.hi);
      p.rect(x + 1, top - 13, 1, 15, T.lo);
    }
    for (const h of [13, 8, 3]) for (let x = 0; x < W; x++) p.px(x, top - h + Math.round(Math.sin((((x + 18) % 24) / 24) * Math.PI) * 1.2), h === 13 ? T.hi : T.mid);
  }

  /** The turret with its three great guns, its shadow on the deck, and the crew who climbed up to watch. */
  private turret(x: number, y: number): void {
    const { p } = this;
    const { ctx } = p;
    ctx.save();
    ctx.globalAlpha = 0.34;
    p.ellipse(x + 8, y + 17, 62, 12, C("battleShadeTint"));
    ctx.restore();
    const s = this.sprites.get("turret", { w: 260, h: 150, ox: 80, oy: 110 }, { outline: true }, (q) => {
      const V = TURRET_VIEW;
      const T = navyShades();
      const layers = turretLayers(T);
      const roof = (rx: number, ry: number) => screenPoint([rx, ry, TURRET_ROOF.z + 0.6], V, 0, 0);
      layers.slice(0, 4).forEach((layer) => drawMesh(q, layer, V, 0, 0));
      layers.slice(4).forEach((layer, i) => {
        drawMesh(q, layer, V, 0, 0);
        // The bore, seen a little from the side.
        const m = MUZZLES[i];
        if (!m) return;
        const at = screenPoint(m, V, 0, 0);
        q.ellipse(at.x, at.y, 1.6, 3.2, T.hi);
        q.ellipse(at.x, at.y, 1, 2.2, C("battleInk"));
      });
      // The crew in whites, rank behind rank on the roof, the front row sitting along its edge.
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 9; i++) {
          const at = roof(-49 + i * 8 + row * 4, 25 - row * 26);
          const seated = this.farMan(i * 3 + row === 7 || i === 8 ? "usNavy" : "sailor", false);
          blit(q.ctx, seated, at.x, at.y + Math.round(hash(i, row) * 1.4));
        }
      }
      for (let i = 0; i < 10; i++) {
        if (i === 4) continue;
        const at = roof(-49 + i * 7.2, -TURRET_ROOF.half);
        blit(q.ctx, this.farMan("sailor", true), at.x, at.y);
      }
    });
    blit(ctx, s, x, y);
  }

  private farMan(kind: FigureKind, seated: boolean): Sprite {
    return this.sprites.get(`far|${kind}|${seated}`, { w: 12, h: 28, ox: 5, oy: 18 }, { outline: true }, (p) => drawFar(p, kind, seated));
  }

  /** A man on the deck with his shadow at his feet. `flip` turns him to face left. */
  private man(size: "near" | "rank", kind: FigureKind, x: number, y: number, pose: FigurePose = STANDING, flip = false): void {
    const { ctx } = this.p;
    const near = size === "near";
    ctx.save();
    ctx.globalAlpha = 0.32;
    this.p.ellipse(x + (near ? 4 : 3), y, near ? 10 : 6, near ? 2.5 : 1.6, C("battleShadeTint"));
    ctx.restore();
    const s = near
      ? this.sprites.get(`near|${kind}|${pose.step ?? "-"}|${pose.signing}`, { w: 50, h: 54, ox: 18, oy: 48 }, { rim: true, outline: true }, (q) => drawNear(q, kind, pose))
      : this.sprites.get(`rank|${kind}`, { w: 16, h: 36, ox: 7, oy: 33 }, { rim: true, outline: true }, (q) => drawRank(q, kind));
    blit(ctx, s, x, y, flip);
  }

  /** The mess table under its green cloth, the two copies of the Instrument, the pens and a chair either side. */
  private table(x: number, y: number): void {
    const { p } = this;
    const { ctx } = p;
    ctx.save();
    ctx.globalAlpha = 0.34;
    p.poly([[x + 2, y + 24], [x + 74, y + 24], [x + 84, y + 30], [x + 8, y + 30]], C("battleShadeTint"));
    ctx.restore();
    const s = this.sprites.get("table", { w: 84, h: 44, ox: 6, oy: 12 }, { outline: true }, (q) => {
      const cloth = mix(C("battleGrassDark"), C("battleTreeDark"), 0.35);
      const wood = C("battleWood");
      for (const lx of [3, 66]) {
        q.rect(lx, 18, 3, 9, wood);
        q.rect(lx + 2, 18, 1, 9, shade(wood, 0.6));
      }
      // The top, lit from the left, and the cloth hanging in folds.
      q.poly([[4, -5], [68, -5], [72, 4], [0, 4]], mix(cloth, C("battleGrass"), 0.45));
      q.rect(4, -5, 64, 1, mix(cloth, C("battleGrassLight"), 0.6));
      q.rect(0, 4, 72, 15, cloth);
      q.rect(0, 4, 72, 1, mix(cloth, C("battleGrassLight"), 0.4));
      for (let i = 0; i < 9; i++) {
        const fx = 3 + i * 8 + Math.round(hash(i, 51) * 3);
        q.rect(fx, 6, 2, 13, shade(cloth, 0.72));
        q.rect(fx + 2, 5, 1, 14, mix(cloth, C("battleGrassLight"), 0.28));
      }
      q.rect(0, 18, 72, 1, shade(cloth, 0.6));
      // The two copies lie open: one bound in green leather, one in black.
      for (const [bx, cover] of [[8, C("battleGrassDark")], [44, C("battleInk")]] as const) {
        q.poly([[bx, -4], [bx + 19, -4], [bx + 21, 3], [bx - 2, 3]], cover);
        q.poly([[bx + 1, -4], [bx + 9, -4], [bx + 9, 2], [bx, 2]], C("battleStar"));
        q.poly([[bx + 10, -4], [bx + 18, -4], [bx + 19, 2], [bx + 10, 2]], C("battleStar"));
        for (const [lx, ly, w] of [[2, -3, 6], [2, -1, 5], [11, -3, 6]] as const) q.rect(bx + lx, ly, w, 1, C("battleSmoke"));
      }
      // The inkstand and spare pens between them.
      q.rect(33, -3, 5, 3, C("battleInk"));
      q.rect(34, -4, 2, 1, C("battleBrass"));
      q.line(38, 1, 41, -1, C("battleBrass"));
    });
    blit(ctx, s, x, y);
  }

  private microphone(x: number, y: number): void {
    const { p } = this;
    p.rect(x, y - 34, 1, 34, C("battleSteelDark"));
    p.rect(x + 1, y - 34, 1, 34, C("battleSteel"));
    p.rect(x - 2, y - 40, 5, 6, C("battleInk"));
    p.rect(x - 1, y - 39, 3, 1, C("battleSmoke"));
    p.rect(x - 1, y - 37, 3, 1, C("battleSmoke"));
  }

  /** The pen moving across a page, and a line of ink left behind it. */
  private pen(x: number, y: number, t: number): void {
    const { p } = this;
    const u = (t / 160) % 7;
    p.rect(x, y + 1, Math.round(u), 1, C("battleInk"));
    p.line(x + u, y, x + u + 3, y - 5, C("battleInk"));
    p.px(x + u, y + 1, C("battleBrass"));
  }

  // ---- The flyover: formation after formation crossing the sky over the fleet ----

  private flyover(t: number): void {
    const horizon = 146;
    this.sky(horizon);
    for (const [i, c] of ([[20, 44, 34], [170, 70, 26], [300, 36, 38], [410, 88, 24]] as const).entries()) {
      this.cloud(((c[0] - t * 0.006 + 80 + W) % (W + 160)) - 80, c[1], c[2], i + 11);
    }
    this.fuji(84, horizon, 0.8);
    this.shore(horizon);
    this.sea(horizon, BOTTOM, t);
    // The fleet at anchor below, the Missouri in the middle of it, sliding slowly by.
    const drift = -t * 0.0022;
    for (const [kind, x, y, scale, haze, flip] of [
      ["destroyer", 30, 5, 0.16, 0.45, false], ["carrier", 92, 7, 0.24, 0.38, true], ["destroyer", 156, 5, 0.16, 0.45, false], ["battleship", 232, 7, 0.24, 0.4, false],
      ["destroyer", 296, 5, 0.18, 0.45, true], ["carrier", 366, 8, 0.24, 0.38, false], ["destroyer", 60, 30, 0.42, 0.14, false], ["destroyer", 350, 32, 0.42, 0.14, true],
    ] as const) this.fleetShip(kind, x + drift * (1 + scale), horizon + y, scale, haze, flip);
    this.missouri(206 + drift * 2, horizon + 56, t, false);

    // Formations in a V, the far ones first; heavy bombers among the carrier fighters.
    for (const f of FORMATIONS) {
      const x = f.x + t * f.speed;
      const bob = Math.sin(t / 640 + f.y);
      this.formation(f.big, x, f.y + bob, f.scale, f.haze, f.count, t);
    }
  }

  private formation(big: boolean, x: number, y: number, scale: number, haze: number, count: number, t: number): void {
    const gap = big ? 84 : 38;
    const slots = Array.from({ length: count }, (_, k): V3 => {
      const side = k === 0 ? 0 : k % 2 ? 1 : -1;
      const back = Math.ceil(k / 2);
      return [-back * gap * 0.8, side * back * gap * 1.15, 0];
    }).map((v) => project(v, FLYOVER_VIEW)).sort((a, b) => b.depth - a.depth);
    slots.forEach((q, i) => {
      const wobble = scale > 0.4 ? Math.round(Math.sin(t / 380 + i * 2.1 + x * 0.001) * 1.2 * scale) : 0;
      this.plane(big, x + q.x * scale, y + q.y * scale + wobble, scale, haze, Math.floor(t / 45 + i) % 3);
    });
  }

  /** One aircraft with its propellers turning. */
  private plane(big: boolean, x: number, y: number, scale: number, haze: number, frame: number): void {
    const reach = (big ? 72 : 28) * scale + 6;
    if (x < -reach || x > W + reach) return;
    const size = Math.ceil(reach) * 2;
    const box = { w: size, h: size, ox: size / 2, oy: size / 2 };
    const s = this.sprites.get(`plane|${big}|${scale}|${haze}|${frame}`, box, { outline: scale > 0.35, haze }, (p) => {
      const m = big ? heavyBomber() : carrierFighter();
      for (const layer of m.layers) drawMesh(p, layer, FLYOVER_VIEW, 0, 0, false, scale);
      if (scale > 0.35) propellers(p, m, scale, frame);
    });
    blit(this.p.ctx, s, x, y);
  }
}

/** Each propeller as a faint disc with its blades caught at a different angle every frame. */
function propellers(p: Painter, m: AircraftModel, scale: number, frame: number): void {
  const r = m.propRadius;
  const point = (c: V3, a: number, q: number) => screenPoint([c[0], c[1] + Math.cos(a) * q, c[2] + Math.sin(a) * q], FLYOVER_VIEW, 0, 0, false, scale);
  for (const c of m.props) {
    const rim = Array.from({ length: 14 }, (_, i) => point(c, (i / 14) * Math.PI * 2, r)).map((q) => [q.x, q.y] as const);
    p.ctx.save();
    p.ctx.globalAlpha = 0.3;
    p.poly(rim, C("battleSmoke"));
    p.ctx.restore();
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + (frame / 3) * ((Math.PI * 2) / 3);
      const hub = point(c, a, 0);
      const tip = point(c, a, r);
      p.line(Math.round(hub.x), Math.round(hub.y), Math.round(tip.x), Math.round(tip.y), C("battleSteelDark"));
    }
  }
}
