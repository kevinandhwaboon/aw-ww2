// The scenario file format (00-master-design §8, 11-tech-setup §4): JSON read from outside the type
// system, so everything is checked when it's loaded and a bad file fails with a clear message.

import { NATIONS, type NationId, type Side } from "./data/nations";
import { TERRAIN } from "./data/terrain";
import { SEASONS, WEATHER_IDS, type Season, type WeatherId } from "./data/weather";
import { UNIT_TYPE_IDS, UNITS, type UnitTypeId } from "./data/units";
import { parseAsciiMap, terrainAt, type Point } from "./map";
import { MODIFIABLE_STATS, type Modifier, type ModifiableStat } from "./modifiers";
import { createGame, type CargoSetup, type GameSetup, type PlayerSetup, type UnitSetup } from "./setup";
import { WAVE_PATTERN_SET_IDS, type WavePatternSetId } from "./data/waves";
import type { Arrival, ArrivingUnit, ConvoyPlan, EscortPlan, Settings, StreamGap, StreamPlan, VictoryCondition, WaveEdge, WaveGenerator, WeatherPlan } from "./state";

export interface Scenario {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Everything needed to start a game, apart from the luck seed. */
  readonly setup: Omit<GameSetup, "seed">;
  /**
   * Art only: the place the map shows, which the art pack can draw its own forests and hills for
   * (08-art-pipeline §23). No rule reads it.
   */
  readonly landscape?: string;
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

const fail = (message: string): never => {
  throw new Error(message);
};

function text(raw: Json, key: string, where: string): string {
  const value = raw[key];
  return typeof value === "string" && value.length > 0 ? value : fail(`${where}: "${key}" must be text`);
}

function list(raw: Json, key: string, where: string): unknown[] {
  const value = raw[key];
  return Array.isArray(value) ? value : fail(`${where}: "${key}" must be a list`);
}

function count(raw: Json, key: string, where: string): number {
  const value = raw[key];
  return isCount(value) ? value : fail(`${where}: "${key}" must be a whole number`);
}

/** Copies an optional whole-number field only if present, as exactOptionalPropertyTypes needs. */
function optionalCounts<K extends string>(raw: Json, keys: readonly K[], where: string): Partial<Record<K, number>> {
  const out: Partial<Record<K, number>> = {};
  for (const key of keys) if (raw[key] !== undefined) out[key] = count(raw, key, where);
  return out;
}

const isUnitType = (value: unknown): value is UnitTypeId => UNIT_TYPE_IDS.includes(value as UnitTypeId);

function point(value: unknown, where: string): Point {
  if (!isObject(value)) return fail(`${where}: "pos" must have x and y`);
  return { x: count(value, "x", where), y: count(value, "y", where) };
}

function parsePlayer(raw: unknown, index: number): PlayerSetup {
  const where = `player ${index}`;
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  const nation = raw.nation as NationId;
  if (typeof raw.nation !== "string" || !Object.hasOwn(NATIONS, nation)) return fail(`${where}: unknown nation ${String(raw.nation)}`);
  const buildable = raw.buildable === undefined ? undefined : list(raw, "buildable", where);
  const bad = buildable?.find((type) => !isUnitType(type));
  if (bad !== undefined) return fail(`${where}: unknown unit type ${JSON.stringify(bad)}`);
  const { facing } = raw;
  if (facing !== undefined && facing !== "left" && facing !== "right") return fail(`${where}: "facing" must be left or right`);
  return {
    name: text(raw, "name", where),
    nation,
    ...optionalCounts(raw, ["funds"], where),
    ...(buildable ? { buildable: buildable as UnitTypeId[] } : {}),
    ...(facing ? { facing } : {}),
  };
}

function parseUnit(raw: unknown, index: number): UnitSetup {
  const where = `unit ${index}`;
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  if (!isUnitType(raw.type)) return fail(`${where}: unknown unit type ${String(raw.type)}`);
  return {
    type: raw.type,
    owner: count(raw, "owner", where),
    pos: point(raw.pos, where),
    ...optionalCounts(raw, ["hp", "fuel", "ammo", "kills"], where),
    ...(raw.cargo === undefined ? {} : { cargo: list(raw, "cargo", where).map((c, i) => parseCargo(c, `${where} cargo ${i}`)) }),
  };
}

function parseCargo(raw: unknown, where: string): CargoSetup {
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  if (!isUnitType(raw.type)) return fail(`${where}: unknown unit type ${String(raw.type)}`);
  return { type: raw.type, ...optionalCounts(raw, ["hp", "fuel", "ammo", "kills"], where) };
}

function side(raw: Json, where: string): Side {
  const value = raw.side;
  return value === "allies" || value === "axis" ? value : fail(`${where}: side must be allies or axis`);
}

function parseVictory(raw: unknown, index: number): VictoryCondition {
  const where = `victory ${index}`;
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  const properties = () => list(raw, "properties", where).map((p) => point(p, where));
  switch (raw.type) {
    case "hqCapture":
      return { type: raw.type };
    case "rout":
      return raw.side === undefined ? { type: raw.type } : { type: raw.type, side: side(raw, where) };
    case "captureProperties":
      return { type: raw.type, side: side(raw, where), properties: properties() };
    case "holdProperties":
      return { type: raw.type, side: side(raw, where), properties: properties(), days: count(raw, "days", where) };
    case "surviveDays":
      return { type: raw.type, side: side(raw, where), days: count(raw, "days", where) };
    case "evacuateUnits": {
      const types = raw.unitTypes === undefined ? undefined : list(raw, "unitTypes", where);
      const bad = types?.find((t) => !isUnitType(t));
      if (bad !== undefined) return fail(`${where}: unknown unit type ${JSON.stringify(bad)}`);
      return {
        type: raw.type,
        side: side(raw, where),
        count: count(raw, "count", where),
        zone: list(raw, "zone", where).map((p) => point(p, where)),
        ...(types ? { unitTypes: types as UnitTypeId[] } : {}),
      };
    }
    default:
      return fail(`${where}: unknown victory condition ${String(raw.type)}`);
  }
}

function parseArrivingUnit(raw: unknown, where: string): ArrivingUnit {
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  if (!isUnitType(raw.type)) return fail(`${where}: unknown unit type ${String(raw.type)}`);
  return {
    type: raw.type,
    ...optionalCounts(raw, ["hp", "fuel", "ammo", "kills", "sortieTurns"], where),
    ...(raw.leavesWhenEmpty === undefined ? {} : { leavesWhenEmpty: raw.leavesWhenEmpty === true ? true : fail(`${where}: "leavesWhenEmpty" must be true`) }),
    ...(raw.cargo === undefined ? {} : { cargo: list(raw, "cargo", where).map((c, i) => parseArrivingUnit(c, `${where} cargo ${i}`)) }),
  };
}

/** Units that come onto the map during the game (23-survival §5a). */
function parseArrival(raw: unknown, index: number): Arrival {
  const where = `arrival ${index}`;
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  return {
    day: count(raw, "day", where),
    player: count(raw, "player", where),
    ...optionalCounts(raw, ["wave", "unitCap"], where),
    ...(raw.name === undefined ? {} : { name: text(raw, "name", where) }),
    ...(raw.from === undefined ? {} : { from: text(raw, "from", where) }),
    zone: list(raw, "zone", where).map((p) => point(p, where)),
    units: list(raw, "units", where).map((u, i) => parseArrivingUnit(u, `${where} unit ${i}`)),
  };
}

function number(raw: Json, key: string, where: string): number {
  const value = raw[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fail(`${where}: "${key}" must be a number`);
}

function parseEdge(raw: unknown, index: number): WaveEdge {
  const where = `waves edge ${index}`;
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  return {
    name: text(raw, "name", where),
    zone: list(raw, "zone", where).map((p) => point(p, where)),
    ...optionalCounts(raw, ["fromWave"], where),
  };
}

function parseConvoy(raw: unknown): ConvoyPlan {
  const where = "waves convoy";
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  return {
    player: count(raw, "player", where),
    fromWave: count(raw, "fromWave", where),
    every: count(raw, "every", where),
    edge: text(raw, "edge", where),
    ...(raw.name === undefined ? {} : { name: text(raw, "name", where) }),
    units: list(raw, "units", where).map((u, i) => parseArrivingUnit(u, `${where} unit ${i}`)),
  };
}

/** The waves' steady stream of capital ships (23-survival §4a). */
function parseStream(raw: unknown): StreamPlan {
  const where = "waves stream";
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  const gap = (g: unknown, i: number): StreamGap => {
    if (!isObject(g)) return fail(`${where} gap ${i}: must be an object`);
    return { fromWave: count(g, "fromWave", `${where} gap ${i}`), days: count(g, "days", `${where} gap ${i}`) };
  };
  return {
    unit: parseArrivingUnit(raw.unit, `${where} unit`),
    name: text(raw, "name", where),
    firstDay: count(raw, "firstDay", where),
    gaps: list(raw, "gaps", where).map(gap),
    edges: list(raw, "edges", where).map((e, i) => (typeof e === "string" && e.length > 0 ? e : fail(`${where} edge ${i}: must be text`))),
  };
}

/** The waves' escorts: their cap and replacements (23-survival §4b). */
function parseEscorts(raw: unknown): EscortPlan {
  const where = "waves escorts";
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  return {
    types: list(raw, "types", where).map((t, i) => (isUnitType(t) ? t : fail(`${where} type ${i}: unknown unit type ${String(t)}`))),
    cap: count(raw, "cap", where),
    replaceAfterDays: count(raw, "replaceAfterDays", where),
    edges: list(raw, "edges", where).map((e, i) => (typeof e === "string" && e.length > 0 ? e : fail(`${where} edge ${i}: must be text`))),
  };
}

/** A survival map's endless waves (23-survival §4). */
function parseWaves(raw: unknown): WaveGenerator {
  const where = "waves";
  if (!isObject(raw)) return fail(`"waves" must be an object`);
  const patterns = raw.patterns as WavePatternSetId;
  if (!WAVE_PATTERN_SET_IDS.includes(patterns)) return fail(`${where}: unknown pattern set ${String(raw.patterns)}`);
  return {
    player: count(raw, "player", where),
    patterns,
    firstWave: count(raw, "firstWave", where),
    firstDay: count(raw, "firstDay", where),
    everyDays: count(raw, "everyDays", where),
    budget: number(raw, "budget", where),
    growth: number(raw, "growth", where),
    edges: list(raw, "edges", where).map(parseEdge),
    ...optionalCounts(raw, ["unitCap", "step"], where),
    ...(raw.convoy === undefined ? {} : { convoy: parseConvoy(raw.convoy) }),
    ...(raw.stream === undefined ? {} : { stream: parseStream(raw.stream) }),
    ...(raw.escorts === undefined ? {} : { escorts: parseEscorts(raw.escorts) }),
  };
}

function parseModifier(raw: unknown, index: number): Modifier {
  const where = `modifier ${index}`;
  if (!isObject(raw)) return fail(`${where}: must be an object`);
  const stat = raw.stat as ModifiableStat;
  if (!MODIFIABLE_STATS.includes(stat)) return fail(`${where}: unknown stat ${String(raw.stat)}`);
  const { op, value, scope } = raw;
  if (op !== "add" && op !== "multiply" && op !== "set") return fail(`${where}: unknown op ${String(op)}`);
  if (typeof value !== "number") return fail(`${where}: "value" must be a number`);
  if (scope !== undefined && !isObject(scope)) return fail(`${where}: "scope" must be an object`);
  return { source: text(raw, "source", where), stat, op, value, ...(scope ? { scope } : {}) };
}

function parseSettings(raw: unknown): Partial<Settings> {
  if (!isObject(raw)) return fail(`"settings" must be an object`);
  if (raw.luck !== undefined && typeof raw.luck !== "boolean") return fail(`settings: "luck" must be true or false`);
  if (raw.fogOfWar !== undefined && typeof raw.fogOfWar !== "boolean") return fail(`settings: "fogOfWar" must be true or false`);
  return {
    ...(raw.luck === undefined ? {} : { luck: raw.luck }),
    // A map that is always played in fog (19-fog-of-war §1): the new-game box is ticked and locked.
    ...(raw.fogOfWar === undefined ? {} : { fogOfWar: raw.fogOfWar }),
    ...optionalCounts(raw, ["incomePerProperty", "unitCap", "citySupplies"], "settings"),
  };
}

function parseWeather(raw: unknown): WeatherPlan {
  if (!isObject(raw)) return fail(`"weather" must be an object`);
  const season = raw.season ?? "summer";
  if (!SEASONS.includes(season as Season)) return fail(`weather: "season" must be summer, winter or desert`);
  const forecast = (raw.forecast === undefined ? [{ fromDay: 1, weather: "clear" }] : list(raw, "forecast", "weather")).map((entry, i) => {
    const where = `weather forecast ${i}`;
    if (!isObject(entry)) return fail(`${where}: must be an object`);
    const weather = entry.weather as WeatherId;
    if (!WEATHER_IDS.includes(weather)) return fail(`${where}: unknown weather ${String(entry.weather)}`);
    return { fromDay: count(entry, "fromDay", where), weather };
  });
  return { season: season as Season, forecast };
}

function parseSetup(raw: Json): Omit<GameSetup, "seed"> {
  const rows = list(raw, "map", "scenario");
  if (!rows.every((row) => typeof row === "string")) return fail(`"map" must be a list of text rows`);
  const propertyOwners = (raw.propertyOwners === undefined ? [] : list(raw, "propertyOwners", "scenario")).map((entry, i) => {
    const where = `propertyOwners ${i}`;
    return isObject(entry) ? { pos: point(entry.pos, where), owner: count(entry, "owner", where) } : fail(`${where}: must be an object`);
  });
  return {
    map: parseAsciiMap(rows),
    players: list(raw, "players", "scenario").map(parsePlayer),
    propertyOwners,
    units: list(raw, "units", "scenario").map(parseUnit),
    ...(raw.victory === undefined ? {} : { victory: list(raw, "victory", "scenario").map(parseVictory) }),
    ...(raw.modifiers === undefined ? {} : { modifiers: list(raw, "modifiers", "scenario").map(parseModifier) }),
    ...(raw.airRange === undefined ? {} : { airRange: number(raw, "airRange", "scenario") }),
    ...(raw.settings === undefined ? {} : { settings: parseSettings(raw.settings) }),
    ...(raw.weather === undefined ? {} : { weather: parseWeather(raw.weather) }),
    ...(raw.arrivals === undefined ? {} : { arrivals: list(raw, "arrivals", "scenario").map(parseArrival) }),
    ...(raw.waves === undefined ? {} : { waveGenerator: parseWaves(raw.waves) }),
  };
}

/** Units have to stand on terrain they could enter. Air units fly over anything. */
function checkPlacement({ map, units }: Omit<GameSetup, "seed">): void {
  for (const unit of units ?? []) {
    const terrain = terrainAt(map, unit.pos);
    if (TERRAIN[terrain].moveCost[UNITS[unit.type].movementType] === null) {
      fail(`${unit.type} at (${unit.pos.x}, ${unit.pos.y}) can't stand on ${terrain}`);
    }
  }
}

/** Reads a scenario file, or throws an Error saying what's wrong with it. */
export function parseScenario(raw: unknown): Scenario {
  const label = isObject(raw) && typeof raw.id === "string" ? raw.id : "(unnamed)";
  try {
    if (!isObject(raw)) return fail("a scenario must be an object");
    const setup = parseSetup(raw);
    // createGame has its own checks (owners, overlapping units, HP, bounds).
    createGame({ ...setup, seed: 0 });
    checkPlacement(setup);
    return {
      id: text(raw, "id", "scenario"),
      name: text(raw, "name", "scenario"),
      description: text(raw, "description", "scenario"),
      setup,
      ...(raw.landscape === undefined ? {} : { landscape: text(raw, "landscape", "scenario") }),
    };
  } catch (error) {
    throw new Error(`Invalid scenario ${label}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
}
