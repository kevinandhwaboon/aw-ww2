// Generates src/scenarios/sedan.json: the German breakthrough on the Meuse and the race to the
// Channel, 14 May 1940. Scenario design: docs/26-scenarios-sedan.md.
//
// The coast comes from the Natural Earth 1:50m land outline (the `world-atlas` dev dependency, public
// domain); towns, rivers, woods and roads are real longitude/latitude points projected onto the grid,
// at about 6 km a square. From the Channel in the west to the Ardennes in the east, from Brussels in
// the north to the Aisne in the south.
//
// Run: node tools/maps/sedan.mjs            (writes the scenario and prints an ASCII preview)
//      node tools/maps/overview.mjs sedan   (redraws the overview picture in docs/maps)

import { readFileSync, writeFileSync } from "node:fs";

// ---------------------------------------------------------------- projection

const WEST = 1.0;
const NORTH = 51.06;
const LON_STEP = 0.084; // about 6 km at 50° N
const LAT_STEP = 0.054; // about 6 km
const W = 52;
const H = 34;
const EAST = WEST + W * LON_STEP;
const SOUTH = NORTH - H * LAT_STEP;

const toGrid = ([lon, lat]) => ({
  x: Math.min(W - 1, Math.max(0, Math.floor((lon - WEST) / LON_STEP))),
  y: Math.min(H - 1, Math.max(0, Math.floor((NORTH - lat) / LAT_STEP))),
});
const pointAt = (fx, fy) => [WEST + fx * LON_STEP, NORTH - fy * LAT_STEP];

// ---------------------------------------------------------------- grid helpers

const grid = Array.from({ length: H }, () => Array(W).fill("S"));
const at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? grid[y][x] : undefined);
const set = (x, y, ch) => {
  if (at(x, y) !== undefined) grid[y][x] = ch;
};
const N4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const key = (x, y) => `${x},${y}`;

