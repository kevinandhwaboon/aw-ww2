// Building the initial GameState from a scenario-style setup. Setup errors are programming or
// scenario-authoring mistakes, so they throw instead of returning a rejection.

import { arrivalProblem } from "./arrivals";
import { generatorProblem, mostPerWave } from "./waves";
import { newCityLoads } from "./citySupply";
import { commanderDef, type CommanderId } from "./data/commanders";
import { NATIONS, type NationId } from "./data/nations";
import { terrainDef } from "./data/terrain";
import { UNIT_TYPE_IDS, UNITS, type UnitDef, type UnitTypeId } from "./data/units";
import { inBounds, type GameMap, type Point } from "./map";
import type { Modifier } from "./modifiers";
import { seedRng } from "./rng";
import {
  CAPTURE_POINTS,
  DEFAULT_SETTINGS,
  DEFAULT_VICTORY,
  DEFAULT_WEATHER,
  MAX_HP,
  type Arrival,
  type ArrivingUnit,
  type Facing,
  type WaveGenerator,
  type FortificationState,
  type GameState,
  type PlayerId,
  type PropertyState,
  type Settings,
  type Unit,
  type VictoryCondition,
  type WeatherPlan,
} from "./state";
import { weatherPlanProblem } from "./weather";
import * as stats from "./stats";
import { startTurn } from "./turn";

/**
 * What a player can build unless the scenario says otherwise: every unit (01-units availability rule)
 * except those only a scenario places, like the Radar Station.
 */
const DEFAULT_BUILDABLE = UNIT_TYPE_IDS.filter((type) => !UNITS[type].neverBuilt);

export interface PlayerSetup {
  readonly name: string;
  readonly nation: NationId;
  readonly funds?: number;
  /** Unit types offered to this player (01-units availability rule). */
  readonly buildable?: readonly UnitTypeId[];
  /** Which way this player's units are drawn; defaults to right (08-art-pipeline §12). */
  readonly facing?: Facing;
  /** The commander this player fights under; none unless given. Must be from the player's side (06-commanders §2). */
  readonly commander?: CommanderId;
}

/** A unit starting aboard a transport, e.g. a Bomber on a Carrier (05-supply-transport §10). */
export interface CargoSetup {
  readonly type: UnitTypeId;
  /** Internal HP, default 100. */
  readonly hp?: number;
  readonly fuel?: number;
  readonly ammo?: number;
  readonly kills?: number;
}

export interface UnitSetup extends CargoSetup {
  readonly owner: PlayerId;
  readonly pos: Point;
  /** Units starting aboard; they must be ones this unit can carry, within its capacity. */
  readonly cargo?: readonly CargoSetup[];
}

export interface GameSetup {
  readonly map: GameMap;
  /** Turn order is the order of this list. Player ids are their indexes. */
  readonly players: readonly PlayerSetup[];
  /** Owners of property tiles; property tiles not listed start neutral. */
  readonly propertyOwners?: readonly { readonly pos: Point; readonly owner: PlayerId }[];
  readonly units?: readonly UnitSetup[];
  readonly seed: number;
  readonly settings?: Partial<Settings>;
  readonly modifiers?: readonly Modifier[];
  /**
   * The map's air range multiplier (05-supply-transport §5a): aircraft move, carry fuel and burn it
   * by the day this many times over, so they reach this many times as far in squares. Defaults to 1.
   */
  readonly airRange?: number;
  /** How this scenario is won; defaults to HQ capture and rout. */
  readonly victory?: readonly VictoryCondition[];
  /** Clear all game and summer art unless the scenario says otherwise (12-weather §1). */
  readonly weather?: WeatherPlan;
  /** Units that come onto the map during the game (23-survival §5a). */
  readonly arrivals?: readonly Arrival[];
  /** A survival map's endless waves (23-survival §4). */
  readonly waveGenerator?: WaveGenerator;
}

/**
 * A map's air range multiplier as scenario modifiers (05-supply-transport §5a). Move, tank and daily
 * burn scale together, so an aircraft reaches `scale` times as many squares on a day and on a full
 * tank, and stays up as many days as on any other map. Fuel per square flown is unchanged.
 */
export function airRangeModifiers(scale: number): Modifier[] {
  if (scale === 1) return [];
  return (["movePoints", "maxFuel", "fuelPerDay"] as const).map((stat) => ({
    source: "scenario:air-range", stat, op: "multiply", value: scale, scope: { categories: ["air"] },
  }));
}

const samePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

