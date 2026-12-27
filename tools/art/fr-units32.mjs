// French Army land units of 1940 at 32x32 in a top-down 3/4 view, two idle frames each, facing right
// (08-art-pipeline §17, 26-scenarios-sedan §1). Vehicles carry the tricolour cockade, France's own
// marking of 1940, and nothing else (§12). What tells them apart: the Adrian helmet with its comb
// crest, the greatcoat with its skirts buttoned back, the long Berthier rifle, the rounded cast
// turrets with a cupola instead of a hatch, the Somua's armoured skirts, and the Char B1 bis: tracks
// running right round a tall hull with a 75mm gun in its nose.
//
// France has no Tank Destroyer, Rocket Artillery or Mobile AA here: it fielded none on the map.
import { adrian, arches, berthier, cockade, finish, grille, hands, overlay, sprite, track, wheelsInWells } from "./kit32.mjs";
import { towedGun } from "./guns32.mjs";

const frames = (draw) => [draw(0), draw(1)];

/**
 * A standing French soldier: puttees over ankle boots, the long greatcoat with its front skirts
 * buttoned back off the legs, leather belt and braces, a haversack, and the Adrian helmet.
 */
function poilu(frame, { arms = true } = {}) {
  const s = sprite();
  const [left, right] = frame ? [8, 18] : [10, 16];
  for (const lx of [left, right]) {
    s.rect(lx, 23, lx + 4, 28, "canvas", 3);
    for (let y = 25; y <= 28; y += 2) s.fill(lx, y, lx + 4, y, "canvas", 4);
    s.rect(lx - 1, 29, lx + 4, 31, "leather", 2);
  }
  s.rect(4, 15, 9, 22, "canvas", 2, true);
  // The greatcoat: down to the knee at the back, cut away in front of the legs.
  s.poly([[8, 15], [22, 15], [22, 24], [24, 27], [20, 26], [15, 23], [11, 27], [6, 27], [8, 23]], "team", 1);
  s.line(15, 16, 15, 22, "team", 3);
  s.dot(17, 17, "metal", 0).dot(17, 19, "metal", 0);
  s.line(11, 15, 11, 20, "leather", 1).line(20, 15, 20, 20, "leather", 1);
  s.fill(9, 21, 21, 22, "leather", 2).fill(11, 20, 13, 22, "leather", 1).fill(17, 20, 19, 22, "leather", 1);
  s.oval(15.5, 12.5, 4.6, 3.2, "skin", 1);
  s.dot(18, 12, "metal", 4).dot(19, 12, "metal", 4).dot(17, 14, "skin", 3);
  adrian(s);
  if (arms) s.rect(7, 15, 10, 22, "team", 2).rect(20, 15, 23, 21, "team", 2);
  return s;
}

const rifleman = (frame) => overlay(finish(poilu(frame)), berthier(), hands());

function boysRifle(frame) {
  // The Boys anti-tank rifle, lent by the British to French infantry in 1940: a long thin barrel
  // with a round muzzle brake, a box magazine on top and a padded butt, on the shoulder.
  const s = poilu(frame, { arms: false });
  s.rect(20, 15, 23, 18, "team", 2);
  const t = sprite();
  t.rect(0, 11, 3, 16, "leather", 1);
  t.rect(4, 12, 10, 14, "metal", 2, true);
  t.rect(11, 11, 17, 14, "metal", 1, true);
  t.rect(12, 7, 14, 10, "metal", 3);
  t.rect(14, 15, 15, 18, "darkwood", 0);
  t.rect(18, 12, 28, 12, "metal", 1);
  t.oval(29.5, 12, 1.7, 1.9, "metal", 2);
  t.line(23, 13, 22, 19, "metal", 2);
  return overlay(finish(s), finish(t, false), hands([[15, 18], [21, 15]]));
}

