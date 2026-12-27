// 3D models for the other land machines in battle scenes, drawn turned 5° toward the viewer like
// the tanks (mesh.ts, 08-art-pipeline §18): recon vehicles, halftracks, Mobile AA, flak guns,
// howitzers, rocket launchers and the bunker. The crews stay sprites, drawn between a model's
// parts: a model's `far` parts go behind its crew and its `near` parts in front of them.
// US: Willys jeep, M3 halftrack, M16 quad .50, 90mm M2, 105mm M2A1, T34 Calliope.
// Germany: R75 motorcycle and sidecar, Sd.Kfz. 251, Flakvierling, 88mm Flak, leFH 18, Nebelwerfer 41.
// Soviet Union: the BM-13 Katyusha; its other machines are the US ones, which the Red Army received
// by the thousand, with the red star in place of the white (`mark`).
// UK (and Canada): Daimler armoured car, Universal Carrier, Crusader AA Mk II, Bofors 40mm,
// 25-pounder, Land Mattress, each with the RAF roundel where it carries a marking.
// Every nation: the Supply Truck, a three-axle army lorry with an open bed of supplies.

import { C, mix, type TeamShades } from "../colors";
import { barrel, beam, box, circle, decalX, decalY, decalZ, elevate, elevatePoint, extrudeX, extrudeY, loftZ, wheel, type Face, type V3 } from "./mesh";
import { camoDecals, cockadeDecal, companyDecal, crossDecal, redStarDecal, roadWheel, roundelDecal, running, sherman, starDecal, type Marking } from "./models";

/** A machine's parts, drawn in order with the crew between them, and the points the rig needs. */
export interface Built<A extends string> {
  /** Behind the crew. */
  readonly far: readonly Face[];
  /** In front of the crew: the near side of an open hull, near wheels. */
  readonly near: readonly Face[];
  /** In front of a second crewman sitting nearer still (the sidecar gunner). */
  readonly front?: readonly Face[];
  readonly at: Readonly<Record<A, V3>>;
}

type Poly = (readonly [number, number])[];

const rubber = () => C("battleRubber");
const steel = () => C("battleSteel");
const steelDark = () => C("battleSteelDark");
const olive = () => C("battleOlive");
const ink = () => C("battleInk");
const glass = (t: TeamShades) => mix(C("battleSkyLow"), t.lo, 0.2);

/** A road tire: black rubber, a steel hub. */
const tire = (x: number, y: number, z: number, r: number, w = 3) => wheel(x, y, z, r, w, rubber(), steel());

/**
 * An open hull's dark inside, seen from above. A shape rather than a marking, so the near wall
 * hides it where it should.
 */
const inside = (z: number, outline: Poly): Face => ({ points: outline.map(([x, y]) => [x, y, z] as V3), color: mix(ink(), C("battleSteelDark"), 0.3) });

// ---- Recon ----

/** Willys jeep: a flat-sided tub, flat hood with a star, upright windshield, pedestal .30 cal. */
export function willys(t: TeamShades, shake = 0, mark = C("battleStar")): Built<"gunner" | "driver" | "grip" | "fore" | "muzzle"> {
  const far: Face[] = [];
  const near: Face[] = [];
  // The tub side with its cut-out beside the seats.
  const side: Poly = [[-31, 7], [6, 7], [6, 19], [4, 19], [2, 15], [-6, 15], [-8, 19], [-31, 19]];
  far.push(...tire(-18, 10.5, 7, 7), ...tire(23, 10.5, 7, 7));
  far.push(...box(-31, 6, -10, 10, 7, 9, t.lo));
  far.push(...extrudeY(9, 10, side, t.mid));
  far.push(...box(-32, -31, -10, 10, 7, 19, t.mid));
  // Seats and the rear bench, the hood with a star on top, the cowl and the grille.
  far.push(...box(-3, 4, 2, 8, 9, 13, C("battleLeather")), ...box(-3, 4, -8, -2, 9, 13, C("battleLeather")));
  far.push(...box(-29, -20, -8, 8, 9, 13, C("battleLeather")));
  far.push(...box(5, 7, -10, 10, 7, 20, t.mid));
  far.push(...extrudeY(-9, 9, [[6, 8], [35, 8], [35, 17], [6, 18]], t.mid));
  far.push(starDecal(-9.05, 22, 12.5, 3.2, mark));
  far.push(decalZ(17.6, Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 5 : 2.1;
    return [21 + Math.cos(a) * r, Math.sin(a) * r] as const;
  }), mark));
  for (let k = 0; k < 5; k++) far.push(decalX(35.05, [[-6 + k * 3, 10], [-5 + k * 3, 10], [-5 + k * 3, 16], [-6 + k * 3, 16]], ink()));
  far.push(...box(33, 36, -9, -6, 13, 16, C("battleSkyLow")), ...box(33, 36, 6, 9, 13, 16, C("battleSkyLow")));
  far.push(...box(8, 36, 9, 13, 14, 15, t.lo));
  // Windshield frame and glass, a spare wheel and jerrycan on the back, the whip antenna.
  far.push(...extrudeX(-35, -32, circle(3, 14, 6.5, 12), rubber()), ...extrudeX(-35.4, -34.6, circle(3, 14, 3, 8), steel()));
  far.push(...box(-35, -32, -9, -4, 8, 16, olive()));
  far.push(...box(-31.5, -30.8, 8, 8.7, 19, 50, steelDark()));
  // The pedestal and its M1919: receiver, perforated jacket, ammunition can.
  const g = -shake;
  far.push(...box(-5, -3, -1, 1, 9, 30, steelDark()));
  far.push(...box(-12 + g, 0 + g, -1.5, 1.5, 30, 33.5, steelDark()));
  far.push(...barrel(0 + g, 14 + g, 0, 32, 1.2, steelDark()), ...barrel(14 + g, 18 + g, 0, 32, 0.6, steelDark()));
  far.push(...box(-9 + g, -4 + g, -4.5, -1.5, 27, 31, olive()));
  // In front of the crew: the windshield, the tub's near wall, fender and wheels.
  near.push(...box(7, 8, -10, -9, 19, 31, t.lo), ...box(7, 8, 9, 10, 19, 31, t.lo), ...box(7, 8, -10, 10, 30, 31, t.lo));
  near.push(...box(7.2, 7.8, -9, 9, 19, 30, glass(t)));
  near.push(...extrudeY(-10, -9, side, t.mid));
  near.push(...box(8, 36, -13, -9, 14, 15, t.lo));
  near.push(...tire(-18, -10.5, 7, 7), ...tire(23, -10.5, 7, 7));
  return { far, near, at: { gunner: [-17, 0, 2], driver: [0, 5, 13], grip: [-9 + g, 0, 32], fore: [-1 + g, 0, 31], muzzle: [18 + g, 0, 32] } };
}

/**
 * R75 motorcycle with its sidecar on the near side; an MG 34 on the sidecar's nose. `cross`: the
 * Balkenkreuz on the sidecar, for Germany only (Japan's recon uses this shape unmarked).
 */
