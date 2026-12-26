// Landscape tiles (docs/08-art-pipeline.md §23): each map's forests and hills drawn for the place it
// shows, so Guadalcanal's jungle isn't Normandy's oak woods and Crete's White Mountains aren't the
// Kursk steppe. Each landscape draws its forest and hill tiles on the ground of its map's season.
// `npm run art` renders each to public/assets/terrain/landscape-{id}.png: forests first, then hills.

import {
  bareTree, birch, bump, bush, conifer, crown, fbm, finish, grassGround, hash, heights, inCell, line, makePalette, mesa, mountain, noise, padPine, palm, plot, rand,
  scene, shade, snowGround, spindle, trunk, windmill,
} from "./landscape-kit32.mjs";
import { palette as summer } from "./terrain.mjs";
import { palette as winter } from "./terrain32-winter.mjs";
import { palette as desert } from "./terrain32-desert.mjs";
import { driftGround, palette as snowfall } from "./terrain32-snowfall.mjs";

export const TILE_WIDTH = 32;
export const TILE_HEIGHT = 64;

const GROUNDS = { summer, winter, desert, snowfall };
const groundFor = (season, salt) => (season === "winter" ? snowGround(salt) : grassGround(salt));

/** Draws trees back to front: those standing further back (higher base) first. */
const back2front = (list) => [...list].sort((a, b) => a[1] - b[1]);

// =====================================================================================
// Normandy (10-scenarios-normandy): oak and beech woods between the hedgerows, cider apple
// orchards, and rolling green hills like Hill 112, cut into small fields by hedges.
// =====================================================================================
function normandy() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    oak: ["#142a18", "#1e4224", "#2d5e30", "#40793a", "#5a9444", "#7cb054"],
    beech: ["#1a3014", "#2a4a1c", "#3e6a26", "#568a30", "#72a63c", "#98c252"],
    apple: ["#1c3418", "#2c5226", "#3e7232", "#56903e", "#74ac4c", "#9cc864"],
    bark: ["#24180e", "#3e2c1c", "#5c4430", "#7a6046"],
    fruit: ["#b8262a"],
    grassHill: ["#2a4420", "#3e6230", "#56803a", "#6e9c44", "#88b450", "#a6cc68"],
    hedge: ["#1a3016", "#2a4a20", "#3a6228"],
  });
  const oak = (sc, x, base, size, salt, ramp = R.oak) => {
    trunk(sc, { x, base, top: base - size * 0.9, w: 3, ramp: R.bark, z: base });
    crown(sc, { cx: x + 0.5, cy: base - size * 1.2, rx: size, ry: size * 0.82, ramp, z: base + 0.2, salt, cluster: Math.max(2.4, size * 0.42) });
  };
  const apple = (sc, x, base, salt) => {
    trunk(sc, { x, base, top: base - 5, w: 2, ramp: R.bark, z: base });
    crown(sc, { cx: x + 0.5, cy: base - 9, rx: 6.5, ry: 5, ramp: R.apple, z: base + 0.2, salt, cluster: 2.6, flecks: { count: 9, ch: R.fruit[0] } });
  };
  const wood = (trees, salt) => {
    const sc = scene();
    for (const [x, base, size, kind] of back2front(trees)) oak(sc, x, base, size, salt + x * 7 + base, kind === "b" ? R.beech : R.oak);
    return finish(groundFor("summer", salt), sc);
  };
  const orchard = () => {
    const sc = scene();
    for (const [x, base] of back2front([[8, 42], [23, 41], [15, 52], [4, 62], [27, 62]])) apple(sc, x, base, x * 13 + base);
    return finish(groundFor("summer", 61), sc);
  };
  const hill = (bumps, hedges, salt) => {
    const sc = scene();
    const height = (x, y) => inCell(x, y) * bumps.reduce((m, [cx, cy, rx, ry, h]) => Math.max(m, h * bump(x, y, cx, cy, rx, ry, 0)), 0)
      * (0.94 + noise(x / 5, y / 5, salt) * 0.12);
    // Hedges run straight across the ground, so they bend up and over the hill.
    const band = (x, y) => hedges.filter(([c, slope]) => y > c + slope * (x - 16)).length;
    heights(sc, {
      height,
      edgeRamp: [R.grassHill[0], R.grassHill[1]],
      color: ({ x, y, v, slope: steep, sx, sy }) => {
        if (hedges.some(([c, slope]) => Math.abs(y - (c + slope * (x - 16))) < 0.6 * (1 + steep))) return shade(R.hedge, v, sx, sy, 0.6);
        return shade(R.grassHill, v + (band(x, y) % 2 ? 0.07 : -0.03), sx, sy);
      },
    });
    // Hedgerow oaks along the hedges.
    for (const [c, slope] of hedges) for (const x of [6 + (salt % 5), 19 + (salt % 7)]) {
      const y = c + slope * (x - 16), h = height(x, y);
      if (h > 1.5) oak(sc, x, 32 + y - h, 3.6, salt + x);
    }
    return finish(groundFor("summer", salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      wood([[8, 40, 8.5], [24, 39, 8, "b"], [16, 50, 9], [4, 61, 7, "b"], [26, 61, 7.5]], 11),
      wood([[12, 38, 9, "b"], [26, 45, 8], [6, 53, 8], [18, 62, 8.5, "b"], [30, 62, 5]], 12),
      orchard(),
    ],
    hills: [
      hill([[16, 18, 16, 12, 13]], [[12, -0.25], [22, 0.2]], 21),
      hill([[10, 14, 11, 10, 11], [21, 21, 12, 9, 9]], [[17, 0.35]], 22),
    ],
  };
}

/** A broadleaf tree: a trunk under a round crown of leaf clumps. */
const broadleaf = (sc, { x, base, size, ramp, bark, salt, wide = 1, low = 1 }) => {
  trunk(sc, { x, base, top: base - size * 0.9 * low, w: size > 6 ? 3 : 2, ramp: bark, z: base });
  crown(sc, { cx: x + 0.5, cy: base - size * 1.2 * low, rx: size * wide, ry: size * 0.82, ramp, z: base + 0.2, salt, cluster: Math.max(2.2, size * 0.42) });
};

/** Rolling hills from smooth bumps, with gentle unevenness. */
const rolling = (bumps, salt, sharp = 0) => (x, y) =>
  inCell(x, y) * bumps.reduce((m, [cx, cy, rx, ry, h]) => Math.max(m, h * bump(x, y, cx, cy, rx, ry, sharp)), 0) * (0.94 + noise(x / 5, y / 5, salt) * 0.12);

/** Puts something on a hill's surface at ground point (x, y): returns its base row on screen, or null if the hill is too low there. */
const onHill = (height, x, y, min = 1.5) => {
  const h = height(x, y);
  return h > min ? 32 + y - h : null;
};

/**
 * A tableland seen from the front: a flat top, a band of cliff below its rim, and a skirt of scree
 * down to the plain. `blocks` are [x, y, x radius, y radius, height]; the rim wanders a little.
 * Returns the height function and, for a point, which part it's on: "top", "cliff" or "scree".
 */
