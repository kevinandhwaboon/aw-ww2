// Ships at 32x32 (08-art-pipeline §17, §22): every navy's warships, boats and oilers, side view
// facing right plus front (moving down) and back (moving up) views, two frames each. Drawn with the
// shading kit (shade32.mjs): main turrets are gunhouses with an angled face, a lit roof, a
// rangefinder hood, a side wall and separate barrels; deckhouses show their roof and the wall toward
// you; funnels are shaded round with a dark opening; masts and rigging are fine one-pixel lines. No
// light AA or secondaries: at this size they turn to noise. Frame 2 rocks the ship a pixel and moves
// the bow wave and wake.
//
// A ship is a hull spec and a list of parts, each placed by its position along the side view.
// The front and back views are built from the same parts, the ship turned end on.

import { canvas, finish } from "./shade32.mjs";
import { shift } from "./kit32.mjs";

let groups = 0;
const edge = (c, name) => c.edge(`${name}${++groups}`);
const windows = (c, x0, x1, y) => { for (let x = Math.ceil(x0); x <= x1; x++) c.dot(x, Math.floor(y), "glass", x % 2 ? 0.9 : 0.5); };

/** Foam: fine white pixels with no outline. */
function foam(c, pts) {
  c.fine(true).begin();
  for (const [x, y] of pts) c.put(x, y, "white", 1);
  c.fine(false);
}

// ---- Side view parts ----

/**
 * A main gun turret: a gunhouse with a rounded back and angled face, three (or four, for triple
 * turrets) roof rows with the top edge catching the light, a rangefinder hood, the dark side wall,
 * and its barrels leaving the face. raise lifts it on a barbette to fire over the turret ahead.
 */
function turret(c, { x, y, dir, w = 6, n = 2, len = 5, raise = 0 }) {
  const rows = n >= 3 ? 4 : 3;
  const top = Math.floor(y) - 1, back = x - (dir * w) / 2, face = x + (dir * w) / 2;
  const lo = Math.min(back, face), hi = Math.max(back, face);
  edge(c, "t");
  if (raise) c.box(lo + 0.8, top + rows, hi - 0.8, top + rows + 1 + raise, "team", 0.22, true);
  c.plate([[back + dir * 1.2, top], [face - dir * 1.5, top], [face, top + 1.2], [face, top + rows], [back, top + rows], [back, top + 1]], "team", 0.78, true, false);
  c.plate([[back, top + rows], [face, top + rows], [face, top + rows + 1], [back, top + rows + 1]], "team", 0.2, true, false);
  c.edge(null);
  for (let px = Math.ceil(lo); px <= Math.floor(hi); px++) c.dot(px, top, "team", 1);
  for (let r = 1; r < rows; r++) c.dot(Math.floor(face - dir * 0.6), top + r, "team", 0.45);
  c.dot(Math.floor(back + dir * 1.4), top + 1, "team", 0.3);
  const ys = n === 1 ? [top + 1.5] : n === 2 ? [top + 1, top + 2] : [top + 1, top + 2, top + 3];
  ys.forEach((by, i) => c.wire(face + dir * 0.6, by, face + dir * len, by, "gun", i % 2 ? 0.45 : 0.95));
}

/** A deckhouse or bridge level: its roof lifted h pixels and the wall toward you, with windows. */
function block(c, { x0, x1, y0, y1, h, win = false, base = 0.5 }) {
  edge(c, "b");
  c.plate([[x0, y1 - h], [x1, y1 - h], [x1, y1], [x0, y1]], "team", base, true);
  c.plate([[x0 + 0.4, y0 - h], [x1 - 0.4, y0 - h], [x1, y1 - h], [x0, y1 - h]], "team", 0.9, true, false);
  c.edge(null);
  if (win) windows(c, x0 + 0.5, x1 - 0.5, y1 - h + 0.6);
}

/** A funnel standing h high, shaded round, raked aft, with its dark opening on top. */
function funnel(c, { x, y, h, r = 1.8, rake = 0.8 }) {
  edge(c, "f");
  c.tube(x - rake, y - h, x, y, r, "team", 0.12, true);
  c.dome(x - rake, y - h, r, 1, "team", 0.9, true);
  c.dome(x - rake, y - h, r - 0.7, 0.5, "tyre", 0.05, true);
  c.edge(null);
}

function mast(c, { x, foot, top, yard = 0 }) {
  c.wire(x, foot, x, top, "gun", 0.45);
  if (yard) c.wire(x - yard, top + 2, x + yard, top + 2, "gun", 0.7);
}

/** A tripod mast: the leg, two braces, a spotting top. */
function tripod(c, { x, foot, top }) {
  c.wire(x, foot, x, top, "gun", 0.5);
  c.wire(x - 2, foot, x, top + 3, "gun", 0.35);
  c.wire(x + 2, foot, x, top + 3, "gun", 0.35);
  edge(c, "top").box(x - 1.2, top - 1, x + 1.2, top + 0.4, "team", 0.6, true).edge(null);
}

/** Torpedo tubes or torpedoes on their racks: a steel cylinder with a dark mouth. */
function tubes(c, { x0, x1, y, r = 1, dir = 1, far = false }) {
  edge(c, "tt");
  c.tube(x0, y, x1, y, r, "gun", far ? -0.15 : 0.05, true);
  c.edge(null);
  const mouth = Math.floor(dir > 0 ? x0 : x1);
  c.dot(mouth, Math.floor(y), "ink", 0);
}

/** A light open gun: a small round mount or tub and its barrel. */
function gun(c, { x, y, dir = 1, len = 3, up = 1, tub = false }) {
  if (tub) edge(c, "tub").dome(x, y, 1.4, 1, "team", 0.3, true).edge(null);
  else c.dome(x, y, 1, 0.8, "gun", 0.55);
  c.wire(x + dir, y - 0.6, x + dir * len, y - 0.6 - up, "gun", 0.9);
}

/** An open well deck or hold. */
function well(c, { x0, x1, y0, y1 }) {
  c.plate([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], "gun", 0.25, true, false);
  for (let x = Math.ceil(x0) + 2; x < x1; x += 3) for (let y = Math.ceil(y0) + 1; y < y1; y++) c.dot(x, y, "gun", 0.12);
}