/** Objectives must be properties, and the side they're for must have someone playing it (04-economy §8). */
function checkVictory(victory: readonly VictoryCondition[], properties: readonly PropertyState[], players: readonly PlayerSetup[]): void {
  for (const condition of victory) {
    if (condition.type === "hqCapture") continue;
    if (condition.type === "rout") {
      const { side } = condition;
      if (side !== undefined && !players.some((p) => NATIONS[p.nation].side === side)) throw new Error(`rout: there's no player on the ${side} side`);
      continue;
    }
    const { type, side } = condition;
    if (!players.some((p) => NATIONS[p.nation].side === side)) throw new Error(`${type}: there's no player on the ${side} side`);
    if (type === "evacuateUnits") {
      if (!Number.isInteger(condition.count) || condition.count < 1) throw new Error(`${type}: "count" must be 1 or more`);
      if (condition.zone.length === 0) throw new Error(`${type}: list at least one zone square`);
      continue;
    }
    if (type === "surviveDays") {
      if (!Number.isInteger(condition.days) || condition.days < 2) throw new Error(`${type}: "days" must be day 2 or later`);
      continue;
    }
    if (condition.properties.length === 0) throw new Error(`${type}: list at least one property`);
    for (const pos of condition.properties) {
      if (!properties.some((p) => samePoint(p.pos, pos))) throw new Error(`${type}: (${pos.x}, ${pos.y}) isn't a property`);
    }
    if (type === "holdProperties" && (!Number.isInteger(condition.days) || condition.days < 1)) {
      throw new Error(`${type}: "days" must be 1 or more`);
    }
  }
}

