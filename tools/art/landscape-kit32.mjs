// Drawing kit for the landscape tiles (docs/08-art-pipeline.md §23): trees and hills drawn for the
// 32-pixel grid, lit from the top left like everything else. Tiles are 32 wide by 64 tall; the
// bottom 32 rows are the map cell, and trees and hills rise into the top 32.
//
// Colors come in ramps, darkest first, so a drawing picks a shade by how much light falls on it.
// A landscape's palette is built from its season's ground colors plus its own named ramps.

import { CELL, compose, layer, put } from "./depth32.mjs";

export const SIZE = 32;
export { CELL, compose, layer, put };

// ---- Numbers that never change between runs.

export const hash = (x, y, salt = 0) => {
  let v = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt | 0, 2246822519)) >>> 0;
  v = Math.imul(v ^ (v >>> 13), 1274126177) >>> 0;
  return (v ^ (v >>> 16)) >>> 0;
};
/** A number in [0, 1) for a point. */
export const rand = (x, y, salt = 0) => hash(x, y, salt) / 4294967296;

const smooth = (t) => t * t * (3 - 2 * t);
/** Smooth value noise in [0, 1). */
export function noise(x, y, salt = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = rand(xi, yi, salt), b = rand(xi + 1, yi, salt), c = rand(xi, yi + 1, salt), d = rand(xi + 1, yi + 1, salt);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
/** Noise with finer detail layered on, in about [0, 1). */
export function fbm(x, y, salt = 0, octaves = 3) {
  let sum = 0, amp = 0.5, total = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += noise(x * f, y * f, salt + o * 17) * amp;
    total += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / total;
}
/** Sharp crests where the noise crosses its middle: ridgelines. In [0, 1]. */
export function ridged(x, y, salt = 0, octaves = 3) {
  let sum = 0, amp = 0.5, total = 0, f = 1;
  for (let o = 0; o < octaves; o++) {
    const n = 1 - Math.abs(noise(x * f, y * f, salt + o * 31) * 2 - 1);
    sum += n * n * amp;
    total += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / total;
}

// ---- Palettes.

// Characters free for a landscape's own colors: none of the ground characters or their shaded
// twins (depth32.mjs), and never ".", which is see-through.
const POOL = [..."BCDEFHIJKLMNOPQRTUVWXYZbcdemnopqstvwxyz$%&*+-=?^~:;<>/|()[]{}_,'`\"\\ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞßàáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿ"];

/**
 * A landscape's palette: its season's ground colors (and their shaded twins, for shadows) plus each
 * named ramp, darkest first. Returns the palette and each ramp as the characters to draw it with.
 */
export function makePalette(ground, ramps) {
  const palette = Object.fromEntries(Object.entries(ground).filter(([ch]) => "Ggh123".includes(ch)));
  const chars = {};
  let next = 0;
  for (const [name, colors] of Object.entries(ramps)) {
    chars[name] = colors.map((hex) => {
      const ch = POOL[next++];
      if (ch === undefined) throw new Error("landscape palette: too many colors");
      palette[ch] = hex;
      return ch;
    });
  }
  return { palette, ramps: chars };
}

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
/**
 * The shade of a ramp for a brightness in [0, 1], dithered a little between neighboring shades so
 * curved surfaces turn smoothly. `dither` is how far the pattern reaches, in shades.
 */
export function shade(ramp, v, x, y, dither = 0.45) {
  const t = Math.max(0, Math.min(1, v)) * (ramp.length - 1) + (BAYER[y & 3][x & 3] / 16 - 0.5) * dither;
  return ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(t)))];
}

/** Light comes from the top left and a little in front: screen x right, y down, z toward you. */
const LIGHT = (() => {
  const v = [-0.55, -0.62, 0.56];
  const n = Math.hypot(...v);
  return v.map((c) => c / n);
})();
export const lightOn = (nx, ny, nz) => {
  const n = Math.hypot(nx, ny, nz) || 1;
  return (nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) / n;
};

// ---- Grounds, matching each season's plains so a forest or hill cell meets the open ground beside it.