export function r75(t: TeamShades, shake = 0, cross = true): Built<"rider" | "bars" | "gunner" | "grip" | "fore" | "muzzle"> {
  const far: Face[] = [];
  const near: Face[] = [];
  // The bike, on the far side: spoked wheels, frame, boxer engine, tank, saddle, fork, headlight.
  far.push(...wheel(-18, 4, 7, 7, 2, rubber(), steel()), ...wheel(18, 4, 7, 7, 2, rubber(), steel()));
  far.push(...extrudeY(3.4, 4.6, [[-18, 7], [0, 15], [18, 7], [16, 6], [0, 12], [-16, 6]], steelDark()));
  far.push(...box(-6, 2, 1, 7, 7, 13, steelDark()), ...box(-4, 0, -1, 9, 8, 11, steel()));
  far.push(...box(-4, 10, 2, 6, 15, 20, t.mid));
  far.push(...box(-13, -6, 2.5, 5.5, 17, 19, C("battleLeather")));
  far.push(...extrudeY(3.4, 4.6, [[11, 24], [13, 24], [19, 7], [17, 7]], steel()));
  far.push(...box(14, 18, 2, 6, 20, 24, steelDark()), ...box(10, 12, -2, 10, 26, 27, steelDark()));
  far.push(...extrudeY(2.5, 5.5, [[-26, 10], [-24, 14], [-12, 14], [-12, 13], [-23, 13], [-25, 10]], t.mid));
  // In front of the rider, the sidecar: a boat-shaped tub, its spare wheel on the back, the MG on a
  // post at the nose.
  const plan: Poly = [[-26, -12], [4, -12], [14, -8], [4, -4], [-26, -4]];
  near.push(...loftZ(5, plan, 14, plan, t.mid));
  near.push(inside(14.05, [[-22, -11], [0, -11], [6, -8], [0, -5], [-22, -5]]));
  near.push(...extrudeX(-29, -26, circle(-8, 10, 4.5, 10), rubber()));
  const g = -shake;
  near.push(...box(5, 7, -9, -7, 14, 20, steelDark()));
  near.push(...box(-6 + g, -1 + g, -9, -7, 19, 22, rubber()));
  near.push(...box(-1 + g, 4 + g, -9, -7, 19.5, 22, steelDark()));
  near.push(...barrel(4 + g, 16 + g, -8, 21, 1, steelDark()), ...box(10 + g, 11 + g, -8.5, -7.5, 22, 24, steelDark()));
  // In front of the gunner: the sidecar's near wall and wheel.
  const front: Face[] = [...box(-25, 4, -12.6, -12, 5, 12, t.mid), ...wheel(-2, -13.5, 5, 5, 2, rubber(), steel())];
  if (cross) front.push(...crossDecal(-12.65, -15, 8.5, 3));
  return { far, near, front, at: { rider: [-7, 4, 4], bars: [12, 4, 26], gunner: [-13, -8, 7], grip: [-2 + g, -8, 21], fore: [5 + g, -8, 21], muzzle: [16 + g, -8, 21] } };
}

/**
 * Daimler armoured car: four big wheels evenly spaced under a low hull that slopes down at both
 * ends, mudguards over the wheels, and a small two-man turret with the 2-pounder and a coaxial Besa.
 */
/**
 * The Daimler armoured car, with the RAF roundel, or Free France's tricolour roundel; with Italy's
 * company rectangle instead, it stands in for the AB 41.
 */
export function daimler(t: TeamShades, mark: "roundel" | "cockade" | "company" = "roundel"): Built<"commander" | "muzzle"> {
  const far: Face[] = [];
  far.push(...tire(-15, 13, 6.5, 6.5), ...tire(15, 13, 6.5, 6.5));
  far.push(...box(-22, 22, -9, 9, 6, 8, steelDark()));
  const low: Poly = [[-24, -12], [22, -12], [26, -8], [26, 8], [22, 12], [-24, 12]];
  const high: Poly = [[-19, -11], [16, -11], [21, -7], [21, 7], [16, 11], [-19, 11]];
  far.push(...loftZ(7, low, 18, high, t.mid));
  const decal = { roundel: () => roundelDecal(-11.6, -2, 12.5, 3), cockade: () => cockadeDecal(-11.6, -2, 12.5, 3), company: () => companyDecal(-11.6, -3, 12.5, 7, 3.6) };
  far.push(...decal[mark]());
  far.push(decalX(23.6, [[-6, 13], [6, 13], [6, 14], [-6, 14]], ink()));
  for (const x of [-15, 15]) far.push(...box(x - 7, x + 7, -15.5, -12, 13, 14, t.lo), ...box(x - 7, x + 7, 12, 15.5, 13, 14, t.lo));
  far.push(...tire(-15, -13, 6.5, 6.5), ...tire(15, -13, 6.5, 6.5));
  // The turret, its mantlet, the 2-pounder with the Littlejohn adaptor and the coaxial Besa.
  far.push(...loftZ(18, circle(-3, 0, 8.5, 12), 25, circle(-3, 0, 7.4, 12), t.mid));
  far.push(...box(4, 7, -3.5, 3.5, 19, 24, t.lo));
  far.push(...barrel(6, 30, 0, 21.5, 0.9, steelDark()), ...barrel(27, 31, 0, 21.5, 1.3, steelDark()));
  far.push(...barrel(6, 12, 2.4, 20.2, 0.5, steelDark()));
  far.push(...loftZ(25, circle(-5, 2.5, 3, 8), 26, circle(-5, 2.5, 2.8, 8), t.lo));
  return { far, near: [], at: { commander: [-5, 2.5, 26], muzzle: [12, 2.4, 20.2] } };
}

/** Panhard 178: a boxy hull on four big wheels, a sloped nose, and a tall square-sided turret with the 25mm. */
export function panhard(t: TeamShades): Built<"commander" | "muzzle"> {
  const far: Face[] = [];
  far.push(...tire(-17, 13, 7, 7), ...tire(17, 13, 7, 7));
  far.push(...box(-25, 25, -9, 9, 6, 9, steelDark()));
  far.push(...extrudeY(-12, 12, [[-28, 8], [24, 8], [29, 12], [18, 19], [-26, 19], [-29, 14]], t.mid));
  // The rear engine deck and its louvres, the driver's visor in the glacis.
  for (let x = -25; x < -13; x += 3) far.push(decalY(-12.05, [[x, 13], [x + 1, 13], [x + 1, 17], [x, 17]], t.lo));
  far.push(...box(17, 20, -5, 5, 15, 19, t.lo));
  for (const x of [-17, 17]) far.push(...box(x - 8, x + 8, -16, -12, 14, 15, t.lo), ...box(x - 8, x + 8, 12, 16, 14, 15, t.lo));
  far.push(...tire(-17, -13, 7, 7), ...tire(17, -13, 7, 7));
  const low: Poly = [[-12, -9], [6, -9], [10, -5], [10, 5], [6, 9], [-12, 9]];
  const high: Poly = [[-9, -7], [4, -7], [7, -4], [7, 4], [4, 7], [-9, 7]];
  far.push(...loftZ(19, low, 30, high, t.mid));
  far.push(...cockadeDecal(-8.4, -3, 24.5, 3));
  far.push(...box(7, 11, -4, 4, 21, 27, t.lo));
  far.push(...barrel(10, 34, 0, 24, 0.9, steelDark()), ...barrel(10, 16, 2.6, 23, 0.5, steelDark()));
  far.push(...loftZ(30, circle(-3, 2, 3.2, 8), 31.5, circle(-3, 2, 2.9, 8), t.lo));
  return { far, near: [], at: { commander: [-3, 2, 31.5], muzzle: [16, 2.6, 23] } };
}

// ---- Halftracks ----

/**
 * Lorraine 38L, France's armored carrier of 1940: fully tracked, three pairs of road wheels on leaf
 * springs, the driver's box in front with a machine gun over it, and the riflemen in the high box
 * behind. It is the French Halftrack (26-scenarios-sedan §1).
 */