/** A bow ramp raised, with ribs across it. */
function ramp(c, { x, y0, y1 }) {
  edge(c, "ramp").plate([[x, y0], [x + 3.8, y0 + 1.5], [x + 3.8, y1], [x, y1]], "team", 0.58, true).edge(null);
  for (let y = Math.ceil(y0) + 2; y < y1; y += 2) c.wire(x + 1, y, x + 3, y, "team", 0.25);
}

/** A radar mattress on a mast. */
function radar(c, { x, y, w = 4, h = 2 }) {
  c.fine(true).begin();
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) c.put(x + xx, y + yy, "gun", (xx + yy) % 2 ? 0.25 : 0.95);
  c.fine(false);
}

/** A round thing: a tank turret, a radar dome, a hangar. */
function dome(c, { x, y, rx, ry, ramp: r = "team", base = 0.6 }) {
  edge(c, "dome").dome(x, y, rx, ry, r, base, true).edge(null);
}

const PARTS = {
  turret, block, funnel, mast, tripod, tubes, gun, well, ramp, radar, dome,
  star: (c, { x, y }) => c.star(x, y),
};

// ---- Side view hulls ----

/**
 * A warship or boat: the deck from above as a long pointed plane, the side band below it, the stem
 * raked forward. sheer lifts the bow (a raised forecastle). camo darkens patches of the side.
 */
function sideHull(c, h, frame) {
  const { x0 = 1, x1 = 31, top = 14, bottom = 20, keel = 24, bow = 6, deck = "team", base = 0.72, sheer = 0, ports = true, camo = [] } = h;
  const mid = (top + bottom) / 2;
  edge(c, "side");
  c.plate([[x0 + 0.5, bottom], [x1 - bow, bottom - sheer * 0.5], [x1, mid - sheer], [x1 - 2.5, keel], [x0 + 1.5, keel]], "team", 0.42, true);
  c.edge(null);
  for (const [a, b] of camo) for (let x = a; x <= b; x++) for (let y = Math.ceil(bottom) + 1; y < keel - 1; y++) c.dot(x, y, "team", 0.15);
  c.plate([[x0 + 1, top], [x1 - bow, top - sheer], [x1, mid - sheer], [x1 - bow, bottom - sheer * 0.5], [x0, bottom], [x0, top + 1.5]], deck, base, true);
  for (let x = Math.ceil(x0) + 1; x < x1 - bow; x++) c.dot(x, Math.floor(bottom - (sheer * 0.5 * (x - x0)) / (x1 - bow - x0)) - 1, deck, Math.min(1, base + 0.25));
  if (ports) for (let x = Math.ceil(x0) + 3; x < x1 - bow; x += 3) c.dot(x, Math.floor(bottom) + 1, "ink", 0);
  for (let x = Math.ceil(x0) + 2; x < x1 - 3; x++) c.dot(x, Math.floor(keel) - 1, "team", 0.08);
  sideWater(c, x0, x1, keel, frame);
}

/** A submarine: the hull riding low, the narrow deck casing on top, limber holes along the side. */
function subHull(c, h, frame) {
  const { x0 = 1, x1 = 31, deckY = 18, ry = 3, bulge = 0 } = h;
  const cx = (x0 + x1) / 2;
  edge(c, "hull").dome(cx, deckY + 2.8, (x1 - x0) / 2, ry, "team", 0.45, true).edge(null);
  if (bulge) edge(c, "bulge").dome(x1 - 4, deckY + 2.6, 4, ry + 0.4, "team", 0.5, true).edge(null);
  c.plate([[x0 + 2, deckY], [x1 - 4.5, deckY], [x1 - 1.5, deckY + 1.2], [x1 - 4.5, deckY + 2.4], [x0 + 2, deckY + 2.4]], "deck", 0.62, true);
  for (let x = Math.ceil(x0) + 3; x < x1 - 4; x += 2) c.dot(x, Math.floor(deckY + 3.6), "ink", 0);
  c.wire(x1 - 4, deckY + 3, x1 - 1, deckY + 2.2, "gun", 0.55);
  sideWater(c, x0, x1, deckY + 5.6, frame, true);
}

/** A barge or landing craft: a blunt box with flat ends. */
function bargeHull(c, h, frame) {
  const { x0 = 1, x1 = 27.5, top = 13, bottom = 20, keel = 24.5, deck = "team", base = 0.82, rivets = false } = h;
  edge(c, "side").plate([[x0, bottom], [x1, bottom], [x1, keel], [x0 + 0.5, keel]], "team", 0.42, true).edge(null);
  if (rivets) for (let x = Math.ceil(x0) + 2; x < x1; x += 2) { c.dot(x, Math.floor(bottom) + 1, "team", 0.15); c.dot(x, Math.floor(keel) - 1, "team", 0.15); }
  c.plate([[x0, top], [x1, top], [x1, bottom], [x0, bottom]], deck, base, true);
  sideWater(c, x0, x1 + 3, keel, frame);
}

/** Bow wave and stern wake, shifting between frames. */
function sideWater(c, x0, x1, keel, frame, low = false) {
  const k = frame ? 1 : 0;
  const bow = low ? [[x1 - 1, keel - 1], [x1 - 3 - k, keel], [x1 - 6 + k, keel + 0.6]] : [[x1 - 2.5, keel], [x1 - 3.5 - k, keel + 1], [x1 - 5.5, keel + 1], [x1 - 7.5 - k, keel + 1.5]];
  foam(c, [...bow, [x0 - 1 + k, keel - 0.5], [x0 + k, keel + 0.5], [x0 + 2 - k, keel + 0.5]]);
}

// ---- Carriers ----

/**
 * A carrier: the flight deck overhanging the hull, its edge line, dashed centreline and elevators,
 * aircraft parked aft, gun turrets, and the island on the near (starboard) edge.
 */