/** Summer grass and desert sand: the summer sheet's pattern, colored by the season's palette. */
export function grassGround(salt) {
  return Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (_, x) => {
    const v = hash(x, y, salt) % 48;
    return v === 0 ? "h" : v === 1 ? "g" : "G";
  }).join(""));
}
/** Snow cover: a few dimples and glints. */
export function snowGround(salt) {
  return Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (_, x) => {
    const v = hash(x, y, salt) % 40;
    return v === 0 ? "g" : v === 1 ? "h" : "G";
  }).join(""));
}

// ---- A drawing surface with depth, so near things hide far ones whatever order they're drawn in.

/** A 32x64 object layer plus, for each pixel, how near it is (bigger is nearer). */
export function scene() {
  return { obj: layer(), depth: Array.from({ length: 64 }, () => Array(SIZE).fill(-Infinity)) };
}
/** Draws a pixel if nothing nearer is there already. */
export function plot(sc, x, y, ch, z) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= SIZE || y >= 64 || !ch) return;
  if (z < sc.depth[y][x]) return;
  sc.depth[y][x] = z;
  sc.obj[y][x] = ch;
}
export const drawn = (sc, x, y) => x >= 0 && y >= 0 && x < SIZE && y < 64 && sc.obj[y][x] !== ".";

/** Finishes a scene into tile rows: the ground in the cell, shadows to the lower right, then the scene. */
export const finish = (ground, sc, reach = 5) => compose(ground, sc.obj, reach);

// ---- Foliage.

/**
 * A crown of leaves: a dome of overlapping leaf clusters, each lit as a small ball, darker where it
 * tucks under the cluster in front, with a dark outline that lightens on the lit top left.
 * `shape` bends the dome: "round", "column" (tall and narrow), "flat" (wide and low), "cone".
 */
export function crown(sc, { cx, cy, rx, ry, ramp, z, salt = 0, cluster = 3.2, count, shape = "round", outline = true, speckle = 0.08, holes = 0, flecks }) {
  const n = count ?? Math.max(6, Math.round((rx * ry) / (cluster * cluster) * 1.9));
  const clusters = [];
  for (let i = 0; i < n; i++) {
    // Spread over the dome, more toward its edge so the outline is lumpy.
    const a = rand(i, salt, 1) * Math.PI * 2;
    let r = Math.sqrt(rand(salt, i, 2)) * 0.82;
    if (shape === "cone") r *= 0.9;
    let px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (shape === "cone") px *= 0.35 + 0.65 * ((py + 1) / 2);
    const rc = cluster * (0.75 + rand(i, salt, 3) * 0.5);
    clusters.push({ x: cx + px * rx, y: cy + py * ry, r: rc });
  }
  // Back clusters first: those higher up and further right sit behind.
  clusters.sort((p, q) => (p.y + p.x * 0.3) - (q.y + q.x * 0.3));
  const owner = new Map();
  const local = new Map();
  const x0 = Math.floor(cx - rx - cluster * 1.4), x1 = Math.ceil(cx + rx + cluster * 1.4);
  const y0 = Math.floor(cy - ry - cluster * 1.4), y1 = Math.ceil(cy + ry + cluster * 1.4);
  clusters.forEach((c, i) => {
    for (let y = Math.floor(c.y - c.r - 1); y <= c.y + c.r + 1; y++) for (let x = Math.floor(c.x - c.r - 1); x <= c.x + c.r + 1; x++) {
      const dx = (x + 0.5 - c.x) / c.r, dy = (y + 0.5 - c.y) / c.r;
      const wob = 1 + (rand(x, y, salt + i) - 0.5) * 0.35;
      if (dx * dx + dy * dy > wob) continue;
      owner.set(`${x},${y}`, i);
      local.set(`${x},${y}`, [dx, dy]);
    }
  });
  const inside = (x, y) => owner.has(`${x},${y}`);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const key = `${x},${y}`;
    if (!owner.has(key)) continue;
    if (holes && rand(x >> 1, y >> 1, salt + 7) < holes && !isEdge(inside, x, y)) continue;
    const [lx, ly] = local.get(key);
    const lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
    const gx = (x + 0.5 - cx) / rx, gy = (y + 0.5 - cy) / ry;
    const gz = Math.sqrt(Math.max(0.05, 1 - Math.min(1, gx * gx + gy * gy)));
    // Each clump is lit as a small ball, and the whole crown as a big one.
    let v = 0.42 + 0.45 * lightOn(lx, ly, lz) + 0.35 * lightOn(gx, gy, gz);
    // Darker where this clump tucks under a nearer one, so the clumps read apart.
    const me = owner.get(key);
    const below = owner.get(`${x},${y + 1}`), right = owner.get(`${x + 1},${y}`), diag = owner.get(`${x + 1},${y + 1}`);
    if ([below, right, diag].some((o) => o !== undefined && o > me)) v -= 0.3;
    // The underside of the crown is in its own shadow.
    v -= Math.max(0, gy - 0.3) * 0.4;
    if (rand(x, y, salt + 11) < speckle) v += rand(y, x, salt) < 0.5 ? 0.18 : -0.18;
    let ch = shade(ramp.slice(1), v, x, y, 0.3);
    if (outline && isEdge(inside, x, y)) ch = gx + gy < -0.6 ? ramp[1] : ramp[0];
    plot(sc, x, y, ch, z + (y - cy) * 0.01);
  }
  if (flecks) for (let i = 0; i < flecks.count; i++) {
    const fx = Math.round(cx + (rand(i, salt, 41) - 0.5) * rx * 1.6), fy = Math.round(cy + (rand(salt, i, 42) - 0.5) * ry * 1.6);
    if (inside(fx, fy) && !isEdge(inside, fx, fy)) plot(sc, fx, fy, flecks.ch, z + 0.5);
  }
}
const isEdge = (inside, x, y) => !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1);

