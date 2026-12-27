import { describe, expect, it } from "vitest";
import { CORRIDOR, sedanPlan } from "../src/ai/maps/sedan";
import { apply } from "../src/engine/apply";
import { NATIONS } from "../src/engine/data/nations";
import { TERRAIN, type MovementType } from "../src/engine/data/terrain";
import { terrainAt, type Point } from "../src/engine/map";
import { createGame } from "../src/engine/setup";
import type { GameState, Unit } from "../src/engine/state";
import { SCENARIOS } from "../src/scenarios";

// Scenario rules for Sedan (26-scenarios-sedan §1), and Germany's plan for it (22-campaign §6e).
const scenario = SCENARIOS.find((s) => s.id === "sedan");
if (!scenario) throw new Error("missing scenario");
const { map, units = [], players, victory = [], propertyOwners = [], settings } = scenario.setup;
const FRANCE = 0;
const UK = 1;
const GERMANY = 2;
const P = (x: number, y: number): Point => ({ x, y });
const key = (p: Point) => `${p.x},${p.y}`;
const abbeville = P(10, 16);
const sedan = P(46, 24);
const dinant = P(45, 14);
const squares = map.terrain.map((terrain, i) => ({ terrain, pos: P(i % map.width, Math.floor(i / map.width)) }));
const N4 = [P(0, 1), P(1, 0), P(0, -1), P(-1, 0)];

/** Squares reachable from `from` by this movement type, over the terrain as it starts. */
function reachable(from: Point, type: MovementType, closed: readonly Point[] = []): Set<string> {
  const shut = new Set(closed.map(key));
  const seen = new Set([key(from)]);
  const queue = [from];
  for (let p = queue.shift(); p; p = queue.shift()) {
    for (const d of N4) {
      const q = P(p.x + d.x, p.y + d.y);
      if (q.x < 0 || q.y < 0 || q.x >= map.width || q.y >= map.height || seen.has(key(q)) || shut.has(key(q))) continue;
      if (TERRAIN[terrainAt(map, q)].moveCost[type] === null) continue;
      seen.add(key(q));
      queue.push(q);
    }
  }
  return seen;
}

const start = (): GameState => createGame({ ...scenario.setup, seed: 1 });
/** Germany's first turn, the Allies having done nothing. */
function germanyToMove(state = start()): GameState {
  let next = state;
  while (next.currentPlayer !== GERMANY) {
    const result = apply(next, { type: "endTurn" });
    if (!result.ok) throw new Error(result.message);
    next = result.state;
  }
  return next;
}

describe("Sedan (26-scenarios-sedan)", () => {
  it("France and the UK, who move first, fight Germany", () => {
    expect(players.map((p) => p.nation)).toEqual(["france", "uk", "germany"]);
    expect(players.map((p) => NATIONS[p.nation].side)).toEqual(["allies", "allies", "axis"]);
  });

  it("Germany wins by holding Abbeville, on the Channel, for 3 days", () => {
    expect(victory).toContainEqual({ type: "holdProperties", side: "axis", properties: [abbeville], days: 3 });
    expect(terrainAt(map, abbeville)).toBe("city");
    expect(propertyOwners.find((o) => key(o.pos) === key(abbeville))?.owner).toBe(FRANCE);
  });

  it("the Allies win by holding out to the start of day 22", () => {
    expect(victory).toContainEqual({ type: "surviveDays", side: "allies", days: 22 });
  });

  it("two bridges over the Meuse stand, at Sedan and Dinant, and the rest are blown: with those two cut, no tank gets across", () => {
    const standing = squares.filter((s) => s.terrain === "majorBridge").map((s) => s.pos);
    expect(standing).toHaveLength(2);
    for (const town of [sedan, dinant]) expect(standing.some((b) => Math.abs(b.x - town.x) + Math.abs(b.y - town.y) <= 2), key(town)).toBe(true);
    expect(squares.some((s) => s.terrain === "blownBridge")).toBe(true);
    const marche = squares.find((s) => s.terrain === "hq" && propertyOwners.some((o) => o.owner === GERMANY && key(o.pos) === key(s.pos)));
    if (!marche) throw new Error("no German HQ");
    expect(reachable(marche.pos, "tracks").has(key(abbeville))).toBe(true);
    expect(reachable(marche.pos, "tracks", standing).has(key(abbeville))).toBe(false);
  });

  it("cities run out of supplies on this map, and on no other (05-supply-transport §3c)", () => {
    expect(settings?.citySupplies).toBe(5);
    expect(SCENARIOS.filter((s) => s.setup.settings?.citySupplies !== undefined).map((s) => s.id)).toEqual(["sedan"]);
  });

  it("each player starts with Supply Trucks, and has somewhere of its side's to fill them for the cities", () => {
    for (const player of [FRANCE, UK, GERMANY]) {
      expect(units.some((u) => u.owner === player && u.type === "supplyTruck"), `player ${player}`).toBe(true);
      expect(propertyOwners.some((o) => o.owner === player && ["hq", "factory"].includes(terrainAt(map, o.pos))), `player ${player}`).toBe(true);
    }
  });

  it("the BEF builds no fighting units on land: only Supply Trucks and aircraft", () => {
    expect(players[UK]?.buildable).toEqual(["supplyTruck", "fighter", "bomber"]);
  });
});