function carrierSide(c, o, frame) {
  edge(c, "side");
  c.plate([[2, 20.5], [29.5, 20.5], [28, 25], [3, 25]], "team", 0.42, true);
  c.edge(null);
  for (const [a, b] of o.openings ?? []) c.box(a, 21.6, b, 23, "team", 0.05);
  for (let x = 3; x < 28; x++) c.dot(x, 24, "team", 0.08);
  for (const fx of o.sideFunnels ?? []) {
    edge(c, "sf").tube(fx, 21.5, fx - 1.6, 25.5, 1.3, "team", 0.1, true).edge(null);
    c.dot(Math.floor(fx - 1.6), 25, "tyre", 0);
  }
  c.plate([[0.5, 10.5], [27, 10.5], [31.6, 13.5], [31.6, 15.5], [28, 20.6], [0.5, 20.6]], o.deck, 0.68, true);
  for (let x = 2; x < 30; x += 3) c.dot(x, 15.5, "white", 1);
  for (let x = 1; x < 27; x++) c.dot(x, 19.6, o.deck, 0.95);
  for (const ex of o.elevators) c.box(ex, 11.6, ex + 3, 13.4, o.deck, 0.35);
  c.fine(true).begin();
  for (const [x, y] of [[1.5, 12], [1.5, 16.5], [6, 12.5]]) {
    for (let i = 0; i < 4; i++) c.put(x + i, y, "team", 0.85);
    c.put(x + 1, y - 1, "team", 0.6); c.put(x + 2, y - 1, "team", 0.6); c.put(x + 1, y + 1, "team", 0.45); c.put(x + 2, y + 1, "team", 0.45);
    c.put(x + 4, y, "gun", 0.3);
  }
  c.fine(false);
  for (const t of o.turrets ?? []) turret(c, t);
  // The island: base, bridge levels with windows, the funnel, the mast with its radar.
  const [i0, i1] = o.island;
  block(c, { x0: i0, x1: i1, y0: 17.5, y1: 20.6, h: 3 });
  block(c, { x0: i0 + 1, x1: i1 - 0.5, y0: 17.5, y1: 19.5, h: 6, win: true });
  if (o.tall) block(c, { x0: i0 + 3, x1: i1 - 1, y0: 17.5, y1: 19, h: 8.6, win: true });
  if (o.funnel) {
    const [f0, f1] = o.funnel;
    edge(c, "fun");
    c.plate([[f0, 7], [f1, 7], [f1 + 0.5, 14], [f0 + 1, 14]], "team", 0.6, true);
    c.dome((f0 + f1) / 2, 7.2, (f1 - f0) / 2, 0.7, "tyre", 0.08, true);
    c.edge(null);
  }
  const mx = o.mastX ?? i1 - 2;
  mast(c, { x: mx, foot: 9, top: 1, yard: 2 });
  if (o.radar) radar(c, { x: mx - 2, y: 1, w: 5, h: 2 });
  sideWater(c, 2, 31, 25, frame);
}

// ---- Front and back views ----

/**
 * The ship turned end on: bow toward you at the bottom (down) or away at the top (up). The deck is a
 * long pointed plane down the screen, the hull below it shows at the near end, and each part sits
 * at the row for its place along the hull, raised things lifted toward the top.
 */
function endView(spec, view, frame) {
  const c = canvas();
  const down = view === "down";
  const h = spec.hull;
  const kind = spec.kind;
  const x0 = h.x0 ?? 1, x1 = h.x1 ?? (kind === "barge" ? 27.5 : 31);
  const span = x1 - x0;
  const Ls = Math.min(25, span * 0.82);
  const Y0 = (32 - Ls) / 2 - (down ? 1.5 : 0.5) + frame;
  const Y = (x) => Y0 + (down ? (x - x0) / span : (x1 - x) / span) * Ls;
  const CX = 15.5;
  const beam = kind === "sub" ? 2.6 : Math.min(7, Math.max(3, ((h.bottom ?? 20) - (h.top ?? 14)) * 0.62 + 1));
  const blunt = kind === "barge";
  const sideH = kind === "sub" ? 1.5 : Math.max(2, ((h.keel ?? 24) - (h.bottom ?? 20)) * 0.6);
  // Deck outline: full beam amidships, a rounded stern, a pointed bow (square ends on a barge).
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20, x = x0 + t * span;
    const bowT = blunt ? 1 : Math.min(1, (1 - t) / 0.3) ** 0.8;
    const sternT = blunt ? 1 : 0.75 + 0.25 * Math.min(1, t / 0.12);
    pts.push([beam * Math.min(bowT, sternT), Y(x)]);
  }
  const outline = (dy) => [...pts.map(([w, y]) => [CX - w, y + dy]), ...pts.slice().reverse().map(([w, y]) => [CX + w, y + dy])];
  // Wake behind the stern and foam at the bow.
  const sternY = Y(x0), bowY = Y(x1), away = down ? -1 : 1;
  const k = frame ? 1 : 0;
  const wake = [];
  for (let i = 1; i <= 5; i++) {
    const y = sternY + away * (i + (down ? 0 : sideH));
    if ((i + k) % 2 === 0) wake.push([CX - beam * 0.6 - i * 0.6, y], [CX + beam * 0.6 + i * 0.6, y]);
  }
  edge(c, "side").plate(outline(sideH), "team", 0.42, true).edge(null);
  c.plate(outline(0), kind === "sub" ? "deck" : h.deck ?? "team", kind === "sub" ? 0.62 : h.base ?? 0.72, true);
  const bowFoam = [];
  for (let i = 0; i <= 3; i++) {
    const y = bowY + (down ? sideH + 1 - i * 0.6 : -1 + i * 0.3);
    if ((i + k) % 2 === 0) bowFoam.push([CX - (blunt ? beam : 0.8) - i - 0.5, y], [CX + (blunt ? beam : 0.8) + i + 0.5, y]);
  }
  foam(c, [...wake, ...bowFoam]);
  // Parts, far ones first so nearer ones overlap them.
  const deckY = kind === "sub" ? h.deckY ?? 18 : h.top ?? 14;
  const lift = (y) => Math.max(0, (deckY - y) * 0.55);
  const at = (p) => p.x ?? ((p.x0 + p.x1) / 2);
  const parts = (spec.parts ?? []).filter((p) => p.t !== "star").slice().sort((a, b) => (Y(at(a)) - Y(at(b))));
  for (const p of parts) endPart(c, p, { CX, Y, beam, down, lift, deckY, frame });
  return finish(c);
}