function tableland(blocks, salt) {
  const part = (x, y) => {
    let best = null;
    blocks.forEach(([cx, cy, rx, ry, h], i) => {
      const a = Math.atan2(y - cy, x - cx);
      const wander = 1 + (noise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5, salt + i) - 0.5) * 0.35;
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry) / wander;
      if (d >= 1) return;
      let height, kind;
      if (d < 0.62) [height, kind] = [h * (1 - d * 0.1), "top"];
      else if (d < 0.74) [height, kind] = [h * (0.94 - ((d - 0.62) / 0.12) * 0.56), "cliff"];
      else [height, kind] = [h * 0.38 * Math.pow((1 - d) / 0.26, 1.4), "scree"];
      if (!best || height > best.height) best = { height, kind };
    });
    return best;
  };
  const height = (x, y) => (part(x, y)?.height ?? 0) * inCell(x, y, 2) + (noise(x / 2.5, y / 2.5, salt) - 0.5) * 0.8;
  return { height, kind: (x, y) => part(x, y)?.kind ?? "scree" };
}

// =====================================================================================
// Flanders (21-scenarios-dunkirk): flat polder country lined with tall Lombardy poplars and
// pollard willows along the canals, and the Flemish hills, Mont Cassel and Mont des Cats, low
// green knolls standing out of the plain, with a windmill on Cassel.
// =====================================================================================
function flanders() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    poplar: ["#16301a", "#22462a", "#326232", "#467e3c", "#62984a", "#86b45e"],
    willow: ["#26382a", "#3a5240", "#526e54", "#6e8a6a", "#8ea886", "#aec4a0"],
    oak: ["#142a18", "#1e4224", "#2d5e30", "#40793a", "#5a9444", "#7cb054"],
    bark: ["#24180e", "#3e2c1c", "#5c4430", "#7a6046"],
    grassHill: ["#2a4420", "#3e6230", "#56803a", "#6e9c44", "#88b450", "#a6cc68"],
    wall: ["#3a3632", "#b8b0a0", "#d8d2c4", "#f0ece2"],
    cap: ["#2c2420", "#4c3e34"],
    sail: ["#3a2e24", "#a89878"],
  });
  const poplar = (sc, x, base, height, salt) => spindle(sc, { x, base, height, width: 6, ramp: R.poplar, bark: R.bark, z: base, salt, trunkShow: 3 });
  const willow = (sc, x, base, salt) => {
    // A pollard: a short, thick trunk with a ball of shoots on top.
    trunk(sc, { x, base, top: base - 6, w: 3, ramp: R.bark, z: base });
    crown(sc, { cx: x + 0.5, cy: base - 10, rx: 6, ry: 5, ramp: R.willow, z: base + 0.2, salt, cluster: 2, speckle: 0.2 });
  };
  const wood = (poplars, willows, oaks, salt) => {
    const sc = scene();
    const all = [...poplars.map((p) => ["p", ...p]), ...willows.map((w) => ["w", ...w]), ...oaks.map((o) => ["o", ...o])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, size] of all) {
      if (kind === "p") poplar(sc, x, base, size, salt + x);
      else if (kind === "w") willow(sc, x, base, salt + x * 3);
      else broadleaf(sc, { x, base, size, ramp: R.oak, bark: R.bark, salt: salt + x });
    }
    return finish(grassGround(salt), sc);
  };
  const knoll = (bumps, mill, salt) => {
    const sc = scene();
    const height = rolling(bumps, salt);
    heights(sc, {
      height, edgeRamp: [R.grassHill[0], R.grassHill[1]],
      color: ({ x, y, v, sx, sy }) => shade(R.grassHill, v + (fbm(x / 4, y / 4, salt) - 0.5) * 0.2, sx, sy),
    });
    if (mill) {
      const [mx, my] = mill;
      windmill(sc, { x: mx, base: onHill(height, mx, my), wall: R.wall, cap: R.cap, sail: R.sail, z: 10 });
    }
    for (const [x, y] of [[7, 22], [24, 24]]) {
      const b = onHill(height, x, y);
      if (b) broadleaf(sc, { x, base: b, size: 4, ramp: R.oak, bark: R.bark, salt: salt + x });
    }
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      wood([[4, 40, 22], [11, 39, 24], [18, 38, 22], [25, 39, 24]], [[8, 56], [22, 58]], [], 41),
      wood([[6, 44, 23], [27, 50, 22]], [[15, 44]], [[16, 58, 7], [5, 62, 5.5]], 42),
      wood([[28, 40, 21], [3, 52, 20]], [[13, 42], [23, 54], [10, 62]], [], 43),
    ],
    hills: [
      knoll([[16, 19, 15, 11, 12]], [16, 17], 44),
      knoll([[11, 14, 11, 10, 10], [22, 21, 10, 9, 8]], null, 45),
    ],
  };
}

// =====================================================================================
// The Veluwe (17-scenarios-market-garden): Scots pine plantations with their orange upper
// trunks, birch, and beech round Oosterbeek and Arnhem; the low heights are heath, purple with
// heather, with white sand showing through.
// =====================================================================================
function veluwe() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    pine: ["#0e2018", "#183428", "#264a38", "#36624a", "#4c7a5c", "#6a9672"],
    birchLeaf: ["#2a4a1e", "#3e6a28", "#5a8a34", "#78a842", "#98c454", "#bcdc74"],
    beech: ["#1a3014", "#2a4a1c", "#3e6a26", "#568a30", "#72a63c", "#98c252"],
    pineBark: ["#3a1e12", "#6a3a20", "#a05a30", "#c87a44"],
    birchBark: ["#1e1e1e", "#9a9a92", "#d8d8d0", "#f4f4ee"],
    bark: ["#24180e", "#3e2c1c", "#5c4430", "#7a6046"],
    heather: ["#3a2834", "#56384c", "#704a62", "#8a5e78", "#a4788e"],
    heath: ["#3a4422", "#56602e", "#74803e", "#909c52"],
    sand: ["#b8a478", "#d8c89c", "#f0e4c0"],
  });
  const scots = (sc, x, base, height, salt) => padPine(sc, {
    x, base, height, lean: (salt % 5) - 2, ramp: R.pine, bark: R.pineBark, z: base, salt, w: 1.2,
    pads: [[0, 0, 5.5, 3.2], [-4, 5, 4.2, 2.6], [4, 6, 4.2, 2.6], [-1, 9, 3.4, 2.2]],
  });
  const wood = (pines, birches, beeches, salt) => {
    const sc = scene();
    const all = [...pines.map((p) => ["p", ...p]), ...birches.map((b) => ["b", ...b]), ...beeches.map((b) => ["e", ...b])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, size] of all) {
      if (kind === "p") scots(sc, x, base, size, salt + x * 3 + base);
      else if (kind === "b") birch(sc, { x, base, height: size, ramp: R.birchLeaf, bark: R.birchBark, z: base, salt: salt + x });
      else broadleaf(sc, { x, base, size, ramp: R.beech, bark: R.bark, salt: salt + x });
    }
    return finish(grassGround(salt), sc);
  };
  const heath = (bumps, trees, salt) => {
    const sc = scene();
    const height = rolling(bumps, salt);
    heights(sc, {
      height, edgeRamp: [R.heath[0], R.heath[1]],
      color: ({ x, y, v, sx, sy }) => {
        const n = fbm(x / 3.5, y / 3.5, salt);
        // A sandy track winding over the top.
        if (Math.abs(x - 16 - Math.sin(y / 4) * 5) < 1.2 && y > 4) return shade(R.sand, v, sx, sy);
        if (n > 0.58 || (n > 0.48 && rand(sx, sy, salt) < 0.3)) return shade(R.heather, v + (rand(sx, sy, salt) - 0.5) * 0.3, sx, sy);
        return shade(R.heath, v, sx, sy);
      },
    });
    for (const [x, y, h] of trees) {
      const b = onHill(height, x, y);
      if (b) scots(sc, x, b, h, salt + x);
    }
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      wood([[6, 42, 22], [17, 40, 24], [27, 44, 21], [11, 58, 20], [24, 62, 22]], [], [], 51),
      wood([[8, 40, 22], [24, 46, 23]], [[16, 50, 16], [5, 60, 14], [28, 60, 15]], [], 52),
      wood([[22, 40, 23], [4, 46, 20]], [[28, 56, 14]], [[12, 54, 8], [20, 63, 6.5]], 53),
    ],
    hills: [
      heath([[16, 18, 15, 12, 11]], [[8, 14, 14]], 54),
      heath([[10, 14, 11, 10, 10], [22, 21, 11, 9, 8]], [[24, 18, 12]], 55),
    ],
  };
}

