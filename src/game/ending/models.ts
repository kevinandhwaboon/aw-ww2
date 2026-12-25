// 3D models for the campaign's ending (22-campaign §7a), built and lit like the battle scenes' machines
// (battle/angled/mesh.ts, 08-art-pipeline §18 "Polish"): the Missouri's great turret seen close from her
// deck, and the aircraft of the flyover, carrier fighters and four-engined heavy bombers.
//
// Model axes as in mesh.ts: x forward, y to the left (the near side is y negative), z up.

import { C, mix, shade, type TeamShades } from "../battle/colors";
import { box, circle, decalY, elevate, elevatePoint, extrudeY, loftZ, oriented, type Face, type V3, type View } from "../battle/angled/mesh";
import { beam, tube, type Ring } from "../battle/angled/shipModels";

type Poly = readonly (readonly [number, number])[];

/**
 * The US Navy's colors at the war's end: haze grey over a navy-blue hull. The ship models paint the
 * lower hull in `lo` and the upperworks in `mid` and `hi`.
 */
export function navyShades(): TeamShades {
  const haze = mix(C("battleSteel"), C("battleSkyLow"), 0.55);
  const navy = mix(mix(C("battleRoundel"), C("battleSeaDeep"), 0.62), C("battleSteelDark"), 0.42);
  return { hi: mix(haze, C("battleStar"), 0.4), mid: haze, lo: navy, deep: shade(navy, 0.7), cloth: haze, clothLo: shade(haze, 0.75) };
}

// ---- The turret over the ceremony ----

/** Seen from the deck beside it, swung a little toward the viewer so the face and all three guns show. */
export const TURRET_VIEW: View = { yaw: -0.3, pitch: 0.38 };

/** The gunhouse's roof: where the crew stand to watch. */
export const TURRET_ROOF = { back: -58, front: 24, half: 34, z: 36 } as const;

const GUN = { pivotX: 24, z: 17, spacing: 25, elevation: 0.33 } as const;
/** Where each barrel ends, for drawing the bore. */
export const MUZZLES: readonly V3[] = [1, 0, -1].map((g) => elevatePoint([152, g * GUN.spacing, GUN.z], GUN.pivotX, GUN.z, GUN.elevation));

