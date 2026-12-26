// The winter terrain on a day it's snowing (docs/08-art-pipeline.md §21): the same layout as
// terrain32-winter.mjs, snowed in. Fresh drifts lie across open ground, roads are buried but for the
// wheel ruts, rivers freeze over along the banks, and snow piles on trees, hills, walls and bridges.
import { withShade } from "./depth.mjs";
import { ACROSS, FRAMES, layout as winterLayout, palette as winter, TILE_HEIGHT, TILE_WIDTH } from "./terrain32-winter.mjs";

export { ACROSS, FRAMES, TILE_HEIGHT, TILE_WIDTH };
const SIZE = 32;
const SNOW_SHADOW = [0x2c, 0x3c, 0x64];

export const palette = withShade(
  {
    ...Object.fromEntries(Object.entries(winter).filter(([ch]) => !"1234567890!#@".includes(ch))),
    G: "#edf1f6", g: "#d3dce7", h: "#ffffff", // fresh snow: crests and the blue hollows behind them
    q: "#f6f9fd", w: "#d8e2ee", u: "#a4b4ca", Q: "#5c6c86", // hills and banks under deep snow
    S: "#365c7e", s: "#2b4b69", l: "#6d8ea8", // water under a grey sky
    a: "#e4ebf3", A: "#cbd6e4", i: "#ffffff",
    "=": "#d2d8e0", "-": "#bdc3cc", "~": "#8d8379", "*": "#a3b3ca", // buried road: packed snow, slush, ruts, the bank's shadow
    "^": "#d5e6f0", $: "#9fbfd6", // river ice and its broken edge
  },
  SNOW_SHADOW,
  0.3,
);

const hash = (x, y, salt = 0) => {
  let v = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  v = Math.imul(v ^ (v >>> 13), 1274126177) >>> 0;
  return (v ^ (v >>> 16)) >>> 0;
};
const inTile = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;

/**
 * Fresh snow blown into drifts: a few low, uneven mounds, bright where they face the light and
 * dithered into a soft hollow on the lee side, so they read as snow and never as waves. 32 rows.
 */
export function driftGround(salt) {
  const g = Array.from({ length: SIZE }, (_, y) => Array.from({ length: SIZE }, (_, x) => {
    const v = hash(x, y, salt) % 60;
    return v === 0 ? "h" : v === 1 ? "g" : "G";
  }));
  for (let i = 0; i < 2 + (salt % 2); i++) {
    const rx = 5 + (hash(i, salt, 41) % 5), ry = 3 + (hash(i, salt, 44) % 2);
    // Whole inside the tile, so no drift is cut off at its edge.
    const cx = rx + 1 + (hash(salt, i, 42) % (SIZE - 2 * rx - 2)), cy = ry + 1 + ((hash(i, salt, 43) + i * 11) % (SIZE - 2 * ry - 2));
    for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      const r = nx * nx + ny * ny + (hash(x, y, salt + i) % 10) / 40;
      if (r > 1) continue;
      const light = -(nx * 0.6 + ny * 0.8);
      if (light > 0.25) g[y][x] = "h";
      else if (light < -0.35 && (light < -0.7 || (x + y) % 2 === 0)) g[y][x] = "g";
    }
  }
  return g.map((r) => r.join(""));
}

const OPEN = new Set("Gghai.1234567890!#@");
const OUTLINE = new Set("KOQx");

/**
 * Lays snow on a finished tile: fresh drifts on its open ground, and a cap of snow along the top of
 * everything standing on it, under the outline so shapes still read. Rows above `from` are left
 * alone, for flags.
 */