/** A trunk from (x, base) up to `top`, `w` wide, lit on its left, with a darker line of bark down it. */
export function trunk(sc, { x, base, top, w = 2, ramp, z, lean = 0, flare = true, marks }) {
  for (let y = top; y <= base; y++) {
    const t = (base - y) / Math.max(1, base - top);
    const cx = x + lean * t * t;
    const half = w / 2 + (flare && y > base - 2 ? 0.8 : 0);
    for (let xx = Math.floor(cx - half); xx < cx + half; xx++) {
      const rel = (xx + 0.5 - (cx - half)) / (half * 2);
      let i = rel < 0.34 ? ramp.length - 1 : rel < 0.67 ? ramp.length - 2 : 1;
      if (xx === Math.floor(cx - half) || xx + 1 >= cx + half) i = rel < 0.5 ? Math.max(1, ramp.length - 2) : 0;
      let ch = ramp[i];
      if (marks && marks(xx, y)) ch = marks(xx, y);
      plot(sc, xx, y, ch, z);
    }
  }
}

/** A line of pixels from one point to another, for branches, fronds and stems. */
export function line(sc, x0, y0, x1, y1, ch, z) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.5));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    plot(sc, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, typeof ch === "function" ? ch(t) : ch, z);
  }
}

/** A low bush or tuft at ground level: a few leaf clusters, for undergrowth between trees. */
export function bush(sc, x, base, size, ramp, z, salt) {
  crown(sc, { cx: x, cy: base - size * 0.55, rx: size, ry: size * 0.6, ramp, z, salt, cluster: Math.max(1.4, size * 0.5), count: 4 });
}

/**
 * A conifer of drooping branch tiers, dark and lit from the left, needles in small jagged tips.
 * `snow` lays snow along each tier's upper side, and `buried` most of the way down it, for a tree
 * in the middle of a snowfall. `slim` narrows it, as for spruce or cypress.
 */
