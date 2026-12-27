import { describe, expect, it } from "vitest";
import { apply } from "../src/engine/apply";
import type { Command, GameEvent, UnitAction } from "../src/engine/commands";
import { legalCommands } from "../src/engine/legal";
import type { Point } from "../src/engine/map";
import { loadGame, saveGame } from "../src/engine/save";
import type { GameSetup, UnitSetup } from "../src/engine/setup";
import { propertyAt, type GameState, type Unit } from "../src/engine/state";
import { makeGame } from "./helpers";

const P = (x: number, y = 0): Point => ({ x, y });
const endTurn: Command = { type: "endTurn" };
const order = (unitId: number, path: Point[], action: UnitAction): Command => ({ type: "move", unitId, path, action });

function must(state: GameState, command: Command) {
  const result = apply(state, command);
  if (!result.ok) throw new Error(`Rejected (${result.code}): ${result.message}`);
  return result;
}
/** Passes the turn round to player 0 again. */
const nextRound = (state: GameState) => {
  const first = must(state, endTurn);
  const second = must(first.state, endTurn);
  return { state: second.state, events: [...first.events, ...second.events] };
};
const unit = (state: GameState, id: number): Unit => {
  const found = state.units.find((x) => x.id === id);
  if (!found) throw new Error(`No unit ${id}`);
  return found;
};
const supplies = (state: GameState, pos: Point) => propertyAt(state, pos)?.supplies;
const withSupplies = (state: GameState, pos: Point, left: number): GameState =>
  ({ ...state, properties: state.properties.map((p) => (p.pos.x === pos.x && p.pos.y === pos.y ? { ...p, supplies: left } : p)) });
const ofType = (events: readonly GameEvent[], type: GameEvent["type"]) => events.filter((e) => e.type === type);
const u = (type: UnitSetup["type"], owner: number, x: number, y = 0, extra: Partial<UnitSetup> = {}): UnitSetup => ({ type, owner, pos: P(x, y), ...extra });

const limited: NonNullable<GameSetup["settings"]> = { citySupplies: 5, incomePerProperty: 0 };
const mine = (...points: Point[]) => points.map((pos) => ({ pos, owner: 0 }));