/** Deterministic noise in [0, 1) for a tile and a salt, so the map is the same on every run. */
const noise = (x, y, salt) => {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const clumpy = (x, y, salt) => 0.55 * noise(x >> 1, y >> 1, salt + 100) + 0.45 * noise(x, y, salt);

/** 4-connected grid line, so units moving square by square can follow it. */
function line(a, b) {
  const nx = Math.abs(b.x - a.x);
  const ny = Math.abs(b.y - a.y);
  const sx = Math.sign(b.x - a.x);
  const sy = Math.sign(b.y - a.y);
  const out = [{ x: a.x, y: a.y }];
  let { x, y } = a;
  for (let ix = 0, iy = 0; ix < nx || iy < ny; ) {
    if (iy >= ny || (ix < nx && (0.5 + ix) / nx < (0.5 + iy) / ny)) {
      x += sx;
      ix++;
    } else {
      y += sy;
      iy++;
    }
    out.push({ x, y });
  }
  return out;
}
const polyline = (points) => points.map(toGrid).flatMap((p, i, all) => (i === 0 ? [p] : line(all[i - 1], p).slice(1)));

function inside(poly, [px, py]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// ---------------------------------------------------------------- land and sea

const topo = JSON.parse(readFileSync(new URL("../../node_modules/world-atlas/land-50m.json", import.meta.url), "utf8"));
const { scale, translate } = topo.transform;
const arcs = topo.arcs.map((arc) => {
  let x = 0;
  let y = 0;
  return arc.map(([dx, dy]) => {
    x += dx;
    y += dy;
    return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
  });
});
const arcPoints = (i) => (i >= 0 ? arcs[i] : arcs[~i].slice().reverse());
const ringOf = (indices) => indices.flatMap((i, n) => (n === 0 ? arcPoints(i) : arcPoints(i).slice(1)));
const rings = [];
const collect = (g) => {
  if (g.type === "GeometryCollection") g.geometries.forEach(collect);
  else if (g.type === "Polygon") g.arcs.forEach((r) => rings.push(ringOf(r)));
  else if (g.type === "MultiPolygon") g.arcs.forEach((p) => p.forEach((r) => rings.push(ringOf(r))));
};
collect(topo.objects.land);
const nearby = rings.filter((r) => r.some(([lon, lat]) => lon > WEST - 1 && lon < EAST + 1 && lat > SOUTH - 1 && lat < NORTH + 1));
const isLand = (p) => nearby.filter((r) => inside(r, p)).length % 2 === 1;
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const samples = [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
    // Kent's corner of the map is left as sea: England isn't part of this battle.
    const [lon, lat] = pointAt(x + 0.5, y + 0.5);
    if (lat > 50.88 && lon < 1.5) continue;
    if (samples.filter(([dx, dy]) => isLand(pointAt(x + dx, y + dy))).length >= 3) set(x, y, ".");
  }
}

// ---------------------------------------------------------------- rivers

const RIVERS = {
  // The Meuse from Verdun's side past Sedan, Charleville, Monthermé, Givet, Dinant and Namur, then east to Huy.
  meuse: [[5.1, 49.2], [5.08, 49.5], [4.99, 49.64], [4.87, 49.71], [4.76, 49.76], [4.76, 49.9], [4.78, 50.1], [4.88, 50.2], [4.88, 50.46], [5.05, 50.48], [5.3, 50.53]],
  sambre: [[4.83, 50.45], [4.62, 50.43], [4.42, 50.39], [4.2, 50.33], [3.97, 50.25], [3.78, 50.17], [3.69, 50.1]],
  aisne: [[4.75, 49.25], [4.68, 49.4], [4.37, 49.49], [3.95, 49.42], [3.6, 49.4], [3.32, 49.4], [3.05, 49.4]],
  oise: [[3.75, 49.93], [3.63, 49.88], [3.4, 49.72], [3.2, 49.58], [2.98, 49.45], [2.75, 49.36], [2.5, 49.25]],
  somme: [[3.25, 49.82], [3.0, 49.8], [2.92, 49.92], [2.65, 49.93], [2.3, 49.92], [2.05, 50.02], [1.83, 50.09], [1.62, 50.2]],
  escaut: [[3.24, 50.2], [3.42, 50.32], [3.55, 50.42], [3.4, 50.55], [3.4, 50.72], [3.62, 50.88], [3.72, 51.05]],
  dyle: [[4.58, 50.62], [4.6, 50.75], [4.68, 50.86], [4.6, 51.05]],
  aa: [[2.25, 50.72], [2.2, 50.85], [2.12, 50.98]],
};
const riverOf = new Map();
for (const [name, points] of Object.entries(RIVERS)) {
  for (const p of polyline(points)) {
    if (at(p.x, p.y) !== ".") continue;
    set(p.x, p.y, "~");
    riverOf.set(key(p.x, p.y), name);
  }
}

// ---------------------------------------------------------------- places

const FRANCE = 0;
const UK = 1;
const GERMANY = 2;
// [name, lon, lat, kind, owner]  kind: Q hq, f factory, A airfield, P port, C city.
const PLACES = [
  // Germany, coming out of the Ardennes and across Belgium.
  ["Marche", 5.33, 50.2, "Q", GERMANY],
  ["Neufchateau", 5.3, 49.86, "f", GERMANY],
  ["Tongeren", 5.33, 50.75, "f", GERMANY],
  ["Saint-Hubert", 5.32, 50.02, "A", GERMANY],
  ["Bouillon", 5.08, 49.8, "C", GERMANY],
  ["Ciney", 5.1, 50.3, "C", GERMANY],
  ["Hannut", 5.08, 50.66, "C", GERMANY],
  // The Meuse.
  ["Sedan", 4.92, 49.68, "C", GERMANY],
  ["Charleville", 4.71, 49.73, "f", FRANCE],
  ["Montherme", 4.7, 49.9, "C", FRANCE],
  ["Givet", 4.73, 50.12, "C", FRANCE],
  ["Dinant", 4.82, 50.27, "C", FRANCE],
  ["Namur", 4.83, 50.5, "C", FRANCE],
  // Belgium: the French First Army and the BEF on the Dyle line.
  ["Louvain", 4.62, 50.88, "C", UK],
  ["Brussels", 4.35, 50.85, "C", UK],
  ["Gembloux", 4.68, 50.6, "C", FRANCE],
  ["Charleroi", 4.42, 50.45, "C", FRANCE],
  ["Mons", 3.95, 50.46, "C", FRANCE],
  ["Tournai", 3.33, 50.6, "C", UK],
  ["Lille", 3.03, 50.64, "C", UK],
  ["Ghent", 3.8, 51.02, "C", UK],
  ["Ypres", 2.88, 50.85, "C", UK],
  // Between the Meuse and the sea: the country the panzers crossed.
  ["Philippeville", 4.5, 50.2, "C", FRANCE],
  ["Rethel", 4.37, 49.54, "C", FRANCE],
  ["Montcornet", 4.02, 49.69, "C", FRANCE],
  ["Hirson", 4.08, 49.93, "C", FRANCE],
  ["Maubeuge", 3.97, 50.3, "f", FRANCE],
  ["Le Cateau", 3.5, 50.1, "C", FRANCE],
  ["Saint-Quentin", 3.29, 49.88, "C", FRANCE],
  ["Laon", 3.62, 49.57, "C", FRANCE],
  ["Peronne", 2.95, 49.99, "C", FRANCE],
  ["Cambrai", 3.2, 50.18, "C", FRANCE],
  ["Valenciennes", 3.6, 50.36, "C", FRANCE],
  ["Arras", 2.77, 50.29, "C", UK],
  ["Doullens", 2.34, 50.16, "C", FRANCE],
  ["Amiens", 2.3, 49.86, "C", FRANCE],
  // The Channel.
  ["Abbeville", 1.86, 50.14, "C", FRANCE],
  ["Montreuil", 1.76, 50.46, "C", FRANCE],
  ["Boulogne", 1.64, 50.73, "C", FRANCE],
  ["Calais", 1.86, 50.94, "P", FRANCE],
  ["Dunkirk", 2.37, 51.02, "P", FRANCE],
  ["Saint-Omer", 2.3, 50.74, "C", UK],
  // The south, where the supplies come from.
  ["Compiegne", 2.78, 49.4, "Q", FRANCE],
  ["Reims", 4.03, 49.26, "f", FRANCE],
  ["Creil", 2.45, 49.3, "f", FRANCE],
  ["Soissons", 3.32, 49.36, "C", FRANCE],
  ["Vouziers", 4.66, 49.42, "C", FRANCE],
  ["Montdidier", 2.57, 49.65, "C", FRANCE],
  ["Dieppe", 1.08, 49.9, "f", UK],
  // Airfields.
  ["Poix", 1.98, 49.78, "A", UK],
  ["Vitry", 2.95, 50.42, "A", UK],
  ["Champagne", 3.75, 49.33, "A", FRANCE],
];

const placed = new Map();
const taken = new Set();
const owners = [];
const ORDER = "PQfAC";
for (const [name, lon, lat, kind, owner] of [...PLACES].sort((a, b) => ORDER.indexOf(a[3]) - ORDER.indexOf(b[3]))) {
  const want = toGrid([lon, lat]);
  const fits = (x, y) => {
    if (at(x, y) !== "." || N4.some(([dx, dy]) => taken.has(key(x + dx, y + dy)))) return false;
    return kind !== "P" || N4.some(([dx, dy]) => at(x + dx, y + dy) === "S");
  };
  let spot;
  for (let r = 0; r < 4 && !spot; r++) {
    for (let dy = -r; dy <= r && !spot; dy++) {
      for (let dx = -r; dx <= r && !spot; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) === r && fits(want.x + dx, want.y + dy)) spot = { x: want.x + dx, y: want.y + dy };
      }
    }
  }
  if (!spot) throw new Error(`No room for ${name} near (${want.x}, ${want.y})`);
  placed.set(name, spot);
  taken.add(key(spot.x, spot.y));
  set(spot.x, spot.y, kind);
  owners.push({ pos: spot, owner });
}