export function conifer(sc, { x, base, height, width, ramp, bark, z, salt = 0, tiers = 5, snow, buried = false, trunkShow = 3 }) {
  const load = buried ? { reach: 0.74, side: 0.8, cover: 1.3 } : { reach: 0.42, side: 0.55, cover: 0.75 };
  const top = base - height;
  trunk(sc, { x: x + 0.5, base, top: base - trunkShow - 1, w: 2, ramp: bark, z: z - 0.1, flare: false });
  const half = width / 2;
  for (let t = 0; t < tiers; t++) {
    // Each tier: a wide skirt whose lower edge droops and is jagged with needle tips.
    const ty0 = top + (t * (height - trunkShow)) / (tiers + 0.6);
    const ty1 = top + ((t + 1.6) * (height - trunkShow)) / (tiers + 0.6);
    const w = 1.2 + ((t + 1) / tiers) * (half - 1.2);
    for (let y = Math.floor(ty0); y <= Math.ceil(ty1); y++) {
      const f = (y - ty0) / Math.max(1, ty1 - ty0);
      const hw = Math.max(0.6, w * Math.pow(Math.min(1, f * 1.15), 0.8));
      for (let xx = Math.floor(x - hw); xx <= Math.ceil(x + hw); xx++) {
        const d = (xx + 0.5 - x - 0.5) / Math.max(0.8, hw);
        if (Math.abs(d) > 1.05) continue;
        // Needle tips: the skirt's bottom edge is ragged.
        if (f > 0.82 && rand(xx, y, salt + t) < (f - 0.82) * 4) continue;
        const edge = Math.abs(d) > 0.82 || f > 0.92;
        let v = 0.62 - d * 0.42 - f * 0.25 + (rand(xx, y, salt) - 0.5) * 0.18;
        let ch = edge ? ramp[0] : shade(ramp.slice(1), v, xx, y, 0.5);
        if (snow && f < load.reach && d < load.side && !(edge && d > 0) && rand(xx, y, salt + 9) < load.cover - f) ch = shade(snow, 0.9 - Math.max(0, d) * 0.6 - f, xx, y, 0.4);
        plot(sc, xx, y, ch, z + t * 0.01 + f * 0.001);
      }
    }
  }
  plot(sc, x, top - 1, ramp[0], z);
  if (snow) plot(sc, x, top - 1, snow[snow.length - 2], z);
}

/**
 * A bare tree: a trunk forking into branches and twigs, for winter. `snow` lays snow on top of the
 * boughs, and `buried` on the twigs too.
 */
export function bareTree(sc, { x, base, height, ramp, z, salt = 0, snow, buried = false, spread = 1, upright = 0 }) {
  trunk(sc, { x, base, top: base - height * 0.45, w: 2, ramp, z });
  const branch = (bx, by, angle, len, depth) => {
    const ex = bx + Math.sin(angle) * len, ey = by - Math.cos(angle) * len;
    const ch = depth < 2 ? ramp[1] : ramp[0];
    line(sc, bx, by, ex, ey, ch, z + 0.01 * depth);
    if (snow && (buried || (depth < 3 && Math.abs(angle) > 0.35))) line(sc, bx, by - 1, ex, ey - 1, (t) => (buried || (t > 0.2 && t < 0.9) ? snow[snow.length - 1] : null), z + 0.02);
    if (depth >= 3 || len < 2.2) return;
    const k = 2 + (hash(Math.round(bx * 3), Math.round(by * 3), salt + depth) % 2);
    for (let i = 0; i < k; i++) {
      const spreadA = (0.45 + rand(i, depth, salt) * 0.5) * spread * (i % 2 ? 1 : -1) * (1 - upright);
      branch(ex, ey, angle * 0.6 + spreadA, len * (0.62 + rand(depth, i, salt + 3) * 0.2), depth + 1);
    }
  };
  branch(x, base - height * 0.42, 0, height * 0.3, 0);
  branch(x, base - height * 0.38, -0.7 * spread, height * 0.24, 1);
  branch(x, base - height * 0.34, 0.75 * spread, height * 0.22, 1);
}

/**
 * A palm: a slender ringed trunk curving up to a crown of drooping, feathered fronds, with a few
 * nuts under the crown. `lean` bends the trunk sideways.
 */