describe("Sedan's map AI for Germany: a blitzkrieg (22-campaign §6e)", () => {
  const plan = () => {
    const p = sedanPlan();
    return {
      goals: (state: GameState, unit: Unit) => p.goals?.(state, unit) ?? null,
      attackBonus: (state: GameState, attacker: Unit, target: Unit) => p.attackBonus?.(state, attacker, target) ?? 0,
    };
  };
  const find = (state: GameState, test: (u: Unit) => boolean): Unit => {
    const unit = state.units.find(test);
    if (!unit) throw new Error("no such unit");
    return unit;
  };
  const panzer = (u: Unit) => u.owner === GERMANY && u.type === "mediumTank" && u.pos.y >= 11;
  const moveTo = (state: GameState, unit: Unit, change: Partial<Unit>): { state: GameState; unit: Unit } => {
    const moved = { ...unit, ...change };
    return { unit: moved, state: { ...state, units: state.units.map((u) => (u.id === unit.id ? moved : u)) } };
  };

  it("pin: the army in Belgium gets no orders from the plan, so it fights the Allies where they stand", () => {
    const state = germanyToMove();
    const pinning = state.units.filter((u) => u.owner === GERMANY && u.pos.y < 11);
    expect(pinning.length).toBeGreaterThan(5);
    const p = plan();
    for (const u of pinning) expect(p.goals(state, u), `${u.type} at ${key(u.pos)}`).toBeNull();
  });

  it("run: the panzers go for Abbeville, not for the armies on the way", () => {
    const state = germanyToMove();
    expect(plan().goals(state, find(state, panzer))).toEqual([abbeville]);
  });

  it("run: a panzer over the Meuse drives past a unit dug into a town, but stops to shoot at guns in the open", () => {
    const state = germanyToMove();
    const tank = moveTo(state, find(state, panzer), { pos: P(32, 22) });
    const soldier = find(state, (u) => u.owner === FRANCE && u.type === "infantry");
    const gun = find(state, (u) => u.owner === FRANCE && u.type === "artillery");
    const town = P(27, 21);
    const p = plan();
    expect(p.attackBonus(tank.state, tank.unit, { ...soldier, pos: town })).toBeLessThan(0);
    expect(p.attackBonus(tank.state, tank.unit, { ...gun, pos: P(31, 23) })).toBeGreaterThan(0);
  });

  it("run: a panzer without the fuel to get there fills up at a town that still has supplies, and not at one that is dry", () => {
    const base = germanyToMove();
    const own = (supplies: number): GameState => ({
      ...base,
      properties: base.properties.map((q) => (key(q.pos) === "35,25" ? { ...q, owner: GERMANY, supplies } : q)),
    });
    const goalsWith = (supplies: number) => {
      const { state, unit } = moveTo(own(supplies), find(base, panzer), { pos: P(37, 25), fuel: 8 });
      return plan().goals(state, unit) ?? [];
    };
    expect(goalsWith(3).some((p) => key(p) === "35,25")).toBe(true);
    expect(goalsWith(0).some((p) => key(p) === "35,25")).toBe(false);
  });

  it("follow: foot soldiers near a town of the corridor go and take it", () => {
    const base = germanyToMove();
    const { state, unit } = moveTo(base, find(base, (u) => u.owner === GERMANY && u.type === "infantry" && u.id % 2 === 1 && u.pos.y >= 11), { pos: P(45, 24) });
    const goals = plan().goals(state, unit) ?? [];
    expect(goals.some((p) => key(p) === "43,23")).toBe(true);
  });

  it("follow: a Supply Truck goes to a town of the corridor that is running dry", () => {
    const base = germanyToMove();
    const dry: GameState = { ...base, properties: base.properties.map((q) => (key(q.pos) === key(sedan) ? { ...q, owner: GERMANY, supplies: 0 } : q)) };
    const truck = find(dry, (u) => u.owner === GERMANY && u.type === "supplyTruck" && u.pos.y >= 11);
    expect(plan().goals(dry, truck)?.map(key)).toContain(key(sedan));
  });

  it("trap: whoever takes Abbeville stays on it", () => {
    const base = germanyToMove();
    const taken: GameState = { ...base, properties: base.properties.map((q) => (key(q.pos) === key(abbeville) ? { ...q, owner: GERMANY } : q)) };
    const { state, unit } = moveTo(taken, find(base, (u) => u.owner === GERMANY && u.type === "infantry" && u.pos.y >= 11), { pos: abbeville });
    expect(plan().goals(state, unit)).toEqual([abbeville]);
  });

  it("every town of the corridor is a property on the map", () => {
    for (const p of CORRIDOR) expect(start().properties.some((q) => key(q.pos) === key(p)), key(p)).toBe(true);
  });
});