// ---------------------------------------------------------------- woods and hills

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    if (at(x, y) !== ".") continue;
    const [lon, lat] = pointAt(x + 0.5, y + 0.5);
    const r = clumpy(x, y, 7);
    // The Ardennes, thick on both sides of the Meuse gorge north of Charleville, thinning toward Namur.
    const ardennes = (lon > 4.95 && lat > 49.72 && lat < 50.28) || (lon > 4.45 && lon < 4.95 && lat > 49.78 && lat < 50.1);
    const condroz = lon > 4.9 && lat >= 50.28 && lat < 50.5;
    const argonne = lon > 4.85 && lat < 49.55;
    const thierache = lon > 3.8 && lon <= 4.45 && lat > 49.85 && lat < 50.15;
    const chance = ardennes ? 0.78 : condroz ? 0.35 : argonne ? 0.5 : thierache ? 0.28 : 0.1;
    if (r < chance) set(x, y, "F");
  }
}
// High ground: La Marfée and Stonne above Sedan, the Chemin des Dames north of the Aisne, Vimy Ridge,
// Mont Cassel, and the Boulonnais.
for (const p of [[4.9, 49.58], [4.98, 49.56], [3.55, 49.46], [3.7, 49.47], [2.78, 50.38], [2.49, 50.8], [1.78, 50.68], [1.8, 50.78]]) {
  const { x, y } = toGrid(p);
  if (".F".includes(at(x, y))) set(x, y, "H");
}
// The Channel beaches, and the dunes north of the Somme.
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (".F".includes(at(x, y)) && N4.some(([dx, dy]) => at(x + dx, y + dy) === "S")) set(x, y, "_");