describe("cities that run out of supplies, a scenario setting (05-supply-transport §3c)", () => {
  it("everywhere else, cities never run out and trucks carry no city supplies (05-supply-transport §3c)", () => {
    const state = makeGame(["C..."], [u("supplyTruck", 0, 1), u("infantry", 1, 3)], { propertyOwners: mine(P(0)) });
    expect(supplies(state, P(0))).toBeUndefined();
    expect(unit(state, 0).cityLoads).toBeUndefined();
    expect(legalCommands(state).some((c) => c.type === "move" && c.action.type === "supplyCity")).toBe(false);
  });

  it("every city starts with 5 supplies, and factories and HQs have no limit (05-supply-transport §3c)", () => {
    const state = makeGame(["CfQ.."], [u("infantry", 1, 4)], { settings: limited });
    expect([P(0), P(1), P(2)].map((p) => supplies(state, p))).toEqual([5, undefined, undefined]);
  });

  it("a city refuels and rearms the unit in it and the land units next to it, for one supply a turn (05-supply-transport §3c)", () => {
    const tank = { fuel: 3, ammo: 1 };
    const start = makeGame(["...", ".C.", "...", "..."], [u("mediumTank", 0, 1, 1, tank), u("mediumTank", 0, 0, 1, tank), u("mediumTank", 0, 1, 0, tank), u("infantry", 1, 2, 3)], {
      settings: limited,
      propertyOwners: mine(P(1, 1)),
    });
    const { state } = nextRound(start);
    for (const id of [0, 1, 2]) expect(unit(state, id)).toMatchObject({ fuel: 30, ammo: 9 });
    // Once on day 1, when the first player's turn starts, and full after that: nobody needed anything on day 2.
    expect(supplies(state, P(1, 1))).toBe(4);
  });

  it("a city that serves nobody spends nothing (05-supply-transport §3c)", () => {
    const state = makeGame(["C.."], [u("mediumTank", 0, 0), u("infantry", 1, 2)], { settings: limited, propertyOwners: mine(P(0)) });
    expect(supplies(nextRound(state).state, P(0))).toBe(5);
  });

  it("a unit next to two cities costs only one of them a supply (05-supply-transport §3c)", () => {
    const state = makeGame(["C.C.."], [u("mediumTank", 0, 1, 0, { fuel: 3 }), u("infantry", 1, 4)], { settings: limited, propertyOwners: mine(P(0), P(2)) });
    expect((supplies(state, P(0)) ?? 0) + (supplies(state, P(2)) ?? 0)).toBe(9);
  });

  it("units next to a city are refuelled and rearmed but not repaired: only the one in it is (05-supply-transport §3c)", () => {
    const start = makeGame(["C.."], [u("infantry", 0, 0, 0, { hp: 50 }), u("infantry", 0, 1, 0, { hp: 50, fuel: 5 }), u("infantry", 1, 2)], {
      settings: limited,
      propertyOwners: mine(P(0)),
      players: [{ name: "Allies", nation: "us", funds: 9000 }, { name: "Axis", nation: "germany" }],
    });
    expect([unit(start, 0).hp, unit(start, 1).hp, unit(start, 1).fuel]).toEqual([70, 50, 50]);
  });

  it("a city that is out of supplies repairs, refuels and rearms nobody, and says so when it runs out (05-supply-transport §3c)", () => {
    const start = makeGame(["C.."], [u("mediumTank", 0, 0), u("infantry", 1, 2)], {
      settings: limited,
      propertyOwners: mine(P(0)),
      players: [{ name: "Allies", nation: "us", funds: 9000 }, { name: "Axis", nation: "germany" }],
    });
    const worn = { ...withSupplies(start, P(0), 1), units: start.units.map((x) => (x.id === 0 ? { ...x, fuel: 3, hp: 10 } : x)) };
    const last = nextRound(worn);
    expect(unit(last.state, 0)).toMatchObject({ fuel: 30, hp: 30 });
    expect(ofType(last.events, "cityOutOfSupplies")).toEqual([{ type: "cityOutOfSupplies", pos: P(0) }]);
    const dry = nextRound({ ...last.state, units: last.state.units.map((x) => (x.id === 0 ? { ...x, fuel: 3 } : x)) });
    expect(unit(dry.state, 0)).toMatchObject({ fuel: 3, hp: 30 });
  });

  it("a captured city keeps the supplies it had, now for its captor (05-supply-transport §3c)", () => {
    const start = makeGame(["C.."], [u("infantry", 0, 0), u("infantry", 1, 2)], { settings: limited, propertyOwners: [{ pos: P(0), owner: 1 }] });
    const once = nextRound(must(withSupplies(start, P(0), 2), order(0, [], { type: "capture" })).state).state;
    const taken = must(once, order(0, [], { type: "capture" })).state;
    expect(propertyAt(taken, P(0))).toMatchObject({ owner: 0, supplies: 2 });
  });
});

