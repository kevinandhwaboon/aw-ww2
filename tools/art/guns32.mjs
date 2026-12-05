// Towed guns at 32x32: every nation's Artillery and Flak Gun, side, front and back views, two frames
// each (08-art-pipeline §17, §22). Unlike kit32's flat shapes, these are shaded like solid
// objects: round parts (barrels, recoil cylinders, trail legs, tyres) get a lit top, a highlight
// stripe and a dark underside; flat plates (shields, carriages) get bevelled edges, bright where they
// face the light at the top left. Output uses the same palette letters as the rest of the 32px art.

import { N } from "./kit32.mjs";

// Ramps, dark to light. Letters are kit32's fixedColors and team ramps.
const RAMP = {
  team: ["N", "D", "M", "L", "H"],
  gun: ["1", "2", "3", "4", "5"],
  tyre: ["k", "t", "h", "r", "p"],
  wood: ["x", "x", "b", "B", "a"],
  brass: ["6", "7", "8", "9", "0"],
};
const LIGHT = norm(-0.6, -0.8);

function norm(x, y) { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** A blank canvas for one frame. Every primitive is a new part; `sep` parts get a dark line where they cover earlier ones. */
function canvas() {
  const cells = Array(N * N).fill(null);
  let part = 0;
  const each = (fn) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) fn(x, y, x + 0.5, y + 0.5); };
  const c = {
    cells,
    put(x, y, ramp, s, sep = false) { if (x >= 0 && y >= 0 && x < N && y < N) cells[y * N + x] = { ramp, s: clamp(s, 0, 1), part, sep }; },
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
    /** A detail dot inside what's already there, no outline of its own. */
    dot(x, y, ramp, s) { const at = cells[y * N + x]; if (at) cells[y * N + x] = { ...at, ramp, s }; return c; },
  };
  return c;
}

/** Turns a canvas into palette letters: outlined against empty space and, for sep parts, against what they cover. */
function finish(c) {
  const at = (x, y) => (x >= 0 && y >= 0 && x < N && y < N ? c.cells[y * N + x] : null);
  const rows = [];
  for (let y = 0; y < N; y++) {
    let row = "";
    for (let x = 0; x < N; x++) {
      const cell = at(x, y);
      if (!cell) {
        row += at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? "K" : ".";
        continue;
      }
      const ns = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
      if (cell.sep && ns.some((n) => n && n.part < cell.part && !n.sep)) { row += "K"; continue; }
      const ramp = RAMP[cell.ramp];
      row += ramp[clamp(Math.round(cell.s * (ramp.length - 1)), 0, ramp.length - 1)];
    }
    rows.push(row);
  }
  return rows;
}

// ---- Artillery: a field gun or howitzer on two wheels ----

/**
 * o.wheel: "tyre" or "spoked" (wooden). o.trail: "split" (two legs) or "box" (one).
 * o.shield, o.brake (muzzle brake), o.platform (the 25-pounder's round firing platform),
 * o.len and o.r for the barrel, o.elev its elevation in radians.
 */