// ---------------------------------------------------------------- roads

const ROAD_COST = { ".": 1, "=": 0.35, "#": 0.35, _: 1.5, F: 1.6, H: 4, "~": 2.5 };
function roadPath(a, b) {
  const k = (x, y) => y * W + x;
  const dist = new Map([[k(a.x, a.y), 0]]);
  const from = new Map();
  const open = [[0, a.x, a.y]];
  while (open.length > 0) {
    open.sort((p, q) => p[0] - q[0]);
    const [d, x, y] = open.shift();
    if (x === b.x && y === b.y) break;
    if (d > (dist.get(k(x, y)) ?? Infinity)) continue;
    for (const [dx, dy] of N4) {
      const nx = x + dx;
      const ny = y + dy;
      const isEnd = nx === b.x && ny === b.y;
      const step = isEnd ? 1 : taken.has(key(nx, ny)) ? 3 : ROAD_COST[at(nx, ny)];
      if (step === undefined) continue;
      if (at(nx, ny) === "~" && at(x, y) === "~") continue;
      const nd = d + step;
      if (nd < (dist.get(k(nx, ny)) ?? Infinity)) {
        dist.set(k(nx, ny), nd);
        from.set(k(nx, ny), [x, y]);
        open.push([nd, nx, ny]);
      }
    }
  }
  const path = [];
  for (let p = [b.x, b.y]; p; p = from.get(k(p[0], p[1]))) path.unshift({ x: p[0], y: p[1] });
  if (path[0]?.x !== a.x || path[0]?.y !== a.y) throw new Error(`No road from (${a.x}, ${a.y}) to (${b.x}, ${b.y})`);
  return path;
}
const ROADS = [
  // The panzer corridor: Sedan to the sea, and the parallel road from Dinant through Cambrai and Arras.
  ["Neufchateau", "Bouillon", "Sedan", "Montcornet", "Saint-Quentin", "Peronne", "Amiens", "Abbeville"],
  ["Marche", "Dinant", "Philippeville", "Maubeuge", "Le Cateau", "Cambrai", "Arras", "Doullens", "Abbeville"],
  ["Marche", "Saint-Hubert", "Neufchateau"],
  ["Saint-Hubert", "Montherme", "Hirson", "Le Cateau"],
  ["Ciney", "Dinant"],
  ["Marche", "Ciney"],
  ["Abbeville", "Montreuil", "Boulogne", "Calais", "Dunkirk"],
  // Belgium.
  ["Tongeren", "Hannut", "Gembloux", "Charleroi", "Mons", "Valenciennes", "Cambrai"],
  ["Tongeren", "Louvain", "Brussels", "Ghent"],
  ["Brussels", "Mons"],
  ["Gembloux", "Namur", "Ciney"],
  ["Hannut", "Namur"],
  ["Brussels", "Tournai", "Lille", "Ypres", "Dunkirk"],
  ["Lille", "Saint-Omer", "Calais"],
  ["Lille", "Vitry", "Arras"],
  ["Mons", "Maubeuge", "Hirson", "Montcornet"],
  ["Charleroi", "Philippeville", "Givet"],
  // The Meuse road and the south.
  ["Sedan", "Charleville", "Montherme"],
  ["Charleville", "Rethel", "Reims"],
  ["Sedan", "Vouziers", "Rethel"],
  ["Reims", "Laon", "Saint-Quentin", "Cambrai"],
  ["Laon", "Montcornet"],
  ["Reims", "Champagne", "Soissons", "Compiegne", "Creil"],
  ["Soissons", "Laon"],
  ["Compiegne", "Montdidier", "Amiens", "Doullens"],
  ["Compiegne", "Peronne", "Arras"],
  ["Creil", "Montdidier"],
  ["Amiens", "Poix", "Dieppe"],
  ["Dieppe", "Abbeville"],
  ["Doullens", "Saint-Omer", "Boulogne"],
];
const MAJOR = new Set(["meuse"]);
for (const route of ROADS) {
  for (let i = 1; i < route.length; i++) {
    const [a, b] = [placed.get(route[i - 1]), placed.get(route[i])];
    if (!a || !b) throw new Error(`Unknown place on road ${route.join(" - ")}`);
    for (const p of roadPath(a, b)) {
      if (taken.has(key(p.x, p.y))) continue;
      const ch = at(p.x, p.y);
      // The French blew every bridge on the Meuse before the panzers got there (02-terrain §4a).
      if (ch === "~") set(p.x, p.y, MAJOR.has(riverOf.get(key(p.x, p.y))) ? "!" : "#");
      else if (".F".includes(ch)) set(p.x, p.y, "=");
    }
  }
}

