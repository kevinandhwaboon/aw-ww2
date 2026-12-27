// Sedan's map AI for Germany (22-campaign §6e, 26-scenarios-sedan §1): a blitzkrieg. Not a stronger
// army on a broad front, but one narrow cut and a race into the rear:
//   1. Pin: Army Group B in Belgium fights the best Allied armies where they stand, as Greedy does.
//   2. Punch: Stukas and guns clear the squares around the Meuse bridges, and engineers rebuild the
//      ones that are down.
//   3. Run: the panzers go for the Channel. They shoot what is soft or in the way and drive past the rest.
//   4. Follow: Halftracks carry the infantry that captures what the tanks reach, foot soldiers take
//      the towns of the corridor, and Supply Trucks keep the tanks and those towns filled.
//   5. Trap: with Abbeville taken, nothing reaches the Allied north from the south any more.
// It knows the map and its own units, and nothing hidden (22-campaign §6).

import { distance, propertyAt, stats, suppliesLeft, terrainAt, type GameState, type Point, type Unit } from "../../engine";
import { defOf, isSupplyTruck } from "../greedyBase";
import type { MapPlan } from "../mapPlan";
import { objectivesToTake } from "./objectives";

/** Units that start north of this row, in Belgium, pin the Allies there; the rest are the cut. */
export const PIN_NORTH_OF = 11;

/** West of this column a unit is over the Meuse and in the open. */
export const OVER_THE_MEUSE = 43;

/** Towns of the two panzer roads, in the order the infantry reaches them: the corridor to keep open and supplied. */
export const CORRIDOR: readonly Point[] = [
  { x: 46, y: 24 }, { x: 43, y: 23 }, { x: 35, y: 25 }, { x: 27, y: 21 }, { x: 23, y: 19 }, { x: 15, y: 22 },
  { x: 45, y: 14 }, { x: 41, y: 15 }, { x: 36, y: 20 }, { x: 35, y: 14 }, { x: 29, y: 17 }, { x: 26, y: 16 }, { x: 21, y: 14 }, { x: 15, y: 16 },
  { x: 10, y: 16 }, { x: 9, y: 11 }, { x: 7, y: 6 },
];

/** How far to either side of its path a panzer looks for something to shoot. */
const ON_THE_WAY = 3;
/** Funds: worth stopping for, and not worth stopping for. */
const SOFT_TARGET = 1500;
const HARD_TARGET = -3000;
/** What a Stuka or gun gains by hitting whoever guards a crossing still blown. */
const AT_THE_CROSSING = 2500;
/** How near a town of the corridor has to be for infantry to go and take it on the way. */
const NEAR_A_TOWN = 7;
/** Squares from the nearest town still to be taken beyond which foot soldiers are worth a ride. */
const LONG_WALK = 5;
/** Extra value, in funds, of building these, and how many Halftracks are enough. */
const TANK_BONUS = 4000;
const HALFTRACK_BONUS = 4000;
const ENOUGH_HALFTRACKS = 8;
/** A Supply Truck goes to the vehicles below this share of a full tank first. */
const LOW_FUEL = 0.5;

const isPanzer = (unit: Unit) => ["lightTank", "mediumTank", "recon"].includes(unit.type);
const isVehicle = (unit: Unit) => {
  const def = defOf(unit.type);
  return def.category === "land" && (def.movementType === "tracks" || def.movementType === "wheels");
};
/** Guns, trucks and the like: what an army keeps behind its line because it can't fight up close. */
const isSoft = (unit: Unit) => {
  const def = defOf(unit.type);
  return def.category === "land" && (def.range === null || def.range.min > 1);
};

/** Crossings whose bridge is still down, read off the map: only the Meuse has Major Bridges here. */
function blown(state: GameState): Point[] {
  const { width, terrain } = state.map;
  return terrain.flatMap((t, i) => (t === "blownBridge" ? [{ x: i % width, y: Math.floor(i / width) }] : []));
}