function endPart(c, p, { CX, Y, beam, down, lift }) {
  const flip = down ? 1 : -1;
  switch (p.t) {
    case "turret": {
      const n = p.n ?? 2, raise = (p.raise ?? 0) * 0.8;
      const wE = n === 1 ? 2.2 : n === 2 ? 3 : 3.6, dE = (p.w ?? 6) * 0.42;
      const yb = Y(p.x) - raise;
      const sd = (p.dir ?? 1) * flip;
      const xs = n === 1 ? [0] : n === 2 ? [-1, 1] : [-1.5, 0, 1.5];
      const len = (p.len ?? 5) * 0.7;
      if (sd < 0) xs.forEach((dx, i) => c.wire(CX + dx, yb - dE, CX + dx, yb - dE - len, "gun", i % 2 ? 0.5 : 0.9));
      edge(c, "et");
      if (raise) c.box(CX - wE + 0.5, yb + dE - 0.5, CX + wE - 0.5, yb + dE + raise + 0.5, "team", 0.22, true);
      c.plate([[CX - wE, yb - dE + 1], [CX - wE + 1, yb - dE], [CX + wE - 1, yb - dE], [CX + wE, yb - dE + 1], [CX + wE, yb + dE - 1], [CX - wE, yb + dE - 1]], "team", 0.78, true, false);
      c.plate([[CX - wE, yb + dE - 1], [CX + wE, yb + dE - 1], [CX + wE, yb + dE], [CX - wE, yb + dE]], "team", 0.2, true, false);
      c.edge(null);
      for (let x = Math.ceil(CX - wE + 1); x <= CX + wE - 1; x++) c.dot(x, Math.floor(yb - dE), "team", 1);
      if (sd > 0) xs.forEach((dx, i) => c.wire(CX + dx, yb + dE, CX + dx, yb + dE + len, "gun", i % 2 ? 0.5 : 0.9));
      break;
    }
    case "block": {
      const ya = Y(p.x0), yb = Y(p.x1);
      const lo = Math.min(ya, yb), hi = Math.max(ya, yb) + 0.6;
      const half = Math.min(beam * 0.72, p.half ?? 4.5);
      const hh = p.h * 0.6;
      edge(c, "eb");
      c.plate([[CX - half, hi - hh], [CX + half, hi - hh], [CX + half, hi], [CX - half, hi]], "team", 0.5, true);
      c.plate([[CX - half + 0.4, lo - hh], [CX + half - 0.4, lo - hh], [CX + half, hi - hh], [CX - half, hi - hh]], "team", 0.9, true, false);
      c.edge(null);
      if (p.win && hh >= 1.5) windows(c, CX - half + 1, CX + half - 1, hi - hh + 0.6);
      break;
    }
    case "funnel": {
      const yb = Y(p.x), top = yb - p.h * 0.65, r = p.r ?? 1.8;
      edge(c, "ef");
      c.tube(CX, top, CX, yb, r, "team", 0.12, true);
      c.dome(CX, top, r, 1, "team", 0.9, true);
      c.dome(CX, top, r - 0.7, 0.5, "tyre", 0.05, true);
      c.edge(null);
      break;
    }
    case "mast": case "tripod": {
      const yb = Y(p.x) - 1, top = yb - (p.foot - p.top) * 0.65;
      c.wire(CX + 1, yb, CX + 1, top, "gun", 0.5);
      if (p.t === "tripod") { c.wire(CX - 1, yb, CX + 1, top + 2, "gun", 0.35); c.wire(CX + 3, yb, CX + 1, top + 2, "gun", 0.35); }
      if (p.yard || p.t === "tripod") c.wire(CX - 1, top + 1.5, CX + 3, top + 1.5, "gun", 0.7);
      break;
    }
    case "radar": {
      const yb = Y(p.x) - lift(p.y) - 1;
      c.fine(true).begin();
      for (let x = 0; x < 4; x++) c.put(CX - 0.5 + x, yb, "gun", x % 2 ? 0.3 : 0.95);
      c.fine(false);
      break;
    }
    case "tubes": {
      const ya = Y(p.x0), yb = Y(p.x1);
      const dx = p.side ? p.side * (beam - 1.5) * (down ? 1 : -1) : 0;
      edge(c, "ett").tube(CX + dx, Math.min(ya, yb), CX + dx, Math.max(ya, yb), p.r ?? 1, "gun", 0.05, true).edge(null);
      break;
    }
    case "gun": {
      const yb = Y(p.x);
      if (p.tub) edge(c, "etub").dome(CX, yb, 1.4, 1, "team", 0.3, true).edge(null);
      else c.dome(CX, yb, 1, 0.8, "gun", 0.55);
      const sd = (p.dir ?? 1) * flip;
      c.wire(CX, yb + sd, CX, yb + sd * ((p.len ?? 3) * 0.7), "gun", 0.9);
      break;
    }
    case "well": {
      const ya = Y(p.x0), yb = Y(p.x1);
      c.plate([[CX - beam + 1.5, Math.min(ya, yb)], [CX + beam - 1.5, Math.min(ya, yb)], [CX + beam - 1.5, Math.max(ya, yb)], [CX - beam + 1.5, Math.max(ya, yb)]], "gun", 0.25, true, false);
      break;
    }
    case "ramp": {
      const yb = Y(p.x + 2);
      edge(c, "eramp").box(CX - beam + 0.5, yb - (down ? 1.5 : 0), CX + beam - 0.5, yb + (down ? 0 : 1.5), "team", 0.6, true).edge(null);
      break;
    }
    case "dome": {
      edge(c, "edome").dome(CX, Y(p.x) - lift(p.y) * 0.5, Math.min(p.rx, beam), p.ry, p.ramp ?? "team", p.base ?? 0.6, true).edge(null);
      break;
    }
  }
}