// Two bridges carry tanks by the morning of 14 May: the engineers' pontoon bridge at Gaulier, by Sedan,
// and Rommel's by Dinant. The Allied air forces spent themselves trying to cut the first.
const bridgeBy = (name) => {
  const p = placed.get(name);
  let best;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === "!") {
    const d = Math.abs(x - p.x) + Math.abs(y - p.y);
    if (!best || d < best.d) best = { d, x, y };
  }
  if (!best) throw new Error(`No bridge by ${name}`);
  set(best.x, best.y, "%");
  return { x: best.x, y: best.y };
};
const BRIDGES = { Sedan: bridgeBy("Sedan"), Dinant: bridgeBy("Dinant") };

// The Maginot extension at Sedan: casemates along the Meuse, most of them unfinished in May 1940.
const BUNKERS = [];
for (const [lon, lat] of [[4.84, 49.62], [4.98, 49.58]]) {
  const want = toGrid([lon, lat]);
  const spot = [[0, 0], [0, 1], [-1, 0], [1, 0], [0, -1]].map(([dx, dy]) => ({ x: want.x + dx, y: want.y + dy })).find((p) => ".F".includes(at(p.x, p.y)));
  if (!spot) throw new Error("No room for a Sedan bunker");
  set(spot.x, spot.y, "X");
  BUNKERS.push(spot);
}

// ---------------------------------------------------------------- starting forces