export function lorraine(t: TeamShades): Built<"muzzle" | "troop0" | "troop1" | "troop2"> {
  const far: Face[] = [];
  far.push(...running(-30, 28, 11, 8, 13, t.lo));
  far.push(...wheel(26, -13.6, 6.5, 4, 1.2, steelDark(), steel()), ...wheel(-28, -13.6, 6, 3.6, 1.2, steel(), steelDark()));
  for (let i = 0; i < 6; i++) far.push(...roadWheel(-22 + i * 8.4, -13.8, 3.8, 3.7));
  for (const x of [-18, -1, 16]) far.push(...box(x - 4, x + 4, -14.6, -13.4, 8, 9.4, steelDark()));
  // The open box at the back, then the driver's armored front.
  far.push(...box(-30, 2, -12, 12, 11, 13, t.lo));
  far.push(...box(-30, 2, 11, 12, 11, 25, t.mid), ...box(-30, -29, -11, 11, 11, 25, t.mid));
  far.push(inside(13.05, [[-29, -11], [2, -11], [2, 11], [-29, 11]]));
  far.push(...box(-30, 2, -12, -11, 11, 25, t.mid));
  far.push(...cockadeDecal(-12.05, -15, 18.5, 3.6));
  far.push(...extrudeY(-12, 12, [[2, 11], [28, 11], [30, 14], [20, 19], [17, 26], [2, 26]], t.mid));
  far.push(decalX(18.6, [[-9, 21], [-2, 21], [-2, 23], [-9, 23]], ink()), decalX(18.6, [[2, 21], [9, 21], [9, 23], [2, 23]], ink()));
  far.push(...box(7, 14, -2, 2, 26, 28, steelDark()), ...barrel(14, 25, 0, 27.2, 0.6, steelDark()));
  return { far, near: [], at: { muzzle: [25, 0, 27.2], troop0: [-4, -3, 25], troop1: [-14, 4, 25], troop2: [-23, -3, 25] } };
}

/** M3: a box troop compartment, armored cab with its shutter up, louvred hood, winch roller. */
function m3Chassis(t: TeamShades, mark: string): Face[] {
  const f: Face[] = [];
  f.push(...running(-32, 6, 12, 7, 12, t.lo));
  f.push(...wheel(4, -12.6, 6, 4.4, 1.2, steelDark(), steel()), ...wheel(-30, -12.6, 6, 4, 1.2, steel(), steelDark()));
  for (let i = 0; i < 4; i++) f.push(...roadWheel(-23 + i * 7, -12.8, 4.5, 4.2));
  f.push(...tire(25, 10.5, 7, 7), ...tire(25, -10.5, 7, 7));
  // Open compartment: floor, walls, rear door.
  f.push(...box(-34, 6, -11, 11, 12, 14, t.lo));
  f.push(...box(-34, 6, 10, 11, 12, 27, t.mid), ...box(-34, 6, -11, -10, 12, 27, t.mid), ...box(-34, -33, -10, 10, 12, 27, t.mid));
  f.push(inside(14.05, [[-33, -10], [6, -10], [6, 10], [-33, 10]]));
  f.push(starDecal(-11.05, -14, 20, 4, mark));
  for (let x = -30; x < 6; x += 6) f.push(decalY(-11.05, [[x, 21], [x + 1, 21], [x + 1, 22], [x, 22]], t.lo));
  f.push(...box(-33, 4, -12, -11, 24, 25, steelDark()));
  // Cab with the armored windshield shutter raised, hood with louvres, fenders, bumper and roller.
  f.push(...box(6, 18, -11, 11, 12, 28, t.mid));
  f.push(...box(17, 18.6, -10, 10, 24, 28, steelDark()));
  f.push(decalX(18.65, [[-8, 25], [8, 25], [8, 27], [-8, 27]], glass(t)));
  f.push(...extrudeY(-9, 9, [[18, 12], [33, 12], [33, 20], [18, 21]], t.mid));
  for (let x = 20; x < 30; x += 2) f.push(decalY(-9.05, [[x, 15], [x + 1, 15], [x + 1, 18], [x, 18]], t.lo));
  f.push(...box(18, 34, -13, -9, 15, 16, t.lo), ...box(18, 34, 9, 13, 15, 16, t.lo));
  f.push(...box(30, 32, -12, -9, 20, 23, C("battleSkyLow")), ...box(30, 32, 9, 12, 20, 23, C("battleSkyLow")));
  f.push(...box(33, 35, -12, 12, 10, 13, steelDark()));
  f.push(...extrudeY(-6, 6, circle(37, 12, 3, 10), steel()));
  return f;
}

/**
 * Sd.Kfz. 251: an armored body with plates angled in, a long sloped engine nose, interleaved wheels.
 * `cross`: the Balkenkreuz on the side, for Germany only (Japan and Italy use this shape unmarked).
 */
function sdkfz251Chassis(t: TeamShades, cross: boolean): Face[] {
  const f: Face[] = [];
  f.push(...running(-34, 10, 12, 7, 12, t.lo));
  for (let i = 0; i < 6; i++) f.push(...roadWheel(-28 + i * 6.5, i % 2 ? -12.2 : -12.9, 5.5, 5.4, i % 2 ? 0.8 : 1));
  f.push(...wheel(26, 10.5, 7, 7, 2.6, rubber(), steel()), ...wheel(26, -10.5, 7, 7, 2.6, rubber(), steel()));
  // Lower body straight up, upper plates angled in; open on top.
  f.push(...box(-34, 4, -11, 11, 10, 18, t.mid));
  f.push(...camoDecals(-11.05, -32, 2, 11, 17, t, 1));
  if (cross) f.push(...crossDecal(-11.15, -3, 14, 3.6));
  f.push(...loftZ(18, [[-34, -11], [4, -11], [4, 11], [-34, 11]], 28, [[-33, -9], [4, -9], [4, 9], [-33, 9]], t.mid));
  f.push(inside(28.05, [[-32, -8], [3, -8], [3, 8], [-32, 8]]));
  // The nose slopes down to the radiator; curved front fenders; a Notek light.
  f.push(...loftZ(10, [[4, -10], [34, -6], [34, 6], [4, 10]], 26, [[4, -9], [16, -6], [16, 6], [4, 9]], t.mid));
  const fender: Poly = [[16, 12], [20, 17], [32, 17], [37, 12], [35, 12], [31, 15], [21, 15], [18, 12]];
  f.push(...extrudeY(-13.5, -9.5, fender, t.lo), ...extrudeY(9.5, 13.5, fender, t.lo));
  f.push(...box(29, 31, -9, -7, 18, 20, steelDark()));
  for (const vx of [-24, -10]) f.push(decalY(-11.1, [[vx, 15], [vx + 4, 15], [vx + 4, 16], [vx, 16]], ink()));
  // Stowage bins on the side.
  f.push(...box(-30, -21, -12.4, -11, 11, 15, t.lo), ...box(-18, -9, -12.4, -11, 11, 15, t.lo));
  return f;
}

/** Where the riflemen's helmets show over the side of the compartment. */
const TROOPS: readonly V3[] = [[-28, -4, 26], [-19, 4, 26], [-10, -4, 26]];

export function m3(t: TeamShades, shake = 0, mark = C("battleStar")): Built<"muzzle" | "troop0" | "troop1" | "troop2"> {
  const far = m3Chassis(t, mark);
  // The .50 on its ring mount over the cab.
  const g = -shake;
  far.push(...loftZ(30, circle(11, 0, 8, 12), 31, circle(11, 0, 8, 12), steelDark()));
  far.push(...box(9, 11, -1, 1, 28, 33, steelDark()));
  far.push(...box(6 + g, 14 + g, -1.5, 1.5, 33, 36, steelDark()), ...barrel(14 + g, 29 + g, 0, 34.5, 1, steelDark()));
  return { far, near: [], at: { muzzle: [29 + g, 0, 34.5], troop0: TROOPS[0] ?? [0, 0, 0], troop1: TROOPS[1] ?? [0, 0, 0], troop2: TROOPS[2] ?? [0, 0, 0] } };
}