describe("the Supply Truck's city supplies (05-supply-transport §3c)", () => {
  const scene = (rows = ["C..f."], extra: readonly UnitSetup[] = []) =>
    makeGame(rows, [u("supplyTruck", 0, 1), u("infantry", 1, 4), ...extra], { settings: limited, propertyOwners: mine(P(0), P(3)) });

  it("a truck starts with 2 city supplies, apart from its 5 for units (01-units §8)", () => {
    expect(unit(scene(), 0)).toMatchObject({ cityLoads: 2, ammo: 5 });
  });

  it("one city supply fills a city back up to 5 and leaves the truck's supplies for units alone (05-supply-transport §3c)", () => {
    const result = must(withSupplies(scene(), P(0), 0), order(0, [], { type: "supplyCity", target: P(0) }));
    expect(supplies(result.state, P(0))).toBe(5);
    expect(unit(result.state, 0)).toMatchObject({ cityLoads: 1, ammo: 5, hasActed: true });
    expect(result.events).toContainEqual({ type: "citySupplied", unitId: 0, pos: P(0), supplies: 5 });
  });

  it("a truck can't fill a full city, an enemy city or one that isn't next to it, or fill any with nothing left (05-supply-transport §3c)", () => {
    const start = withSupplies(scene(), P(0), 0);
    const code = (state: GameState, target: Point, path: Point[] = []) => {
      const result = apply(state, order(0, path, { type: "supplyCity", target }));
      return result.ok ? "ok" : result.code;
    };
    expect(code(scene(), P(0))).toBe("cannotSupply");
    expect(code(start, P(0), [P(2)])).toBe("cannotSupply");
    expect(code({ ...start, properties: start.properties.map((p) => ({ ...p, owner: 1 })) }, P(0))).toBe("cannotSupply");
    expect(code({ ...start, units: start.units.map((x) => (x.id === 0 ? { ...x, cityLoads: 0 } : x)) }, P(0))).toBe("cannotSupply");
  });

  it("a truck reloads both kinds of supplies at an HQ or factory, and neither in a city, so the two can't refill each other forever (05-supply-transport §3c)", () => {
    const empty = (state: GameState, at: Point): GameState => ({ ...state, units: state.units.map((x) => (x.id === 0 ? { ...x, pos: at, cityLoads: 0, ammo: 0, fuel: 9 } : x)) });
    expect(unit(nextRound(empty(scene(), P(3))).state, 0)).toMatchObject({ cityLoads: 2, ammo: 5, fuel: 50 });
    expect(unit(nextRound(empty(scene(["C..Q."]), P(3))).state, 0)).toMatchObject({ cityLoads: 2, ammo: 5, fuel: 50 });
    expect(unit(nextRound(empty(scene(), P(0))).state, 0)).toMatchObject({ cityLoads: 0, ammo: 0, fuel: 50 });
  });

  it("a truck fills an ally's city as well as its own player's (05-supply-transport §3c)", () => {
    const state = makeGame(["C.."], [u("supplyTruck", 0, 1), u("infantry", 2, 2)], {
      settings: limited,
      propertyOwners: [{ pos: P(0), owner: 1 }],
      players: [{ name: "France", nation: "us" }, { name: "UK", nation: "uk" }, { name: "Axis", nation: "germany" }],
    });
    expect(supplies(must(withSupplies(state, P(0), 0), order(0, [], { type: "supplyCity", target: P(0) })).state, P(0))).toBe(5);
  });

  it("two trucks that join add their city supplies, up to 2 (04-economy §6)", () => {
    const start = makeGame(["....."], [u("supplyTruck", 0, 0, 0, { hp: 50 }), u("supplyTruck", 0, 1, 0, { hp: 50 }), u("infantry", 1, 4)], { settings: limited });
    const low = { ...start, units: start.units.map((x) => (x.id === 0 ? { ...x, cityLoads: 1 } : x)) };
    expect(unit(must(low, order(0, [P(1)], { type: "join" })).state, 1).cityLoads).toBe(2);
  });

  it("a truck built at a factory comes loaded for cities (05-supply-transport §3c)", () => {
    const state = makeGame(["f.."], [u("infantry", 1, 2)], { settings: limited, propertyOwners: mine(P(0)), players: [{ name: "Allies", nation: "us", funds: 9000 }, { name: "Axis", nation: "germany" }] });
    const built = must(state, { type: "build", unitType: "supplyTruck", pos: P(0) }).state;
    expect(built.units.find((x) => x.type === "supplyTruck")?.cityLoads).toBe(2);
  });

  it("a saved game keeps cities' and trucks' supplies (05-supply-transport §3c)", () => {
    const state = withSupplies(scene(), P(0), 2);
    expect(loadGame(saveGame(state))).toEqual(state);
  });
});
