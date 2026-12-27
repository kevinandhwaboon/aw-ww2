// Unit data, from docs/01-units.md section 8 (provisional v0 stats; fuel scaled from each machine's
// real range, section 8a) and section 9 (schema).
// Pure data: balancing is an edit here. All values are read through the modifier layer (engine/stats.ts).

import type { MovementType } from "./terrain";

export const UNIT_TYPE_IDS = [
  // Land (phase 1 MVP)
  "infantry", "assaultInfantry", "mortar", "recon", "halftrack", "supplyTruck",
  "lightTank", "mediumTank", "heavyTank", "tankDestroyer",
  "artillery", "rocketArtillery", "mobileAA",
  // Land (phase 2)
  "flakGun", "radarStation", "railwayGun",
  // Air (phase 2)
  "fighter", "bomber", "transportAircraft", "diveBomber", "torpedoBomber",
  // Naval (phase 2)
  "battleship", "destroyer", "submarine", "landingCraft", "torpedoBoat", "carrier", "supplyShip",
] as const;
export type UnitTypeId = (typeof UNIT_TYPE_IDS)[number];

export type UnitCategory = "land" | "air" | "naval";
/**
 * "demolish": blow and rebuild Major Bridges (02-terrain §4a). "repairShips": repairs its own
 * player's ships next to it at turn start (05-supply-transport §3a).
 */
export type SpecialAction = "resupply" | "airDrop" | "dive" | "unloadOnBeach" | "launch" | "demolish" | "repairShips";

export interface UnitDef {
  readonly name: string;
  readonly category: UnitCategory;
  /** Roadmap phase the unit arrives in (00-master-design §4). */
  readonly phase: 1 | 2;
  readonly cost: number;
  readonly movePoints: number;
  readonly movementType: MovementType;
  readonly vision: number;
  /**
   * How far it sees enemy aircraft, beyond its ordinary vision (19-fog-of-war §2a). null = no
   * further than its vision. Only the Radar Station has one.
   */
  readonly airVision: number | null;
  readonly maxFuel: number;
  /** Fuel burned at the start of each of the owner's turns (air and naval only). */
  readonly fuelPerDay: number;
  /**
   * Fuel per movement point spent moving, on top of the daily burn (05-supply-transport §1): 1 for
   * land units and ships, more for aircraft, which burn far more under way than loitering.
   */
  readonly fuelPerMove: number;
  /** Fuel burned per day instead while submerged; null for units that can't dive (05-supply-transport §9). */
  readonly fuelPerDaySubmerged: number | null;
  /** Can attack, and so counter, a submerged submarine (03-combat §5c). */
  readonly attacksSubmerged: boolean;
  /** Uses ammo. null = no primary weapon. */
  readonly primaryWeapon: { readonly name: string; readonly maxAmmo: number } | null;
  /**
   * Resupplies it can hand out before it must go back to an owned or allied port, kept in its ammo
   * count since it has no weapon (05-supply-transport §3b). null = unlimited (the Halftrack) or not a supply unit.
   */
  readonly supplyLoads: number | null;
  /**
   * How many cities it can fill up again before it must go back to an HQ or factory, on a map where
   * cities run out of supplies (05-supply-transport §3c). Separate from `supplyLoads`, which is for
   * units, and unused on every other map. null = can't.
   */
  readonly cityLoads: number | null;
  /** Unlimited ammo. null = no secondary weapon. */
  readonly secondaryWeapon: { readonly name: string } | null;
  /**
   * Light anti-aircraft guns that only fire back, at an aircraft that attacks this unit from next
   * door, never first (03-combat §2, §5d). Unlimited ammo. null = none.
   */
  readonly returnFireAA: { readonly name: string } | null;
  /** Attack range in tiles; null = unarmed. Direct fire is 1–1. */
  readonly range: { readonly min: number; readonly max: number } | null;
  /** false for indirect-fire units: they can't move and attack in the same turn. */
  readonly canMoveAndFire: boolean;
  readonly canCapture: boolean;
  /** Only ever placed by a scenario, never built at a property (the Radar Station). */
  readonly neverBuilt: boolean;
  readonly transport: { readonly capacity: number; readonly carries: readonly UnitTypeId[] } | null;
  readonly specialActions: readonly SpecialAction[];
}