const used = new Set();
const LAND = (ch) => [".", "=", "F", "_", "H"].includes(ch);
const units = [];
const add = (type, owner, pos, extra = {}) => {
  if (used.has(key(pos.x, pos.y))) throw new Error(`Two units at (${pos.x}, ${pos.y})`);
  used.add(key(pos.x, pos.y));
  units.push({ type, owner, pos, ...extra });
};
/** East and north of the Meuse: where the Germans start, so nobody is put down on the wrong bank. */
const eastBank = new Set();
{
  const queue = [placed.get("Marche"), placed.get("Hannut")];
  for (const p of queue) eastBank.add(key(p.x, p.y));
  for (let p = queue.shift(); p; p = queue.shift()) {
    for (const [dx, dy] of N4) {
      const [x, y] = [p.x + dx, p.y + dy];
      const ch = at(x, y);
      if (ch === undefined || "~!%#S".includes(ch) || eastBank.has(key(x, y))) continue;
      const [lon, lat] = pointAt(x + 0.5, y + 0.5);
      // In Belgium there is no river between the armies: Hannut and east of it is German.
      if (lat > 50.48 && lon < 5.0) continue;
      eastBank.add(key(x, y));
      queue.push({ x, y });
    }
  }
}
const FOOT = ["infantry", "assaultInfantry", "mortar"];
function near(name, owner, type) {
  const p = placed.get(name);
  if (!p) throw new Error(`Unknown place ${name}`);
  let best;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const ch = at(x, y);
      if (used.has(key(x, y)) || taken.has(key(x, y)) || !LAND(ch) || (ch === "H" && !FOOT.includes(type))) continue;
      if (eastBank.has(key(x, y)) !== (owner === GERMANY)) continue;
      const d = Math.abs(x - p.x) + Math.abs(y - p.y) + (ch === "=" ? 0.2 : 0) + noise(x, y, 3) * 0.1;
      if (!best || d < best.d) best = { d, x, y };
    }
  }
  return { x: best.x, y: best.y };
}
const by = (owner, name, ...types) => {
  for (const t of types) {
    const [type, extra] = typeof t === "string" ? [t, {}] : t;
    add(type, owner, near(name, owner, type), extra);
  }
};
const on = (owner, name, type, extra = {}) => add(type, owner, placed.get(name), extra);
/** Units already over the river, on the first free squares past a standing bridge. */
const bridgehead = (name, ...types) => {
  const bridge = BRIDGES[name];
  for (const type of types) {
    let best;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = at(x, y);
      if (used.has(key(x, y)) || taken.has(key(x, y)) || eastBank.has(key(x, y)) || !LAND(ch) || (ch === "H" && !FOOT.includes(type))) continue;
      const d = Math.abs(x - bridge.x) + Math.abs(y - bridge.y) + (ch === "=" ? 0 : 0.2);
      if (!best || d < best.d) best = { d, x, y };
    }
    add(type, GERMANY, { x: best.x, y: best.y });
  }
};
const riders = (type) => ["halftrack", { cargo: [{ type }] }];

// Germany. The Schwerpunkt first: Guderian's three panzer divisions at Sedan, then Reinhardt at
// Monthermé and Hoth (with Rommel) at Dinant. Army Group B pins the Allies in Belgium.
bridgehead("Sedan", "infantry", "mediumTank", "mediumTank", "lightTank", "assaultInfantry", "infantry");
bridgehead("Dinant", "infantry", "mediumTank", "lightTank", "infantry");
on(GERMANY, "Sedan", "mediumTank");
by(GERMANY, "Sedan", "mediumTank", "lightTank", "assaultInfantry", "infantry",
  "artillery", "artillery", riders("infantry"), riders("infantry"), riders("infantry"), riders("assaultInfantry"), "supplyTruck", "supplyTruck", "supplyTruck", "recon", "mobileAA", "infantry", "infantry");
by(GERMANY, "Saint-Hubert", "assaultInfantry", "infantry", "mediumTank", "mediumTank", "lightTank", "lightTank", riders("infantry"), riders("infantry"), "supplyTruck", "infantry");
on(GERMANY, "Ciney", "assaultInfantry");
by(GERMANY, "Ciney", "infantry", "mediumTank", "lightTank", "artillery", "recon", riders("infantry"), riders("infantry"), "supplyTruck", "supplyTruck");
on(GERMANY, "Hannut", "infantry");
by(GERMANY, "Hannut", "infantry", "infantry", "infantry", "assaultInfantry", "assaultInfantry", "mediumTank", "mediumTank", "lightTank", "lightTank", "artillery", "artillery", "mortar");
by(GERMANY, "Tongeren", "infantry", "infantry", "infantry", "assaultInfantry", "mediumTank", "artillery", "artillery", "supplyTruck");
on(GERMANY, "Marche", "infantry");
// The Luftwaffe: Stukas over Sedan, with escort.
on(GERMANY, "Saint-Hubert", "fighter");
by(GERMANY, "Saint-Hubert", "fighter", "diveBomber", "diveBomber", "diveBomber");
by(GERMANY, "Neufchateau", "diveBomber", "bomber");