// =====================================================================================
// Southern England (20-scenarios-battle-of-britain): the Weald's big spreading oaks, hawthorn
// hedges, and the white chalk cliffs of Dover, Folkestone and Beachy Head under green turf.
// =====================================================================================
function england() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    oak: ["#122616", "#1c3c20", "#2a5428", "#3c6e32", "#548a3e", "#74a650"],
    ash: ["#1c3418", "#2c5024", "#40702e", "#5a8e3a", "#7aaa4a", "#a0c864"],
    hawthorn: ["#1a2c16", "#2c4422", "#40602e", "#58803a"],
    bloom: ["#f4f0e4"],
    bark: ["#24180e", "#3e2c1c", "#5c4430", "#7a6046"],
    turf: ["#2a4420", "#3e6230", "#56803a", "#6e9c44", "#88b450", "#a6cc68"],
    chalk: ["#6e7070", "#a4a49c", "#c8c8be", "#e2e2d8", "#f6f6ee", "#ffffff"],
  });
  const wood = (oaks, ashes, thorns, salt) => {
    const sc = scene();
    const all = [...oaks.map((o) => ["o", ...o]), ...ashes.map((a) => ["a", ...a])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, size] of all) broadleaf(sc, { x, base, size, ramp: kind === "o" ? R.oak : R.ash, bark: R.bark, salt: salt + x, wide: kind === "o" ? 1.2 : 0.9, low: kind === "o" ? 0.85 : 1 });
    for (const [x, base] of thorns) crown(sc, { cx: x, cy: base - 3, rx: 4, ry: 3, ramp: R.hawthorn, z: base, salt: salt + x, cluster: 1.8, flecks: { count: 5, ch: R.bloom[0] } });
    return finish(grassGround(salt), sc);
  };
  const cliffs = (front, top, salt) => {
    const sc = scene();
    // A chalk headland: turf on top sloping gently back, and a sheer white face toward the sea.
    const edge = (x) => front + Math.sin(x / 4 + salt) * 2 + (noise(x / 3, 0, salt) - 0.5) * 3;
    const height = (x, y) => {
      const sides = Math.min(1, Math.min(x - 1, 30 - x) / 5);
      if (sides <= 0 || y > edge(x) || y < 2) return 0;
      return top * Math.min(1, (y - 2) / 6) * (0.75 + 0.25 * sides) * (0.94 + noise(x / 4, y / 4, salt) * 0.12) * Math.min(1, sides * 2.5);
    };
    heights(sc, {
      height, edgeRamp: [R.chalk[0], R.turf[1]],
      color: ({ x, v, face, depth, sx, sy }) => {
        if (face || depth > 1.5) {
          // Chalk, streaked with vertical runs, darker low down and on the right.
          const streak = noise(sx / 1.3, sy / 7, salt) - 0.5;
          return shade(R.chalk, 0.9 - (sx / 32) * 0.35 + streak * 0.5 - (depth > 12 ? 0.15 : 0), sx, sy, 0.3);
        }
        return shade(R.turf, v + (fbm(x / 3, sy / 3, salt) - 0.5) * 0.2, sx, sy);
      },
    });
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      wood([[9, 42, 9.5], [24, 48, 9], [12, 63, 8]], [], [[27, 62]], 61),
      wood([[22, 40, 9]], [[7, 44, 7.5], [15, 56, 8]], [[28, 58], [4, 62]], 62),
      wood([[7, 46, 9], [25, 58, 9.5]], [[21, 40, 7]], [[10, 62]], 63),
    ],
    hills: [cliffs(24, 20, 64), cliffs(21, 16, 65)],
  };
}

// =====================================================================================
// The Ardennes in winter (13-scenarios-ardennes): dark Norway spruce plantations heavy with
// snow, the odd bare beech, and steep wooded hills with rock breaking through the snow. While it's
// snowing the spruces are buried to their lower boughs, and drifts cover most of the rock.
// =====================================================================================
function ardennes(snowing) {
  const ground = snowing ? driftGround : snowGround;
  const { palette, ramps: R } = makePalette(snowing ? GROUNDS.snowfall : GROUNDS.winter, {
    spruce: ["#0a1a14", "#143024", "#1e4432", "#2a5a40", "#3a6e50"],
    snowLoad: snowing ? ["#a9bad0", "#d6e1ec", "#f2f7fc", "#ffffff"] : ["#8ea0bc", "#bccadb", "#e2eaf4", "#f8fbff"],
    bark: ["#1e1612", "#3a2c22", "#5a4836", "#7a6650"],
    beech: ["#2a2018", "#4a3a2c"],
    snowHill: ["#2e3a50", "#56667e", "#8090aa", "#aebcd0", "#d6e0ec", "#f6f9fc"],
    rock: ["#1e2228", "#363c46", "#525a66"],
  });
  const spruce = (sc, x, base, height, salt) => conifer(sc, { x, base, height, width: height * 0.55, ramp: R.spruce, bark: R.bark, z: base, salt, tiers: 5, snow: R.snowLoad, buried: snowing, trunkShow: snowing ? 1 : 2 });
  const wood = (trees, bare, salt) => {
    const sc = scene();
    for (const [x, base, h] of back2front(trees)) spruce(sc, x, base, h, salt + x * 3 + base);
    for (const [x, base, h] of bare) bareTree(sc, { x, base, height: h, ramp: R.beech, z: base, salt: salt + x, snow: R.snowLoad, buried: snowing });
    return finish(ground(salt), sc);
  };
  const hill = (peaks, trees, salt) => {
    const sc = scene();
    const height = mountain(sc, {
      peaks, salt, spurs: 5, gully: 0.3, sharp: 0.45, edgeRamp: [R.snowHill[0], R.snowHill[1]],
      paint: ({ x, y, h, v, sx, sy }) => {
        // Rock breaks through where the slope faces away from the light.
        if (v < (snowing ? 0.3 : 0.55) && fbm(x / 2.5, y / 2.5, salt) > (snowing ? 0.62 : 0.5)) return shade(R.rock, v + 0.3, sx, sy);
        // Blue shadow pools round the foot, so the hill stands up out of the snow.
        const foot = Math.max(0, 1 - h / 5) * 0.3;
        if (snowing) return shade(R.snowHill, Math.max(0.45, v + 0.24 - foot), sx, sy);
        return shade(R.snowHill, (v - 0.6) * 1.3 + 0.62 - foot, sx, sy);
      },
    });
    for (const [x, y, h] of [...trees].sort((a, b) => a[1] - b[1])) {
      const b = onHill(height, x, y);
      if (b) spruce(sc, x, b, h, salt + x);
    }
    return finish(ground(salt), sc);
  };
  return {
    season: "winter",
    palette,
    forest: [
      wood([[6, 42, 20], [18, 38, 22], [27, 44, 19], [12, 52, 21], [23, 57, 20], [4, 62, 16], [16, 63, 15]], [], 71),
      wood([[9, 40, 21], [25, 40, 20], [17, 50, 22], [5, 58, 19], [27, 61, 17]], [], 72),
      wood([[22, 41, 21], [6, 50, 20], [28, 58, 18]], [[13, 58, 20]], 73),
    ],
    hills: [
      hill([[16, 17, 15, 12, 15]], [[10, 11, 13], [21, 12, 13], [5, 20, 12], [26, 21, 12], [14, 25, 12]], 74),
      hill([[10, 13, 10, 10, 13], [22, 20, 11, 10, 11]], [[7, 9, 12], [12, 15, 12], [26, 16, 12], [18, 24, 11], [28, 25, 10]], 75),
    ],
  };
}

