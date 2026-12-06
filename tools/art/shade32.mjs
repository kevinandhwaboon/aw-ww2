// Shading kit for 32x32 sprites drawn as solid objects (08-art-pipeline §17): round parts are shaded
// like tubes and domes, flat plates get bevelled edges lit from the top left, and fine details
// (masts, rails, aerials, barrels) can be drawn as single pixels with no outline of their own.
// Used by guns32.mjs and ships32.mjs. Output uses the palette letters of kit32's colors.

// Ramps, dark to light. Letters are kit32's fixedColors and team ramps.
export const RAMP = {
  team: ["N", "D", "M", "L", "H"],
  gun: ["1", "2", "3", "4", "5"],
  tyre: ["k", "t", "h", "r", "p"],
  wood: ["x", "x", "b", "B", "a"],
  brass: ["6", "7", "8", "9", "0"],
  skin: ["x", "q", "q", "o", "o"],
  leather: ["x", "x", "b", "b", "B"],
  canvas: ["A", "A", "a", "i", "i"],
  glass: ["u", "c", "c", "S", "S"],
  white: ["S", "S", "S", "S", "S"],
  ink: ["k", "k", "k", "k", "k"],
  deck: ["x", "b", "b", "B", "B"],
};
const LIGHT = norm(-0.6, -0.8);

