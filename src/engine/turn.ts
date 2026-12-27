// The start-of-turn sequence (04-economy §2), in the doc's order.

import { arriveUnits, sendRaidersHome } from "./arrivals";
import { generateWaves } from "./waves";
import type { GameEvent } from "./commands";
import { unitDef } from "./data/units";
import { citiesBeside, hasLimitedSupplies } from "./citySupply";
import { clearAbandonedCaptures, servicesUnit } from "./economy";
import type { Point } from "./map";
import { displayHp, MAX_HP, type GameState, type Unit } from "./state";
import * as stats from "./stats";
import { besideSupplyShip, usesSupplyLoads } from "./transport";

/** Displayed HP repaired per turn on a property (04-economy §5). */
export const REPAIR_HP = 2;

/** Displayed HP repaired per turn for an aircraft aboard a Carrier (05-supply-transport §10). */
export const CARRIER_REPAIR_HP = 1;

/** Displayed HP repaired per turn for a ship next to its own Supply Ship (05-supply-transport §3a). */
export const SUPPLY_SHIP_REPAIR_HP = 1;

/**
 * Displayed HP a ship loses each day it starts its turn still out of fuel, after the day it ran dry
 * (05-supply-transport §7). At 0 HP it sinks.
 */
export const ADRIFT_HP = 1;

/** The player's units and their passengers are ready again; Carriers may move or launch again. */
function readyUp(unit: Unit): Unit {
  const ready: Unit = { ...unit, hasActed: false, cargo: unit.cargo.map((c) => (c.hasActed ? { ...c, hasActed: false } : c)) };
  delete (ready as { launched?: true }).launched;
  return ready;
}

/**
 * Runs the start of state.currentPlayer's turn: raiders due home leave first (23-survival §5c), then
 * the doc's sequence, then any units due to arrive (23-survival §5a).
 */
export function startTurn(state: GameState): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [{ type: "turnStarted", player: state.currentPlayer, day: state.day }];
  const afterRaids = sendRaidersHome(state, events);
  // Ships already dry before this turn's burn: the ones that may lose HP adrift, below.
  const dry = new Set(afterRaids.units.filter((u) => u.owner === state.currentPlayer && u.fuel === 0 && unitDef(u.type).category === "naval").map((u) => u.id));
  const afterFuel = burnFuel(afterRaids, events);
  const afterIncome = collectIncome(afterFuel, events);
  // Supply Trucks and Supply Ships hand out fuel and ammo only with the Supply action, never on their
  // own at turn start (05-supply-transport §3).
  const afterRepairs = repairAndResupply(afterIncome, events);
  const afterAdrift = adrift(afterRepairs, dry, events);
  const player = state.currentPlayer;
  const ready = { ...afterAdrift, units: afterAdrift.units.map((u) => (u.owner === player ? readyUp(u) : u)) };
  // Arrivals come last, so they aren't ready to act until this player's next turn (23-survival §5a).
  // Then the next endless wave is generated, if it isn't known yet (23-survival §4).
  return { state: generateWaves(arriveUnits(ready, events)), events };
}

/** Whether a unit stands on its own or an ally's property that repairs and resupplies its category (04-economy §5). */
function isServiced(state: GameState, unit: Unit): boolean {
  return servicesUnit(state, unit.pos, unit);
}

/**
 * Air and naval units burn fuel every turn (05-supply-transport §5, §7). Not on day 1, and not on a
 * property that services them, which refuels them anyway. An aircraft whose tank runs dry crashes; a
 * ship stays afloat but stranded, and a submerged submarine surfaces.
 */
function burnFuel(state: GameState, events: GameEvent[]): GameState {
  if (state.day === 1) return state;
  const units: Unit[] = [];
  for (const unit of state.units) {
    const burn = unit.owner === state.currentPlayer && !isServiced(state, unit) ? stats.fuelPerDay(state, unit) : 0;
    const fuel = Math.max(0, unit.fuel - burn);
    if (burn === 0) {
      units.push(unit);
    } else if (fuel > 0) {
      units.push({ ...unit, fuel });
    } else if (unitDef(unit.type).category === "air") {
      events.push({ type: "unitOutOfFuel", unitId: unit.id, unitType: unit.type, owner: unit.owner, pos: unit.pos });
    } else {
      const surfacing = unit.submerged === true;
      if (surfacing) events.push({ type: "unitSurfaced", unitId: unit.id });
      if (unit.fuel > 0) events.push({ type: "unitStranded", unitId: unit.id, pos: unit.pos });
      units.push({ ...unit, fuel, ...(surfacing ? { submerged: false } : {}) });
    }
  }
  return clearAbandonedCaptures({ ...state, units });
}

/**
 * A ship that was already out of fuel before this turn, and that nothing refuelled this morning (a
 * port), loses ADRIFT_HP; at 0 HP it sinks with anything aboard, and nobody scores a
 * kill (05-supply-transport §7). Not on day 1, when nothing burns fuel either (D1).
 */
function adrift(state: GameState, dry: ReadonlySet<number>, events: GameEvent[]): GameState {
  if (state.day === 1 || dry.size === 0) return state;
  const units: Unit[] = [];
  for (const unit of state.units) {
    if (!dry.has(unit.id) || unit.fuel > 0) {
      units.push(unit);
      continue;
    }
    const hp = Math.max(0, unit.hp - ADRIFT_HP * 10);
    if (hp > 0) {
      events.push({ type: "unitAdrift", unitId: unit.id, pos: unit.pos, hp });
      units.push({ ...unit, hp });
    } else {
      events.push({ type: "unitOutOfFuel", unitId: unit.id, unitType: unit.type, owner: unit.owner, pos: unit.pos });
    }
  }
  return clearAbandonedCaptures({ ...state, units });
}

