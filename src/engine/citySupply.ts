// Limited city supplies (05-supply-transport §3c), a scenario setting used by Sedan
// (26-scenarios-sedan). A city then works like a parked Supply Truck: a number of resupplies, one
// spent each turn it serves anyone. Only a Supply Truck's city supplies fill it up again, and those
// are loaded only at an HQ or a factory, so a city and a truck can't keep each other going forever.

import type { GameEvent } from "./commands";
import { unitDef } from "./data/units";
import type { Point } from "./map";
import { neighborsOf, tileIndex } from "./movement";
import { propertyAt, type GameState, type PropertyState, type Unit } from "./state";
import * as stats from "./stats";

/** Whether the property here is a city that can run out of supplies: only cities, and only where the scenario limits them. */
export function hasLimitedSupplies(state: GameState, pos: Point): boolean {
  return state.settings.citySupplies !== undefined && state.map.terrain[tileIndex(state, pos)] === "city";
}

/** Resupplies this city has left, or null where nothing limits them. */
export function suppliesLeft(state: GameState, property: PropertyState): number | null {
  return hasLimitedSupplies(state, property.pos) ? (property.supplies ?? 0) : null;
}

/** A city that has run out: it repairs, refuels and rearms nobody until a truck fills it. */
export function isOutOfSupplies(state: GameState, pos: Point): boolean {
  const property = propertyAt(state, pos);
  return property !== undefined && suppliesLeft(state, property) === 0;
}

/**
 * Friendly cities short of supplies that this truck, standing where it is, could fill: the one it
 * stands on and those next to it. None without city supplies aboard.
 */
export function citySupplyTargets(state: GameState, truck: Unit): Point[] {
  if ((truck.cityLoads ?? 0) <= 0) return [];
  const most = state.settings.citySupplies;
  const side = state.players[truck.owner]?.side;
  if (most === undefined) return [];
  return [truck.pos, ...neighborsOf(state, truck.pos)].filter((pos) => {
    const property = propertyAt(state, pos);
    if (!property || property.owner === null || state.players[property.owner]?.side !== side) return false;
    const left = suppliesLeft(state, property);
    return left !== null && left < most;
  });
}

/** The truck spends one city supply and the city is full again. It keeps its supplies for units. */
export function applySupplyCity(state: GameState, truck: Unit, pos: Point): { state: GameState; event: GameEvent } {
  const supplies = state.settings.citySupplies ?? 0;
  const loads = Math.max(0, (truck.cityLoads ?? 0) - 1);
  return {
    state: {
      ...state,
      units: state.units.map((u) => (u.id === truck.id ? { ...u, cityLoads: loads } : u)),
      properties: state.properties.map((p) => (p.pos.x === pos.x && p.pos.y === pos.y ? { ...p, supplies } : p)),
    },
    event: { type: "citySupplied", unitId: truck.id, pos, supplies },
  };
}

/** Land units beside a limited city of their side are refuelled and rearmed by it, as they would be by a truck. */
export function citiesBeside(state: GameState, unit: Unit): Point[] {
  if (state.settings.citySupplies === undefined || unitDef(unit.type).category !== "land") return [];
  const side = state.players[unit.owner]?.side;
  return neighborsOf(state, unit.pos).filter((pos) => {
    const property = propertyAt(state, pos);
    if (!property || property.owner === null || state.players[property.owner]?.side !== side) return false;
    return (suppliesLeft(state, property) ?? 0) > 0;
  });
}

/** City supplies aboard a new unit: full for a truck where cities are limited, nothing (and not shown) anywhere else. */
export function newCityLoads(state: GameState, unit: Unit): { cityLoads?: number } {
  const most = stats.maxCityLoads(state, unit);
  return most > 0 ? { cityLoads: most } : {};
}