// =====================================================================================
// Stalingrad in winter (15-scenarios-eastern-front §2): the open steppe under snow, with bare
// poplars, willows and birch along the balkas and the Volga, and Mamayev Kurgan, a snow-covered
// burial mound pitted with shell craters and cut by trenches. While it's snowing the craters fill in.
// =====================================================================================
function stalingrad(snowing) {
  const ground = snowing ? driftGround : snowGround;
  const { palette, ramps: R } = makePalette(snowing ? GROUNDS.snowfall : GROUNDS.winter, {
    twig: ["#241c18", "#4a3c32"],
    birchBark: ["#1e1e1e", "#9a9a92", "#d8d8d0", "#f4f4ee"],
    snowLoad: snowing ? ["#a9bad0", "#d6e1ec", "#f2f7fc", "#ffffff"] : ["#8ea0bc", "#bccadb", "#e2eaf4", "#f8fbff"],
    shrub: ["#3a2e28", "#5a4a3e", "#7a6a5a"],
    snowHill: ["#3e4a5e", "#6a7a92", "#93a3bb", "#bccadb", "#dfe7f1", "#fbfdff"],
    earth: ["#2a201a", "#4a3a2e", "#6a5646"],
  });
  const wood = (bare, birches, salt) => {
    const sc = scene();
    const all = [...bare.map((t) => ["t", ...t]), ...birches.map((b) => ["b", ...b])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, h] of all) {
      if (kind === "t") bareTree(sc, { x, base, height: h, ramp: R.twig, z: base, salt: salt + x * 7, snow: R.snowLoad, buried: snowing, spread: 0.8, upright: 0.3 });
      else {
        birch(sc, { x, base, height: h, ramp: R.twig, bark: R.birchBark, z: base, salt: salt + x, leaves: false });
        bareTree(sc, { x, base: base - h * 0.4, height: h * 0.6, ramp: R.twig, z: base - 0.1, salt: salt + x * 5, spread: 0.6, upright: 0.4, ...(snowing ? { snow: R.snowLoad, buried: true } : {}) });
      }
    }
    // Dead grass and scrub poking through the snow.
    for (let i = 0; i < (snowing ? 2 : 6); i++) {
      const x = 2 + (hash(i, salt, 1) % 28), y = 36 + (hash(salt, i, 2) % 26);
      line(sc, x, y, x - 1, y - 2, R.shrub[1], y);
      line(sc, x + 1, y, x + 2, y - 3, R.shrub[0], y);
    }
    return finish(ground(salt), sc);
  };
  const kurgan = (bumps, craters, trench, salt) => {
    const sc = scene();
    const height = rolling(bumps, salt);
    heights(sc, {
      height, edgeRamp: [R.snowHill[0], R.snowHill[1]],
      color: ({ x, y, v, sx, sy }) => {
        for (const [cx, cy, r] of craters) {
          const d = Math.hypot(x - cx, (y - cy) * 1.3);
          if (d < r * (snowing ? 0.4 : 0.6)) return shade(R.earth, v - 0.1, sx, sy);
          if (d < r) return snowing ? shade(R.snowHill, v - 0.35, sx, sy) : shade(R.earth, v + 0.4, sx, sy);
        }
        // A zigzag trench along the hill.
        if (trench && Math.abs(y - trench - Math.abs(((x / 3) % 2) - 1) * 2) < 0.8) return R.earth[0];
        return shade(R.snowHill, v + (snowing ? 0.18 : 0.06) + (fbm(x / 3, y / 3, salt) - 0.5) * 0.12, sx, sy);
      },
    });
    return finish(ground(salt), sc);
  };
  return {
    season: "winter",
    palette,
    forest: [
      wood([[7, 44, 20], [21, 41, 22], [14, 58, 19], [27, 62, 16]], [], 81),
      wood([[22, 46, 20], [6, 62, 17]], [[9, 46, 18], [17, 56, 17], [27, 60, 16]], 82),
      wood([[6, 42, 18], [26, 52, 21]], [[16, 46, 19], [10, 62, 16]], 83),
    ],
    hills: [
      kurgan([[16, 18, 15, 12, 12]], [[10, 14, 2.4], [20, 21, 2.8], [12, 25, 2], [22, 12, 1.8]], 19, 84),
      kurgan([[11, 14, 11, 10, 10], [22, 21, 10, 9, 8]], [[9, 11, 2], [24, 22, 2.4], [15, 26, 1.8]], 0, 85),
    ],
  };
}