export function sdkfz251(t: TeamShades, shake = 0, cross = true): Built<"muzzle" | "troop0" | "troop1" | "troop2"> {
  const far = sdkfz251Chassis(t, cross);
  // The MG 34 behind its shield at the front of the compartment.
  const g = -shake;
  far.push(...box(2, 3, -5, 5, 27, 35, t.mid));
  far.push(...box(-9 + g, -5 + g, -1, 1, 29.5, 32, rubber()), ...box(-5 + g, 3 + g, -1, 1, 30, 32.5, steelDark()));
  far.push(...barrel(3 + g, 16 + g, 0, 31.5, 0.9, steelDark()));
  return { far, near: [], at: { muzzle: [16 + g, 0, 31.5], troop0: TROOPS[0] ?? [0, 0, 0], troop1: TROOPS[1] ?? [0, 0, 0], troop2: TROOPS[2] ?? [0, 0, 0] } };
}

/**
 * Universal Carrier: a small, very low open steel box on tracks, a Horstmann bogie of two road
 * wheels and a single wheel each side, the driver and the Bren gunner side by side behind the raised
 * front plate, the engine in the middle and the rest of the section in the back. Its keys are a
 * halftrack's, so it rides in the same rig.
 */
export function universalCarrier(t: TeamShades, shake = 0): Built<"muzzle" | "troop0" | "troop1" | "troop2"> {
  const far: Face[] = [];
  far.push(...running(-22, 22, 9, 8, 13, t.lo));
  far.push(...wheel(19, -13.6, 5, 3.6, 1.2, steelDark(), steel()), ...wheel(-19, -13.6, 5, 3.4, 1.2, steel(), steelDark()));
  for (const x of [-11, -4, 9]) far.push(...roadWheel(x, -13.4, 3.6, 3.4));
  // Floor, walls and the raised front plate with its two visors; the engine cover in the middle.
  far.push(...box(-22, 20, -12, 12, 8, 10, t.lo));
  far.push(...box(-22, 20, 11, 12, 8, 17, t.mid), ...box(-22, -21, -11, 11, 8, 17, t.mid));
  far.push(inside(10.05, [[-21, -11], [19, -11], [19, 11], [-21, 11]]));
  far.push(...box(-6, 6, -4, 4, 10, 16, t.lo));
  far.push(...box(18, 22, -12, 12, 8, 20, t.mid));
  far.push(...box(18.5, 22.5, -11, -2, 20, 23, t.mid), ...box(18.5, 22.5, 2, 11, 20, 23, t.mid));
  far.push(decalX(22.55, [[-9, 21], [-4, 21], [-4, 22], [-9, 22]], ink()));
  far.push(...box(-22, 20, -12, -11, 8, 17, t.mid));
  far.push(...roundelDecal(-12.05, -12, 13, 2.8));
  // The Bren on the front plate, its curved magazine on top.
  const g = -shake;
  far.push(...box(14 + g, 21 + g, 4, 6, 20, 22, steelDark()), ...barrel(21 + g, 31 + g, 5, 21, 0.6, steelDark()), ...barrel(29 + g, 31 + g, 5, 21, 0.9, steelDark()));
  far.push(...beam([16 + g, 5, 22], [18 + g, 5, 26], 1.4, 1, steelDark()));
  return { far, near: [], at: { muzzle: [31 + g, 5, 21], troop0: [13, -5, 16], troop1: [-12, 5, 16], troop2: [-17, -4, 16] } };
}

// ---- Mobile AA ----

/** The four guns' places across the mount: two side by side, two above them. */
const QUAD: readonly (readonly [number, number])[] = [[-4.5, -2], [4.5, -2], [-4.5, 2.5], [4.5, 2.5]];
const AA_PIVOT: V3 = [-14, 0, 35];

/**
 * Mobile AA: the US M16 (an M3 with the Maxson quad .50 turret) or a Sd.Kfz. 251 carrying the
 * Flakvierling's four 20mm guns behind their shield. `elevation` raises the guns; `kick` is which
 * barrel just fired (it slides back), or -1. `mark` is the US star's color; `cross` puts the
 * Balkenkreuz on the German shape, for Germany only.
 */
export function quadAA(t: TeamShades, german: boolean, elevation: number, kick: number, mark = C("battleStar"), cross = german): Built<"gunner" | "muzzle0" | "muzzle1" | "muzzle2" | "muzzle3"> {
  const far = german ? sdkfz251Chassis(t, cross) : m3Chassis(t, mark);
  const [px, , pz] = AA_PIVOT;
  const len = german ? 26 : 22;
  if (german) {
    // The Flakvierling's flat shield and its pedestal.
    far.push(...loftZ(27, circle(px, 0, 7, 10), 31, circle(px, 0, 6, 10), steelDark()));
    far.push(...box(px + 9, px + 10, -13, 13, 28, 44, t.mid));
    far.push(...box(px + 9, px + 10, -3, 3, 42, 44, ink()));
  } else {
    // The Maxson turret: a round base, armored wings, ammunition chests either side.
    far.push(...loftZ(27, circle(px, 0, 9, 12), 31, circle(px, 0, 8, 12), t.lo));
    far.push(...box(px - 6, px + 4, -11, -10, 29, 38, t.lo), ...box(px - 6, px + 4, 10, 11, 29, 38, t.lo));
    far.push(...box(px - 6, px + 2, -9, -5.5, 31, 38, olive()), ...box(px - 6, px + 2, 5.5, 9, 31, 38, olive()));
  }
  const guns: Face[] = [];
  QUAD.forEach(([y, dz], i) => {
    const back = kick === i ? 2 : 0;
    guns.push(...barrel(px - 4 - back, px + len - back, y, pz + dz, 1, i % 2 ? steel() : steelDark()));
    if (german) guns.push(...barrel(px + len - 2 - back, px + len - back, y, pz + dz, 1.5, steelDark()));
    else guns.push(...barrel(px - 4 - back, px + 6 - back, y, pz + dz, 1.6, steelDark()));
  });
  guns.push(...box(px - 6, px + 2, -3, 3, pz - 3, pz + 4, steelDark()));
  far.push(...elevate(guns, px, pz, elevation));
  const muzzle = (i: number): V3 => {
    const [y, dz] = QUAD[i] ?? [0, 0];
    return elevatePoint([px + len, y, pz + dz], px, pz, elevation);
  };
  return { far, near: [], at: { gunner: [px - 6, 0, 32], muzzle0: muzzle(0), muzzle1: muzzle(1), muzzle2: muzzle(2), muzzle3: muzzle(3) } };
}

const CRUSADER_PIVOT: V3 = [2, 0, 32];

/**
 * Crusader AA Mk II: the long, low Crusader hull on five big Christie road wheels, its driver's
 * hood at the front, and an open-topped six-sided turret carrying twin 20mm Oerlikons. Its keys are
 * the quad mounts', the two guns each answering for two.
 */
