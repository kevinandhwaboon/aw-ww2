// What the info box says about a tile. Stars come from the same stat the damage formula uses.

import { bridgeWorkAt } from "../engine/bridges";
import type { NationId } from "../engine/data/nations";
import { TERRAIN, type TerrainDef } from "../engine/data/terrain";
import { terrainAt, type Point } from "../engine/map";
import { UNIT_TYPE_IDS, UNITS, unitDef } from "../engine/data/units";
import { suppliesLeft } from "../engine/citySupply";
import { servicesUnit } from "../engine/economy";
import { usesSupplyLoads } from "../engine/transport";
import { CAPTURE_POINTS, displayHp, propertyAt, unitAt, type GameState, type PlayerId, type Unit } from "../engine/state";
import * as stats from "../engine/stats";
import { terrainName, unitName } from "./artPack";
import { objectiveTiles } from "./objectives";

/** An amount left out of the most the unit can hold. `low`: worth a warning color; `empty`: none left at all. */
export interface Supply {
  /** What it is: "Fuel", "Ammo", or a Supply Ship's "Supplies" (05-supply-transport §3b). */
  readonly label: string;
  readonly left: number;
  readonly max: number;
  readonly low: boolean;
  readonly empty: boolean;
}

/** How short a unit is of fuel or ammo (05-supply-transport §11): fine, low (orange, or the plain ammo can), or empty (red). */
export type SupplyLevel = "ok" | "low" | "empty";

/** One unit aboard a transport, as the info box lists it. */
export interface Passenger {
  readonly name: string;
  /** Displayed HP, 1–10. */
  readonly hp: number;
  readonly fuel: Supply;
  readonly ammo: Supply | null;
}

/**
 * When a unit is short of fuel or ammo, for the flashing can badges on the map and the warning color
 * in the info box (05-supply-transport §11). Presentation only: no rule reads it.
 * - Fuel: empty, a quarter of a tank or less, or (aircraft and ships) two days' burn or less, or
 *   too little to fly or sail one more full turn away from home and still get back.
 * - Ammo: a unit with a main weapon that has used it up, or has a quarter or less left (rounded up),
 *   counting a single shot still left as full. A Supply Ship's supply loads count as its ammo (§3b).
 * Either is "empty" at 0, which shows in red.
 */
export function supplyWarnings(state: GameState, unit: Unit): { readonly fuel: SupplyLevel; readonly ammo: SupplyLevel } {
  const maxFuel = stats.maxFuel(state, unit);
  const burn = stats.fuelPerDay(state, unit);
  // A unit with no fuel tank (a Radar Station) never runs short.
  const fuel = maxFuel > 0 && (unit.fuel === 0 || unit.fuel <= Math.floor(maxFuel / 4) || (burn > 0 && unit.fuel <= burn * 2) || tooFarFromHome(state, unit));
  const maxAmmo = stats.maxAmmo(state, unit);
  const armed = stats.baseMaxAmmo(unit.type) > 0;
  const ammo = armed && (unit.ammo === 0 || (unit.ammo < maxAmmo && unit.ammo <= Math.ceil(maxAmmo / 4)));
  return {
    fuel: !fuel ? "ok" : unit.fuel === 0 ? "empty" : "low",
    ammo: !ammo ? "ok" : unit.ammo === 0 ? "empty" : "low",
  };
}

/**
 * For aircraft and ships, which are lost when their fuel runs out (05-supply-transport §11): whether
 * one more full turn's move away from home, and that night's burn, would leave too little fuel to get
 * back to the nearest place that refuels it (never while it's there). Home is an owned airfield or port, or (for carrier
 * aircraft) one of the player's Carriers with room, or (for ships) a square next to a friendly Supply Ship with supplies left. Units aboard a transport are refuelled there, and
 * with no home it could reach anywhere on the map there's nothing to measure against: neither warns this way.
 */