/** A town and the squares next to it, where a vehicle is served (05-supply-transport §3c): the free ones it can stand on. */
function beside(state: GameState, unit: Unit, town: Point): Point[] {
  const { x, y } = town;
  return [town, { x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }].filter((p) => {
    if (p.x < 0 || p.y < 0 || p.x >= state.map.width || p.y >= state.map.height) return false;
    const other = state.units.find((u) => u.pos.x === p.x && u.pos.y === p.y);
    return (!other || other.id === unit.id) && stats.moveCost(state, unit, terrainAt(state.map, p)) !== null;
  });
}

/** Whether this square is one of the towns that win Germany the game. */
const isObjective = (state: GameState, pos: Point) =>
  state.victoryConditions.some((c) => (c.type === "captureProperties" || c.type === "holdProperties") && c.properties.some((p) => p.x === pos.x && p.y === pos.y));

/** Every other squad goes with the tanks to the Channel instead of taking the towns on the way. */
const ridesToTheSea = (passenger: Unit) => passenger.id % 2 === 0;

/** The column Germany's own factories start behind; any factory west of it is a captured one. */
const unitsEdge = (state: GameState) => state.map.width - 3;

export function sedanPlan(): MapPlan {
  /** Units pinning the Allies in Belgium: decided when first seen, since the front moves. A hint, lost on reload. */
  const pinning = new Map<number, boolean>();
  const pins = (unit: Unit) => {
    let pin = pinning.get(unit.id);
    if (pin === undefined) {
      pin = unit.pos.y < PIN_NORTH_OF && unit.pos.x > OVER_THE_MEUSE;
      pinning.set(unit.id, pin);
    }
    return pin;
  };

  return {
    name: "Blitzkrieg",

    attackBonus(state, attacker, target) {
      if (pins(attacker)) return 0;
      const guarding = blown(state).some((p) => distance(p, target.pos) <= 2);
      if (!isPanzer(attacker)) return guarding ? AT_THE_CROSSING : 0;
      if (attacker.pos.x >= OVER_THE_MEUSE) return 0;
      if (isSoft(target)) return SOFT_TARGET;
      // A panzer in the open drives past a unit dug into a town, or a heavier tank, unless it bars the way to an objective.
      const barring = objectivesToTake(state).some((p) => distance(p, target.pos) <= ON_THE_WAY);
      const dugIn = propertyAt(state, target.pos) !== undefined;
      return !barring && (dugIn || target.type === "heavyTank") ? HARD_TARGET : 0;
    },

    goals(state, unit) {
      const def = defOf(unit.type);
      if (def.category !== "land" || pins(unit)) return null;
      const mine = state.players[unit.owner]?.side;
      const down = blown(state);
      const objectives = objectivesToTake(state);
      // The garrison of the HQ stays there: the pocket's way out leads past it.
      const at = propertyAt(state, unit.pos);
      if (def.canCapture && at?.owner === unit.owner && terrainAt(state.map, unit.pos) === "hq") return [unit.pos];

      // Engineers rebuild the nearest bridge still down.
      if (def.specialActions.includes("demolish") && down.length > 0) return down;

      if (isSupplyTruck(unit.type)) {
        // Out of either kind of supplies, or with a town running dry, the standard plan knows what to do (09-ai §4j).
        if (unit.ammo <= 0 || unit.cityLoads === 0) return null;
        const dry = CORRIDOR.filter((p) => {
          const town = propertyAt(state, p);
          return town !== undefined && town.owner !== null && state.players[town.owner]?.side === mine && (town.supplies ?? Infinity) <= 1;
        });
        const panzers = state.units.filter((u) => u.owner === unit.owner && isPanzer(u) && !pins(u));
        const share = (u: Unit) => u.fuel / Math.max(1, stats.maxFuel(state, u));
        const thirsty = panzers.filter((u) => share(u) < LOW_FUEL);
        const near = (thirsty.length > 0 ? thirsty : panzers).sort((a, b) => distance(unit.pos, a.pos) - distance(unit.pos, b.pos)).slice(0, 3);
        const goals = [...dry, ...near.map((u) => u.pos)];
        return goals.length > 0 ? goals : null;
      }

      // The towns still to be taken near this unit, and the Channel towns beyond them: once those around
      // it are ours it goes on west rather than back for one it passed.
      const towns = [...CORRIDOR.filter((p) => distance(p, unit.pos) <= NEAR_A_TOWN), ...objectives].filter((p) => {
        const owner = propertyAt(state, p)?.owner ?? null;
        return owner === null || state.players[owner]?.side !== mine;
      });
      // Whoever took a Channel town holds it: losing it again would undo the trap.
      if (def.canCapture && at?.owner === unit.owner && isObjective(state, unit.pos)) return [unit.pos];

      if (isVehicle(unit)) {
        // An empty Halftrack goes back for the nearest foot soldiers with a long way still to walk.
        if (def.transport && unit.cargo.length === 0) {
          const walkers = state.units.filter(
            (u) => u.owner === unit.owner && defOf(u.type).canCapture && !pins(u) && terrainAt(state.map, u.pos) !== "hq" && towns.every((p) => distance(p, u.pos) > LONG_WALK),
          );
          if (walkers.length === 0) return null;
          return walkers.sort((a, b) => distance(unit.pos, a.pos) - distance(unit.pos, b.pos)).slice(0, 3).map((u) => u.pos);
        }
        if (!def.canMoveAndFire && def.range !== null) return null;
        // Too little fuel for the rest of the way: fill up at the nearest town of ours that has some, as
        // the panzers did at French depots, rather than stop in a field.
        const toGo = Math.min(...objectives.map((p) => distance(unit.pos, p)));
        if (unit.fuel < toGo && unit.fuel < LOW_FUEL * stats.maxFuel(state, unit)) {
          const depots = state.properties
            .filter((p) => p.owner !== null && state.players[p.owner]?.side === mine && suppliesLeft(state, p) !== 0)
            .filter((p) => ["city", "factory", "hq"].includes(terrainAt(state.map, p.pos)) && distance(p.pos, unit.pos) <= unit.fuel)
            .flatMap((p) => beside(state, unit, p.pos));
          if (depots.length > 0) return depots;
        }
        // The tanks run for the sea with every other Halftrack; the rest put their infantry down at the towns on the way.
        if (def.transport && !unit.cargo.some(ridesToTheSea)) return towns.length > 0 ? towns : null;
        return objectives.length > 0 ? objectives : null;
      }

      // Foot soldiers take the corridor's towns, and the objectives when they get that far.
      if (!def.canCapture) return null;
      if (ridesToTheSea(unit) && objectives.length > 0 && unit.pos.x < OVER_THE_MEUSE) return objectives;
      return towns.length > 0 ? towns : null;
    },

    buildBonus(state, type) {
      // What wins the race: tanks to run and Halftracks to bring the infantry after them.
      if (type === "mediumTank" || type === "lightTank") return TANK_BONUS;
      if (type !== "halftrack") return 0;
      const carriers = state.units.filter((u) => u.owner === state.currentPlayer && u.type === "halftrack").length;
      return carriers < ENOUGH_HALFTRACKS ? HALFTRACK_BONUS : 0;
    },

    keepOff(state, unit) {
      // Only a unit that can capture should stand on a town still to be taken, and only an engineer on a blown crossing.
      const objectives = defOf(unit.type).canCapture ? [] : [...objectivesToTake(state), ...CORRIDOR.filter((p) => propertyAt(state, p)?.owner !== unit.owner)];
      const bridges = defOf(unit.type).specialActions.includes("demolish") ? [] : blown(state);
      // The factories taken on the way are where the Supply Trucks reload: nobody else parks there.
      const depots = isSupplyTruck(unit.type)
        ? []
        : state.properties.filter((p) => p.owner === unit.owner && terrainAt(state.map, p.pos) === "factory" && p.pos.x < unitsEdge(state)).map((p) => p.pos);
      return [...objectives, ...bridges, ...depots];
    },
  };
}