/** A carrier end on: the flight deck down the screen, the island on the starboard edge. */
function carrierEnd(o, view, frame) {
  const c = canvas();
  const down = view === "down";
  const Y = (t) => (down ? 2.5 + t * 25 : 27.5 - t * 25) + frame;
  const CX = 15.5, hb = 7, star = down ? -1 : 1;
  const k = frame ? 1 : 0;
  const wake = [];
  for (let i = 1; i <= 4; i++) if ((i + k) % 2 === 0) wake.push([CX - 4 - i, Y(0) + (down ? -i : i + 3)], [CX + 4 + i, Y(0) + (down ? -i : i + 3)]);
  const deck = (dy) => [[CX - hb, Y(0) + dy], [CX + hb, Y(0) + dy], [CX + hb, Y(0.85) + dy], [CX + 3, Y(1) + dy], [CX - 3, Y(1) + dy], [CX - hb, Y(0.85) + dy]];
  edge(c, "side").plate(deck(3), "team", 0.42, true).edge(null);
  for (const fx of o.sideFunnels ?? []) edge(c, "sf").dome(CX + star * (hb + 0.4), Y(fx / 31), 1.2, 1.6, "team", 0.4, true).edge(null);
  c.plate(deck(0), o.deck, 0.68, true);
  for (let t = 0.05; t < 0.95; t += 0.12) c.dot(Math.floor(CX), Math.floor(Y(t)), "white", 1);
  for (const ex of o.elevators) c.box(CX + 1, Y(ex / 31) - 1, CX + 4, Y(ex / 31) + 1, o.deck, 0.35);
  c.fine(true).begin();
  for (const [dx, t] of [[-4, 0.08], [2, 0.08], [-4, 0.22]]) {
    const y = Y(t);
    for (let i = -1; i <= 1; i++) c.put(CX + dx + 1, y + i, "team", 0.85);
    c.put(CX + dx, y, "team", 0.55); c.put(CX + dx + 2, y, "team", 0.55);
  }
  c.fine(false);
  // The island standing up from the starboard edge.
  const [i0, i1] = o.island.map((x) => Y(x / 31));
  const top = Math.min(i0, i1), bot = Math.max(i0, i1);
  const ix = CX + star * (hb - 2.2), H = 6;
  edge(c, "isl");
  c.plate([[ix - 2.6, bot - H], [ix + 2.6, bot - H], [ix + 2.6, bot], [ix - 2.6, bot]], "team", 0.5, true);
  c.plate([[ix - 2.2, top - H], [ix + 2.2, top - H], [ix + 2.6, bot - H], [ix - 2.6, bot - H]], "team", 0.9, true, false);
  c.edge(null);
  windows(c, ix - 1.6, ix + 1.6, bot - H + 0.6);
  windows(c, ix - 1.6, ix + 1.6, bot - H + 2.6);
  if (o.funnel) {
    const fy = Y((o.funnel[0] + o.funnel[1]) / 62) - H - 1.5;
    edge(c, "fun").dome(ix, fy, 2, 1.4, "team", 0.6, true).dome(ix, fy, 1.2, 0.7, "tyre", 0.05, true).edge(null);
  }
  c.wire(ix + star, top - H, ix + star, top - H - 6, "gun", 0.5);
  c.wire(ix + star - 1.5, top - H - 4.5, ix + star + 1.5, top - H - 4.5, "gun", 0.7);
  foam(c, [...wake, [CX - 4.5, Y(1) + (down ? 3 : -1)], [CX + 4.5, Y(1) + (down ? 3 : -1)], [CX - 6 + k, Y(1) + (down ? 2 : 0)], [CX + 6 - k, Y(1) + (down ? 2 : 0)]]);
  return finish(c);
}

// ---- Building a unit ----

function sideView(spec, frame) {
  const c = canvas();
  if (spec.kind === "carrier") carrierSide(c, spec, frame);
  else {
    ({ ship: sideHull, boat: sideHull, sub: subHull, barge: bargeHull })[spec.kind](c, spec.hull, frame);
    for (const p of spec.parts ?? []) PARTS[p.t](c, p);
  }
  return shift(finish(c), 0, frame);
}

/** A ship's two side frames and its front and back views. */
export function shipUnit(spec) {
  const end = (view, frame) => (spec.kind === "carrier" ? carrierEnd(spec, view, frame) : endView(spec, view, frame));
  const unit = {
    frames: [sideView(spec, 0), sideView(spec, 1)],
    views: { down: [end("down", 0), end("down", 1)], up: [end("up", 0), end("up", 1)] },
  };
  for (const f of [...unit.frames, ...unit.views.down, ...unit.views.up]) {
    if (f.length !== 32 || f.some((r) => r.length !== 32)) throw new Error("ship frame is not 32x32");
  }
  return unit;
}

// ---- Every navy's ships ----

const T = (x, y, dir, o = {}) => ({ t: "turret", x, y, dir, ...o });
const B = (x0, x1, y0, y1, h, o = {}) => ({ t: "block", x0, x1, y0, y1, h, ...o });
const F = (x, y, h, r = 1.8, rake = 0.8) => ({ t: "funnel", x, y, h, r, rake });
const M = (x, foot, top, yard = 0) => ({ t: "mast", x, foot, top, yard });
const TRI = (x, foot, top) => ({ t: "tripod", x, foot, top });