function fieldGun(o) {
  const spoked = o.wheel === "spoked";
  const R = spoked ? 6.4 : 6;
  return {
    side(frame) {
      const c = canvas();
      const recoil = frame ? 0.9 : 0;
      const dir = [Math.cos(o.elev), -Math.sin(o.elev)];
      const B = [5 - dir[0] * recoil + (24 - o.len) * 0.5, 18.4 - dir[1] * recoil];
      const M = [B[0] + dir[0] * o.len, B[1] + dir[1] * o.len];
      const along = (t) => [B[0] + dir[0] * t, B[1] + dir[1] * t];
      if (o.platform) c.oval(14, 28.2, 13.5, 2.6, "gun", 0.4);
      // Far side, darker: the second wheel and the far trail leg.
      if (o.trail === "split") c.tube(16, 22, 4, 25.8, 1.1, "team", -0.35);
      c.wheel(19.2, 21.2, R - 1, { dim: 0.3, frame, spoked });
      // Carriage and the recoil cylinder under the barrel.
      c.box(8, 17, 19, 21.5, "team", 0.5);
      const r0 = along(4), r1 = along(15);
      c.tube(r0[0], r0[1] + o.r + 0.4, r1[0], r1[1] + o.r + 0.4, 1.25, "team", 0.1);
      // Barrel, muzzle brake and bore.
      c.tube(B[0], B[1], M[0], M[1], o.r, "gun");
      if (o.brake) { const b0 = along(o.len - 3.6); c.tube(b0[0], b0[1], M[0] + dir[0] * 0.4, M[1] + dir[1] * 0.4, o.r + 0.7, "gun", 0.05); }
      // Breech block.
      c.box(B[0] - 2.5, B[1] - 3, B[0] + 2.5, B[1] + 2, "gun", 0.5);
      c.dot(Math.floor(B[0] - 1.5), Math.floor(B[1]), "gun", 0).dot(Math.floor(B[0] - 0.5), Math.floor(B[1]), "gun", 0);
      if (o.shield) {
        // A wide low shield with a notch in its top edge for the sight, and rivets.
        c.plate([[9.6, 9.6], [13, 9], [13.4, 7.6], [15.8, 7.2], [16.2, 8.6], [18.6, 8.2], [19.4, 19.5], [9, 20]], "team", 0.62, true);
        for (let y = 11; y < 17; y += 2) c.dot(10, y, "team", 0.25);
        const f = along(Math.max(0, (13.6 - B[0]) / dir[0]));
        c.tube(f[0], f[1], Math.min(M[0], 22), f[1] + (Math.min(M[0], 22) - f[0]) * (dir[1] / dir[0]), o.r, "gun");
      }
      // Near trail running back to its spade (or the box trail's handspike).
      if (o.trail === "split") c.tube(12.5, 22.5, 2.5, 27.2, 1.4, "team", -0.05);
      else c.obox(13, 22, 2.5, 26.6, 3.4, "team", 0.5, true);
      c.plate([[0.5, 25.4], [4, 25.4], [4.2, 29.2], [0.8, 29.2]], "gun", 0.45);
      c.wheel(13, 22.8, R, { frame, spoked });
      return finish(c);
    },
    // Coming toward you: the barrel points down the screen at you from behind the shield; the trail
    // is closed up behind for towing, its towing eye furthest away.
    down(frame) {
      const c = canvas();
      if (o.platform) c.oval(16, 27.5, 14, 3, "gun", 0.4);
      c.plate([[13.5, 16], [18.5, 16], [17.6, 4], [14.4, 4]], "team", 0.35);
      c.oval(16, 3.6, 2, 1.5, "gun", 0.5, true);
      c.dot(16, 3, "gun", 0);
      c.box(7, 17, 25, 20.5, "team", 0.35);
      c.edgeWheel(5.5, 22, 2.1, R, { frame, spoked });
      c.edgeWheel(26.5, 22, 2.1, R, { frame, spoked });
      if (o.shield) {
        c.slab(8.5, 10, 23.5, 18.5, "team", 0.6);
        for (const x of [10, 22]) for (let y = 12; y < 18; y += 3) c.dot(x, y, "team", 0.25);
        c.box(13.5, 11.5, 18.5, 16, "team", 0.3, true);
      } else c.box(11, 11, 21, 18, "team", 0.55, true);
      const end = (o.len > 22 ? 26 : 25) - (frame ? 0.6 : 0);
      c.tube(16, 13, 16, end, o.r + 0.2, "gun", 0, true);
      if (o.brake) c.box(16 - o.r - 1.6, end - 3, 16 + o.r + 1.6, end, "gun", 0.55, true);
      c.muzzle(16, end, o.r + 0.6);
      return finish(c);
    },
    // Going away: the breech toward you, the barrel rising beyond the shield, the closed trail and its towing eye.
    up(frame) {
      const c = canvas();
      if (o.platform) c.oval(16, 27.5, 14, 3, "gun", 0.4);
      c.tube(16, 15, 16, 2, o.r + 0.2, "gun");
      if (o.brake) c.tube(16, 3.6, 16, 0.6, o.r + 0.9, "gun", 0.05);
      if (o.shield) c.slab(8.5, 11.5, 23.5, 20, "team", 0.42);
      c.box(7, 18, 25, 21, "team", 0.35);
      c.edgeWheel(5.5, 22.5, 2.3, R, { frame, spoked });
      c.edgeWheel(26.5, 22.5, 2.3, R, { frame, spoked });
      c.box(12.5, 11.5 + (frame ? 0.6 : 0), 19.5, 18 + (frame ? 0.6 : 0), "gun", 0.55, true);
      c.muzzle(16, 14.6 + (frame ? 0.6 : 0), 1.6);
      c.plate([[13.5, 19], [18.5, 19], [20, 28.5], [12, 28.5]], "team", 0.6, true);
      c.oval(16, 29.3, 2.2, 1.6, "gun", 0.6, true);
      c.dot(16, 29, "gun", 0);
      return finish(c);
    },
  };
}