function tooFarFromHome(state: GameState, unit: Unit): boolean {
  const burn = stats.fuelPerDay(state, unit);
  if (burn === 0 || !state.units.some((u) => u.id === unit.id)) return false;
  const home = homeTiles(state, unit);
  if (home.size === 0) return false;
  const moves = Math.max(1, stats.movePoints(state, unit));
  const distance = costToNearest(state, unit, home);
  // Home already (refuelled there at the start of its turn, or beside a Supply Ship by its Supply action), or no way there at all: nothing to measure.
  if (distance === null || distance === 0) return false;
  const far = distance + moves;
  // Out one more full move, burn a night, then back from that far: a night's burn for each turn but the last.
  const needed = stats.moveFuel(state, unit, moves + far) + burn + (Math.ceil(far / moves) - 1) * burn;
  return unit.fuel < needed;
}

/** Tile indexes where this aircraft or ship would be refuelled (05-supply-transport §3, §3a, §10). */
function homeTiles(state: GameState, unit: Unit): Set<number> {
  const home = new Set<number>();
  if (unitDef(unit.type).category === "naval") {
    const side = state.players[unit.owner]?.side;
    for (const supplier of state.units) {
      if (supplier.id === unit.id || state.players[supplier.owner]?.side !== side || !unitDef(supplier.type).specialActions.includes("repairShips")) continue;
      // One with no supplies left refuels nobody (05-supply-transport §3b).
      if (usesSupplyLoads(supplier) && supplier.ammo <= 0) continue;
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
        const x = supplier.pos.x + dx;
        const y = supplier.pos.y + dy;
        if (x >= 0 && y >= 0 && x < state.map.width && y < state.map.height) home.add(y * state.map.width + x);
      }
    }
  }
  for (const p of state.properties) {
    if (servicesUnit(state, p.pos, unit)) home.add(p.pos.y * state.map.width + p.pos.x);
  }
  for (const carrier of state.units) {
    const room = unitDef(carrier.type).transport;
    if (carrier.owner !== unit.owner || !unitDef(carrier.type).specialActions.includes("launch") || !room) continue;
    if (room.carries.includes(unit.type) && carrier.cargo.length < room.capacity) home.add(carrier.pos.y * state.map.width + carrier.pos.x);
  }
  return home;
}

/** The movement points to the nearest of these tiles by the cheapest route over terrain, ignoring units; null if there's none. */
function costToNearest(state: GameState, unit: Unit, goals: ReadonlySet<number>): number | null {
  const { width, height, terrain } = state.map;
  const start = unit.pos.y * width + unit.pos.x;
  const best = new Map<number, number>([[start, 0]]);
  const buckets: number[][] = [[start]];
  for (let cost = 0; cost < buckets.length; cost++) {
    for (const i of buckets[cost] ?? []) {
      if (best.get(i) !== cost) continue;
      if (goals.has(i)) return cost;
      const x = i % width;
      const y = Math.floor(i / width);
      for (const [nx, ny] of [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]] as const) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        const id = terrain[next];
        const step = id === undefined ? null : stats.moveCost(state, unit, id);
        if (step === null) continue;
        const total = cost + step;
        if (total >= (best.get(next) ?? Infinity)) continue;
        best.set(next, total);
        (buckets[total] ??= []).push(next);
      }
    }
  }
  return null;
}

function supplies(state: GameState, unit: Unit): { fuel: Supply; ammo: Supply | null } {
  const low = supplyWarnings(state, unit);
  return {
    fuel: { label: "Fuel", left: unit.fuel, max: stats.maxFuel(state, unit), low: low.fuel !== "ok", empty: low.fuel === "empty" },
    ammo:
      stats.baseMaxAmmo(unit.type) > 0
        ? { label: usesSupplyLoads(unit) ? "Supplies" : "Ammo", left: unit.ammo, max: stats.maxAmmo(state, unit), low: low.ammo !== "ok", empty: low.ammo === "empty" }
        : null,
  };
}

/** A count that warns at its last one, and at none (05-supply-transport §3c). */
const countOf = (label: string, left: number, max: number): Supply => ({ label, left, max, low: left <= 1, empty: left === 0 });