// =====================================================================================
// Crimea (15-scenarios-eastern-front §3, Sevastopol): Crimean pines with broad, flat crowns,
// dark juniper and scrub oak on dry ground, and the pale limestone heights round Sevastopol
// (the Mekenzie heights, Sapun ridge): flat-topped, with layered cliffs.
// =====================================================================================
function crimea() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    pine: ["#0e1e16", "#182e22", "#24422e", "#34583c", "#4a704c", "#62885c"],
    juniper: ["#0e1c16", "#1a3024", "#284432", "#3a5a40"],
    scrubOak: ["#1e2e16", "#304620", "#46602c", "#5e7a38", "#7a9446"],
    bark: ["#2a1c14", "#4a3424", "#6e5038", "#8e6c4c"],
    lime: ["#4e4a40", "#7c766a", "#a49e90", "#c4beae", "#dcd6c6", "#f0ecde"],
    dryGrass: ["#4a5228", "#68703a", "#869048", "#a4aa5c"],
  });
  const pine = (sc, x, base, height, salt) => padPine(sc, {
    x, base, height, lean: ((salt % 3) - 1) * 2, ramp: R.pine, bark: R.bark, z: base, salt, w: 3,
    pads: [[0, 1, 6.5, 2.8], [-4, 4, 4, 2.2], [4, 4, 4.2, 2.2]],
  });
  const wood = (pines, junipers, oaks, salt) => {
    const sc = scene();
    const all = [...pines.map((p) => ["p", ...p]), ...junipers.map((j) => ["j", ...j]), ...oaks.map((o) => ["o", ...o])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, size] of all) {
      if (kind === "p") pine(sc, x, base, size, salt + x * 3);
      else if (kind === "j") crown(sc, { cx: x, cy: base - size * 0.6, rx: size * 0.5, ry: size * 0.7, ramp: R.juniper, z: base, salt: salt + x, cluster: 1.7, shape: "cone" });
      else broadleaf(sc, { x, base, size, ramp: R.scrubOak, bark: R.bark, salt: salt + x, low: 0.7 });
    }
    return finish(grassGround(salt), sc);
  };
  const heights2 = (blocks, salt) => {
    const sc = scene();
    const { height, kind } = tableland(blocks, salt);
    heights(sc, {
      height, edgeRamp: [R.lime[0], R.lime[1]],
      color: ({ x, y, v, face, sx, sy }) => {
        const part = kind(x, y);
        if (face || part === "cliff") {
          // Pale limestone beds, with a dark parting here and there between them.
          const parting = (sy + Math.round(noise(sx / 5, 0, salt) * 3)) % 5 === 0 && noise(sx / 2, sy, salt + 3) > 0.35;
          return parting ? R.lime[1] : shade(R.lime, 0.55 + (v - 0.6) * 0.9 + (noise(sx / 1.5, sy / 4, salt) - 0.5) * 0.35, sx, sy, 0.3);
        }
        if (part === "scree") return shade(R.lime, v - 0.05 + (rand(sx, sy, salt) - 0.5) * 0.35, sx, sy, 0.3);
        if (fbm(x / 3, y / 3, salt) > 0.6) return shade(R.juniper, v, sx, sy);
        return shade(R.dryGrass, v, sx, sy);
      },
    });
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      wood([[8, 44, 17], [23, 42, 18], [15, 60, 16]], [[28, 58, 7], [3, 60, 6]], [], 91),
      wood([[18, 42, 18]], [[6, 46, 7], [26, 52, 6]], [[11, 60, 6.5], [24, 63, 6]], 92),
      wood([[7, 42, 16], [25, 54, 17]], [[16, 46, 7]], [[12, 62, 6.5]], 93),
    ],
    hills: [
      heights2([[16, 15, 15, 13, 15]], 94),
      heights2([[10, 12, 10, 10, 14], [22, 20, 10, 10, 11]], 95),
    ],
  };
}

// =====================================================================================
// The Russian steppe (15-scenarios-eastern-front §1, Kursk): white-barked birch groves and oak
// woods on the black-earth plain, and broad grassy rises cut by balkas, the wooded gullies that
// broke up the steppe.
// =====================================================================================
function steppe() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    birchLeaf: ["#2a4a1e", "#3e6a28", "#5a8a34", "#78a842", "#98c454", "#bcdc74"],
    oak: ["#142a18", "#1e4224", "#2d5e30", "#40793a", "#5a9444", "#7cb054"],
    pine: ["#0e2018", "#183428", "#264a38", "#36624a", "#4c7a5c", "#6a9672"],
    birchBark: ["#1e1e1e", "#9a9a92", "#d8d8d0", "#f4f4ee"],
    bark: ["#24180e", "#3e2c1c", "#5c4430", "#7a6046"],
    pineBark: ["#3a1e12", "#6a3a20", "#a05a30", "#c87a44"],
    steppeGrass: ["#3a4a20", "#56682c", "#72863a", "#8ea248", "#aabc5c", "#c8d47c"],
    gully: ["#1e2a14", "#2e4020", "#40582a"],
    feather: ["#dcdcb4"],
  });
  const wood = (birches, oaks, pines, salt) => {
    const sc = scene();
    const all = [...birches.map((b) => ["b", ...b]), ...oaks.map((o) => ["o", ...o]), ...pines.map((p) => ["p", ...p])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, size] of all) {
      if (kind === "b") birch(sc, { x, base, height: size, ramp: R.birchLeaf, bark: R.birchBark, z: base, salt: salt + x });
      else if (kind === "o") broadleaf(sc, { x, base, size, ramp: R.oak, bark: R.bark, salt: salt + x });
      else padPine(sc, { x, base, height: size, lean: 1, ramp: R.pine, bark: R.pineBark, z: base, salt: salt + x, pads: [[0, 1, 4, 2.4], [-3, 5, 3.4, 2], [3, 6, 3.2, 2]] });
    }
    return finish(grassGround(salt), sc);
  };
  const rise = (bumps, balka, copse, salt) => {
    const sc = scene();
    const base = rolling(bumps, salt);
    // A balka: a gully cut down the slope toward you.
    const cut = (x, y) => (balka ? Math.max(0, 1 - Math.abs(x - balka - Math.sin(y / 3) * 1.5) / 2.2) * Math.min(1, y / 10) * 5 : 0);
    const height = (x, y) => Math.max(0, base(x, y) - cut(x, y));
    heights(sc, {
      height, edgeRamp: [R.steppeGrass[0], R.steppeGrass[1]],
      color: ({ x, y, v, sx, sy }) => {
        if (cut(x, y) > 1.5 && base(x, y) > 2) return shade(R.gully, v, sx, sy, 0.6);
        if (rand(sx, sy, salt) < 0.06) return R.feather[0];
        return shade(R.steppeGrass, v + (fbm(x / 5, y / 3, salt) - 0.5) * 0.25, sx, sy);
      },
    });
    for (const [x, y, h] of copse) {
      const b = onHill(height, x, y);
      if (b) birch(sc, { x, base: b, height: h, ramp: R.birchLeaf, bark: R.birchBark, z: b, salt: salt + x });
    }
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      wood([[6, 42, 17], [14, 40, 18], [23, 42, 17], [10, 54, 16], [19, 56, 18], [27, 58, 15], [4, 63, 14]], [], [], 101),
      wood([[24, 40, 17], [5, 60, 15], [27, 62, 15]], [[9, 44, 8.5], [17, 58, 8]], [], 102),
      wood([[6, 42, 16], [27, 44, 17], [14, 62, 15]], [[18, 42, 8], [8, 56, 7.5], [25, 60, 7.5]], [], 103),
    ],
    hills: [
      rise([[16, 18, 15, 12, 10]], 19, [[22, 25, 10], [25, 27, 9]], 104),
      rise([[11, 14, 11, 10, 9], [22, 21, 10, 9, 8]], 0, [[8, 23, 10], [5, 25, 9]], 105),
    ],
  };
}