// ---- Flak guns: a heavy AA gun on a cruciform platform, or the Bofors on its four-wheeled carriage ----

/** o.mount: "cross" or "bofors". o.shield, o.brake, o.len, o.r, o.elev for the barrel. */
function flakGun(o) {
  const bofors = o.mount === "bofors";
  return {
    side(frame) {
      const c = canvas();
      const elev = o.elev + (frame ? 0.05 : 0);
      const dir = [Math.cos(elev), -Math.sin(elev)];
      const P = [17, 15.5];
      const at = (t) => [P[0] + dir[0] * t, P[1] + dir[1] * t];
      const B = at(-6), M = at(o.len);
      if (bofors) {
        // Four-wheeled carriage, outriggers swung out and lowered, wheels just off the ground.
        c.tube(16, 24, 26, 21.8, 1.0, "team", -0.35);
        c.tube(16, 24, 6, 21.8, 1.0, "team", -0.35);
        c.box(1.5, 20.5, 30.5, 24.5, "team", 0.5);
        c.wheel(6.5, 24.5, 3.6, { frame });
        c.wheel(25.5, 24.5, 3.6, { frame });
        c.box(0.8, 26.4, 4.4, 28.8, "gun", 0.45); c.box(27.6, 26.4, 31.2, 28.8, "gun", 0.45);
        c.plate([[10.5, 20.5], [21.5, 20.5], [20, 18.6], [12, 18.6]], "team", 0.9, false, false);
      } else {
        // Cruciform outriggers (far legs darker) with jack pads, and the turntable.
        c.tube(16, 24, 25.5, 21.5, 1.0, "team", -0.35);
        c.tube(16, 24, 6, 21.8, 1.0, "team", -0.35);
        c.box(24.5, 20.2, 27.5, 22.4, "gun", 0.35); c.box(4.5, 20.6, 7.5, 22.8, "gun", 0.35);
        c.tube(16, 25, 3, 27.3, 1.35, "team");
        c.tube(16, 25, 29, 27.3, 1.35, "team");
        c.box(0.8, 26.2, 4.6, 28.8, "gun", 0.5); c.box(27.4, 26.2, 31.2, 28.8, "gun", 0.5);
        c.box(10, 21.5, 22, 26, "team", 0.45);
        c.plate([[10, 21.5], [22, 21.5], [20.5, 19.8], [11.5, 19.8]], "team", 0.9, false, false);
      }
      // Gunner's seat on its post, then the far trunnion cheek.
      c.tube(10.5, 20.5, 7.5, 17, 0.8, "gun");
      c.box(5.5, 15.8, 9.2, 17.6, "team", 0.55);
      c.plate([[12, 20.5], [20, 20.5], [20.2, 13.5], [15, 12.6]], "team", 0.42);
      // Recoil cylinder above the barrel, then the barrel, its flash hider or brake, and bore.
      const q0 = at(-3), q1 = at(7);
      c.tube(q0[0] - dir[1] * (o.r + 0.9), q0[1] + dir[0] * (o.r + 0.9), q1[0] - dir[1] * (o.r + 0.9), q1[1] + dir[0] * (o.r + 0.9), 1.1, "team", 0.1);
      c.tube(B[0], B[1], M[0], M[1], o.r, "gun");
      if (o.brake || bofors) { const b0 = at(o.len - 3); c.tube(b0[0], b0[1], M[0], M[1], o.r + 0.6, "gun", 0.05); }
      // Breech housing; the Bofors' clips of 40mm rounds stand in the loader on top.
      c.obox(...at(-6.5), ...at(1), o.r * 2 + 2.6, "gun", 0.5);
      if (bofors) {
        const k0 = at(-4.2), k1 = at(-0.6), up = [dir[1] * -1, dir[0]];
        for (const k of [k0, k1]) c.obox(k[0] - up[0] * 1.5, k[1] - up[1] * 1.5, k[0] - up[0] * 4.5, k[1] - up[1] * 4.5, 2.1, "brass", 0.6);
      }
      // Near cheek in front, and the ring sight.
      c.plate([[15, 21], [22.5, 20.5], [22, 14.5], [17.5, 15.5]], "team", 0.62, true);
      c.dot(18, 18, "team", 0.25).dot(20, 17, "team", 0.25);
      if (o.shield) {
        c.plate([[18.6, 8.5], [23.4, 7.5], [24, 19.5], [19.2, 20.2]], "team", 0.66, true);
        const f = at((20.8 - P[0]) / dir[0]);
        c.tube(f[0], f[1], M[0], M[1], o.r, "gun");
        if (o.brake) { const b0 = at(o.len - 3); c.tube(b0[0], b0[1], M[0], M[1], o.r + 0.6, "gun", 0.05); }
      } else {
        for (let a = 0; a < 6.28; a += 0.25) c.put(Math.floor(23.6 + Math.cos(a) * 2), Math.floor(11.6 + Math.sin(a) * 2), "gun", 0.25);
      }
      return finish(c);
    },
    // Coming toward you: the barrel stands up steeply, muzzle tilted toward you; the mount's front.
    down(frame) {
      const c = canvas();
      platformFront(c, bofors, frame);
      const top = 3 - (frame ? 1 : 0);
      c.tube(16, top + 1, 16, 18, o.r + 0.2, "gun");
      if (o.brake || bofors) c.tube(16, top + 3.4, 16, top + 0.6, o.r + 0.8, "gun", 0.05);
      c.oval(16, top, o.r + 0.8, 1, "gun", 0.2, true);
      if (bofors) for (const x of [12, 18.5]) c.box(x, 9, x + 1.6, 13.6, "brass", 0.6, true);
      c.slab(11, 15, 21, 21, "team", 0.55, 1.4);
      for (const x of [12.6, 19.4]) c.tube(x, 19, x, 11.5, 0.9, "team", 0.1);
      if (o.shield) {
        c.slab(8, 11.5, 24, 19.5, "team", 0.6);
        for (const x of [9.5, 22.5]) for (let y = 13; y < 19; y += 3) c.dot(Math.floor(x), y, "team", 0.25);
      }
      c.box(13.5, 12.5, 18.5, 17, "gun", 0.5, true);
      c.tube(16, 8.5, 16, 13.5, o.r + 0.2, "gun");
      c.muzzle(16, 14.6, 1.3);
      return finish(c);
    },
    // Going away: the breech and loader toward you, the barrel rising long up the screen, seats each side.
    up(frame) {
      const c = canvas();
      platformFront(c, bofors, frame);
      if (o.shield) c.slab(8, 12, 24, 19, "team", 0.42);
      const lift = frame ? -1 : 0;
      c.tube(16, 15 + lift, 16, 0.5, o.r + 0.2, "gun");
      if (o.brake || bofors) c.tube(16, 3.4, 16, 0.4, o.r + 0.8, "gun", 0.05);
      c.slab(11, 16, 21, 22, "team", 0.55, 1.4);
      for (const x of [7, 25]) { c.tube(x, 21, x, 17.5, 0.8, "gun"); c.box(x - 2.2, 15.6, x + 2.2, 17.6, "team", 0.55); }
      c.box(13, 12.5 + lift, 19, 19 + lift, "gun", 0.55, true);
      c.muzzle(16, 16 + lift, 1.4);
      if (bofors) for (const x of [13.4, 16.8]) c.box(x, 8 + lift, x + 1.8, 12.4 + lift, "brass", 0.6, true);
      return finish(c);
    },
  };
}