/** Drawn in order: the barbette, the gunhouse, what's on it, then the guns from the far one to the near. */
export function turretLayers(T: TeamShades): Face[][] {
  const grey = mix(T.mid, T.hi, 0.35);
  const dark = shade(T.mid, 0.72);
  const deckBlue = mix(T.lo, T.mid, 0.35);
  const { back, half, z } = TURRET_ROOF;
  const barbette = [...loftZ(-18, circle(-8, 0, 33, 24), -2, circle(-8, 0, 33, 24), dark), ...loftZ(-2, circle(-8, 0, 35, 24), 0, circle(-8, 0, 35, 24), T.mid)];

  // The gunhouse: upright sides, a rounded-off back and the thick face plate sloping up and back.
  const foot: Poly = [[back + 6, -half], [30, -half], [40, -half + 8], [40, half - 8], [30, half], [back + 6, half], [back, half - 9], [back, -half + 9]];
  const top: Poly = [[back + 6, -half], [18, -half], [25, -half + 8], [25, half - 8], [18, half], [back + 6, half], [back, half - 9], [back, -half + 9]];
  const house: Face[] = loftZ(0, foot, z, top, grey);
  // Welded seams and the bolted strip along the foot of the near side.
  const seam = shade(grey, 0.62);
  const lit = mix(grey, T.hi, 0.6);
  for (const x of [-32, -8, 12]) {
    house.push(decalY(-half, [[x, 1], [x + 1, 1], [x + 1, z - 1], [x, z - 1]], seam), decalY(-half, [[x + 1, 1], [x + 2, 1], [x + 2, z - 1], [x + 1, z - 1]], lit));
  }
  house.push(decalY(-half, [[back + 7, 4], [28, 4], [28, 5], [back + 7, 5]], seam));
  // A ladder up the side, and an access door.
  for (const x of [-4, 1]) house.push(decalY(-half, [[x, 1], [x + 1, 1], [x + 1, z], [x, z]], T.deep));
  for (let h = 4; h < z; h += 4) house.push(decalY(-half, [[-4, h], [2, h], [2, h + 1], [-4, h + 1]], T.deep));

  // Fittings: the long rangefinder's armored hood, sight hoods, and life rafts lashed to the side.
  const fit: Face[] = [
    ...box(-52, -38, -half - 7, -half, 20, 32, grey),
    ...box(4, 11, -half - 4, -half, 14, 21, grey),
  ];
  fit.push(decalY(-half - 7.1, [[-49, 23], [-41, 23], [-41, 29], [-49, 29]], C("battleInk")), decalY(-half - 7.1, [[-48, 26], [-42, 26], [-42, 28], [-48, 28]], C("battleLens")));
  fit.push(decalY(-half - 4.1, [[5, 16], [10, 16], [10, 19], [5, 19]], C("battleInk")));
  const canvas = mix(C("battleSand"), C("battleKhaki"), 0.35);
  const raft = (x: number, y: number): Face[] => [
    ...extrudeY(-half - 3, -half, circle(x, y, 10, 14, 0.62), canvas),
    decalY(-half - 3.1, circle(x, y, 6.4, 12, 0.5), mix(C("battleWood"), C("battleInk"), 0.45)),
    ...[-4, 0, 4].map((d) => decalY(-half - 3.2, [[x + d, y - 3], [x + d + 1, y - 3], [x + d + 1, y + 3], [x + d, y + 3]], canvas)),
  ];
  fit.push(...raft(-20, 12), ...raft(-20, 25));

  // The roof: non-slip deck blue, ventilators, and a splinter shield round the light guns at the back.
  const roof: Face[] = [...loftZ(z, [[back + 8, -half + 3], [16, -half + 3], [22, -half + 9], [22, half - 9], [16, half - 3], [back + 8, half - 3]], z + 0.6, [[back + 8, -half + 3], [16, -half + 3], [22, -half + 9], [22, half - 9], [16, half - 3], [back + 8, half - 3]], deckBlue)];

  // Each gun: a black canvas blast bag at the port, then the barrel in three steps to its muzzle ring.
  const metal = mix(grey, C("battleSteel"), 0.35);
  const metalLo = shade(metal, 0.66);
  const bag = C("battleSteelDark");
  const gun = (y: number): Face[] => {
    const ring = (x: number, r: number): Ring => ({ x, ry: r, rz: r, zc: GUN.z });
    const parts = [
      ...tube([ring(46, 6), ring(40, 7.6), ring(30, 8.6)], bag, shade(bag, 0.8), 14),
      ...tube([ring(74, 5), ring(44, 5.4)], metal, metalLo, 14),
      ...tube([ring(112, 3.7), ring(74, 4.3)], metal, metalLo, 14),
      ...tube([ring(147, 2.8), ring(112, 3.4)], metal, metalLo, 14),
      ...tube([ring(152, 3.5), ring(147, 3.2)], lit, metal, 14),
    ].map((f) => ({ ...f, points: f.points.map((q) => [q[0], q[1] + y, q[2]] as V3) }));
    return elevate(parts, GUN.pivotX, GUN.z, GUN.elevation);
  };
  return [barbette, house, fit, roof, gun(GUN.spacing), gun(0), gun(-GUN.spacing)];
}

// ---- The flyover's aircraft ----

/** Flying across to the right, a little toward the viewer, seen from just above: the wings' markings show. */
export const FLYOVER_VIEW: View = { yaw: -0.42, pitch: 0.5 };

export interface AircraftModel {
  /** Drawn in order: the far wing, the body, then the near wing. */
  readonly layers: readonly (readonly Face[])[];
  /** The middle of each propeller, far side first. */
  readonly props: readonly V3[];
  readonly propRadius: number;
}

interface Chord {
  /** Leading and trailing edge. */
  readonly lead: number;
  readonly trail: number;
  readonly y: number;
  readonly z: number;
}