export interface TileInfo {
  readonly terrain: string;
  readonly stars: number;
  /** `cargo`: the units aboard a transport, or null if it isn't one (05-supply-transport §4). */
  /** `ammo`: null for a unit with no primary weapon, or a Supply Ship's loads (05-supply-transport §3b). */
  readonly unit: {
    readonly name: string;
    readonly owner: PlayerId;
    /** The owner's nation, for the flag beside the name; null if the owner isn't a player in the game. */
    readonly nation: NationId | null;
    readonly cargo: readonly Passenger[] | null;
    readonly fuel: Supply;
    readonly ammo: Supply | null;
    /** A Supply Truck's supplies for cities, where cities run out (05-supply-transport §3c); null otherwise. */
    readonly cityLoads: Supply | null;
  } | null;
  /** Resupplies a city has left, where cities run out (05-supply-transport §3c); null otherwise. */
  readonly citySupplies: Supply | null;
  /**
   * The nation of the player who owns the property, for the flag beside the terrain name; null for a
   * neutral property or terrain that isn't one. Shown in fog too, as ownership always is (19-fog-of-war §4).
   */
  readonly propertyNation: NationId | null;
  /** Capture points a property has left, out of the total (04-economy §3); null for other terrain. */
  readonly capture: { readonly left: number; readonly total: number } | null;
  /** A property some scenario objective names (04-economy §8). */
  readonly objective: boolean;
  /**
   * A Major Bridge says who can blow it; a Blown Bridge who can rebuild it and how far that has got
   * (02-terrain §4a). `by` is the unit name(s). null for other terrain.
   */
  readonly bridge:
    | { readonly action: "blow"; readonly by: string }
    | { readonly action: "rebuild"; readonly by: string; readonly left: number; readonly total: number }
    | null;
}

/** The names of the unit types that can blow and rebuild bridges, e.g. "Assault Infantry". */
function engineers(): string {
  const types = UNIT_TYPE_IDS.filter((t) => unitDef(t).specialActions.includes("demolish"));
  return types.map(unitName).join(" or ");
}

function bridgeInfo(state: GameState, tile: Point): TileInfo["bridge"] {
  const def = TERRAIN[terrainAt(state.map, tile)] as TerrainDef;
  if (def.demolition) return { action: "blow", by: engineers() };
  if (!def.rebuild) return null;
  const total = def.rebuild.points;
  return { action: "rebuild", by: engineers(), left: bridgeWorkAt(state, tile)?.points ?? total, total };
}

export function tileInfo(state: GameState, tile: Point): TileInfo {
  const id = terrainAt(state.map, tile);
  const unit = unitAt(state, tile);
  const stars = unit ? stats.terrainStars(state, unit) : TERRAIN[id].defenseStars;
  const property = propertyAt(state, tile);
  const left = property ? suppliesLeft(state, property) : null;
  return {
    terrain: terrainName(id),
    stars,
    unit: unit
      ? {
          name: unit.submerged === true ? `${unitName(unit.type)} (submerged)` : unitName(unit.type),
          owner: unit.owner,
          nation: state.players[unit.owner]?.nation ?? null,
          cargo: UNITS[unit.type].transport
            ? unit.cargo.map((c) => ({ name: unitName(c.type), hp: displayHp(c.hp), ...supplies(state, c) }))
            : null,
          // Low supplies use the same rule as the map's flashing can badges.
          ...supplies(state, unit),
          cityLoads: unit.cityLoads === undefined ? null : countOf("City supplies", unit.cityLoads, stats.maxCityLoads(state, unit)),
        }
      : null,
    citySupplies: left === null ? null : countOf("Supplies", left, state.settings.citySupplies ?? 0),
    propertyNation: property && property.owner !== null ? (state.players[property.owner]?.nation ?? null) : null,
    capture: property ? { left: property.capturePoints, total: CAPTURE_POINTS } : null,
    objective: objectiveTiles(state).some((p) => p.x === tile.x && p.y === tile.y),
    bridge: bridgeInfo(state, tile),
  };
}