/** The platform seen from in front or behind: outriggers spread left and right, one leg toward you. */
function platformFront(c, bofors, frame) {
  if (bofors) {
    c.tube(16, 24, 3, 26.5, 1.2, "team"); c.tube(16, 24, 29, 26.5, 1.2, "team");
    c.box(0.8, 25.6, 4.6, 28.6, "gun", 0.5); c.box(27.4, 25.6, 31.2, 28.6, "gun", 0.5);
    c.box(9, 19.5, 23, 25.5, "team", 0.45);
    c.edgeWheel(8, 24.5, 2, 3.6, { frame }); c.edgeWheel(24, 24.5, 2, 3.6, { frame });
    return;
  }
  c.tube(16, 23, 16, 14, 1.0, "team", -0.35);
  c.tube(16, 24, 2.5, 24, 1.3, "team"); c.tube(16, 24, 29.5, 24, 1.3, "team");
  c.box(0.6, 22.4, 4, 26.4, "gun", 0.5); c.box(28, 22.4, 31.4, 26.4, "gun", 0.5);
  c.box(10, 20, 22, 25.5, "team", 0.45);
  c.tube(16, 25, 16, 29.5, 1.4, "team");
  c.box(13.6, 28.4, 18.4, 31, "gun", 0.5);
}