function setFunds(state: GameState, funds: number): GameState {
  return { ...state, players: state.players.map((p) => (p.id === state.currentPlayer ? { ...p, funds } : p)) };
}

function collectIncome(state: GameState, events: GameEvent[]): GameState {
  const player = state.players[state.currentPlayer];
  const amount = stats.propertyIncome(state, state.currentPlayer);
  if (!player || amount === 0) return state;
  const funds = player.funds + amount;
  events.push({ type: "incomeReceived", player: player.id, amount, funds });
  return setFunds(state, funds);
}

const carries = (unit: Unit) => unitDef(unit.type).specialActions.includes("launch") && unit.cargo.length > 0;

/**
 * Units on owned properties of the right category heal and resupply, and so do aircraft aboard a
 * Carrier, by less (05-supply-transport §10). Ships next to their own Supply Ship are repaired here
 * too, but not refuelled or rearmed: that takes the Supply Ship's Supply action (§3, §3a).
 * Runs in row-major order, a Carrier before its aircraft, so when funds run short they run out the
 * same way every time (04-economy §5). A ship in port that also lies next to a Supply Ship gets the
 * port's repair only.
 *
 * Where a scenario limits city supplies (05-supply-transport §3c), a city also refuels and rearms the
 * land units next to it, like a parked Supply Truck, and each city that served anyone spends one
 * supply, however many it served. Trucks reload their supplies, for units and for cities, only at an
 * HQ or a factory there.
 */
function repairAndResupply(state: GameState, events: GameEvent[]): GameState {
  const player = state.players[state.currentPlayer];
  if (!player) return state;
  let funds = player.funds;
  const updated = new Map<number, Unit>();
  /** Limited cities that served someone this turn, by position. */
  const spent = new Map<string, Point>();
  const key = (p: Point) => `${p.x},${p.y}`;

  /** Repairs up to `most` displayed HP, as far as funds allow, and (unless told not to) refills fuel and ammo. */
  const service = (unit: Unit, most: number, refill = true): Unit => {
    const costPerHp = Math.floor(stats.unitCost(state, player.id, unit.type) / 10);
    const wanted = Math.min(most, 10 - displayHp(unit.hp));
    const affordable = costPerHp === 0 ? wanted : Math.floor(funds / costPerHp);
    const healed = Math.min(wanted, affordable);
    const fuel = stats.maxFuel(state, unit);
    const inCity = hasLimitedSupplies(state, unit.pos);
    const ammo = inCity && usesSupplyLoads(unit) ? unit.ammo : stats.maxAmmo(state, unit);
    const cityLoads = inCity || unit.cityLoads === undefined ? unit.cityLoads : stats.maxCityLoads(state, unit);
    const resupplied = refill && (unit.fuel < fuel || unit.ammo < ammo || (unit.cityLoads ?? 0) < (cityLoads ?? 0));
    if (healed > 0) {
      const cost = healed * costPerHp;
      funds -= cost;
      events.push({ type: "unitRepaired", unitId: unit.id, hp: healed, cost });
    }
    if (resupplied) events.push({ type: "unitResupplied", unitId: unit.id });
    if (healed === 0 && !resupplied) return unit;
    const repaired = { ...unit, hp: Math.min(MAX_HP, unit.hp + healed * 10) };
    return resupplied ? { ...repaired, fuel, ammo, ...(cityLoads === undefined ? {} : { cityLoads }) } : repaired;
  };

  const served = state.units
    .filter((u) => u.owner === player.id && (isServiced(state, u) || carries(u) || besideSupplyShip(state, u)))
    .sort((a, b) => a.pos.y - b.pos.y || a.pos.x - b.pos.x);

  for (const unit of served) {
    const self = isServiced(state, unit)
      ? service(unit, stats.repairHp(state, unit, REPAIR_HP))
      : besideSupplyShip(state, unit)
        ? service(unit, SUPPLY_SHIP_REPAIR_HP, false)
        : unit;
    const after = carries(self) ? { ...self, cargo: self.cargo.map((c) => service(c, CARRIER_REPAIR_HP)) } : self;
    if (after === unit) continue;
    updated.set(unit.id, after);
    if (hasLimitedSupplies(state, unit.pos)) spent.set(key(unit.pos), unit.pos);
  }

  // Land units next to a limited city: refuelled and rearmed, not repaired. One that lies next to two
  // draws on a city already serving someone, so it doesn't cost a second supply.
  const beside = state.units
    .filter((u) => u.owner === player.id && !isServiced(state, u))
    .map((unit) => ({ unit, cities: citiesBeside(state, unit) }))
    .filter(({ cities }) => cities.length > 0);
  for (const { unit, cities } of beside) {
    const fuel = stats.maxFuel(state, unit);
    const ammo = usesSupplyLoads(unit) ? unit.ammo : stats.maxAmmo(state, unit);
    if (unit.fuel >= fuel && unit.ammo >= ammo) continue;
    const city = cities.find((c) => spent.has(key(c))) ?? cities[0];
    if (!city) continue;
    updated.set(unit.id, { ...unit, fuel, ammo });
    spent.set(key(city), city);
    events.push({ type: "unitResupplied", unitId: unit.id });
  }

  const properties =
    spent.size === 0
      ? state.properties
      : state.properties.map((p) => {
          if (!spent.has(key(p.pos))) return p;
          const supplies = Math.max(0, (p.supplies ?? 0) - 1);
          if (supplies === 0) events.push({ type: "cityOutOfSupplies", pos: p.pos });
          return { ...p, supplies };
        });

  return setFunds({ ...state, properties, units: state.units.map((u) => updated.get(u.id) ?? u) }, funds);
}