export function crusaderAA(t: TeamShades, elevation: number, kick: number): Built<"gunner" | "muzzle0" | "muzzle1" | "muzzle2" | "muzzle3"> {
  const far: Face[] = [];
  far.push(...running(-37, 37, 13, 11, 17, t.lo));
  far.push(...wheel(-35, -17.6, 7, 4.6, 1.2, steelDark(), steel()), ...wheel(35, -17.6, 6.5, 4.2, 1.2, steel(), steelDark()));
  for (let i = 0; i < 5; i++) {
    const x = -26 + i * 13;
    far.push(...wheel(x, -17.9, 6.6, 6.2, 1.3, steel(), steelDark()), ...wheel(x, -18.4, 6.6, 2, 0.6, steelDark(), steel()));
  }
  far.push(...extrudeY(-16, 16, [[-37, 13], [34, 13], [38, 16], [35, 21], [-35, 21], [-37, 19]], t.mid));
  far.push(...box(20, 31, -13, -3, 21, 25, t.mid), ...box(31, 31.6, -11, -5, 22, 24, ink()));
  for (let x = -32; x < -16; x += 3) far.push(decalZ(21.05, [[x, -10], [x + 1.4, -10], [x + 1.4, 10], [x, 10]], t.lo));
  far.push(...roundelDecal(-16.05, -18, 17, 3.2));
  const [px, , pz] = CRUSADER_PIVOT;
  const hex: Poly = [[-12, -11], [4, -11], [11, -6], [11, 6], [4, 11], [-12, 11]];
  const hexTop: Poly = [[-11, -9.5], [3, -9.5], [9, -5], [9, 5], [3, 9.5], [-11, 9.5]];
  far.push(...loftZ(21, hex, 31, hexTop, t.mid));
  far.push({ points: hexTop.map(([x, y]) => [x * 0.86, y * 0.82, 31.1] as V3), color: ink(), decal: true, facing: [0, 0, 1] });
  const guns: Face[] = [];
  for (const [i, y] of [-2.5, 2.5].entries()) {
    const back = kick % 2 === i ? 2 : 0;
    guns.push(...barrel(px - 6 - back, px + 22 - back, y, pz, 0.8, steelDark()), ...barrel(px - 6 - back, px + 2 - back, y, pz, 1.5, steelDark()));
    guns.push(...box(px - 4 - back, px - 1 - back, y - 0.8, y + 0.8, pz + 1.4, pz + 4.5, steel()));
  }
  guns.push(...box(px - 2, px + 2, -5, 5, pz - 4, pz + 3, t.lo));
  far.push(...elevate(guns, px, pz, elevation));
  const muzzle = (i: number): V3 => elevatePoint([px + 22, i % 2 ? 2.5 : -2.5, pz], px, pz, elevation);
  return { far, near: [], at: { gunner: [-6, 0, 30], muzzle0: muzzle(0), muzzle1: muzzle(1), muzzle2: muzzle(2), muzzle3: muzzle(3) } };
}

// ---- Flak guns ----

const FLAK_PIVOT: V3 = [0, 0, 26];
export const FLAK_LEN = 56;

/** The 88mm Flak (with its gun shield) or the US 90mm, on a cross-shaped platform with outriggers. */
export function flakGun(t: TeamShades, german: boolean, elevation: number, recoil: number): Built<"muzzle" | "breech" | "handwheel"> {
  const far: Face[] = [];
  const [px, , pz] = FLAK_PIVOT;
  // The cross-shaped platform, jack pads at its four ends, the pedestal and the carriage.
  far.push(...box(-38, 38, -3, 3, 2, 6, t.lo), ...box(-3, 3, -32, 32, 2, 6, t.lo));
  for (const [x, y] of [[-38, 0], [38, 0], [0, -32], [0, 32]] as const) far.push(...box(x - 3, x + 3, y - 3, y + 3, 0, 2, steelDark()));
  far.push(...loftZ(6, circle(0, 0, 9, 12), 11, circle(0, 0, 7, 12), t.mid));
  far.push(...box(-7, 9, -7, -5, 10, 29, t.mid), ...box(-7, 9, 5, 7, 10, 29, t.mid));
  far.push(...wheel(12, -8.5, 17, 3, 1, steelDark(), steel()));
  if (german) {
    // The 88's shield, cut away round the barrel.
    far.push(...box(12, 13, -15, -4, 12, 40, t.mid), ...box(12, 13, 4, 15, 12, 40, t.mid), ...box(12, 13, -4, 4, 12, 20, t.mid));
  } else {
    // The 90mm's fuze setter.
    far.push(...box(-22, -15, -10, -5, 6, 15, t.lo));
  }
  const gun: Face[] = [
    ...barrel(-14 - recoil, FLAK_LEN - recoil, 0, pz, 2.4, steelDark()),
    ...barrel(-10 - recoil, 20 - recoil, 0, pz + 4.5, 1.8, t.lo),
    ...barrel(-8, 16, 0, pz - 4.5, 1.8, t.lo),
    ...box(-20 - recoil, -12 - recoil, -3.5, 3.5, pz - 3.5, pz + 3.5, steelDark()),
  ];
  if (german) gun.push(...barrel(FLAK_LEN - 4 - recoil, FLAK_LEN - recoil, 0, pz, 3, steelDark()));
  far.push(...elevate(gun, px, pz, elevation));
  return {
    far,
    near: [],
    at: { muzzle: elevatePoint([FLAK_LEN, 0, pz], px, pz, elevation), breech: elevatePoint([-20, 0, pz], px, pz, elevation), handwheel: [12, -9, 17] },
  };
}

const BOFORS_PIVOT: V3 = [0, 0, 22];
const BOFORS_LEN = 42;

/**
 * Bofors 40mm: a four-wheeled carriage with its outriggers swung out, the mount between two side
 * plates, the barrel in its recoil spring with the cone flash hider at the muzzle, and a four-round
 * clip standing up out of the breech. Its keys are the heavy flak guns', so it fights in their rig.
 */
export function bofors(t: TeamShades, elevation: number, recoil: number): Built<"muzzle" | "breech" | "handwheel"> {
  const far: Face[] = [];
  const [px, , pz] = BOFORS_PIVOT;
  far.push(...box(-30, 30, -4, 4, 4, 8, t.lo), ...box(-3, 3, -26, 26, 3, 6, t.lo));
  for (const [x, y] of [[-30, 0], [30, 0], [0, -26], [0, 26]] as const) far.push(...box(x - 3, x + 3, y - 3, y + 3, 0, 3, steelDark()));
  for (const x of [-24, 24]) far.push(...tire(x, 9, 7, 5, 2.4));
  far.push(...loftZ(8, circle(0, 0, 8, 12), 12, circle(0, 0, 7, 12), t.mid));
  far.push(...box(-8, 8, 5, 7, 11, 26, t.mid));
  far.push(...box(-8, 8, -7, -5, 11, 26, t.mid));
  for (const x of [-24, 24]) far.push(...tire(x, -9, 7, 5, 2.4));
  const gun: Face[] = [
    ...barrel(-6 - recoil, BOFORS_LEN - recoil, 0, pz, 1.2, steelDark()),
    ...barrel(-4 - recoil, 16 - recoil, 0, pz, 2, t.lo),
    ...box(-14 - recoil, -4 - recoil, -3, 3, pz - 3, pz + 3, steelDark()),
    ...box(-11 - recoil, -7 - recoil, -1, 1, pz + 3, pz + 9, C("battleBrass")),
  ];
  // The cone flash hider, widening toward the muzzle.
  gun.push(...barrel(BOFORS_LEN - 6 - recoil, BOFORS_LEN - 3 - recoil, 0, pz, 1.8, steelDark()), ...barrel(BOFORS_LEN - 3 - recoil, BOFORS_LEN - recoil, 0, pz, 2.4, steelDark()));
  far.push(...elevate(gun, px, pz, elevation));
  return {
    far,
    near: [],
    at: { muzzle: elevatePoint([BOFORS_LEN, 0, pz], px, pz, elevation), breech: elevatePoint([-14, 0, pz], px, pz, elevation), handwheel: [8, -9, 16] },
  };
}

// ---- Howitzers ----

const HOWITZER_PIVOT: V3 = [4, 0, 30];
const HOWITZER_LEN = 44;

/** Whose field gun: the US 105mm M2A1, the German leFH 18, or the British 25-pounder. */
export type HowitzerStyle = "us" | "de" | "uk";

/**
 * The leFH 18 (tall notched shield, spoked steel wheels, muzzle brake), the US 105mm M2A1, or the
 * British 25-pounder (see twentyFivePounder).
 */