export function snowOver(rows, salt, { from = 0, depth = 2 } = {}) {
  const ground = driftGround(salt);
  const out = rows.map((r) => [...r]);
  const at = (x, y) => rows[y]?.[x] ?? ".";
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < SIZE; x++) {
    const ch = at(x, y);
    if (y >= SIZE && "Ggh".includes(ch)) out[y][x] = ground[y - SIZE][x];
    if (y < from || OPEN.has(ch) || !OPEN.has(at(x, y - 1))) continue;
    const start = OUTLINE.has(ch) ? y + 1 : y;
    const deep = depth + (hash(x >> 1, y, salt) % 2);
    for (let k = 0; k < deep && !OPEN.has(at(x, start + k)) && !OUTLINE.has(at(x, start + k)); k++) {
      out[start + k][x] = k === 0 ? "h" : k === deep - 1 ? "g" : "G";
    }
  }
  return out.map((r) => r.join(""));
}

// Directions in mask order: N=1, E=2, S=4, W=8, as in terrain32.mjs.
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
/** A road or river's bed: the same shape as the other sheets', so pieces join the same way. */
function channel(mask, lo, hi) {
  return (x, y) => (x >= lo && x <= hi && y >= lo && y <= hi)
    || (mask & 1 && x >= lo && x <= hi && y <= hi) || (mask & 2 && y >= lo && y <= hi && x >= lo)
    || (mask & 4 && x >= lo && x <= hi && y >= lo) || (mask & 8 && y >= lo && y <= hi && x <= hi);
}
/** How many pixels in from the bed's edge, up to `most`. Off the tile counts as more bed. */
function inset(on, x, y, most) {
  for (let d = 1; d <= most; d++) {
    for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      if (inTile(x + dx, y + dy) && !on(x + dx, y + dy)) return d;
    }
  }
  return most + 1;
}

/** A road snowed in: banks thrown up along both sides, packed snow between them, and two dark ruts. */
function road(mask) {
  const g = driftGround(40 + mask).map((r) => [...r]);
  const on = channel(mask, 6, 25);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (!on(x, y)) {
      // The bank: lit on the sides facing the light, shaded where it falls away.
      if ((inTile(x, y + 1) && on(x, y + 1)) || (inTile(x + 1, y) && on(x + 1, y))) g[y][x] = "h";
      else if ((inTile(x, y - 1) && on(x, y - 1)) || (inTile(x - 1, y) && on(x - 1, y))) g[y][x] = "*";
      continue;
    }
    const d = inset(on, x, y, 4);
    // Drifts reach in from the banks, so the edge is never a straight line.
    const spill = 1 + Math.round(1.3 + 1.3 * Math.sin(((x + y) * 2 * Math.PI) / 16));
    if (d <= spill) g[y][x] = d === spill ? "*" : "G";
    else g[y][x] = hash(x, y, 60 + mask) % 9 === 0 ? "h" : "=";
  }
  // Ruts run along each arm, half filled in again.
  const rut = (x, y) => {
    if (!on(x, y)) return;
    const v = hash(x >> 1, y >> 1, 62 + mask) % 8;
    g[y][x] = v < 5 ? "~" : v < 7 ? "-" : "=";
  };
  const [n0, n1] = [mask & 1 ? 0 : 11, mask & 4 ? SIZE - 1 : 20];
  const [w0, w1] = [mask & 8 ? 0 : 11, mask & 2 ? SIZE - 1 : 20];
  if (mask & 5) for (let i = n0; i <= n1; i++) for (const c of [11, 12, 19, 20]) rut(c, i);
  if (mask & 10) for (let i = w0; i <= w1; i++) for (const c of [11, 12, 19, 20]) rut(i, c);
  return g.map((r) => r.join(""));
}

/** A river freezing over: shelves of ice out from both banks and a few floes, dark water between. */
function river(rows, mask, frame) {
  const g = driftGround(80 + mask).map((r) => [...r]);
  const on = channel(mask, 8, 23);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (!on(x, y)) {
      if (DIRS.some(([dx, dy]) => inTile(x + dx, y + dy) && on(x + dx, y + dy))) g[y][x] = "u";
      continue;
    }
    const d = inset(on, x, y, 6);
    const shelf = 3 + Math.round(1.2 * Math.sin(((x + y) * 2 * Math.PI) / 16) + 0.8 * Math.sin(((x - y) * 2 * Math.PI) / 32));
    if (d <= shelf) g[y][x] = d === shelf ? "$" : hash(x, y, 84) % 7 === 0 ? "h" : "^";
    else g[y][x] = rows[y + SIZE][x] === "s" ? "S" : rows[y + SIZE][x];
  }
  // One floe, drifting a pixel between frames.
  const fx = 14 + (mask % 3), fy = 14 + (mask % 2) + frame;
  ["^^h.", "^^^^", ".$$$"].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") g[fy + y][fx + x] = ch; }));
  return g.map((r) => r.join(""));
}