// ---- Each nation's guns ----

const SPECS = {
  us: {
    AR: fieldGun({ wheel: "tyre", trail: "split", shield: true, len: 24, r: 1.6, elev: 0.31 }), // M2A1 105mm howitzer
    FK: flakGun({ mount: "cross", len: 17, r: 1.3, elev: 0.95 }), // 90mm M1
  },
  de: {
    AR: fieldGun({ wheel: "tyre", trail: "split", shield: true, len: 23, r: 1.7, elev: 0.33 }), // leFH 18
    FK: flakGun({ mount: "cross", shield: true, brake: true, len: 18, r: 1.3, elev: 0.9 }), // 8.8cm Flak
  },
  jp: {
    AR: fieldGun({ wheel: "spoked", trail: "split", shield: true, len: 21, r: 1.6, elev: 0.36 }), // Type 91 10cm howitzer
    FK: flakGun({ mount: "cross", len: 16, r: 1.2, elev: 0.95 }), // Type 88 75mm AA gun
  },
  su: {
    AR: fieldGun({ wheel: "tyre", trail: "split", shield: true, len: 24, r: 1.8, elev: 0.31 }), // 122mm M-30
    FK: flakGun({ mount: "cross", shield: true, brake: true, len: 18, r: 1.3, elev: 0.9 }), // 52-K 85mm
  },
  uk: {
    AR: fieldGun({ wheel: "tyre", trail: "box", shield: true, brake: true, platform: true, len: 22, r: 1.5, elev: 0.3 }), // 25-pounder
    FK: flakGun({ mount: "bofors", len: 16, r: 1.0, elev: 0.85 }), // Bofors 40mm
  },
  it: {
    AR: fieldGun({ wheel: "spoked", trail: "box", shield: true, len: 20, r: 1.4, elev: 0.3 }), // 75/27 Mod. 1911
    FK: flakGun({ mount: "cross", brake: true, len: 18, r: 1.25, elev: 0.92 }), // 90/53
  },
};

/** A nation's Artillery ("AR") or Flak Gun ("FK"): two side frames, and its front (down) and back (up) views. */
export function towedGun(nation, code) {
  const g = SPECS[nation]?.[code];
  if (!g) throw new Error(`no towed gun for ${nation} ${code}`);
  return {
    frames: [g.side(0), g.side(1)],
    views: { down: [g.down(0), g.down(1)], up: [g.up(0), g.up(1)] },
  };
}