function norm(x, y) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A blank canvas for one frame. Every primitive is a new part; `sep` parts get a dark line where they cover earlier ones. */
export function canvas(n = 32) {
  const cells = Array(n * n).fill(null);
  let part = 0, thin = false, hard = null;
  const each = (fn) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) fn(x, y, x + 0.5, y + 0.5); };
  const c = {
    cells, n,
    put(x, y, ramp, s, sep = false) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < n && y < n) cells[y * n + x] = { ramp, s: clamp(s, 0, 1), part, sep, thin, hard }; },
    /** While on (a group name), what's drawn gets a dark edge against anything older outside the group. */
    edge(group) { hard = group; return c; },
    /** While on, what's drawn is fine detail (masts, rails, aerials): it gets no outline of its own. */
    fine(on) { thin = on; return c; },
    /** A one-pixel line of fine detail. */
    wire(x0, y0, x1, y1, ramp, s) {
      part++; const was = thin; thin = true;
      const m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let i = 0; i <= m; i++) c.put(x0 + ((x1 - x0) * i) / m, y0 + ((y1 - y0) * i) / m, ramp, s);
      thin = was; return c;
    },
    /** A round bar from a to b: lit along its upper side, dark underneath. */
    tube(ax, ay, bx, by, r, ramp, bias = 0, sep = false) {
      part++;
      const [dx, dy] = norm(bx - ax, by - ay);
      let nx = -dy, ny = dx;
      if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
      const len = Math.hypot(bx - ax, by - ay);
      each((x, y, px, py) => {
        const t = (px - ax) * dx + (py - ay) * dy, d = ((px - ax) * nx + (py - ay) * ny) / r;
        if (t < -0.3 || t > len + 0.3 || Math.abs(d) > 1) return;
        let s = 0.5 + 0.45 * d;
        if (d > 0.35 && d < 0.8) s = 1;
        if (d < -0.6) s = 0.05;
        c.put(x, y, ramp, s + bias, sep);
      });
      return c;
    },
    /** A flat plate: soft falloff downward, edges bevelled toward or away from the light. */
    plate(pts, ramp, base = 0.55, sep = false, bevel = true) {
      part++;
      // Wind the corners clockwise on screen, so (ey, -ex) below points out of the plate.
      const area = pts.reduce((sum, [x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return sum + x1 * y2 - x2 * y1; }, 0);
      if (area < 0) pts = [...pts].reverse();
      const ys = pts.map((p) => p[1]), top = Math.min(...ys), h = Math.max(...ys) - top + 0.01;
      each((x, y, px, py) => {
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (!inside) return;
        let s = base - 0.18 * ((py - top) / h);
        if (bevel) {
          let best = 9, nrm = [0, 0];
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [x1, y1] = pts[j], [x2, y2] = pts[i], ex = x2 - x1, ey = y2 - y1, L = ex * ex + ey * ey || 1;
            const t = clamp(((px - x1) * ex + (py - y1) * ey) / L, 0, 1), dd = Math.hypot(px - (x1 + t * ex), py - (y1 + t * ey));
            if (dd < best) { best = dd; nrm = norm(ey, -ex); }
          }
          if (best < 1) { const l = nrm[0] * LIGHT[0] + nrm[1] * LIGHT[1]; s = l > 0.2 ? 0.95 : l < -0.2 ? 0.12 : s; }
        }
        c.put(x, y, ramp, s, sep);
      });
      return c;
    },
    /** A plate standing upright, seen from above: its front face, and its top edge as a lit strip above it. */
    slab(x0, y0, x1, y1, ramp, base = 0.55, top = 1.6) {
      c.box(x0, y0, x1, y1, ramp, base, true);
      c.plate([[x0, y0], [x1, y0], [x1 - 0.6, y0 - top], [x0 + 0.6, y0 - top]], ramp, 0.92, true, false);
      return c;
    },
    box(x0, y0, x1, y1, ramp, base, sep = false) { return c.plate([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], ramp, base, sep); },
    /** A rectangle w wide running from a to b, at any angle. */
    obox(ax, ay, bx, by, w, ramp, base, sep = false) {
      const [dx, dy] = norm(bx - ax, by - ay), nx = (-dy * w) / 2, ny = (dx * w) / 2;
      return c.plate([[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]], ramp, base, sep);
    },
    /** An ellipse, lit at the top left (or bottom right when dished). */
    oval(cx, cy, rx, ry, ramp, base = 0.5, sep = false, dished = false) {
      part++;
      each((x, y, px, py) => {
        const u = (px - cx) / rx, v = (py - cy) / ry, d = u * u + v * v;
        if (d > 1) return;
        const l = (u * LIGHT[0] + v * LIGHT[1]) * (dished ? -1 : 1);
        c.put(x, y, ramp, base + (d > 0.45 ? 0.35 * l : 0.12 * l), sep);
      });
      return c;
    },
    /** A tyre or wooden wheel seen side on: lit tread, seam, dished disc or spokes, hub. Turns between frames. */
    wheel(cx, cy, R, o = {}) {
      const { dim = 0, frame = 0, spoked = false } = o;
      part++;
      each((x, y, px, py) => {
        const dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy);
        if (d > R) return;
        const l = (dx * LIGHT[0] + dy * LIGHT[1]) / (d || 1);
        if (spoked) {
          const a = Math.atan2(dy, dx) + frame * 0.39;
          if (d > R - 1.6) c.put(x, y, "wood", 0.55 + 0.4 * l - dim, true);
          else if (d < 1.6) c.put(x, y, "gun", 0.85 - dim, true);
          else if (Math.abs(Math.sin(a * 5)) < 0.32) c.put(x, y, "wood", 0.45 + 0.2 * l - dim, true);
          return;
        }
        if (d > R - 2.1) c.put(x, y, "tyre", 0.35 + 0.5 * l - dim, true);
        else if (d > R - 2.9) c.put(x, y, "tyre", 0, true);
        else if (d < 1.4) c.put(x, y, "team", 0.95 - dim, true);
        else c.put(x, y, "team", (l < -0.2 ? 0.7 : 0.4) - dim, true);
      });
      if (!spoked && R > 4.5 && dim === 0) {
        for (let k = 0; k < 5; k++) {
          const a = k * 1.2566 + 0.3 + frame * 0.63;
          c.put(Math.floor(cx + Math.cos(a) * 2.3), Math.floor(cy + Math.sin(a) * 2.3), "team", 0.05, true);
        }
      }
      return c;
    },
    /** A wheel seen edge on, from in front or behind: an upright rounded bar with tread blocks that roll between frames. */
    edgeWheel(cx, cy, hw, hh, o = {}) {
      const { frame = 0, spoked = false } = o;
      part++;
      each((x, y, px, py) => {
        const u = (px - cx) / hw, v = (py - cy) / hh;
        if (Math.pow(Math.abs(u), 3) + Math.pow(Math.abs(v), 4) > 1) return;
        const s = 0.5 - 0.45 * u - 0.15 * v;
        const tread = !spoked && Math.abs(u) < 0.6 && (y + frame) % 3 === 0;
        c.put(x, y, spoked ? "wood" : "tyre", tread ? s - 0.3 : s, true);
      });
      return c;
    },
    /** A muzzle seen end on: a lit ring round a dark bore. */
    muzzle(cx, cy, r, ramp = "gun") {
      part++;
      each((x, y, px, py) => {
        const dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy);
        if (d > r) return;
        const l = (dx * LIGHT[0] + dy * LIGHT[1]) / (d || 1);
        c.put(x, y, ramp, d < r * 0.5 ? 0 : 0.55 + 0.4 * l, true);
      });
      return c;
    },
    /** Starts a new part, for drawing a custom shape with put(). */
    begin() { part++; return c; },
    /** A rounded body lit like a sphere: smooth falloff from the top left, a small highlight. */
    dome(cx, cy, rx, ry, ramp, base = 0.5, sep = false, cut = null) {
      part++;
      each((x, y, px, py) => {
        const u = (px - cx) / rx, v = (py - cy) / ry, d = u * u + v * v;
        if (d > 1 || (cut && !cut(px, py))) return;
        const z = Math.sqrt(1 - d), dot = -0.5 * u - 0.62 * v + 0.6 * z;
        let s = base + 0.55 * (dot - 0.45);
        if (dot > 0.93) s = 1;
        c.put(x, y, ramp, s, sep);
      });
      return c;
    },
    /** A rubber track run seen from the side: rounded ends, lit top run, road wheels and a toothed sprocket. */
    track(left, right, top, bottom, wheels, r, frame = 0, ramp = "team") {
      part++;
      const h = (bottom - top) / 2, cy = top + h;
      each((x, y, px, py) => {
        const ex = px < left + h ? left + h : px > right - h ? right - h : px;
        const d = Math.hypot(px - ex, py - cy);
        if (d > h) return;
        const v = (py - cy) / h;
        const link = (x + frame) % 2 === 0;
        c.put(x, y, "tyre", (v < -0.6 ? 0.8 : v > 0.6 ? 0.15 : 0.35) - (link && Math.abs(v) > 0.6 ? 0.2 : 0), true);
      });
      for (const wx of wheels) {
        part++;
        each((x, y, px, py) => {
          const dx = px - wx, dy = py - (cy + 0.5), d = Math.hypot(dx, dy);
          if (d > r) return;
          const l = (dx * LIGHT[0] + dy * LIGHT[1]) / (d || 1);
          c.put(x, y, d < r * 0.4 ? "gun" : ramp, d < r * 0.4 ? 0.7 : d > r - 1 ? 0.55 + 0.35 * l : 0.35 - 0.2 * l, true);
        });
      }
      return c;
    },
    /** The white five-point star, painted over what's there. */
    star(x, y) {
      for (const [dx, dy] of [[3, 0], [2, 1], [3, 1], [4, 1], [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2], [6, 2], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3], [1, 4], [2, 4], [4, 4], [5, 4]]) c.dot(x + dx, y + dy, "white", 1);
      return c;
    },
    /** A detail dot inside what's already there, no outline of its own. */
    dot(x, y, ramp, s) { x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= n || y >= n) return c; const at = cells[y * n + x]; if (at) cells[y * n + x] = { ...at, ramp, s }; return c; },
  };
  return c;
}

/** Turns a canvas into palette letters: outlined against empty space and, for sep parts, against what they cover. */
export function finish(c) {
  const n = c.n;
  const at = (x, y) => (x >= 0 && y >= 0 && x < n && y < n ? c.cells[y * n + x] : null);
  const rows = [];
  for (let y = 0; y < n; y++) {
    let row = "";
    for (let x = 0; x < n; x++) {
      const cell = at(x, y);
      if (!cell) {
        row += [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((m) => m && !m.thin) ? "K" : ".";
        continue;
      }
      const ns = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
      if (cell.sep && !cell.thin && ns.some((m) => m && m.part < cell.part && !m.sep && !m.thin)) { row += "K"; continue; }
      if (cell.hard && !cell.thin && ns.some((m) => m && m.part < cell.part && !m.thin && m.hard !== cell.hard)) { row += "K"; continue; }
      const ramp = RAMP[cell.ramp];
      row += ramp[clamp(Math.round(cell.s * (ramp.length - 1)), 0, ramp.length - 1)];
    }
    rows.push(row);
  }
  return rows;
}