function brandt(frame) {
  // The Brandt 81mm mle 27/31, the mortar everyone copied: baseplate, tube, bipod with its spring box.
  const m = sprite();
  m.rect(13, 28, 25, 30, "metal", 2);
  m.line(23, 17, 28, 29, "metal", 1).line(23, 17, 23, 29, "metal", 2);
  m.bar(16, 27, 26, 4, 3, "metal", 1);
  m.rect(20, 14, 23, 16, "metal", 3);
  const s = sprite();
  if (frame === 0) {
    s.rect(1, 22, 12, 29, "team", 2);
    s.rect(0, 28, 6, 31, "leather", 3);
    s.rect(2, 13, 12, 23, "team", 1, true);
    s.line(4, 14, 9, 21, "leather", 1);
    s.oval(7, 10.5, 4, 3, "skin", 1);
    s.dot(9, 10, "metal", 4);
    adrian(s, 7, 4, 8, 4.2);
    s.rect(10, 15, 16, 18, "team", 2);
    s.oval(17, 17, 1.6, 1.4, "skin", 1);
  } else {
    s.rect(1, 22, 13, 30, "team", 2);
    s.rect(0, 28, 6, 31, "leather", 3);
    s.rect(2, 17, 13, 24, "team", 1, true);
    adrian(s, 8, 13, 17, 4.4);
    s.oval(3, 16, 1.6, 1.4, "skin", 1).oval(13, 16, 1.6, 1.4, "skin", 1);
  }
  return overlay(finish(m, false), finish(s));
}

function panhard(frame) {
  // Panhard 178: a boxy hull on four big wheels, a sloped nose, and a tall square turret with its 25mm.
  const s = sprite();
  const dip = frame;
  const wheels = [[7, 26.5, 4], [24, 26.5, 4]];
  s.rect(1, 18 + dip, 31, 24 + dip, "team", 3);
  arches(s, wheels);
  s.poly([[1, 12 + dip], [23, 12 + dip], [31, 18 + dip], [1, 18 + dip]], "team", 1);
  s.fill(24, 14 + dip, 26, 15 + dip, "ink", 0);
  grille(s, 2, 6, 13 + dip, 16 + dip);
  s.poly([[8, 12 + dip], [9, 4 + dip], [19, 4 + dip], [21, 12 + dip]], "team", 1).shadow();
  s.fill(9, 4 + dip, 18, 4 + dip, "team", 0);
  cockade(s, 13, 8 + dip, 2.6);
  s.rect(20, 7 + dip, 31, 7 + dip, "metal", 2);
  wheelsInWells(s, wheels, frame);
  return finish(s);
}

function lorraine(frame) {
  // Lorraine 38L: a low tracked carrier, three pairs of road wheels, the driver's box at the front and
  // the riflemen in the open bed behind it. It stands in for the Halftrack.
  const s = sprite();
  const dip = frame;
  track(s, frame, { left: 1, right: 30, top: 24, wheels: [5, 9.5, 14, 18.5, 23, 27], r: 2 });
  s.rect(1, 18 + dip, 30, 24 + dip, "team", 3);
  cockade(s, 23, 20 + dip, 2.4);
  s.rect(1, 13 + dip, 18, 21 + dip, "team", 1, true);
  s.fill(2, 13 + dip, 17, 14 + dip, "team", 4);
  for (const hx of [5, 13]) {
    s.oval(hx, 13 + dip, 2.4, 1.8, "skin", 1);
    adrian(s, hx, 8 + dip, 11 + dip, 2.7);
  }
  s.poly([[19, 11 + dip], [27, 11 + dip], [30, 18 + dip], [19, 18 + dip]], "team", 1);
  s.fill(23, 13 + dip, 27, 14 + dip, "ink", 0);
  return finish(s);
}

/** A rounded cast turret with its domed cupola, as every French tank of 1940 had. */
function castTurret(s, cx, cy, rx, ry, dip) {
  s.oval(cx, cy + dip, rx, ry, "team", 1, true).shadow();
  s.oval(cx - 1, cy - ry + 0.5 + dip, 2.2, 1.7, "team", 0, true);
}

function r35(frame) {
  // Renault R35: a short, tall cast hull on five wheels, a little round turret, the stubby 37mm.
  const s = sprite();
  const dip = frame;
  track(s, frame, { left: 3, right: 28, top: 23, wheels: [6.5, 11, 15.5, 20, 25], r: 2.3 });
  s.poly([[4, 13 + dip], [20, 13 + dip], [27, 18 + dip], [28, 23 + dip], [3, 23 + dip]], "team", 2);
  s.fill(5, 14 + dip, 19, 14 + dip, "team", 0);
  grille(s, 5, 8, 15 + dip, 19 + dip);
  s.fill(22, 17 + dip, 24, 17 + dip, "ink", 0);
  castTurret(s, 14, 10, 5.5, 4.5, dip);
  cockade(s, 13, 10 + dip, 2.4);
  s.rect(19, 10 + dip, 25, 11 + dip, "metal", 2);
  return finish(s);
}