// =====================================================================================
// The Libyan desert (18-scenarios-north-africa): date palms and camel thorn round the few wells,
// and sandstone escarpments, flat-topped and layered, with fallen rock at their foot.
// =====================================================================================
function libya() {
  const { palette, ramps: R } = makePalette(GROUNDS.desert, {
    frond: ["#1e2a12", "#344620", "#4c6230", "#66803e", "#86a050"],
    palmBark: ["#3a2a18", "#5e4428", "#86643c"],
    thorn: ["#2e2c16", "#4a4826", "#6a6838", "#8a8a4c"],
    dates: ["#a0501e"],
    stone: ["#4a3420", "#70502e", "#946e44", "#b48c5c", "#cca878", "#e4c898"],
    band: ["#8a5a34", "#a87048"],
  });
  const datePalm = (sc, x, base, height, salt) => palm(sc, { x, base, height, lean: (salt % 5) - 2, ramp: R.frond, bark: R.palmBark, z: base, salt, fronds: 9, frondLength: 7, nuts: R.dates[0] });
  const thorn = (sc, x, base, salt) => {
    // Camel thorn: a short forked trunk under a flat, thin crown.
    line(sc, x, base, x - 2, base - 6, R.palmBark[1], base);
    line(sc, x, base, x + 2, base - 5, R.palmBark[0], base);
    crown(sc, { cx: x, cy: base - 7, rx: 6, ry: 2.4, ramp: R.thorn, z: base + 0.2, salt, cluster: 1.8, holes: 0.15 });
  };
  const oasis = (palms, thorns, salt) => {
    const sc = scene();
    const all = [...palms.map((p) => ["p", ...p]), ...thorns.map((t) => ["t", ...t])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, h] of all) (kind === "p" ? datePalm(sc, x, base, h, salt + x) : thorn(sc, x, base, salt + x));
    return finish(grassGround(salt), sc);
  };
  const escarpment = (blocks, salt) => {
    const sc = scene();
    const { height, kind } = tableland(blocks, salt);
    heights(sc, {
      height, edgeRamp: [R.stone[0], R.stone[1]],
      color: ({ x, y, v, face, sx, sy }) => {
        const part = kind(x, y);
        if (face || part === "cliff") {
          // Sandstone in beds of different colors, the softer ones cut back into dark lines.
          const bed = (sy + Math.round(noise(sx / 6, 0, salt) * 2)) % 6;
          if (bed === 0) return R.band[0];
          return shade(R.stone, 0.5 + (v - 0.6) * 0.9 + (bed === 3 ? 0.12 : 0) + (noise(sx / 1.5, sy / 3, salt) - 0.5) * 0.3, sx, sy, 0.3);
        }
        if (part === "scree") return shade(R.stone, v + (rand(sx, sy, salt) - 0.5) * 0.4, sx, sy, 0.3);
        return shade(R.stone, v + 0.12 + (rand(sx, sy, salt) - 0.5) * 0.12, sx, sy);
      },
    });
    // Fallen blocks at the foot.
    for (let i = 0; i < 5; i++) {
      const x = 3 + (hash(i, salt, 3) % 26), y = 55 + (hash(salt, i, 4) % 8);
      if (sc.obj[y][x] !== ".") continue;
      plot(sc, x, y, R.stone[3], y);
      plot(sc, x + 1, y, R.stone[1], y);
      plot(sc, x, y + 1, R.stone[0], y);
    }
    return finish(grassGround(salt), sc);
  };
  return {
    season: "desert",
    palette,
    forest: [
      oasis([[8, 46, 16], [20, 42, 18], [14, 58, 15], [26, 60, 14]], [[5, 62]], 111),
      oasis([[22, 50, 15]], [[8, 44], [24, 40], [12, 60], [27, 62]], 112),
      oasis([[6, 44, 17], [16, 52, 14]], [[25, 48], [24, 62]], 113),
    ],
    hills: [
      escarpment([[16, 16, 16, 12, 14]], 114),
      escarpment([[10, 12, 11, 10, 13], [22, 20, 10, 10, 10]], 115),
    ],
  };
}

// =====================================================================================
// The Solomons (14-scenarios-pacific, Guadalcanal and the Slot): rainforest thick with vines,
// tall trees standing out of the canopy, the coconut plantations at Lunga, and steep volcanic
// mountains under jungle, with kunai grass on the ridges.
// =====================================================================================
function solomons() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    jungle: ["#08180e", "#0e2a16", "#16401e", "#205828", "#2e7030", "#428a38"],
    jungle2: ["#0a1c10", "#123420", "#1c4c2c", "#286438", "#387c42", "#50964c"],
    frond: ["#14280e", "#24421a", "#386026", "#507e32", "#6e9c40"],
    palmBark: ["#3a3022", "#5e5038", "#847252"],
    vine: ["#0a160a"],
    kunai: ["#5a5a20", "#7e7c2e", "#a09c40", "#c4bc5a"],
    rock: ["#2a2a28", "#46443e", "#64605a", "#86807a", "#a49e96"],
  });
  const canopy = (sc, x, base, size, salt, ramp = R.jungle) => {
    trunk(sc, { x, base, top: base - size, w: 2, ramp: R.palmBark, z: base });
    crown(sc, { cx: x + 0.5, cy: base - size * 1.25, rx: size * 1.1, ry: size * 0.75, ramp, z: base + 0.2, salt, cluster: Math.max(2, size * 0.36), speckle: 0.12 });
  };
  const coconut = (sc, x, base, h, salt) => palm(sc, { x, base, height: h, lean: (salt % 7) - 3, ramp: R.frond, bark: R.palmBark, z: base, salt, fronds: 8, frondLength: 8, nuts: R.palmBark[0] });
  const jungle = (trees, palms, salt) => {
    const sc = scene();
    const all = [...trees.map((t) => ["t", ...t]), ...palms.map((p) => ["p", ...p])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, size] of all) {
      if (kind === "t") canopy(sc, x, base, size, salt + x * 7 + base, (x + base) % 2 ? R.jungle : R.jungle2);
      else coconut(sc, x, base, size, salt + x);
    }
    // Vines hanging from the canopy.
    for (let i = 0; i < 5; i++) {
      const x = 2 + (hash(i, salt, 5) % 28);
      let top = 0;
      while (top < 64 && sc.obj[top][x] === ".") top++;
      if (top > 50) continue;
      for (let y = top + 3; y < top + 7 + (i % 3) * 2 && y < 64; y++) if (sc.obj[y][x] !== ".") plot(sc, x, y, R.vine[0], 200);
    }
    return finish(grassGround(salt), sc);
  };
  const plantation = (salt) => {
    const sc = scene();
    for (const [x, base, h] of back2front([[6, 42, 16], [17, 41, 17], [28, 42, 15], [11, 53, 16], [23, 52, 17], [5, 63, 15], [17, 63, 16], [28, 63, 14]])) coconut(sc, x, base, h, salt + x * 3 + base);
    return finish(grassGround(salt), sc);
  };
  const peaks = (list, salt) => {
    const sc = scene();
    const top = Math.max(...list.map((p) => p[4]));
    mountain(sc, {
      peaks: list, salt, spurs: 6, gully: 0.55, sharp: 0.75, edgeRamp: [R.jungle[0], R.jungle[1]],
      paint: ({ x, y, h, v, slope, sx, sy }) => {
        const n = noise(x / 1.8, y / 1.8, salt);
        // A bare rocky summit, kunai grass on the sunny crests, jungle in the gullies and below.
        if (h > top * (0.8 + n * 0.1) || (slope > 3.2 && n > 0.6)) return shade(R.rock, v + 0.1, sx, sy);
        if (v > 0.62 && fbm(x / 4, y / 4, salt) > 0.4 && h > top * 0.3) return shade(R.kunai, v - 0.05, sx, sy);
        // Treetops: bumpy, each crown lit on its own top left.
        const bumpLight = (noise(sx / 1.7, sy / 1.7, salt + 9) - 0.5) * 0.45;
        return shade(R.jungle, (v - 0.55) * 1.5 + 0.55 + bumpLight, sx, sy, 0.5);
      },
    });
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      jungle([[7, 40, 9], [22, 38, 10], [14, 50, 10], [27, 54, 8], [5, 60, 8], [19, 63, 8]], [], 121),
      plantation(122),
      jungle([[20, 42, 9.5], [8, 56, 9], [24, 62, 8]], [[6, 42, 19], [27, 50, 17], [14, 63, 16]], 123),
    ],
    hills: [
      peaks([[16, 15, 16, 13, 23]], 124),
      peaks([[10, 12, 11, 10, 20], [22, 19, 11, 11, 16]], 125),
    ],
  };
}