export function howitzer(t: TeamShades, style: HowitzerStyle, elevation: number, recoil: number): Built<"muzzle" | "breech"> {
  if (style === "uk") return twentyFivePounder(t, elevation, recoil);
  const german = style === "de";
  const far: Face[] = [];
  const near: Face[] = [];
  const [px, , pz] = HOWITZER_PIVOT;
  // The split trail opened out behind, with spades, and the ready-round box.
  far.push(...beam([-2, 5, 14], [-50, 17, 3], 4, 4, t.lo), ...box(-55, -49, 13, 21, 0, 6, steelDark()));
  near.push(...beam([-2, -5, 14], [-50, -17, 3], 4, 4, t.lo), ...box(-55, -49, -21, -13, 0, 6, steelDark()));
  if (!german) near.push(...beam([-36, -14, 5], [-40, -15, 14], 1.5, 1.5, C("battleWood")));
  far.push(...box(-66, -54, -4, 4, 0, 7, C("battleWood")));
  for (let i = 0; i < 3; i++) far.push(...box(-65 + i * 4, -62 + i * 4, -2, 1, 7, 10, C("battleBrass")));
  // Wheels on their axle, the cradle.
  const wheelOf = (y: number) => (german ? wheel(0, y, 14, 14, 3, steel(), steelDark()) : tire(0, y, 14, 14, 4));
  far.push(...wheelOf(15));
  far.push(...extrudeY(-14, 14, circle(0, 14, 2, 8), steelDark()));
  far.push(...box(-6, 8, -5, 5, 16, 26, t.mid));
  if (german) for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    near.push(decalY(-16.6, [[Math.cos(a) * 3, 14 + Math.sin(a) * 3], [Math.cos(a) * 11, 14 + Math.sin(a) * 11], [Math.cos(a + 0.15) * 11, 14 + Math.sin(a + 0.15) * 11]], steelDark()));
  }
  near.push(...wheelOf(-15));
  // The shield: tall with a notch on the leFH, low and leaning back on the M2A1.
  // Its wings sweep back either side of the barrel, so the near one faces the viewer.
  const top = german ? 50 : 42;
  const wing = (s: 1 | -1): Poly => [[10, s * 4], [11.5, s * 4], [5.5, s * 17], [4, s * 17]];
  far.push(...loftZ(10, wing(1), top, wing(1), t.mid));
  far.push(...box(9, 11, -4, 4, 10, german ? 30 : 26, t.mid));
  if (german) far.push(...box(9, 11, -4, 4, 40, top, t.mid));
  near.push(...loftZ(10, wing(-1), top, wing(-1), t.mid));
  near.push(decalY(-12, [[6, top - 9], [8, top - 9], [8, top - 5], [6, top - 5]], ink()));
  // The barrel with its recuperator underneath and the breech block.
  const gun: Face[] = [
    ...barrel(-16 - recoil, HOWITZER_LEN - recoil, 0, pz, 2.6, steelDark()),
    ...barrel(-10, 30, 0, pz - 4.5, 2, t.lo),
    ...box(-22 - recoil, -14 - recoil, -3.5, 3.5, pz - 3.5, pz + 3.5, steelDark()),
  ];
  if (german) gun.push(...box(HOWITZER_LEN - 4 - recoil, HOWITZER_LEN + 1 - recoil, -3.4, 3.4, pz - 3.4, pz + 3.4, steelDark()));
  far.push(...elevate(gun, px, pz, elevation));
  return { far, near, at: { muzzle: elevatePoint([HOWITZER_LEN, 0, pz], px, pz, elevation), breech: elevatePoint([-20, 0, pz], px, pz, elevation) } };
}

const TFP_LEN = 38;

/**
 * The 25-pounder: the round steel firing platform under its wheels, a single box trail with its
 * spade, a low shield with the top edge swept back, and a short barrel with a muzzle brake.
 */
function twentyFivePounder(t: TeamShades, elevation: number, recoil: number): Built<"muzzle" | "breech"> {
  const far: Face[] = [];
  const near: Face[] = [];
  const [px, , pz] = HOWITZER_PIVOT;
  far.push(...loftZ(0, circle(0, 0, 21, 16, 0.85), 1.2, circle(0, 0, 20, 16, 0.85), steelDark()));
  far.push(...beam([-2, 0, 13], [-50, 0, 3], 6, 5, t.lo), ...box(-56, -48, -5, 5, 0, 6, steelDark()));
  far.push(...box(-66, -56, -4, 4, 0, 7, C("battleWood")));
  for (let i = 0; i < 3; i++) far.push(...box(-65 + i * 4, -62 + i * 4, -2, 1, 7, 10, C("battleBrass")));
  far.push(...tire(0, 14, 13, 12, 4));
  far.push(...extrudeY(-14, 14, circle(0, 13, 2, 8), steelDark()));
  far.push(...box(-6, 8, -5, 5, 15, 26, t.mid));
  far.push(...box(9, 11, 4, 14, 9, 30, t.mid), ...box(9, 11, -4, 4, 9, 22, t.mid));
  far.push(...box(7, 9, 4, 14, 30, 33, t.mid));
  near.push(...tire(0, -14, 13, 12, 4));
  near.push(...box(9, 11, -14, -4, 9, 30, t.mid), ...box(7, 9, -14, -4, 30, 33, t.mid));
  near.push(decalY(-14.05, [[9.2, 24], [10.8, 24], [10.8, 28], [9.2, 28]], ink()));
  const gun: Face[] = [
    ...barrel(-16 - recoil, TFP_LEN - recoil, 0, pz, 2.2, steelDark()),
    ...barrel(-10, 24, 0, pz - 4.2, 1.8, t.lo),
    ...box(-22 - recoil, -14 - recoil, -3.5, 3.5, pz - 3.5, pz + 3.5, steelDark()),
    ...box(TFP_LEN - 5 - recoil, TFP_LEN + 1 - recoil, -3.6, 3.6, pz - 3, pz + 3, steelDark()),
  ];
  far.push(...elevate(gun, px, pz, elevation));
  return { far, near, at: { muzzle: elevatePoint([TFP_LEN, 0, pz], px, pz, elevation), breech: elevatePoint([-20, 0, pz], px, pz, elevation) } };
}

// ---- Rocket artillery ----

const NEBEL_PIVOT: V3 = [2, 0, 22];
const NEBEL_LEN = 22;

/** Nebelwerfer 41: six barrels in a ring on a light two-wheeled carriage with a single trail. */
export function nebelwerfer(t: TeamShades, elevation: number): Built<"muzzle0" | "muzzle1" | "muzzle2" | "muzzle3" | "muzzle4" | "muzzle5"> {
  const far: Face[] = [];
  const near: Face[] = [];
  const [px, , pz] = NEBEL_PIVOT;
  far.push(...beam([0, 0, 8], [-30, 0, 2], 3, 3, t.lo), ...box(-34, -29, -3, 3, 0, 4, steelDark()));
  far.push(...wheel(0, 11, 8, 8, 2, steel(), steelDark()));
  far.push(...extrudeY(-11, 11, circle(0, 8, 1.4, 8), steelDark()));
  far.push(...box(-3, 7, -3, 3, 8, 18, t.mid));
  const ring: Face[] = [];
  const at = (k: number): readonly [number, number] => {
    const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
    return [Math.cos(a) * 5.4, pz + Math.sin(a) * 5.4];
  };
  for (let k = 0; k < 6; k++) {
    const [y, z] = at(k);
    ring.push(...barrel(-12, NEBEL_LEN, y, z, 2.4, k % 2 ? steel() : steelDark()));
  }
  for (const x of [-6, 12]) ring.push(...extrudeX(x, x + 2, circle(0, pz, 8.4, 6), t.lo));
  far.push(...elevate(ring, px, pz, elevation));
  near.push(...wheel(0, -11, 8, 8, 2, steel(), steelDark()));
  const muzzle = (k: number): V3 => {
    const [y, z] = at(k);
    return elevatePoint([NEBEL_LEN, y, z], px, pz, elevation);
  };
  return { far, near, at: { muzzle0: muzzle(0), muzzle1: muzzle(1), muzzle2: muzzle(2), muzzle3: muzzle(3), muzzle4: muzzle(4), muzzle5: muzzle(5) } };
}