// France. The weak hinge at Sedan (55th and 71st Divisions) and the Ninth Army strung out along the Meuse.
for (const p of BUNKERS) add("infantry", FRANCE, p);
by(FRANCE, "Sedan", ["infantry", { hp: 60 }], ["infantry", { hp: 60 }], ["artillery", { hp: 70 }]);
on(FRANCE, "Charleville", "infantry");
on(FRANCE, "Montherme", "infantry");
by(FRANCE, "Montherme", "mortar");
on(FRANCE, "Givet", "infantry", { hp: 70 });
on(FRANCE, "Dinant", "infantry");
by(FRANCE, "Dinant", ["infantry", { hp: 70 }], "artillery");
on(FRANCE, "Namur", "infantry");
// The reserve that came too late: the 3rd Armoured at Stonne, the 1st at Charleroi, the 2nd scattered.
by(FRANCE, "Vouziers", "heavyTank", "lightTank", "infantry", "supplyTruck");
by(FRANCE, "Charleroi", "heavyTank", "lightTank", "supplyTruck");
by(FRANCE, "Hirson", "lightTank", "infantry");
// The First Army, the best the French had, at Gembloux with the Cavalry Corps' Somuas.
on(FRANCE, "Gembloux", "infantry");
by(FRANCE, "Gembloux", "mediumTank", "mediumTank", "mediumTank", "recon", "infantry", "infantry", "artillery", "artillery");
// Garrisons and depots.
on(FRANCE, "Reims", "supplyTruck");
by(FRANCE, "Laon", "infantry");
on(FRANCE, "Amiens", "infantry", { hp: 60 });
on(FRANCE, "Boulogne", "infantry", { hp: 60 });
by(FRANCE, "Saint-Quentin", ["infantry", { hp: 50 }]);
on(FRANCE, "Champagne", "fighter");
by(FRANCE, "Champagne", "fighter", "bomber");
by(FRANCE, "Reims", "flakGun");

// The BEF on the Dyle, with the Advanced Air Striking Force behind it.
on(UK, "Louvain", "infantry");
by(UK, "Louvain", "infantry", "infantry", "assaultInfantry", "artillery", "artillery");
by(UK, "Brussels", "infantry", "mortar", "lightTank", "recon", "supplyTruck");
// Frankforce to be: the infantry tanks that struck at Arras.
by(UK, "Lille", "heavyTank", "lightTank", "infantry");
on(UK, "Arras", "infantry", { hp: 70 });
on(UK, "Poix", "fighter");
by(UK, "Poix", "bomber");
on(UK, "Vitry", "fighter");
by(UK, "Dieppe", "supplyTruck", "infantry");

// ---------------------------------------------------------------- reinforcements

const around = (name, count) => {
  const p = placed.get(name);
  const squares = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (LAND(at(x, y)) && at(x, y) !== "H" && !taken.has(key(x, y))) squares.push({ x, y, d: Math.abs(x - p.x) + Math.abs(y - p.y) });
  return squares.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x).slice(0, count).map(({ x, y }) => ({ x, y }));
};
const arrive = (day, player, name, place, ...types) => ({ day, player, name, zone: around(place, types.length + 6), units: types.map((type) => ({ type })) });
const arrivals = [
  arrive(5, FRANCE, "De Gaulle's 4th Armoured", "Soissons", "heavyTank", "mediumTank", "lightTank", "supplyTruck"),
  arrive(9, FRANCE, "The Weygand line", "Compiegne", "infantry", "infantry", "artillery", "mediumTank"),
  arrive(14, UK, "1st Armoured Division", "Dieppe", "mediumTank", "lightTank", "infantry", "supplyTruck"),
];

// ---------------------------------------------------------------- write