function somua(frame) {
  // Somua S35: a long rounded cast hull, armoured skirts hiding the suspension over a row of small
  // wheels, and the APX turret with the long 47mm.
  const s = sprite();
  const dip = frame;
  track(s, frame, { left: 0, right: 31, top: 23, wheels: [4, 8, 12, 16, 20, 24, 28], r: 1.8 });
  s.rect(1, 18 + dip, 30, 25 + dip, "team", 2, true);
  for (const x of [8, 15, 22]) s.line(x, 19 + dip, x, 24 + dip, "team", 3);
  s.poly([[1, 12 + dip], [22, 11 + dip], [29, 14 + dip], [30, 18 + dip], [1, 18 + dip]], "team", 1);
  grille(s, 2, 7, 13 + dip, 16 + dip);
  s.fill(24, 14 + dip, 26, 14 + dip, "ink", 0);
  castTurret(s, 15, 9, 6.5, 4.8, dip);
  cockade(s, 13, 9 + dip, 2.6);
  s.rect(21, 8 + dip, 31, 9 + dip, "team", 2).shadow();
  return finish(s);
}

function b1bis(frame) {
  // Char B1 bis: the tracks run right round a tall hull, a 75mm howitzer sits low in the nose, and the
  // small turret on top has the 47mm.
  const s = sprite();
  const dip = frame;
  s.poly([[0, 17], [4, 12], [26, 12], [31, 17], [31, 26], [28, 30], [3, 30], [0, 26]], "rubber", 3);
  for (let x = 4 + frame; x < 28; x += 3) s.dot(x, 13, "rubber", 0);
  for (let i = 0; i < 9; i++) {
    s.oval(4 + i * 2.9, 28.2, 1.3, 1.3, "metal", 1);
    s.dot(4 + i * 2.9 + (frame ? 1 : 0), 28, "metal", 3);
  }
  s.poly([[3, 17 + dip], [6, 15 + dip], [25, 15 + dip], [29, 18 + dip], [28, 26 + dip], [4, 26 + dip]], "team", 2);
  s.rect(9, 18 + dip, 13, 24 + dip, "team", 3);
  s.dot(12, 21 + dip, "metal", 0);
  cockade(s, 19, 20 + dip);
  s.rect(5, 9 + dip, 27, 13 + dip, "team", 1, true);
  grille(s, 6, 10, 10 + dip, 12 + dip);
  // The hull 75, short and thick, below the turret.
  s.rect(25, 14 + dip, 31, 17 + dip, "metal", 2, true);
  s.dot(31, 15 + dip, "metal", 4);
  castTurret(s, 16, 6.5, 5, 4, dip);
  s.rect(21, 6 + dip, 29, 7 + dip, "metal", 2).shadow();
  return finish(s);
}

export const units = [
  { code: "IN", name: "Infantry", real: "Poilu with a Berthier rifle", frames: frames(rifleman) },
  { code: "AI", name: "Assault Infantry", real: "Boys anti-tank rifle team", frames: frames(boysRifle) },
  { code: "MO", name: "Mortar Team", real: "Brandt 81mm mle 27/31", frames: frames(brandt) },
  { code: "RC", name: "Recon", real: "Panhard 178", frames: frames(panhard) },
  { code: "HT", name: "Halftrack", real: "Lorraine 38L", frames: frames(lorraine) },
  { code: "LT", name: "Light Tank", real: "Renault R35", frames: frames(r35) },
  { code: "MT", name: "Medium Tank", real: "Somua S35", frames: frames(somua) },
  { code: "HV", name: "Heavy Tank", real: "Char B1 bis", frames: frames(b1bis) },
  { code: "AR", name: "Artillery", real: "Canon de 75 mle 1897/33", frames: towedGun("fr", "AR").frames },
  { code: "FK", name: "Flak Gun", real: "75mm CA mle 1936", frames: towedGun("fr", "FK").frames },
];

for (const u of units) for (const f of u.frames) {
  if (f.length !== 32 || f.some((r) => r.length !== 32)) throw new Error(`${u.code}: not 32x32`);
}