export function createGame(setup: GameSetup): GameState {
  const { map } = setup;
  if (setup.players.length < 2) throw new Error("A game needs at least 2 players");
  const isPlayer = (id: PlayerId) => Number.isInteger(id) && id >= 0 && id < setup.players.length;

  const properties: PropertyState[] = [];
  const fortifications: FortificationState[] = [];
  map.terrain.forEach((terrain, i) => {
    const { property, breakable } = terrainDef(terrain);
    const pos = { x: i % map.width, y: Math.floor(i / map.width) };
    if (property) properties.push({ pos, owner: null, capturePoints: CAPTURE_POINTS, capturingUnit: null });
    if (breakable) fortifications.push({ pos, hp: breakable.hp });
  });
  for (const { pos, owner } of setup.propertyOwners ?? []) {
    const index = properties.findIndex((p) => samePoint(p.pos, pos));
    const prop = properties[index];
    if (!prop) throw new Error(`No property at (${pos.x}, ${pos.y})`);
    if (!isPlayer(owner)) throw new Error(`Unknown owner ${owner} for property at (${pos.x}, ${pos.y})`);
    properties[index] = { ...prop, owner };
  }

  const units: Unit[] = [];
  // Units on the map get ids in list order; passengers come after them.
  let nextId = (setup.units ?? []).length;
  const makeUnit = (u: CargoSetup, owner: PlayerId, pos: Point, id: number, cargo: Unit[]): Unit => {
    const where = `${u.type} at (${pos.x}, ${pos.y})`;
    const def = UNITS[u.type];
    const hp = u.hp ?? MAX_HP;
    if (!Number.isInteger(hp) || hp < 1 || hp > MAX_HP) throw new Error(`Unit ${where} has invalid HP ${hp}`);
    return {
      id,
      type: u.type,
      owner,
      pos,
      hp,
      fuel: u.fuel ?? def.maxFuel,
      ammo: u.ammo ?? stats.baseMaxAmmo(u.type),
      kills: u.kills ?? 0,
      hasActed: false,
      cargo,
    };
  };
  for (const [index, u] of (setup.units ?? []).entries()) {
    const where = `${u.type} at (${u.pos.x}, ${u.pos.y})`;
    const def = UNITS[u.type];
    if (!inBounds(map, u.pos)) throw new Error(`Unit ${where} is outside the map`);
    if (!isPlayer(u.owner)) throw new Error(`Unit ${where} has unknown owner ${u.owner}`);
    if (units.some((other) => samePoint(other.pos, u.pos))) throw new Error(`Two units at (${u.pos.x}, ${u.pos.y})`);
    const aboard = u.cargo ?? [];
    const transport: UnitDef["transport"] = def.transport;
    if (aboard.length > (transport?.capacity ?? 0)) throw new Error(`Unit ${where} can't carry ${aboard.length} units`);
    for (const c of aboard) {
      if (!transport?.carries.includes(c.type)) throw new Error(`Unit ${where} can't carry a ${c.type}`);
    }
    const cargo = aboard.map((c) => makeUnit(c, u.owner, u.pos, nextId++, []));
    units.push(makeUnit(u, u.owner, u.pos, index, cargo));
  }

  const weather = setup.weather ?? DEFAULT_WEATHER;
  const weatherProblem = weatherPlanProblem(weather);
  if (weatherProblem) throw new Error(`weather: ${weatherProblem}`);

  const arrivals = setup.arrivals ?? [];
  for (const [i, arrival] of arrivals.entries()) {
    const problem = arrivalProblem(arrival, map, setup.players.length);
    if (problem) throw new Error(`arrival ${i}: ${problem}`);
  }

  if (setup.waveGenerator) {
    const problem = generatorProblem(setup.waveGenerator, map, setup.players.length);
    if (problem) throw new Error(`waves: ${problem}`);
  }

  const airRange = setup.airRange ?? 1;
  if (!(Number.isFinite(airRange) && airRange > 0)) throw new Error(`airRange must be a number above 0, not ${airRange}`);

  const citySupplies = setup.settings?.citySupplies;
  if (citySupplies !== undefined && (!Number.isInteger(citySupplies) || citySupplies < 1)) throw new Error(`citySupplies must be 1 or more, not ${citySupplies}`);

  const victory = setup.victory ?? DEFAULT_VICTORY;
  checkVictory(victory, properties, setup.players);

  for (const p of setup.players) {
    if (p.commander === undefined) continue;
    const commander = commanderDef(p.commander);
    if (NATIONS[commander.nation].side !== NATIONS[p.nation].side) {
      throw new Error(`${commander.name} can't command ${p.name}: a commander serves only their own side`);
    }
  }

  const state: GameState = {
    map: { width: map.width, height: map.height, terrain: [...map.terrain] },
    players: setup.players.map((p, id) => ({
      id,
      name: p.name,
      nation: p.nation,
      side: NATIONS[p.nation].side,
      funds: p.funds ?? 0,
      defeated: false,
      hasFielded: units.some((u) => u.owner === id),
      buildable: p.buildable ?? DEFAULT_BUILDABLE,
      facing: p.facing ?? "right",
      unitsLost: {},
      ...(p.commander === undefined ? {} : { commander: p.commander }),
    })),
    units,
    // Cities start full where the scenario limits them (05-supply-transport §3c).
    properties:
      citySupplies === undefined ? properties : properties.map((p) => (map.terrain[p.pos.y * map.width + p.pos.x] === "city" ? { ...p, supplies: citySupplies } : p)),
    fortifications,
    bridgeWorks: [],
    day: 1,
    currentPlayer: 0,
    rng: seedRng(setup.seed),
    nextUnitId: nextId,
    modifiers: [...airRangeModifiers(airRange), ...(setup.modifiers ?? [])],
    settings: { ...DEFAULT_SETTINGS, ...setup.settings },
    weather,
    victoryConditions: victory,
    holdStreaks: victory.map(() => 0),
    evacuated: victory.map(() => 0),
    arrivals,
    wave: 0,
    ...(setup.waveGenerator ? { waveGenerator: setup.waveGenerator, waveMost: scriptedMost(setup.waveGenerator, arrivals) } : {}),
    result: null,
  };
  // A unit that starts full starts with what it can carry under its commander, which may be less
  // than the data says, and a smaller amount a scenario sets never exceeds that either.
  const fit = (amount: number, base: number, most: number) => (amount === base ? most : amount > base ? amount : Math.min(amount, most));
  const fitted = (u: Unit): Unit => ({
    ...u,
    fuel: fit(u.fuel, UNITS[u.type].maxFuel, stats.maxFuel(state, u)),
    ammo: fit(u.ammo, stats.baseMaxAmmo(u.type), stats.maxAmmo(state, u)),
    ...newCityLoads(state, u),
    cargo: u.cargo.map(fitted),
  });
  // Day 1 is a normal turn: the first player collects income too, as in the original (04-economy §2).
  return startTurn({ ...state, units: state.units.map(fitted) }).state;
}

/** The most of each ramped type in any one scripted wave of the waves' player (23-survival §4). */
function scriptedMost(generator: WaveGenerator, arrivals: readonly Arrival[]): Partial<Record<UnitTypeId, number>> {
  const byWave = new Map<number, ArrivingUnit[]>();
  for (const a of arrivals) {
    if (a.player !== generator.player || a.wave === undefined) continue;
    byWave.set(a.wave, [...(byWave.get(a.wave) ?? []), ...a.units]);
  }
  return mostPerWave(generator, [...byWave.values()]);
}