const flat = (rows) => [...Array(SIZE).fill(".".repeat(SIZE)), ...rows];
/** Swaps characters by a rule, pixel by pixel; the rule returns nothing to leave one alone. */
const swap = (rows, rule) => rows.map((row, y) => [...row].map((ch, x) => rule(ch, x, y) ?? ch).join(""));

function snowedIn(name, rows, frame, i) {
  const salt = 200 + i;
  const mask = Number(name.split("-")[1]);
  if (name === "plains") return flat(driftGround(salt));
  if (name.startsWith("road-")) return flat(road(mask));
  if (name.startsWith("river-")) return flat(river(rows, mask, frame));
  if (name.startsWith("railway-")) {
    // The bed and most sleepers are buried; the rails, kept swept by the trains, still show.
    return snowOver(swap(rows, (ch, x, y) => (ch === "r" ? "g" : "Rpx".includes(ch) ? "=" : ch === "B" && hash(x >> 1, y, salt) % 5 < 3 ? "=" : undefined)), salt, { from: 64 });
  }
  if (/bridge/i.test(name)) {
    // Snow on the deck between the rails, worn through to the planks along the two ruts.
    const across = name.endsWith("horizontal");
    return swap(rows, (ch, x, y) => {
      const b = across ? y - SIZE : x;
      if (!"bBRpr".includes(ch) || b < 7 || b > 24) return undefined;
      const worn = (b >= 10 && b <= 13) || (b >= 18 && b <= 21);
      return hash(x >> 1, y >> 1, salt) % 8 < (worn ? 6 : 1) ? undefined : hash(x, y, salt) % 6 ? "=" : "h";
    });
  }
  if (name === "forest") return snowOver(swap(rows, (ch, x, y) => ("VT".includes(ch) && hash(x, y >> 1, salt) % 5 < 2 ? "v" : undefined)), salt);
  if (name === "bocage") return snowOver(swap(rows, (ch, x, y) => ("yET".includes(ch) && hash(x >> 1, y, salt) % 5 < 3 ? "h" : undefined)), salt);
  if (name === "saltMarsh") return swap(rows, (ch) => ({ N: "G", o: "g", d: "^" })[ch]);
  if (["hills", "ridge", "bunker", "rubble", "obstacle", "minefield"].includes(name)) return snowOver(rows, salt);
  return rows; // sea, shore, reef and beaches: only the colors change
}

export const layout = winterLayout.map(([name, frames], i) => [name, frames.map((rows, frame) => snowedIn(name, rows, frame, i))]);

/** A building of buildings32.mjs under snow: capped roofs and walls, flags and owner colors still showing. */
export function snowedBuilding(name, rows, salt) {
  if (name.startsWith("port")) return snowOver(rows, salt, { from: 28 });
  // The runway is swept, but it's drifting over again.
  const ground = name === "airfield" ? swap(rows, (ch, x, y) => (y >= 52 && y <= 61 && "kKf".includes(ch) && hash(x >> 2, y >> 1, salt) % 5 < 2 ? "=" : undefined)) : rows;
  return snowOver(ground, salt, { from: { hq: 26, bunker: 44 }[name] ?? 0 });
}

for (const [name, frames] of layout) for (const rows of frames) {
  if (rows.length !== TILE_HEIGHT || rows.some((r) => r.length !== TILE_WIDTH)) throw new Error(`snowfall ${name}: not 32x64`);
  for (const ch of rows.join("")) if (ch !== "." && !palette[ch]) throw new Error(`snowfall ${name}: no color for "${ch}"`);
}