const RACK_PIVOT: V3 = [0, 0, 45];
const RACK = { x0: -22, x1: 22, z0: 45, z1: 56, half: 14, rows: 5 };

/** T34 Calliope: a Sherman carrying a 60-tube rocket rack over its turret, tied to the gun barrel. */
export function calliope(t: TeamShades, elevation: number): Built<"muzzle0" | "muzzle1" | "muzzle2" | "muzzle3" | "muzzle4"> {
  const tank = sherman(t);
  const far: Face[] = [...tank.faces];
  const [px, , pz] = RACK_PIVOT;
  const { x0, x1, z0, z1, half, rows } = RACK;
  const rack: Face[] = [...box(x0, x1, -half, half, z0, z1, t.lo)];
  const rowH = (z1 - z0) / rows;
  // Tube ends showing on the near side and the front, tube tops along the roof.
  for (let r = 0; r < rows; r++) {
    const z = z0 + r * rowH;
    rack.push(decalY(-half - 0.05, [[x0 + 1, z + rowH * 0.45], [x1 - 1, z + rowH * 0.45], [x1 - 1, z + rowH * 0.6], [x0 + 1, z + rowH * 0.6]], t.deep));
    for (let c = 0; c < 12; c++) {
      const y = -half + 1.5 + c * ((2 * half - 3) / 11);
      rack.push(decalX(x1 + 0.05, [[y - 0.9, z + 0.6], [y + 0.9, z + 0.6], [y + 0.9, z + rowH - 0.6], [y - 0.9, z + rowH - 0.6]], ink()));
    }
  }
  for (let c = 0; c < 12; c++) {
    const y = -half + 1.5 + c * ((2 * half - 3) / 11);
    rack.push(decalZ(z1 + 0.05, [[x0 + 1, y - 0.4], [x1 - 1, y - 0.4], [x1 - 1, y + 0.4], [x0 + 1, y + 0.4]], t.deep));
  }
  far.push(...elevate(rack, px, pz, elevation));
  // Struts down to the hull, and the arm that ties the rack to the gun barrel.
  const frontLow = elevatePoint([x1 - 2, 0, z0], px, pz, elevation);
  far.push(...beam([frontLow[0], 0, frontLow[2]], [40, 0, 31], 1.6, 1.6, steelDark()));
  for (const y of [-16, 16]) far.push(...beam([-18, y, 25], [-18, y, elevatePoint([-18, 0, z0], px, pz, elevation)[2]], 1.6, 1.6, steelDark()));
  const muzzle = (r: number): V3 => elevatePoint([x1, 0, z0 + (r + 0.5) * rowH], px, pz, elevation);
  return { far, near: [], at: { muzzle0: muzzle(0), muzzle1: muzzle(1), muzzle2: muzzle(2), muzzle3: muzzle(3), muzzle4: muzzle(4) } };
}

const KATYUSHA_PIVOT: V3 = [-30, 0, 22];
/** The eight rails across the frame, side by side. */
const RAILS: readonly number[] = Array.from({ length: 8 }, (_, k) => -8.75 + k * 2.5);

/**
 * BM-13 Katyusha on a ZiS-6 truck: three axles, a cab with a long rounded bonnet, and a frame of
 * eight launch rails over the bed, raised toward the front over the cab, a rocket slung under
 * each. The red star on the cab door.
 */
export function katyusha(t: TeamShades, elevation: number): Built<"muzzle0" | "muzzle1" | "muzzle2" | "muzzle3" | "muzzle4" | "muzzle5" | "muzzle6" | "muzzle7"> {
  const far: Face[] = [];
  const [px, , pz] = KATYUSHA_PIVOT;
  // Wheels: two driven axles at the back, one at the front.
  for (const x of [-24, -10, 26]) far.push(...tire(x, 10.5, 7, 7), ...tire(x, -10.5, 7, 7));
  far.push(...box(-34, 22, -8, 8, 8, 12, steelDark()));
  // Rear fenders over the twin axles, and the bed under the launcher.
  far.push(...box(-32, -2, -12, -9, 14, 15, t.lo), ...box(-32, -2, 9, 12, 14, 15, t.lo));
  far.push(...box(-34, 10, -10, 10, 12, 17, t.lo));
  // The cab, its windshield and door with the red star.
  far.push(...box(12, 26, -10, 10, 12, 30, t.mid));
  far.push(decalX(26.05, [[-8, 23], [8, 23], [8, 28], [-8, 28]], glass(t)));
  far.push(decalY(-10.05, [[15, 22], [22, 22], [22, 27], [15, 27]], glass(t)));
  far.push(...redStarDecal(-10.1, 18.5, 17.5, 2.8));
  // The long bonnet with its louvres, front fenders and grille.
  far.push(...extrudeY(-8, 8, [[26, 12], [40, 12], [40, 21], [26, 24]], t.mid));
  for (let x = 28; x < 37; x += 2) far.push(decalY(-8.05, [[x, 15], [x + 1, 15], [x + 1, 20], [x, 20]], t.lo));
  far.push(...box(24, 40, -12, -8, 16, 17, t.lo), ...box(24, 40, 8, 12, 16, 17, t.lo));
  for (let y = -6; y <= 5; y += 2) far.push(decalX(40.05, [[y, 13], [y + 1, 13], [y + 1, 20], [y, 20]], ink()));
  // The rail frame: eight rails with a rocket slung under each, two cross members, raised.
  const rack: Face[] = [];
  for (const [k, y] of RAILS.entries()) {
    rack.push(...box(-34, 30, y - 0.5, y + 0.5, pz, pz + 1.4, steelDark()));
    rack.push(...barrel(-30, 20, y, pz - 1.2, 0.95, k % 2 ? olive() : mix(olive(), steelDark(), 0.3)));
  }
  for (const x of [-26, 14]) rack.push(...box(x, x + 2, -10, 10, pz + 1.4, pz + 2.6, steelDark()));
  far.push(...elevate(rack, px, pz, elevation));
  // The A-frame under the front of the rails, standing on the bed.
  const front = elevatePoint([10, 0, pz], px, pz, elevation);
  for (const y of [-9, 9]) far.push(...beam([4, y, 17], [front[0], y, front[2]], 1.4, 1.4, steelDark()));
  const muzzle = (k: number): V3 => elevatePoint([20, RAILS[k] ?? 0, pz - 1.2], px, pz, elevation);
  return {
    far,
    near: [],
    at: { muzzle0: muzzle(0), muzzle1: muzzle(1), muzzle2: muzzle(2), muzzle3: muzzle(3), muzzle4: muzzle(4), muzzle5: muzzle(5), muzzle6: muzzle(6), muzzle7: muzzle(7) },
  };
}

const MATTRESS_PIVOT: V3 = [0, 0, 20];
const MATTRESS = { x0: -16, x1: 16, half: 10, rows: 4, cols: 8 };

/**
 * The Land Mattress: thirty-two launch tubes in a box frame, four rows of eight, on a light
 * two-wheeled carriage with a single trail, raised toward the front. It's fired from cover by cable,
 * like the Nebelwerfer. Its tube mouths show on the front of the frame.
 */