/** Units that Halftracks and Transport Aircraft can carry (01-units §5). */
export const FOOT_UNITS = ["infantry", "assaultInfantry", "mortar"] as const satisfies readonly UnitTypeId[];

/**
 * What a Carrier can carry: Fighters and the carrier aircraft (Dive and Torpedo Bombers), not
 * Bombers or Transport Aircraft (05-supply-transport §10).
 */
export const CARRIER_AIRCRAFT = ["fighter", "diveBomber", "torpedoBomber"] as const satisfies readonly UnitTypeId[];

/** Everything a Landing Craft can carry: any land unit (01-units §5). */
export const LAND_UNITS = [
  "infantry", "assaultInfantry", "mortar", "recon", "halftrack", "supplyTruck",
  "lightTank", "mediumTank", "heavyTank", "tankDestroyer",
  "artillery", "rocketArtillery", "mobileAA", "flakGun",
] as const satisfies readonly UnitTypeId[];

const DIRECT = { min: 1, max: 1 } as const;

/** Aircraft burn this much fuel per tile flown, on top of their daily burn (05-supply-transport §5). */
const AIR_FUEL_PER_MOVE = 2;

/** Defaults shared by most units; each entry overrides what differs. */
const BASE = {
  phase: 1,
  airVision: null,
  fuelPerDay: 0,
  fuelPerMove: 1,
  fuelPerDaySubmerged: null,
  attacksSubmerged: false,
  primaryWeapon: null,
  supplyLoads: null,
  cityLoads: null,
  secondaryWeapon: null,
  returnFireAA: null,
  range: DIRECT,
  canMoveAndFire: true,
  canCapture: false,
  neverBuilt: false,
  transport: null,
  specialActions: [],
} as const;