// Battleships.
// USS Texas: four twin 14-inch turrets, the inner pair superfiring, a bridge block, one funnel, tripods.
export const texas = shipUnit({
  kind: "ship", hull: { top: 13, bottom: 20.5, keel: 24.5, bow: 6, deck: "deck", base: 0.62 },
  parts: [T(4.6, 17.6, -1, { len: 4 }), T(10, 16.2, -1, { len: 4.5, raise: 1 }), B(12, 20, 15, 20, 2), TRI(13.6, 16, 5),
    F(16.5, 17, 6.5), B(18, 21.5, 15.5, 19.5, 4.5, { win: true }), TRI(19.6, 13.5, 2.5),
    T(22.4, 16.2, 1, { len: 5, raise: 1 }), T(27, 17.6, 1, { len: 4, w: 5.4 })],
});
// HMS Warspite: four twin 15-inch turrets, the tall tower bridge, one funnel behind it, a pole mainmast.
export const warspite = shipUnit({
  kind: "ship", hull: { top: 13, bottom: 20.5, keel: 24.5, bow: 6, deck: "deck", base: 0.62 },
  parts: [T(4.6, 17.6, -1, { len: 4 }), T(10, 16.2, -1, { len: 4.5, raise: 1 }), M(11.6, 15, 4, 1.5), B(12.5, 21, 15, 20, 2),
    F(15, 17, 7, 2), B(17, 21, 15.5, 19.5, 8, { win: true }), M(19, 11.5, 1.5, 2),
    T(23, 16.2, 1, { len: 5, raise: 1 }), T(27.4, 17.6, 1, { len: 4, w: 5.4 })],
});
// Yamato: three triple 46cm turrets, the pagoda tower, one big raked funnel, the mainmast aft.
export const yamato = shipUnit({
  kind: "ship", hull: { top: 13, bottom: 20.5, keel: 24.5, bow: 6, deck: "deck", base: 0.62, sheer: 0.8 },
  parts: [T(6, 17, -1, { n: 3, w: 6.6, len: 4.5 }), M(9.8, 15, 5, 1.5), F(12.6, 17, 7, 2.2, 1.6),
    B(13, 21, 15, 20, 2), B(15, 20, 15.5, 19.5, 5), B(16, 19, 15.5, 19, 9.5, { win: true }), M(17.5, 9.5, 2, 1.5),
    T(21.6, 15.6, 1, { n: 3, w: 6.4, len: 5, raise: 1.2 }), T(27, 17, 1, { n: 3, w: 6.2, len: 4 })],
});

// Destroyers.
const mount = { w: 4, n: 1, len: 3 };
// Fletcher: long, low and sharp, a raised forecastle, two raked funnels, single 5-inch mounts.
export const fletcher = shipUnit({
  kind: "ship", hull: { top: 15.5, bottom: 20, keel: 23, bow: 9, deck: "gun", base: 0.6, sheer: 1.2, ports: false },
  parts: [T(4, 17.6, -1, mount), T(7.6, 16.8, -1, { ...mount, raise: 0.8 }), { t: "tubes", x0: 10.5, x1: 15, y: 17.4, r: 1.1 },
    F(16, 18, 5, 1.4, 1), F(19.6, 18, 5.5, 1.5, 1), B(21, 24.5, 16, 19.5, 3.5, { win: true }), M(21.4, 16, 6, 1.5),
    T(25.8, 16.4, 1, { ...mount, raise: 0.8 }), T(28.4, 17.4, 1, { ...mount, len: 2.6, w: 3.6 })],
});
// Tribal: four twin 4.7-inch mounts, two forward and two aft, the bridge, two funnels.
export const tribal = shipUnit({
  kind: "ship", hull: { top: 15.5, bottom: 20, keel: 23, bow: 9, deck: "gun", base: 0.6, sheer: 1.2, ports: false },
  parts: [T(4, 17.6, -1, { w: 4.4, len: 3 }), T(8, 16.8, -1, { w: 4.4, len: 3, raise: 0.8 }), { t: "tubes", x0: 10.5, x1: 14, y: 17.4, r: 1.1 },
    F(15.6, 18, 5, 1.5, 0.8), F(19.2, 18, 5, 1.5, 0.8), B(20.6, 24.4, 16, 19.5, 4, { win: true }), M(21.6, 15.5, 5.5, 1.5),
    T(25.8, 16.4, 1, { w: 4.4, len: 3, raise: 0.8 }), T(28.6, 17.4, 1, { w: 4, len: 2.6 })],
});
// Kagero: three twin 5-inch mounts (one forward, two aft), quadruple torpedo tubes, two thick funnels.
export const kagero = shipUnit({
  kind: "ship", hull: { top: 15.5, bottom: 20, keel: 23, bow: 9, deck: "gun", base: 0.6, sheer: 1.4, ports: false },
  parts: [T(4.2, 17.6, -1, { w: 4.4, len: 3 }), T(8.2, 16.8, -1, { w: 4.4, len: 3, raise: 0.8 }), { t: "tubes", x0: 10.5, x1: 14, y: 17.4, r: 1.1 },
    F(15.6, 18, 5, 1.8, 0.6), { t: "tubes", x0: 17, x1: 20, y: 17.6, r: 1.1 }, F(21.2, 18, 5, 1.8, 0.6),
    B(22.4, 25.4, 16, 19.5, 4, { win: true }), M(23, 15.5, 5.5, 1.5), T(28, 17, 1, { w: 4.4, len: 3, raise: 0.6 })],
});
// Z-class (Zerstörer): long and sharp, single 15cm mounts, two funnels, a splinter camouflage on the side.
export const zClass = shipUnit({
  kind: "ship", hull: { top: 15.5, bottom: 20, keel: 23, bow: 9, deck: "gun", base: 0.6, sheer: 1, ports: false, camo: [[5, 8], [13, 16], [22, 24]] },
  parts: [T(4, 17.6, -1, { ...mount, w: 4.4 }), T(8, 16.8, -1, { ...mount, w: 4.4, raise: 0.8 }), F(12.4, 18, 5, 1.6, 0.4),
    { t: "tubes", x0: 13.8, x1: 17.4, y: 17.4, r: 1.1 }, F(18.8, 18, 5, 1.6, 0.4), B(20.4, 24.2, 16, 19.5, 4, { win: true }), M(21.4, 15.5, 5, 2),
    T(27.6, 17.2, 1, { ...mount, w: 4.4, len: 3.2 })],
});