/** A tapered wing or tailplane from its root to its tip, `thick` deep at the root. */
function wing(root: Chord, tip: Chord, thick: number, upper: string, lower: string): Face[] {
  const at = (c: Chord, x: number, dz: number): V3 => [x, c.y, c.z + dz];
  const t = thick / 2;
  const u = t * 0.5;
  const inside: V3 = [(root.lead + root.trail + tip.lead + tip.trail) / 4, (root.y + tip.y) / 2, (root.z + tip.z) / 2];
  return [
    oriented([at(root, root.lead, t), at(tip, tip.lead, u), at(tip, tip.trail, u), at(root, root.trail, t)], upper, inside),
    oriented([at(root, root.lead, -t), at(tip, tip.lead, -u), at(tip, tip.trail, -u), at(root, root.trail, -t)], lower, inside),
    oriented([at(root, root.lead, t), at(tip, tip.lead, u), at(tip, tip.lead, -u), at(root, root.lead, -t)], upper, inside),
    oriented([at(root, root.trail, t), at(tip, tip.trail, u), at(tip, tip.trail, -u), at(root, root.trail, -t)], lower, inside),
    oriented([at(tip, tip.lead, u), at(tip, tip.trail, u), at(tip, tip.trail, -u), at(tip, tip.lead, -u)], upper, inside),
  ];
}

function starOutline(cx: number, cy: number, r: number): Poly {
  return Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const q = i % 2 === 0 ? r : r * 0.42;
    return [cx + Math.cos(a) * q, cy + Math.sin(a) * q] as const;
  });
}

/** The US aircraft marking of 1945, without lettering: a white star on a blue disc between white bars. */
function insignia(cx: number, cy: number, r: number, face: (outline: Poly, color: string, lift: number) => Face): Face[] {
  const white = C("battleStar");
  return [
    face([[cx - r * 2, cy - r * 0.35], [cx + r * 2, cy - r * 0.35], [cx + r * 2, cy + r * 0.35], [cx - r * 2, cy + r * 0.35]], white, 0),
    face(circle(cx, cy, r, 12), C("battleRoundel"), 0.6),
    face(starOutline(cx, cy, r), white, 1.2),
  ];
}
/** The marking on the near side of the body at y. */
const onSide = (y: number, x: number, z: number, r: number) => insignia(x, z, r, (o, color, lift) => decalY(y - lift, o, color));
/** The marking on top of the far wing, its bars running along the wing. */
const onWing = (x: number, y: number, z: number, r: number) =>
  insignia(y, x, r, (o, color, lift) => ({ points: o.map(([yy, xx]) => [xx, yy, z + lift] as V3), color, decal: true, facing: [0, 0, 1] }));

/** A carrier fighter: a stubby radial-engined body, square-cut wings, in the Navy's glossy sea blue. */
export function carrierFighter(): AircraftModel {
  const blue = mix(mix(C("battleRoundel"), C("battleSeaDeep"), 0.65), C("battleSea"), 0.22);
  const under = shade(blue, 0.72);
  const ring = (x: number, r: number, zc = 0): Ring => ({ x, ry: r * 0.86, rz: r, zc });
  const far = [
    ...wing({ lead: 9, trail: -4, y: 2, z: -1 }, { lead: 5.5, trail: -3, y: 21, z: 1 }, 1.6, blue, under),
    ...onWing(1, 13, 0.6, 3.4),
    ...wing({ lead: -12, trail: -17, y: 0, z: 1 }, { lead: -13.5, trail: -17, y: 8, z: 1 }, 0.8, blue, under),
  ];
  const body = [
    ...tube([ring(12, 4.4), ring(5, 4.8), ring(-4, 4, 0.2), ring(-12, 2.2, 0.8), ring(-18, 0.9, 1)], blue, under, 12),
    ...tube([ring(17, 3.4), ring(16, 4.4), ring(12, 4.5)], mix(blue, C("battleStar"), 0.25), under, 12),
    ...extrudeY(-0.5, 0.5, [[-11, 2], [-18, 1], [-18.5, 9], [-15, 9.5]], blue),
    ...onSide(-3.6, -7, 0.8, 2.2),
  ];
  const canopy = [...loftZ(3.6, [[5, -1.8], [5, 1.8], [-5, 1.6], [-5, -1.6]], 7, [[2.5, -1.1], [2.5, 1.1], [-3, 1], [-3, -1]], C("battleLens"))];
  const near = [
    ...wing({ lead: 9, trail: -4, y: -2, z: -1 }, { lead: 5.5, trail: -3, y: -21, z: 1 }, 1.6, blue, under),
    ...wing({ lead: -12, trail: -17, y: 0, z: 1 }, { lead: -13.5, trail: -17, y: -8, z: 1 }, 0.8, blue, under),
  ];
  return { layers: [far, body, canopy, near], props: [[18, 0, 0]], propRadius: 6.5 };
}