export function palm(sc, { x, base, height, lean = 3, ramp, bark, z, salt = 0, fronds = 7, frondLength = 9, nuts }) {
  const at = (t) => [x + lean * t * t, base - height * t];
  for (let i = 0; i <= height * 2; i++) {
    const t = i / (height * 2);
    const [tx, ty] = at(t);
    const ring = Math.round(ty) % 3 === 0;
    plot(sc, tx - 0.5, ty, ring ? bark[0] : bark[bark.length - 1], z);
    plot(sc, tx + 0.5, ty, ring ? bark[0] : bark[1], z);
  }
  const [hx, hy] = at(1);
  for (let f = 0; f < fronds; f++) {
    const a = -Math.PI + (f + 0.5) * (Math.PI * 2) / fronds + (rand(f, salt, 1) - 0.5) * 0.5;
    const len = frondLength * (0.75 + rand(salt, f, 2) * 0.4);
    const back = Math.sin(a) < -0.3; // fronds reaching away sit behind the crown
    const steps = Math.ceil(len * 1.6);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      // Out from the crown, then drooping as it goes.
      const fx = hx + Math.cos(a) * len * t;
      const fy = hy + Math.sin(a) * len * t * 0.45 + len * 0.55 * t * t - 1;
      const lit = Math.cos(a) < 0.2 && !back;
      const rib = lit ? ramp[ramp.length - 1] : ramp[Math.max(1, ramp.length - 3)];
      const zf = z + (back ? -0.3 : 0.3);
      plot(sc, fx, fy, rib, zf);
      // Leaflets hanging off the rib, longer mid-frond.
      const leaf = Math.round(Math.sin(t * Math.PI) * 2.4);
      for (let k = 1; k <= leaf; k++) {
        const ch = k === leaf ? ramp[0] : lit ? ramp[ramp.length - 2] : ramp[1];
        plot(sc, fx + (Math.cos(a) > 0 ? -0.3 : 0.3) * k * 0.6, fy + k, ch, zf - 0.01);
      }
    }
  }
  if (nuts) for (const [dx, dy] of [[-1, 1], [1, 1], [0, 2]]) plot(sc, hx + dx, hy + dy, nuts, z + 0.2);
}

// ---- Hills and mountains: a height map seen from the front and above.

/**
 * Renders ground heights as a hill or mountain rising out of the cell. `height(x, y)` gives the
 * height in pixels at each point of the cell (x across, y from back to front). `color(info)` picks
 * the color of each pixel from what's there: { x, y, h, v (light, 0 to 1), slope, face (true on a
 * near-vertical face seen from the front), sx, sy (where it lands on screen) }; return null to show
 * whatever's behind. Steep drops facing you show as cliffs. Ridges in front of higher ground behind
 * get a dark edge, so the peaks read apart.
 */
export function heights(sc, { height, color, z = 0, edge = true, edgeRamp, minHeight = 0.6 }) {
  const H = (x, y) => Math.max(0, height(x, y));
  const STEP = 0.25;
  for (let sx = 0; sx < SIZE; sx++) {
    const gx = sx + 0.5;
    const tops = [];
    for (let gy = 0; gy < SIZE; gy += STEP) tops.push([gy, H(gx, gy)]);
    for (let sy = 0; sy < 64; sy++) {
      // The nearest point of ground whose rise reaches up to this pixel is what shows here.
      let hit = null;
      for (let i = tops.length - 1; i >= 0; i--) {
        const [gy, h] = tops[i];
        if (h < minHeight) continue;
        const groundY = CELL + gy, topY = groundY - h;
        if (sy + 0.5 >= topY && sy <= groundY) {
          hit = { gy, h, topY };
          break;
        }
      }
      if (!hit) continue;
      const { gy, h, topY } = hit;
      const dx = H(gx + 0.5, gy) - H(gx - 0.5, gy);
      const dy = H(gx, gy + 0.5) - H(gx, gy - 0.5);
      // Ground x right, y toward you, up out of the ground: the light is high, from the left and a
      // little in front, so slopes facing left are brightest and those facing right in shade.
      const n = Math.hypot(dx, dy, 1);
      const v = 0.74 + 0.8 * ((-dx * -0.62 + -dy * 0.15 + 0.77) / n - 0.74);
      const slope = Math.hypot(dx, dy);
      const below = sy + 0.5 - topY;
      const face = below > 2;
      const ch = color({ x: gx, y: gy, h, v, slope, face, sx, sy, depth: below });
      if (ch) plot(sc, sx, sy, ch, z + gy * 0.01);
    }
  }
  if (!edge) return;
  // Outlines: the skyline, and the crest of any ridge standing in front of ground further back.
  const out = [];
  for (let y = 0; y < 64; y++) for (let x = 0; x < SIZE; x++) {
    if (!drawn(sc, x, y)) continue;
    const above = drawn(sc, x, y - 1);
    const sideOpen = !drawn(sc, x - 1, y) || !drawn(sc, x + 1, y);
    const nearer = above && sc.depth[y][x] - sc.depth[y - 1][x] > 0.035;
    if (!above || sideOpen) out.push([x, y, !above && x < 16 ? 1 : 0]);
    else if (nearer) out.push([x, y, 1]);
  }
  for (const [x, y, light] of out) sc.obj[y][x] = edgeRamp[light];
}