export function landMattress(t: TeamShades, elevation: number): Built<"muzzle0" | "muzzle1" | "muzzle2" | "muzzle3" | "muzzle4" | "muzzle5" | "muzzle6" | "muzzle7"> {
  const far: Face[] = [];
  const near: Face[] = [];
  const [px, , pz] = MATTRESS_PIVOT;
  const { x0, x1, half, rows, cols } = MATTRESS;
  far.push(...beam([0, 0, 8], [-34, 0, 2], 3, 3, t.lo), ...box(-38, -33, -3, 3, 0, 4, steelDark()));
  far.push(...tire(0, 12, 7, 7, 3));
  far.push(...extrudeY(-12, 12, circle(0, 7, 1.4, 8), steelDark()));
  far.push(...box(-4, 6, -3, 3, 7, 15, t.mid));
  const z0 = pz - 6, z1 = pz + 6;
  const frame: Face[] = [...box(x0, x1, -half, half, z0, z1, t.lo)];
  const rowH = (z1 - z0) / rows;
  const colW = (2 * half) / cols;
  for (let r = 0; r < rows; r++) {
    const z = z0 + r * rowH;
    frame.push(decalY(-half - 0.05, [[x0 + 1, z + rowH * 0.45], [x1 - 1, z + rowH * 0.45], [x1 - 1, z + rowH * 0.6], [x0 + 1, z + rowH * 0.6]], t.deep));
    for (let c = 0; c < cols; c++) {
      const y = -half + (c + 0.5) * colW;
      frame.push(decalX(x1 + 0.05, circle(y, z + rowH / 2, Math.min(colW, rowH) * 0.36, 8), ink()));
    }
  }
  for (const x of [x0 + 2, x1 - 4]) frame.push(...box(x, x + 2, -half - 0.6, half + 0.6, z0 - 0.6, z1 + 0.6, steelDark()));
  far.push(...elevate(frame, px, pz, elevation));
  near.push(...tire(0, -12, 7, 7, 3));
  const muzzle = (k: number): V3 => elevatePoint([x1, -half + ((k % cols) + 0.5) * colW, z0 + ((k % rows) + 0.5) * rowH], px, pz, elevation);
  return {
    far,
    near,
    at: { muzzle0: muzzle(0), muzzle1: muzzle(1), muzzle2: muzzle(2), muzzle3: muzzle(3), muzzle4: muzzle(4), muzzle5: muzzle(5), muzzle6: muzzle(6), muzzle7: muzzle(7) },
  };
}

// ---- Bunker ----

/** A concrete bunker: sloped walls, a roof slab under camouflage netting, a gun in its embrasure. */
export function bunker(t: TeamShades): Built<"muzzle"> {
  const far: Face[] = [];
  const wall = mix(t.mid, t.lo, 0.4);
  const h = 36;
  // The walls lean in: the near wall from y -26 at the ground to -21 at the top, the front from x 42 to 32.
  const nearY = (z: number) => -26 + (z * 5) / h - 0.12;
  const frontX = (z: number) => 42 - (z * 10) / h + 0.12;
  const onNear = (x0: number, x1: number, z0: number, z1: number, color: string): Face => ({
    points: [[x0, nearY(z0), z0], [x1, nearY(z0), z0], [x1, nearY(z1), z1], [x0, nearY(z1), z1]], color, decal: true, facing: [0, -1, 0.14],
  });
  far.push(...loftZ(0, [[-42, -26], [42, -26], [42, 26], [-42, 26]], h, [[-34, -21], [32, -21], [32, 21], [-34, 21]], wall));
  far.push(...box(-32, 29, -19, 19, h, h + 5, t.lo));
  // Shuttering lines, an observation slit and the steel door on the near wall.
  for (let z = 6; z < h - 2; z += 7) far.push(onNear(-40 + z / 4, 40 - z / 4, z, z + 0.7, mix(wall, t.deep, 0.35)));
  far.push(onNear(-4, 22, 22, 26, ink()));
  far.push(onNear(-28, -17, 0, 21, steelDark()), onNear(-27, -18, 19, 20, steel()));
  // The embrasure on the sloped front wall, with the gun barrel in it.
  far.push({ points: [[frontX(14), -13, 14], [frontX(14), 13, 14], [frontX(22), 13, 22], [frontX(22), -13, 22]], color: ink(), decal: true, facing: [1, 0, 0.27] });
  far.push(...barrel(30, 50, 0, 18, 1.5, steelDark()));
  // Netting and turf over the roof.
  for (let k = 0; k < 12; k++) {
    const x = -28 + ((k * 23) % 54);
    const y = -16 + ((k * 13) % 31);
    far.push(decalZ(h + 5.05, circle(x, y, 4.5, 7), mix(C("battleTreeDark"), C("battleOlive"), (k % 3) * 0.3)));
  }
  return { far, near: [], at: { muzzle: [50, 0, 18] } };
}

// ---- Supply Truck ----

/**
 * The Supply Truck (01-units §2): a three-axle army lorry (GMC CCKW, Opel Blitz, ZiS-5, Bedford)
 * with a closed cab, a bonnet and an open bed of ammunition boxes and jerrycans. The nation's
 * marking on the cab door, if it carried one. Unarmed.
 */
export function supplyTruck(t: TeamShades, mark: Marking | null): Built<"muzzle"> {
  const far: Face[] = [];
  // Wheels: two axles at the back, one at the front, and the chassis rails.
  for (const x of [-24, -10, 26]) far.push(...tire(x, 10.5, 7, 7), ...tire(x, -10.5, 7, 7));
  far.push(...box(-34, 22, -8, 8, 8, 12, steelDark()));
  // Rear fenders, the bed's floor and its low side boards.
  far.push(...box(-32, -2, -12, -9, 14, 15, t.lo), ...box(-32, -2, 9, 12, 14, 15, t.lo));
  far.push(...box(-34, 10, -11, 11, 12, 15, t.lo));
  far.push(...box(-34, 10, -11, -10, 15, 20, t.mid), ...box(-34, 10, 10, 11, 15, 20, t.mid), ...box(-34, -33, -10, 10, 15, 20, t.mid));
  for (let x = -30; x < 10; x += 8) far.push(decalY(-11.05, [[x, 15], [x + 0.6, 15], [x + 0.6, 20], [x, 20]], t.lo));
  // The load: wooden ammunition boxes down the near side, jerrycans along the far side.
  for (const [k, x] of [-31, -21, -11, -1].entries()) {
    far.push(...box(x, x + 8, 0, 9, 15, k % 2 ? 23 : 25, C("battleWood")));
    far.push(decalY(-0.05, [[x + 1, 19], [x + 7, 19], [x + 7, 20], [x + 1, 20]], mix(C("battleWood"), ink(), 0.35)));
  }
  for (const x of [-31, -26, -21, -16, -11, -6, -1, 4]) far.push(...box(x, x + 4, -9, -1, 15, 24, olive()));
  // The cab, its windshield and door with the marking.
  far.push(...box(12, 26, -10, 10, 12, 30, t.mid));
  far.push(decalX(26.05, [[-8, 23], [8, 23], [8, 28], [-8, 28]], glass(t)));
  far.push(decalY(-10.05, [[15, 22], [22, 22], [22, 27], [15, 27]], glass(t)));
  if (mark) far.push(...mark(-10.1, 18.5, 17.5, 2.8));
  // The bonnet with its louvres, front fenders and grille.
  far.push(...extrudeY(-8, 8, [[26, 12], [40, 12], [40, 21], [26, 24]], t.mid));
  for (let x = 28; x < 37; x += 2) far.push(decalY(-8.05, [[x, 15], [x + 1, 15], [x + 1, 20], [x, 20]], t.lo));
  far.push(...box(24, 40, -12, -8, 16, 17, t.lo), ...box(24, 40, 8, 12, 16, 17, t.lo));
  for (let y = -6; y <= 5; y += 2) far.push(decalX(40.05, [[y, 13], [y + 1, 13], [y + 1, 20], [y, 20]], ink()));
  return { far, near: [], at: { muzzle: [20, 0, 28] } };
}