export const UNITS = {
  // ---- Land, phase 1 ----
  infantry: {
    ...BASE, name: "Infantry", category: "land", cost: 1000, movePoints: 3, movementType: "foot",
    vision: 2, maxFuel: 50, secondaryWeapon: { name: "Rifle/MG" }, canCapture: true,
  },
  assaultInfantry: {
    ...BASE, name: "Assault Infantry", category: "land", cost: 3000, movePoints: 2, movementType: "heavyFoot",
    vision: 2, maxFuel: 50, primaryWeapon: { name: "Bazooka", maxAmmo: 3 }, secondaryWeapon: { name: "MG" },
    canCapture: true, specialActions: ["demolish"],
  },
  mortar: {
    ...BASE, name: "Mortar Team", category: "land", cost: 3000, movePoints: 2, movementType: "heavyFoot",
    vision: 2, maxFuel: 50, primaryWeapon: { name: "Mortar", maxAmmo: 3 }, range: { min: 2, max: 2 },
    canMoveAndFire: false,
  },
  recon: {
    ...BASE, name: "Recon", category: "land", cost: 4000, movePoints: 8, movementType: "wheels",
    vision: 5, maxFuel: 50, secondaryWeapon: { name: "MG" },
  },
  // Troop transport only since 2026-11-27: the Supply Truck took over resupply (05-supply-transport §3).
  halftrack: {
    ...BASE, name: "Halftrack", category: "land", cost: 5000, movePoints: 7, movementType: "tracks",
    vision: 1, maxFuel: 45, range: null, transport: { capacity: 1, carries: FOOT_UNITS },
  },
  // Its Supply action refuels and rearms land units next to it (05-supply-transport §3). Unarmed. Each resupply spends
  // one of its loads, refilled on an owned land property (§3b).
  supplyTruck: {
    ...BASE, phase: 2, name: "Supply Truck", category: "land", cost: 4000, movePoints: 6, movementType: "wheels",
    vision: 1, maxFuel: 50, range: null, supplyLoads: 5, cityLoads: 2, specialActions: ["resupply"],
  },
  lightTank: {
    ...BASE, name: "Light Tank", category: "land", cost: 6000, movePoints: 7, movementType: "tracks",
    vision: 3, maxFuel: 28, primaryWeapon: { name: "Gun", maxAmmo: 9 }, secondaryWeapon: { name: "MG" },
  },
  mediumTank: {
    ...BASE, name: "Medium Tank", category: "land", cost: 8000, movePoints: 6, movementType: "tracks",
    vision: 2, maxFuel: 30, primaryWeapon: { name: "Gun", maxAmmo: 9 }, secondaryWeapon: { name: "MG" },
  },
  heavyTank: {
    ...BASE, name: "Heavy Tank", category: "land", cost: 15000, movePoints: 4, movementType: "tracks",
    vision: 1, maxFuel: 20, primaryWeapon: { name: "Gun", maxAmmo: 8 }, secondaryWeapon: { name: "MG" },
  },
  tankDestroyer: {
    ...BASE, name: "Tank Destroyer", category: "land", cost: 9000, movePoints: 5, movementType: "tracks",
    vision: 2, maxFuel: 33, primaryWeapon: { name: "AT gun", maxAmmo: 6 },
  },
  artillery: {
    ...BASE, name: "Artillery", category: "land", cost: 6000, movePoints: 5, movementType: "tracks",
    vision: 1, maxFuel: 40, primaryWeapon: { name: "Howitzer", maxAmmo: 9 }, range: { min: 2, max: 3 },
    canMoveAndFire: false,
  },
  rocketArtillery: {
    ...BASE, name: "Rocket Artillery", category: "land", cost: 14000, movePoints: 5, movementType: "wheels",
    vision: 1, maxFuel: 38, primaryWeapon: { name: "Rockets", maxAmmo: 5 }, range: { min: 3, max: 5 },
    canMoveAndFire: false,
  },
  mobileAA: {
    ...BASE, name: "Mobile AA", category: "land", cost: 8000, movePoints: 6, movementType: "tracks",
    vision: 2, maxFuel: 43, primaryWeapon: { name: "AA guns", maxAmmo: 9 },
  },

  // ---- Land, phase 2 ----
  flakGun: {
    ...BASE, phase: 2, name: "Flak Gun", category: "land", cost: 11000, movePoints: 3, movementType: "tracks",
    vision: 2, maxFuel: 40, primaryWeapon: { name: "Flak", maxAmmo: 6 }, range: { min: 3, max: 5 },
    canMoveAndFire: false,
  },

  // A Chain Home station (20-scenarios-battle-of-britain §1): can't move, unarmed, sees enemy
  // aircraft far out but everything else only next to it (19-fog-of-war §2a). Never built.
  radarStation: {
    ...BASE, phase: 2, name: "Radar Station", category: "land", cost: 12000, movePoints: 0, movementType: "tracks",
    vision: 1, airVision: 10, maxFuel: 0, range: null, neverBuilt: true,
  },

  // Schwerer Gustav (01-units §2b): moves only on Railway squares, 1 a turn; one huge shot a turn at
  // range 3–20, 3 shells, rearmed by a Halftrack next to it. Never built.
  railwayGun: {
    ...BASE, phase: 2, name: "Railway Gun", category: "land", cost: 30000, movePoints: 1, movementType: "rail",
    vision: 1, maxFuel: 50, primaryWeapon: { name: "80 cm gun", maxAmmo: 3 }, range: { min: 3, max: 20 },
    canMoveAndFire: false, neverBuilt: true,
  },

  // ---- Air, phase 2 ----
  fighter: {
    ...BASE, phase: 2, name: "Fighter", category: "air", cost: 20000, movePoints: 9, movementType: "air",
    vision: 2, maxFuel: 90, fuelPerDay: 5, fuelPerMove: AIR_FUEL_PER_MOVE, primaryWeapon: { name: "Guns", maxAmmo: 2 },
  },
  bomber: {
    ...BASE, phase: 2, name: "Bomber", category: "air", cost: 22000, movePoints: 7, movementType: "air",
    vision: 2, maxFuel: 70, fuelPerDay: 4, fuelPerMove: AIR_FUEL_PER_MOVE, primaryWeapon: { name: "Bombs", maxAmmo: 2 },
  },
  transportAircraft: {
    ...BASE, phase: 2, name: "Transport Aircraft", category: "air", cost: 10000, movePoints: 8,
    movementType: "air", vision: 2, maxFuel: 99, fuelPerDay: 3, fuelPerMove: AIR_FUEL_PER_MOVE, range: null,
    transport: { capacity: 2, carries: FOOT_UNITS }, specialActions: ["airDrop"],
  },
  diveBomber: {
    ...BASE, phase: 2, name: "Dive Bomber", category: "air", cost: 14000, movePoints: 6, movementType: "air",
    vision: 2, maxFuel: 70, fuelPerDay: 5, fuelPerMove: AIR_FUEL_PER_MOVE, primaryWeapon: { name: "Bomb", maxAmmo: 1 },
  },
  torpedoBomber: {
    ...BASE, phase: 2, name: "Torpedo Bomber", category: "air", cost: 16000, movePoints: 6, movementType: "air",
    vision: 2, maxFuel: 70, fuelPerDay: 5, fuelPerMove: AIR_FUEL_PER_MOVE, primaryWeapon: { name: "Torpedo", maxAmmo: 1 },
  },

  // ---- Naval, phase 2 ----
  battleship: {
    ...BASE, phase: 2, name: "Battleship", category: "naval", cost: 28000, movePoints: 5, movementType: "sea",
    vision: 2, maxFuel: 80, fuelPerDay: 1, primaryWeapon: { name: "Main guns", maxAmmo: 9 },
    returnFireAA: { name: "AA guns" }, range: { min: 2, max: 6 }, canMoveAndFire: false,
  },
  destroyer: {
    ...BASE, phase: 2, name: "Destroyer", category: "naval", cost: 16000, movePoints: 6, movementType: "sea",
    vision: 3, maxFuel: 65, fuelPerDay: 2, primaryWeapon: { name: "Guns/depth charges", maxAmmo: 9 },
    secondaryWeapon: { name: "AA guns" }, attacksSubmerged: true,
  },
  submarine: {
    ...BASE, phase: 2, name: "Submarine", category: "naval", cost: 20000, movePoints: 5, movementType: "sea",
    vision: 5, maxFuel: 68, fuelPerDay: 1, fuelPerDaySubmerged: 10, primaryWeapon: { name: "Torpedoes", maxAmmo: 6 },
    attacksSubmerged: true, specialActions: ["dive"],
  },
  landingCraft: {
    ...BASE, phase: 2, name: "Landing Craft", category: "naval", cost: 12000, movePoints: 6,
    movementType: "landingCraft", vision: 1, maxFuel: 35, fuelPerDay: 1, range: null,
    transport: { capacity: 2, carries: LAND_UNITS }, specialActions: ["unloadOnBeach"],
  },
  torpedoBoat: {
    ...BASE, phase: 2, name: "Torpedo Boat", category: "naval", cost: 8000, movePoints: 7, movementType: "sea",
    vision: 3, maxFuel: 20, fuelPerDay: 2, primaryWeapon: { name: "Torpedoes", maxAmmo: 4 },
    secondaryWeapon: { name: "MG" },
  },
  carrier: {
    ...BASE, phase: 2, name: "Carrier", category: "naval", cost: 40000, movePoints: 5, movementType: "sea",
    vision: 2, maxFuel: 85, fuelPerDay: 1, range: null, returnFireAA: { name: "AA guns" },
    transport: { capacity: 2, carries: CARRIER_AIRCRAFT }, specialActions: ["launch"],
  },
  // Fleet supply at sea (05-supply-transport §3a): its Supply action refuels and rearms neighbors like a Supply Truck,
  // and repairs its own player's ships next to it 1 HP a day. Unarmed. Each resupply spends one of
  // its loads, refilled only at a port (§3b).
  supplyShip: {
    ...BASE, phase: 2, name: "Supply Ship", category: "naval", cost: 10000, movePoints: 5, movementType: "sea",
    vision: 1, maxFuel: 99, fuelPerDay: 1, range: null, supplyLoads: 5,
    specialActions: ["resupply", "repairShips"],
  },
} as const satisfies Record<UnitTypeId, UnitDef>;

export function unitDef(type: UnitTypeId): UnitDef {
  return UNITS[type];
}