// =====================================================================================
// Coral atolls (14-scenarios-pacific, Midway; 23-survival, Wake Island): coconut palms leaning
// in the trade wind over pale coral sand, beach naupaka scrub, and low dunes of coral sand.
// =====================================================================================
function atoll() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    frond: ["#14280e", "#24421a", "#386026", "#507e32", "#6e9c40"],
    palmBark: ["#4a3e2c", "#6e5e44", "#948262"],
    naupaka: ["#1a3a1c", "#2a5a2a", "#3e7a36", "#58984a", "#78b45e", "#9ccc78"],
    flower: ["#f4f4f0"],
    coral: ["#6e6656", "#968a72", "#b8ac90", "#d2c6a8", "#e6dcc0"],
  });
  const coconut = (sc, x, base, h, salt, lean) => palm(sc, { x, base, height: h, lean, ramp: R.frond, bark: R.palmBark, z: base, salt, fronds: 8, frondLength: 8, nuts: R.palmBark[0] });
  const scrub = (sc, x, base, salt) => crown(sc, { cx: x, cy: base - 3, rx: 5, ry: 3.4, ramp: R.naupaka, z: base, salt, cluster: 2, flecks: { count: 4, ch: R.flower[0] } });
  const grove = (palms, bushes, salt) => {
    const sc = scene();
    const all = [...palms.map((p) => ["p", ...p]), ...bushes.map((b) => ["b", ...b])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, h] of all) (kind === "p" ? coconut(sc, x, base, h, salt + x, 3 + (x % 3)) : scrub(sc, x, base, salt + x));
    return finish(grassGround(salt), sc);
  };
  const dune = (bumps, bushes, salt) => {
    const sc = scene();
    const height = rolling(bumps, salt);
    heights(sc, {
      height, edgeRamp: [R.coral[0], R.coral[1]],
      color: ({ x, y, v, sx, sy }) => (rand(sx, sy, salt) < 0.07 ? R.naupaka[3] : shade(R.coral, v - 0.08 + (noise(x / 2, y / 5, salt) - 0.5) * 0.2, sx, sy)),
    });
    for (const [x, y] of bushes) {
      const b = onHill(height, x, y, 0.5);
      if (b) scrub(sc, x, b, salt + x);
    }
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      grove([[6, 44, 17], [18, 40, 19], [12, 58, 16], [26, 56, 17]], [[26, 63], [4, 63]], 131),
      grove([[22, 46, 18]], [[7, 42], [24, 40], [12, 54], [26, 60], [6, 63]], 132),
      grove([[5, 42, 18], [14, 54, 15]], [[22, 44], [27, 56], [19, 63]], 133),
    ],
    hills: [
      dune([[16, 19, 15, 10, 6]], [[9, 21], [22, 24]], 134),
      dune([[10, 15, 10, 8, 5], [22, 21, 10, 8, 5]], [[16, 25]], 135),
    ],
  };
}

// =====================================================================================
// Iwo Jima (14-scenarios-pacific): stunted scrub on the ash, and the black volcanic ground of
// Mount Suribachi and the northern ridges, streaked with sulphur and steaming at its vents.
// =====================================================================================
function iwoJima() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    scrub: ["#1a2414", "#2a3a1e", "#3e5228", "#566c34", "#708640"],
    deadwood: ["#2a2420", "#4a4038", "#6a5e52"],
    ash: ["#141214", "#262224", "#3a3436", "#524a48", "#6e6460", "#8e847c"],
    sulphur: ["#8a7a22", "#c4b040", "#e8d870"],
    rust: ["#5a3020", "#7e4630"],
    steam: ["#d8d8d4", "#f4f4f0"],
  });
  const stunted = (sc, x, base, size, salt) => {
    line(sc, x, base, x - 1, base - size * 0.6, R.deadwood[1], base);
    line(sc, x, base - size * 0.4, x + 3, base - size * 0.9, R.deadwood[0], base);
    crown(sc, { cx: x - 1, cy: base - size * 0.85, rx: size * 0.75, ry: size * 0.45, ramp: R.scrub, z: base + 0.2, salt, cluster: 1.8, holes: 0.2, speckle: 0.2 });
  };
  const scrubland = (trees, salt) => {
    const sc = scene();
    for (const [x, base, size] of back2front(trees)) stunted(sc, x, base, size, salt + x * 3);
    // Patches of bare ash between the bushes.
    for (let i = 0; i < 4; i++) {
      const cx = 4 + (hash(i, salt, 1) % 24), cy = 38 + (hash(salt, i, 2) % 22);
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 3; x <= cx + 3; x++) if (Math.hypot((x - cx) / 3, y - cy) < 1 && rand(x, y, salt) < 0.8) plot(sc, x, y, R.ash[3], -1);
    }
    return finish(grassGround(salt), sc);
  };
  const volcano = (peaks, crater, salt) => {
    const sc = scene();
    const height = mountain(sc, {
      peaks, salt, spurs: 9, gully: 0.4, sharp: 1.05, edgeRamp: [R.ash[0], R.ash[1]], crater,
      paint: ({ x, y, h, v, sx, sy }) => {
        if (crater && Math.hypot(x - crater[0], (y - crater[1]) * 1.2) < crater[2]) return shade(R.ash, v * 0.6, sx, sy);
        const n = fbm(x / 3, y / 3, salt);
        if (n > 0.66 && h > 6) return shade(R.sulphur, v, sx, sy);
        if (n < 0.3) return shade(R.rust, v, sx, sy);
        return shade(R.ash, v + (rand(sx, sy, salt) - 0.5) * 0.15, sx, sy);
      },
    });
    if (crater) {
      // Steam rising from a vent on the crater's rim.
      const [cx, cy] = crater;
      const top = 32 + cy - height(cx + 2, cy);
      for (let i = 0; i < 7; i++) plot(sc, cx + 2 + Math.round(Math.sin(i * 0.9) * 1.2), top - 2 - i * 1.5, R.steam[i % 2], 300);
    }
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      scrubland([[7, 44, 8], [22, 42, 9], [14, 54, 8], [27, 58, 7], [5, 62, 7], [19, 63, 6]], 141),
      scrubland([[11, 42, 9], [25, 48, 8], [6, 56, 7], [18, 62, 8]], 142),
      scrubland([[20, 41, 8], [5, 48, 7], [14, 58, 9], [27, 63, 7]], 143),
    ],
    hills: [
      volcano([[16, 16, 15, 13, 22]], [16, 16, 4], 144),
      volcano([[10, 12, 10, 10, 19], [22, 19, 11, 11, 15]], null, 145),
    ],
  };
}