// Submarines.
// Gato: low in the water, the conning tower with its shears and periscopes, the deck gun forward.
export const gato = shipUnit({
  kind: "sub", hull: { x0: 1, x1: 31, deckY: 18 },
  parts: [{ t: "gun", x: 22.4, y: 18.4, len: 4.4, up: 1.2 }, B(11, 19, 16, 19.5, 4), M(14, 12, 3), M(15.6, 12, 1.5), M(17.4, 12, 6)],
});
// Type VII U-boat: smaller, the conning tower with its gun platform aft, the deck gun forward.
export const uBoat = shipUnit({
  kind: "sub", hull: { x0: 2, x1: 31, deckY: 18.5, ry: 2.6 },
  parts: [{ t: "gun", x: 22, y: 18.8, len: 4, up: 1 }, B(12, 18, 16.5, 20, 4), B(9.5, 12.5, 17, 20, 2.5), { t: "gun", x: 10.6, y: 16.2, dir: -1, len: 2, up: 1 }, M(15, 12.5, 4), M(16.4, 12.5, 6)],
});
// T class: the big bulged bow of its external torpedo tubes, the conning tower, a deck gun.
export const tClass = shipUnit({
  kind: "sub", hull: { x0: 1, x1: 31, deckY: 18, bulge: 1 },
  parts: [{ t: "gun", x: 20.4, y: 18.4, len: 3.6, up: 1 }, B(12, 18.5, 16, 19.5, 4), M(14.5, 12, 3), M(16, 12, 5)],
});
// I-boat (Type B1): a big hull, the aircraft hangar forward of the conning tower, the catapult on the bow.
export const iBoat = shipUnit({
  kind: "sub", hull: { x0: 1, x1: 31, deckY: 17.6, ry: 3.2 },
  parts: [B(18.5, 23, 17, 19.6, 2.4), B(10.5, 18.5, 16, 19.5, 4.6), M(13.5, 11.4, 3), M(15.5, 11.4, 1.5), { t: "gun", x: 7.6, y: 18.2, dir: -1, len: 3, up: 0.6 }],
});

// Landing craft.
// LCT: a flat open box, a well deck, the bow ramp up, the wheelhouse aft. The US one carries the star.
const lctParts = [{ t: "well", x0: 8, x1: 27, y0: 14.4, y1: 19 }, { t: "ramp", x: 27, y0: 10.5, y1: 24.5 }, B(1.5, 7.5, 13.5, 19.5, 6, { win: true }), M(3, 7.5, 1)];
export const lct = shipUnit({ kind: "barge", hull: { rivets: true }, parts: [...lctParts, { t: "star", x: 10, y: 20 }] });
export const ukLct = shipUnit({ kind: "barge", hull: { rivets: true }, parts: lctParts });
// Sea Lion barge (Prahm): a long, low converted Rhine barge, an open hold, a ramp cut into the bow.
export const prahm = shipUnit({
  kind: "barge", hull: { x0: 1, x1: 28, top: 14, bottom: 20, keel: 23.5, base: 0.76 },
  parts: [{ t: "well", x0: 6.5, x1: 27, y0: 15.2, y1: 19 }, { t: "ramp", x: 27.5, y0: 12.5, y1: 23.5 }, B(1.5, 5.5, 14.5, 19.5, 4), M(3, 10, 3)],
});
// Daihatsu: a small, beamy landing barge with its bow ramp and a little steering house aft.
export const daihatsu = shipUnit({
  kind: "barge", hull: { x0: 4, x1: 26, top: 14, bottom: 20, keel: 24, base: 0.78 },
  parts: [{ t: "well", x0: 9.5, x1: 25.5, y0: 15.2, y1: 19 }, { t: "ramp", x: 26, y0: 12, y1: 24 }, B(4.5, 9, 14.5, 19.5, 3.5, { win: true }), M(6.5, 11, 6)],
});
// Project 1125 armored boat: a short river hull, a tank turret on the foredeck, the armored wheelhouse,
// an open deck aft for the troops.
export const bronekater = shipUnit({
  kind: "boat", hull: { x0: 3, x1: 29, top: 14.5, bottom: 20, keel: 23.5, bow: 6, ports: false },
  parts: [{ t: "well", x0: 5, x1: 13.5, y0: 15.6, y1: 18.8 }, B(15, 19.5, 15.5, 19.5, 4, { win: true }), M(17.2, 11.5, 5),
    { t: "dome", x: 23.5, y: 16, rx: 2.8, ry: 1.9 }, { t: "gun", x: 25.6, y: 16.4, len: 4, up: 0 }],
});

// Torpedo boats.
// Elco PT boat: a long, slim planing hull with a sharp bow riding up, a low cabin, torpedoes along both
// sides, twin .50 turrets either side of the cockpit, the radar dome on the mast.
export const ptBoat = shipUnit({
  kind: "boat", hull: { x0: 2, x1: 31, top: 16, bottom: 20, keel: 22.4, bow: 11, base: 0.76, sheer: 1.5, ports: false },
  parts: [{ t: "tubes", x0: 5, x1: 13, y: 16.2, r: 0.9, far: true, side: -1 }, { t: "tubes", x0: 19, x1: 26, y: 15.8, r: 0.9, far: true, side: -1 },
    B(13, 19, 16.5, 19.6, 2.4, { win: true }), B(15, 18.5, 16.5, 18.6, 4), M(17, 14.6, 5), { t: "dome", x: 17, y: 4.6, rx: 1.2, ry: 1, ramp: "gun", base: 0.85 },
    { t: "gun", x: 11, y: 18, tub: true, len: 3 }, { t: "gun", x: 21, y: 18, tub: true, len: 3 },
    { t: "tubes", x0: 4, x1: 13, y: 20.2, r: 1, side: 1 }, { t: "tubes", x0: 19, x1: 27, y: 19.8, r: 1, side: 1 }],
});
// Vosper MTB: a hard-chined planing hull, a small bridge, torpedo tubes along the deck edges, a gun tub aft.
export const mtb = shipUnit({
  kind: "boat", hull: { x0: 3, x1: 30, top: 16, bottom: 20, keel: 22.5, bow: 9, base: 0.74, sheer: 1.2, ports: false },
  parts: [{ t: "tubes", x0: 9, x1: 17, y: 16.4, r: 0.9, far: true, side: -1 }, { t: "gun", x: 7, y: 17.6, tub: true, dir: -1, len: 3 },
    B(16.5, 21.5, 16.5, 19.6, 3.4, { win: true }), M(19, 13, 5, 1.5), { t: "tubes", x0: 8, x1: 17, y: 20.2, r: 1, side: 1 }],
});
// S-boot (E-boat): longer, round-bowed, the enclosed bridge, its torpedo tubes inside the forecastle,
// gun tubs fore and aft, a splinter camouflage.
export const eBoat = shipUnit({
  kind: "boat", hull: { x0: 2, x1: 30.5, top: 15.5, bottom: 20, keel: 23, bow: 8, base: 0.72, sheer: 1.6, ports: false, camo: [[8, 11], [16, 18]] },
  parts: [{ t: "gun", x: 6, y: 17.6, tub: true, dir: -1, len: 3 }, B(15, 20, 16, 19.6, 3.6, { win: true }), M(17.5, 12.5, 5, 1.5),
    { t: "tubes", x0: 21, x1: 27.5, y: 17.4, r: 1.1 }, { t: "gun", x: 24, y: 16, tub: true, len: 3 }],
});
// Gyoraitei: a small, light torpedo boat, a little bridge, a gun forward, two torpedoes aft.
export const gyoraitei = shipUnit({
  kind: "boat", hull: { x0: 5, x1: 29, top: 16, bottom: 20, keel: 22.5, bow: 8, base: 0.74, sheer: 1, ports: false },
  parts: [{ t: "tubes", x0: 6.5, x1: 13, y: 16.4, r: 0.9, far: true, side: -1 }, B(14.5, 19, 16.5, 19.6, 3.4, { win: true }), M(16.5, 13, 4),
    { t: "gun", x: 22, y: 17.6, tub: true, len: 3 }, { t: "tubes", x0: 6, x1: 13, y: 20.2, r: 1, side: 1 }],
});