/** A four-engined heavy bomber: a long bare-metal tube with a glazed nose and slender wings. */
export function heavyBomber(): AircraftModel {
  const metal = mix(C("battleSteel"), C("battleSnow"), 0.66);
  const under = mix(metal, C("battleShadeTint"), 0.3);
  const panel = shade(metal, 0.86);
  const ring = (x: number, r: number, zc = 0): Ring => ({ x, ry: r, rz: r, zc });
  const side = (s: 1 | -1): Face[] => [
    ...wing({ lead: 16, trail: -5, y: s * 4, z: 0 }, { lead: 6, trail: -2, y: s * 64, z: 4 }, 2.6, metal, under),
    // The flaps, a shade darker, along the trailing edge.
    ...wing({ lead: 0, trail: -5.2, y: s * 5, z: 0.5 }, { lead: 0, trail: -3.8, y: s * 34, z: 2.4 }, 2.2, panel, under),
  ];
  const nacelle = (y: number): Face[] => {
    const z = Math.abs(y) * 0.066 - 0.8;
    const at = tube([ring(22, 2.2, z), ring(20.5, 3.2, z), ring(10, 3.2, z), ring(-1, 1.2, z + 0.6)], metal, under, 10);
    const cowl = tube([ring(22.4, 1.6, z), ring(22, 2.4, z)], C("battleSteelDark"), C("battleSteelDark"), 10);
    return [...at, ...cowl].map((f) => ({ ...f, points: f.points.map((q) => [q[0], q[1] + y, q[2]] as V3) }));
  };
  const tail = (s: 1 | -1) => wing({ lead: -35, trail: -45, y: s * 1, z: 1 }, { lead: -39, trail: -45, y: s * 21, z: 1 }, 1.4, metal, under);
  const body = [
    ...tube([ring(39, 5.8), ring(34, 6.2), ring(-6, 6.2), ring(-26, 4.8, 0.6), ring(-42, 2.4, 1), ring(-48, 1, 1.2)], metal, under, 14),
    ...tube([ring(45, 2.4, -0.4), ring(43, 4.4, -0.2), ring(39, 5.8)], C("battleLens"), mix(C("battleLens"), C("battleShadeTint"), 0.35), 12),
    ...extrudeY(-0.8, 0.8, [[-27, 4], [-46, 2], [-49, 20], [-43, 21], [-38, 13]], metal),
    ...onSide(-5.6, -18, 1, 4),
  ];
  // Gun turrets on the spine, front and back.
  const turrets = [...loftZ(6, circle(26, 0, 2.6, 8), 8, circle(26, 0, 1.8, 8), panel), ...loftZ(5, circle(-20, 0, 2.4, 8), 7, circle(-20, 0, 1.6, 8), panel)];
  turrets.push(...beam([28, 0, 7.4], [33, 0, 7.8], 0.8, 0.8, C("battleSteelDark")));
  return {
    layers: [[...side(1), ...onWing(3, 46, 3.6, 5), ...tail(1)], nacelle(38), nacelle(19), body, turrets, [...tail(-1), ...side(-1)], nacelle(-19), nacelle(-38)],
    props: [38, 19, -19, -38].map((y) => [23.5, y, Math.abs(y) * 0.066 - 0.8] as V3),
    propRadius: 8.5,
  };
}