// =====================================================================================
// Okinawa and the Ryukyus (14-scenarios-pacific, Ten-Go): Ryukyu pines, crooked, with needles in
// flat clouds, over dark evergreen broadleaf woods, and the steep green hills of the north with
// red earth showing where they're cut.
// =====================================================================================
function ryukyu() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    pine: ["#0c1c14", "#16301e", "#22462a", "#305c36", "#427444", "#5a8c52"],
    evergreen: ["#0e2014", "#16341c", "#204a26", "#2c6030", "#3c763a", "#529048"],
    bark: ["#2a1c16", "#4a3226", "#6c4a36", "#8c6448"],
    redEarth: ["#5a2a1a", "#7e3e24", "#a05430", "#bc6c40"],
    grass: ["#3a5a24", "#56782e", "#72963a", "#90b04a", "#b0c864"],
  });
  const pine = (sc, x, base, height, lean, salt) => padPine(sc, {
    x, base, height, lean, ramp: R.pine, bark: R.bark, z: base, salt,
    pads: [[1, 0, 6, 1.8], [lean > 0 ? -6 : 6, 5, 4.6, 1.6], [lean > 0 ? 3 : -3, 9, 4, 1.5], [lean > 0 ? -2 : 2, 12, 3.2, 1.3]],
  });
  const wood = (pines, broad, salt) => {
    const sc = scene();
    for (const [x, base, size] of back2front(broad)) broadleaf(sc, { x, base, size, ramp: R.evergreen, bark: R.bark, salt: salt + x });
    for (const [x, base, h, lean] of back2front(pines)) pine(sc, x, base, h, lean, salt + x * 3);
    return finish(grassGround(salt), sc);
  };
  const hills = (list, salt) => {
    const sc = scene();
    mountain(sc, {
      peaks: list, salt, spurs: 6, gully: 0.45, sharp: 0.6, edgeRamp: [R.evergreen[0], R.evergreen[1]],
      paint: ({ x, y, v, slope, sx, sy }) => {
        if (slope > 2.6 && noise(x / 2, y / 2, salt) > 0.62) return shade(R.redEarth, v, sx, sy);
        // Grassy, lighter crests over dark wooded gullies.
        if (v > 0.66 && fbm(x / 4, y / 4, salt) > 0.45) return shade(R.grass, v, sx, sy);
        const bumpLight = (noise(sx / 1.6, sy / 1.6, salt + 9) - 0.5) * 0.4;
        return shade(R.evergreen, (v - 0.55) * 1.4 + 0.55 + bumpLight, sx, sy, 0.5);
      },
    });
    return finish(grassGround(salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      wood([[7, 46, 18, 5], [23, 42, 17, -5], [15, 62, 16, 4]], [[5, 60, 6.5], [27, 60, 6.5]], 151),
      wood([[24, 50, 18, -4]], [[8, 40, 8], [20, 38, 7.5], [10, 56, 8], [24, 63, 7]], 152),
      wood([[6, 44, 17, 5], [25, 58, 18, -5]], [[19, 42, 8], [12, 60, 7.5]], 153),
    ],
    hills: [
      hills([[16, 16, 16, 13, 19]], 154),
      hills([[10, 13, 11, 10, 16], [22, 20, 11, 10, 13]], 155),
    ],
  };
}

// =====================================================================================
// Crete (24-survival-crete): silver-grey olive groves and dark cypresses on the coastal plain, and
// the bare limestone White Mountains and Mount Ida, still snow-capped in May, with maquis scrub
// on their lower slopes.
// =====================================================================================

function crete() {
  const { palette, ramps: R } = makePalette(GROUNDS.summer, {
    olive: ["#1e2a1e", "#34442e", "#4e6044", "#6c7e5c", "#8e9e7a", "#b4c09c"],
    cypress: ["#0e1c12", "#16301a", "#22422a", "#305636", "#426c44"],
    maquis: ["#1c2c16", "#2e4622", "#42602c", "#5a7a38"],
    bark: ["#2a2420", "#4a4038", "#6e6254", "#8e8272"],
    rock: ["#3a3a3c", "#5c5c5a", "#7e7c76", "#a09c92", "#c2beb2", "#dedad0"],
    snow: ["#9aa8bc", "#c4cedc", "#e6ecf4", "#ffffff"],
    soil: ["#8a5a3a"],
  });
  const olive = (sc, x, base, size, salt) => {
    // Two gnarled stems twisting apart, then the low, airy, silver crown.
    line(sc, x, base, x - 2, base - size * 0.75, R.bark[1], base);
    line(sc, x + 1, base, x + 2, base - size * 0.7, R.bark[2], base);
    line(sc, x, base - 1, x - 1, base - size * 0.75, R.bark[3], base);
    plot(sc, x - 1, base, R.bark[0], base);
    plot(sc, x + 2, base, R.bark[0], base);
    crown(sc, { cx: x, cy: base - size * 1.1, rx: size * 1.05, ry: size * 0.66, ramp: R.olive, z: base + 0.2, salt, cluster: 2.4, holes: 0.08, speckle: 0.14 });
  };
  const cypress = (sc, x, base, height, salt) => spindle(sc, { x, base, height, width: 6, ramp: R.cypress, bark: R.bark, z: base, salt });
  const grove = (olives, cypresses, salt) => {
    const sc = scene();
    const trees = [...olives.map((t) => ["o", ...t]), ...cypresses.map((t) => ["c", ...t])].sort((a, b) => a[2] - b[2]);
    for (const [kind, x, base, size] of trees) (kind === "o" ? olive : cypress)(sc, x, base, size, salt + x * 5 + base);
    return finish(groundFor("summer", salt), sc);
  };
  const mountains = (peaks, salt) => {
    const sc = scene();
    const top = Math.max(...peaks.map((p) => p[4]));
    mountain(sc, {
      peaks, salt, sharp: 1.1, edgeRamp: [R.rock[0], R.rock[1]],
      paint: ({ x, y, h, v, sx, sy }) => {
        const n = fbm(x / 4, y / 4, salt);
        if (h > top * (0.6 + n * 0.2)) return shade(R.snow, v + 0.12, sx, sy);
        if (h < top * (0.12 + n * 0.22) && n > 0.45) return shade(R.maquis, v, sx, sy);
        return shade(R.rock, v + (n - 0.5) * 0.25, sx, sy);
      },
    });
    return finish(groundFor("summer", salt), sc);
  };
  return {
    season: "summer",
    palette,
    forest: [
      grove([[7, 42, 6], [22, 41, 6], [14, 52, 6.5], [4, 62, 6], [26, 62, 6.5]], [], 31),
      grove([[9, 44, 6], [24, 55, 6.5], [10, 62, 6]], [[22, 38, 16], [27, 42, 13], [4, 53, 14]], 32),
      grove([[20, 42, 6.5], [6, 52, 6], [21, 61, 6]], [[5, 39, 13], [29, 54, 15], [12, 62, 12]], 33),
    ],
    hills: [
      mountains([[15, 15, 15, 14, 30]], 34),
      mountains([[9, 11, 10, 10, 27], [22, 17, 11, 12, 22]], 35),
    ],
  };
}

/** Every landscape, by the id a scenario names it by. */
export const landscapes = {
  normandy: normandy(),
  flanders: flanders(),
  veluwe: veluwe(),
  england: england(),
  ardennes: ardennes(false),
  stalingrad: stalingrad(false),
  crimea: crimea(),
  steppe: steppe(),
  libya: libya(),
  solomons: solomons(),
  atoll: atoll(),
  iwoJima: iwoJima(),
  ryukyu: ryukyu(),
  crete: crete(),
};

/** The winter landscapes on a day it's snowing (08-art-pipeline §21), same tiles in the same order. */
export const snowingLandscapes = { ardennes: ardennes(true), stalingrad: stalingrad(true) };

for (const [id, { palette, forest, hills }] of [...Object.entries(landscapes), ...Object.entries(snowingLandscapes)]) {
  for (const [i, rows] of [...forest, ...hills].entries()) {
    if (rows.length !== TILE_HEIGHT || rows.some((r) => [...r].length !== TILE_WIDTH)) throw new Error(`landscape ${id} tile ${i}: not 32x64`);
    for (const ch of rows.join("")) if (ch !== "." && !palette[ch]) throw new Error(`landscape ${id} tile ${i}: no color for "${ch}"`);
  }
}