const AIR = ["fighter", "bomber"];
const scenario = {
  id: "sedan",
  name: "Sedan",
  description:
    "14 May 1940. The best Allied armies have marched into Belgium, and seven panzer divisions have come out of the Ardennes behind them. Their bridges at Sedan and Dinant already carry tanks. Germany wins by taking Abbeville, on the Channel, and holding it for three days: that cuts off everyone to the north. The Allies win if they hold out to day 22, but they are expected to lose: cut the bridges, hold the towns as long as you can, and strike at the corridor behind the tanks. Cities here run out of supplies, and only a Supply Truck from an HQ or a factory can fill them.",
  landscape: "flanders",
  map: grid.map((row) => row.join("")),
  players: [
    { name: "France", nation: "france", funds: 1000, buildable: ["infantry", "assaultInfantry", "mortar", "recon", "halftrack", "supplyTruck", "lightTank", "mediumTank", "heavyTank", "artillery", "flakGun", ...AIR] },
    // The BEF fights with what it brought: its base at Dieppe sends up only Supply Trucks (26-scenarios-sedan §1).
    { name: "United Kingdom", nation: "uk", funds: 2000, buildable: ["supplyTruck", ...AIR] },
    { name: "Germany", nation: "germany", funds: 9000, buildable: ["infantry", "assaultInfantry", "mortar", "recon", "halftrack", "supplyTruck", "lightTank", "mediumTank", "artillery", "mobileAA", "flakGun", ...AIR, "diveBomber"], facing: "left" },
  ],
  propertyOwners: owners,
  units,
  arrivals,
  settings: { incomePerProperty: 100, citySupplies: 5 },
  victory: [
    { type: "hqCapture" },
    { type: "rout" },
    { type: "holdProperties", side: "axis", properties: [placed.get("Abbeville")], days: 3 },
    { type: "surviveDays", side: "allies", days: 22 },
  ],
};

const json = JSON.stringify(scenario, null, 2)
  .replace(/\{\s+"x": (\d+),\s+"y": (\d+)\s+\}/g, '{ "x": $1, "y": $2 }')
  .replace(/\{\s+("type": "[^"]+"),\s+("owner": \d),\s+("pos": \{[^}]+\})\s+\}/g, "{ $1, $2, $3 }")
  .replace(/\{\s+("pos": \{[^}]+\}),\s+("owner": \d)\s+\}/g, "{ $1, $2 }")
  .replace(/\{\s+("fromDay": \d+),\s+("weather": "[a-z]+")\s+\}/g, "{ $1, $2 }")
  .replace(/\[\s+((?:\{ "x": \d+, "y": \d+ \},?\s+)+)\]/g, (_, list) => `[${list.trim().split(/,\s+/).join(", ")}]`)
  .replace(/\[\s+((?:"[a-zA-Z]+",?\s+)+)\]/g, (_, list) => `[${list.trim().split(/,\s+/).join(", ")}]`);
writeFileSync(new URL("../../src/scenarios/sedan.json", import.meta.url), json + "\n");

const LETTER = ["f", "u", "g"];
const unitAt = new Map(units.map((u) => [key(u.pos.x, u.pos.y), LETTER[u.owner]]));
if (process.argv.includes("--units")) console.log(grid.map((row, y) => `${String(y).padStart(2)} ${row.map((ch, x) => unitAt.get(key(x, y)) ?? ch).join("")}`).join("\n"));
console.log("\n" + grid.map((row, y) => `${String(y).padStart(2)} ${row.join("")}`).join("\n"));
const count = (owner) => owners.filter((p) => p.owner === owner).length;
console.log(`\n${W}x${H}, ${WEST.toFixed(2)}..${EAST.toFixed(2)} E, ${SOUTH.toFixed(2)}..${NORTH.toFixed(2)} N. Properties: Germany ${count(GERMANY)}, France ${count(FRANCE)}, UK ${count(UK)}.`);
console.log(`Units (Germany / France / UK): ${[GERMANY, FRANCE, UK].map((o) => units.filter((u) => u.owner === o).length).join(" / ")}`);
if (process.argv.includes("--places")) for (const [name, p] of placed) console.log(`${name}: (${p.x}, ${p.y})`);