/**
 * A bump: 1 at the middle, falling to 0 at the edge of an ellipse. `sharp` 0 is a rounded dome, below
 * 1 a smooth knoll, 1 a cone, and above 1 a peak with slopes that steepen toward the top.
 */
export function bump(x, y, cx, cy, rx, ry, sharp = 1) {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  if (d >= 1) return 0;
  if (sharp === 0) return smooth(1 - d * d);
  const t = 1 - d;
  return sharp >= 1 ? Math.pow(t, sharp) : smooth(t);
}
/** Fades to 0 at the cell's edges, so a hill never runs into the next cell. */
export function inCell(x, y, margin = 3) {
  const e = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
  return e <= 0 ? 0 : e >= margin ? 1 : smooth(e / margin);
}

/**
 * A mountain: peaks whose slopes are carved into spurs and gullies running down from each summit,
 * plus some rough ground. `peaks` are [x, y, x radius, y radius, height]; `spurs` is how many spurs
 * run down each peak; `crater` ([x, y, radius]) hollows out a summit; `paint(info)` colors each
 * pixel. Returns the height function.
 */
export function mountain(sc, { peaks, salt, spurs = 7, gully = 0.45, rough = 0.15, sharp = 1.2, paint, edgeRamp, crater }) {
  const height = (x, y) => {
    let m = 0;
    peaks.forEach(([cx, cy, rx, ry, h], i) => {
      const b = bump(x, y, cx, cy, rx, ry, sharp);
      if (b <= 0) return;
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      const angle = Math.atan2(x - cx, y - cy) + (noise(x / 5, y / 5, salt + i) - 0.5) * 0.9;
      const spur = Math.pow(1 - Math.abs(Math.sin((angle * spurs) / 2 + i * 1.7 + salt)), 0.7);
      m = Math.max(m, h * b * (1 - gully * Math.min(1, d * 1.6) * (1 - spur)));
    });
    // A crater [x, y, radius] scoops out the summit.
    if (crater) m -= Math.max(0, 1 - Math.hypot(x - crater[0], (y - crater[1]) * 1.2) / crater[2]) * crater[2] * 1.6;
    return inCell(x, y, 2) * m * (1 - rough + rough * 2 * fbm(x / 3, y / 3, salt + 5));
  };
  heights(sc, { height, edgeRamp, color: paint });
  return height;
}

/**
 * A narrow tree shaped like a flame, widest a third of the way up: a cypress or a Lombardy poplar.
 * Leaves in small tufts, lit from the left.
 */
export function spindle(sc, { x, base, height, width, ramp, bark, z, salt, trunkShow = 2 }) {
  trunk(sc, { x, base, top: base - trunkShow - 1, w: 2, ramp: bark, z });
  const top = base - height;
  const bottom = base - trunkShow;
  for (let y = Math.floor(top); y <= bottom; y++) {
    const t = (y - top) / (bottom - top); // 0 at the tip, 1 at the bottom
    const half = (width / 2) * Math.pow(Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62), 0.9) * (1 - Math.max(0, t - 0.85) * 2.5);
    for (let xx = Math.floor(x - half); xx <= Math.ceil(x + half); xx++) {
      const d = (xx + 0.5 - x - 0.5) / Math.max(0.6, half);
      if (Math.abs(d) > 1 + (rand(xx, y, salt) - 0.5) * 0.4) continue;
      const tuft = noise(xx / 1.6, y / 1.6, salt) - 0.5;
      const edge = Math.abs(d) > 0.8;
      const v = 0.62 - d * 0.45 + tuft * 0.5 - t * 0.15;
      plot(sc, xx, y, edge ? (d < 0 && t < 0.6 ? ramp[1] : ramp[0]) : shade(ramp.slice(1), v, xx, y, 0.3), z + 0.2);
    }
  }
}

/**
 * A pine with its needles in flat pads at the ends of crooked boughs: Scots, Crimean or Ryukyu pine.
 * The trunk runs from (x, base) up to the top, `lean` pixels sideways; `pads` are [dx, dy from the
 * top, x radius, y radius], each drawn as a flat crown with a bough out to it.
 */