// Carriers.
// Essex: a grey flight deck, the hangar openings, the long island with its bridges, the big funnel
// raked aft, the mast with its radar, twin 5-inch turrets fore and aft of the island.
export const essex = shipUnit({
  kind: "carrier", deck: "gun", elevators: [12, 4], openings: [[4, 8], [11, 15]], island: [17.5, 25], tall: true, funnel: [17.5, 21], mastX: 23, radar: true,
  turrets: [T(15.5, 18, -1, { w: 4, len: 3 }), T(27, 17.4, 1, { w: 4, len: 2.6 })],
});
// Illustrious: an armoured steel deck closing in the hangar, a small island with one funnel.
export const illustrious = shipUnit({
  kind: "carrier", deck: "gun", elevators: [10, 22], island: [18, 24], funnel: [19, 22], mastX: 23,
  turrets: [T(15, 18, -1, { w: 4, len: 3 })],
});
// Shōkaku: a wooden deck, a small island forward of amidships, the funnels curving down off the side.
export const shokaku = shipUnit({
  kind: "carrier", deck: "deck", elevators: [11, 17], island: [21, 25.5], mastX: 24, sideFunnels: [15, 18],
});

// Fleet oilers (05-supply-transport §3a): long and low, kingposts for the fuelling booms.
// Cimarron: the bridge house forward, the engine house and funnel aft.
export const cimarron = shipUnit({
  kind: "ship", hull: { top: 14.5, bottom: 20.5, keel: 24.5, bow: 6, base: 0.74 },
  parts: [{ t: "tubes", x0: 9, x1: 21, y: 17.4, r: 0.5 }, M(12, 17, 8), M(17, 17, 8), B(21, 25.5, 15.5, 19.5, 4.5, { win: true }), M(23, 11, 5),
    B(2, 9, 15, 19.5, 3.5, { win: true }), F(5, 16, 5.5, 1.8, 0.6)],
});
// Dale: the bridge amidships, the funnel aft.
export const dale = shipUnit({
  kind: "ship", hull: { top: 14.5, bottom: 20.5, keel: 24.5, bow: 6, base: 0.74 },
  parts: [{ t: "tubes", x0: 9, x1: 24, y: 17.4, r: 0.5 }, M(12, 17, 8), M(25, 17, 8), B(16.5, 21, 15.5, 19.5, 4.5, { win: true }), M(19, 11, 4),
    B(2, 9, 15, 19.5, 3.5, { win: true }), F(5, 16, 5.5, 1.8, 0.6)],
});
// Kazahaya: the bridge further forward under a tall mast, two funnel caps aft.
export const kazahaya = shipUnit({
  kind: "ship", hull: { top: 14.5, bottom: 20.5, keel: 24.5, bow: 6, base: 0.74 },
  parts: [{ t: "tubes", x0: 9, x1: 22, y: 17.4, r: 0.5 }, M(12, 17, 8), M(21, 17, 8), B(14, 18.5, 15.5, 19.5, 4.5, { win: true }), M(16, 11, 2, 2),
    B(2, 9, 15, 19.5, 3.5, { win: true }), F(4, 16, 5, 1.4, 0.4), F(6.8, 16, 5, 1.4, 0.4)],
});
// Dithmarschen-class Trossschiff: a bigger, warlike supply ship, the bridge forward of amidships, one
// broad capped funnel abaft it, a gun on the forecastle and the poop, a splinter camouflage on the side.
export const dithmarschen = shipUnit({
  kind: "ship", hull: { top: 14.5, bottom: 20.5, keel: 24.5, bow: 7, base: 0.7, sheer: 0.8, camo: [[7, 10], [15, 17], [24, 26]] },
  parts: [{ t: "tubes", x0: 6, x1: 18, y: 17.4, r: 0.5 }, M(8.5, 17, 7), M(22, 17, 7), B(17, 22, 15.5, 19.5, 5, { win: true }), M(19.5, 10.5, 3, 2),
    B(10, 15, 15.5, 19.5, 3), F(12.5, 16, 5.5, 2.2, 0.4), B(1.5, 6, 15, 19.5, 3), { t: "gun", x: 3, y: 15.4, dir: -1, len: 3, up: 1 },
    { t: "gun", x: 26.5, y: 16.6, len: 3, up: 1 }],
});