export function padPine(sc, { x, base, height, lean = 0, pads, ramp, bark, z, salt = 0, w = 2 }) {
  const topX = x + lean, topY = base - height;
  // The trunk: a gentle curve, thicker at the bottom.
  const steps = height * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x + lean * (t * t * 0.6 + t * 0.4) + Math.sin(t * 5 + salt) * 0.6;
    const cy = base - height * t;
    const half = w / 2 + (1 - t) * 0.6;
    for (let xx = Math.floor(cx - half); xx < cx + half; xx++) {
      const rel = (xx + 0.5 - (cx - half)) / (half * 2);
      plot(sc, xx, cy, rel < 0.4 ? bark[bark.length - 1] : rel < 0.75 ? bark[bark.length - 2] : bark[1], z);
    }
  }
  pads.forEach(([dx, dy, rx, ry], i) => {
    const px = topX + dx, py = topY + dy;
    // The bough out to the pad.
    const fromT = Math.min(1, Math.max(0, 1 - dy / height));
    const fx = x + lean * (fromT * fromT * 0.6 + fromT * 0.4), fy = base - height * fromT;
    line(sc, fx, fy, px, py + ry * 0.5, bark[1], z + 0.05);
    crown(sc, { cx: px, cy: py, rx, ry, ramp, z: z + 0.1 + i * 0.01 + dy * -0.001, salt: salt + i * 13, cluster: Math.max(1.6, ry * 0.9), shape: "flat" });
  });
}

/** A birch: a slim white trunk ringed with black marks, under a light, airy crown. */
export function birch(sc, { x, base, height, ramp, bark, z, salt = 0, leaves = true }) {
  trunk(sc, {
    x, base, top: base - height * 0.92, w: 2, ramp: bark, z, flare: false,
    marks: (xx, y) => (hash(xx, y, salt) % 5 === 0 || (y + salt) % 6 === 0 && xx % 2 === 0 ? bark[0] : null),
  });
  if (leaves) crown(sc, { cx: x + 0.5, cy: base - height * 0.68, rx: height * 0.24, ry: height * 0.36, ramp, z: z + 0.2, salt, cluster: 1.9, holes: 0.16, speckle: 0.15 });
}

/**
 * A windmill on a hilltop, as on Mont Cassel: a pale tower with a dark cap and four lattice sails in
 * an X. `ramps` holds wall, cap and sail colors, darkest first.
 */
export function windmill(sc, { x, base, wall, cap, sail, z }) {
  for (let y = base - 9; y <= base; y++) {
    const half = 2 + (y - (base - 9)) * 0.12;
    for (let xx = Math.floor(x - half); xx <= Math.ceil(x + half); xx++) {
      const rel = (xx - (x - half)) / (half * 2);
      plot(sc, xx, y, xx === Math.floor(x - half) || xx === Math.ceil(x + half) ? wall[0] : rel < 0.5 ? wall[3] : rel < 0.8 ? wall[2] : wall[1], z);
    }
  }
  plot(sc, x, base - 2, wall[0], z + 0.01);
  plot(sc, x, base - 1, wall[0], z + 0.01);
  for (let y = base - 12; y <= base - 10; y++) for (let xx = x - 3 + (base - 10 - y); xx <= x + 3 - (base - 10 - y); xx++) plot(sc, xx, y, xx < x ? cap[1] : cap[0], z);
  const hubX = x, hubY = base - 10;
  for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    for (let i = 1; i <= 8; i++) {
      plot(sc, hubX + dx * i, hubY + dy * i, sail[0], z + 0.1);
      if (i > 2) plot(sc, hubX + dx * i + dx, hubY + dy * i, i % 2 ? sail[1] : sail[0], z + 0.1);
    }
  }
  plot(sc, hubX, hubY, cap[0], z + 0.2);
}

/** A flat-topped hill with steep sides: 1 on top, falling to 0 at the edge. `edge` is how much of it is slope. */
export function mesa(x, y, cx, cy, rx, ry, edge = 0.3) {
  const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
  if (d >= 1) return 0;
  return Math.min(1, (1 - d) / edge);
}
