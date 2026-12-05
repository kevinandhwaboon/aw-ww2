import { describe, expect, it } from "vitest";
import { apply } from "../src/engine/apply";
import { attackTargets } from "../src/engine/combat";
import type { Command, GameEvent, UnitAction } from "../src/engine/commands";
import { UNITS } from "../src/engine/data/units";
import { buildOptions } from "../src/engine/economy";
import type { Point } from "../src/engine/map";
import { moveDestinations } from "../src/engine/movement";
import type { UnitSetup } from "../src/engine/setup";
import type { GameState, Unit } from "../src/engine/state";
import * as stats from "../src/engine/stats";
import { makeGame } from "./helpers";

const P = (x: number, y: number): Point => ({ x, y });
const endTurn: Command = { type: "endTurn" };
const order = (unitId: number, path: Point[], action: UnitAction): Command => ({ type: "move", unitId, path, action });
const wait = (unitId: number, path: Point[] = []) => order(unitId, path, { type: "wait" });
const attack = (unitId: number, target: number, path: Point[] = []) => order(unitId, path, { type: "attack", target });

function must(state: GameState, command: Command) {
  const result = apply(state, command);
  if (!result.ok) throw new Error(`Rejected (${result.code}): ${result.message}`);
  return result;
}
const run = (state: GameState, ...commands: Command[]) => commands.reduce((s, c) => must(s, c).state, state);
/** Passes the turn back to player 0: the point where their daily fuel burns. */
const nextRound = (state: GameState) => must(must(state, endTurn).state, endTurn);
const byId = (state: GameState, id: number): Unit | undefined => state.units.find((u) => u.id === id);

const u = (type: UnitSetup["type"], owner: number, x: number, extra: Partial<UnitSetup> = {}): UnitSetup =>
  ({ type, owner, pos: P(x, 0), ...extra });

describe("flying (05-supply-transport §5)", () => {
  it("aircraft pay 1 per tile over any terrain, including sea, hills and obstacles", () => {
    const state = makeGame(["=SHo~b.=="], [u("fighter", 0, 0)]);
    const reach = moveDestinations(state, state.units[0] as Unit).map((p) => p.x);
    expect(reach).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("flying over the sea spends fuel like any other move: 2 per tile for aircraft", () => {
    const state = makeGame(["=SS="], [u("bomber", 0, 0)]);
    expect(byId(run(state, wait(0, [P(1, 0), P(2, 0), P(3, 0)])), 0)?.fuel).toBe(64);
  });

  it("an aircraft that stays put burns only its daily fuel; one that flies burns the daily fuel plus 2 per tile (05-supply-transport §1)", () => {
    const state = makeGame([".", ".", ".", "."], [u("fighter", 0, 0, { fuel: 50 }), { type: "fighter", owner: 0, pos: P(0, 1), fuel: 50 }]);
    const after = nextRound(run(state, wait(0), wait(1, [P(0, 2), P(0, 3)]))).state;
    expect(byId(after, 0)?.fuel).toBe(45); // 5 a day
    expect(byId(after, 1)?.fuel).toBe(41); // 5 a day + 2 × 2 tiles
  });

  it("an aircraft can only fly as far as its fuel pays for at 2 per tile", () => {
    const state = makeGame(["=========="], [u("fighter", 0, 0, { fuel: 7 })]);
    expect(Math.max(...moveDestinations(state, state.units[0] as Unit).map((p) => p.x))).toBe(3);
  });

  it("a modifier can change how much fuel a move burns", () => {
    const state = makeGame(["===="], [u("bomber", 0, 0)], { modifiers: [{ source: "test", stat: "fuelPerMove", op: "add", value: 1 }] });
    expect(byId(run(state, wait(0, [P(1, 0)])), 0)?.fuel).toBe(67);
  });

  it("an aircraft can end its move over the sea", () => {
    const state = makeGame(["=S"], [u("fighter", 0, 0)]);
    expect(byId(run(state, wait(0, [P(1, 0)])), 0)?.pos).toEqual(P(1, 0));
  });

  it("aircraft fly over enemy ground units and ships, but can't stop on them (02-terrain §5)", () => {
    const state = makeGame(["==S="], [u("fighter", 0, 0), u("infantry", 1, 1), u("destroyer", 1, 2)]);
    const reach = moveDestinations(state, state.units[0] as Unit).map((p) => p.x);
    expect(reach).toEqual([0, 3]); // over the Infantry and the Destroyer, landing beyond them
  });

  it("an aircraft surrounded by enemy Infantry can still fly out (02-terrain §5)", () => {
    const state = makeGame(["...", "...", "..."], [
      { type: "fighter", owner: 0, pos: P(1, 1) },
      ...[P(1, 0), P(0, 1), P(2, 1), P(1, 2)].map((pos) => ({ type: "infantry" as const, owner: 1, pos })),
    ]);
    expect(moveDestinations(state, state.units[0] as Unit)).toContainEqual(P(0, 0));
  });

  it("aircraft fly through enemy aircraft, but can't stop on them (02-terrain §5)", () => {
    const state = makeGame(["===="], [u("fighter", 0, 0), u("fighter", 1, 1)]);
    expect(moveDestinations(state, state.units[0] as Unit).map((p) => p.x)).toEqual([0, 2, 3]);
  });

  it("an aircraft surrounded by enemy aircraft can still fly out past them (02-terrain §5)", () => {
    const state = makeGame(["...", "...", "..."], [
      { type: "fighter", owner: 0, pos: P(1, 1) },
      ...[P(1, 0), P(0, 1), P(2, 1), P(1, 2)].map((pos) => ({ type: "bomber" as const, owner: 1, pos })),
    ]);
    const reach = moveDestinations(state, state.units[0] as Unit);
    expect(reach).toContainEqual(P(0, 0));
    expect(reach).not.toContainEqual(P(1, 0)); // still one unit per tile
  });

  it("ground units pass under enemy aircraft, but can't stop under them (02-terrain §5)", () => {
    const state = makeGame(["==="], [u("mediumTank", 0, 0), u("fighter", 1, 1)]);
    expect(moveDestinations(state, state.units[0] as Unit).map((p) => p.x)).toEqual([0, 2]);
  });

  it("ships sail under enemy aircraft, but can't stop under them (02-terrain §5)", () => {
    const state = makeGame(["SSS"], [u("destroyer", 0, 0), u("fighter", 1, 1)]);
    expect(moveDestinations(state, state.units[0] as Unit).map((p) => p.x)).toEqual([0, 2]);
  });

  it("a ground unit surrounded by enemy aircraft can still drive out past them (02-terrain §5)", () => {
    const state = makeGame(["...", "...", "..."], [
      { type: "mediumTank", owner: 0, pos: P(1, 1) },
      ...[P(1, 0), P(0, 1), P(2, 1), P(1, 2)].map((pos) => ({ type: "fighter" as const, owner: 1, pos })),
    ]);
    const reach = moveDestinations(state, state.units[0] as Unit);
    expect(reach).toContainEqual(P(0, 0));
    expect(reach).not.toContainEqual(P(1, 0)); // still one unit per tile
  });

  it("an enemy ground unit and an enemy aircraft still both block ground units", () => {
    const state = makeGame(["===="], [u("mediumTank", 0, 0), u("fighter", 1, 1), u("infantry", 1, 2)]);
    expect(moveDestinations(state, state.units[0] as Unit).map((p) => p.x)).toEqual([0]);
  });

  it("friendly units can be passed through, and there's one unit per tile (02-terrain §5)", () => {
    const friendly = makeGame(["==="], [u("fighter", 0, 0), u("infantry", 0, 1)]);
    expect(moveDestinations(friendly, friendly.units[0] as Unit).map((p) => p.x)).toEqual([0, 2]);
  });

  it("aircraft get no terrain defense (02-terrain §1)", () => {
    const state = makeGame(["H"], [u("fighter", 0, 0)]);
    expect(stats.terrainStars(state, state.units[0] as Unit)).toBe(0);
  });
});

describe("daily fuel (05-supply-transport §5, 04-economy §2)", () => {
  const fighter = (fuel: number, terrain = ".") => makeGame([terrain], [u("fighter", 0, 0, { fuel })]);

  it("aircraft burn fuel at the start of each of their owner's turns", () => {
    expect(byId(nextRound(fighter(50)).state, 0)?.fuel).toBe(45); // Fighter: 5 per turn
  });

  it("Bombers burn 4 fuel a day just staying aloft (01-units §8a)", () => {
    const state = makeGame(["."], [u("bomber", 0, 0, { fuel: 50 })]);
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(46);
  });

  it("a Bomber with 2 bombs can strike twice, then has nothing left to attack with", () => {
    const state = makeGame(["=.", ".."], [u("bomber", 0, 0), u("infantry", 1, 1), u("infantry", 1, 0, { pos: P(0, 1) })], { settings: { luck: false } });
    const after = run(state, attack(0, 1), endTurn, endTurn);
    expect(byId(after, 0)?.ammo).toBe(1);
    const spent = run(after, attack(0, 2));
    expect(byId(spent, 0)?.ammo).toBe(0);
    expect(attackTargets(spent, byId(spent, 0) as Unit, false)).toEqual([]);
  });

  it("Transport Aircraft burn less than Fighters", () => {
    const state = makeGame(["."], [u("transportAircraft", 0, 0, { fuel: 50 })]);
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(47); // 3 per turn
  });

  it("nothing burns on day 1 (D1)", () => {
    expect(byId(fighter(50), 0)?.fuel).toBe(50);
    const axis = makeGame(["."], [u("fighter", 1, 0, { fuel: 50 })]);
    expect(byId(must(axis, endTurn).state, 0)?.fuel).toBe(50); // the second player's first turn
  });

  it("fuel doesn't burn during the other player's turn", () => {
    expect(byId(must(fighter(50), endTurn).state, 0)?.fuel).toBe(50);
  });

  it("land units burn nothing per day", () => {
    const state = makeGame(["."], [u("mediumTank", 0, 0, { fuel: 50 })]);
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(50);
  });

  it("an aircraft that runs out crashes", () => {
    const { state, events } = nextRound(fighter(5));
    expect(state.units).toEqual([]);
    expect(events).toContainEqual({ type: "unitOutOfFuel", unitId: 0, unitType: "fighter", owner: 0, pos: P(0, 0) });
  });

  it("it also crashes when it has less fuel than the burn", () => {
    expect(nextRound(fighter(3)).state.units).toEqual([]);
  });

  it("one more point of fuel keeps it in the air", () => {
    expect(byId(nextRound(fighter(6)).state, 0)?.fuel).toBe(1);
  });

  it("a crash isn't anyone's kill (05-supply-transport §1)", () => {
    const state = makeGame(["=="], [u("fighter", 0, 0, { fuel: 5 }), u("mobileAA", 1, 1)]);
    expect(byId(nextRound(state).state, 1)?.kills).toBe(0);
  });

  it("a crash happens before income, in the doc's order (04-economy §2)", () => {
    const state = makeGame(["C="], [u("fighter", 0, 1, { fuel: 5 })], { propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    const types = nextRound(state).events.map((e: GameEvent) => e.type);
    expect(types.indexOf("unitOutOfFuel")).toBeLessThan(types.indexOf("incomeReceived"));
  });

  it("the last unit crashing routs its owner at the end of the turn (04-economy §8)", () => {
    const state = makeGame(["=="], [u("fighter", 0, 0, { fuel: 5 }), u("infantry", 1, 1)]);
    const afterCrash = nextRound(state).state;
    expect(afterCrash.result).toBeNull();
    expect(must(afterCrash, endTurn).state.result).toMatchObject({ winningSide: "axis", reason: "rout" });
  });

  it("fuel burn goes through the modifier layer", () => {
    const state = makeGame(["."], [u("fighter", 0, 0, { fuel: 50 })], {
      modifiers: [{ source: "drop tanks", stat: "fuelPerDay", op: "add", value: -2 }],
    });
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(47);
  });
});

describe("range: two days out from an airfield and back (01-units §8a)", () => {
  // Out at full move for two days, back for two, landing on the airfield: four days flown and
  // three nights' burn away from it. Starts on day 2, so day 1's free night doesn't help.
  // Also on maps with an air range multiplier (05-supply-transport §5a), where a day's move is longer.
  const cases = [1, 2, 2.5].flatMap((airRange) => (["fighter", "bomber"] as const).map((type) => [type, airRange] as const));
  it.each(cases)("a %s can fly two full days out and still get home, on a map with air range ×%s", (type, airRange) => {
    const probe = makeGame(["."], [u(type, 0, 0)], { airRange });
    const move = stats.movePoints(probe, probe.units[0] as Unit);
    const map = ["A" + ".".repeat(2 * move)];
    let state = nextRound(makeGame(map, [u(type, 0, 0)], {
      players: [{ name: "A", nation: "us" }, { name: "B", nation: "germany" }],
      propertyOwners: [{ pos: P(0, 0), owner: 0 }],
      airRange,
    })).state;
    const fly = (from: number, to: number) => {
      const step = Math.sign(to - from);
      const path = Array.from({ length: Math.abs(to - from) }, (_, i) => P(from + (i + 1) * step, 0));
      state = nextRound(run(state, wait(0, path))).state;
    };
    fly(0, move);
    fly(move, 2 * move);
    fly(2 * move, move);
    const before = byId(state, 0);
    fly(move, 0);
    expect(byId(state, 0)?.pos).toEqual(P(0, 0));
    // It made it with fuel to spare, and is refuelled at home.
    expect(before?.fuel).toBeGreaterThanOrEqual(2 * move);
    expect(byId(state, 0)?.fuel).toBe(stats.maxFuel(state, byId(state, 0) as Unit));
  });
});

describe("a map's air range multiplier (05-supply-transport §5a)", () => {
  const stat = (state: GameState, id: number) => {
    const unit = byId(state, id) as Unit;
    return { move: stats.movePoints(state, unit), tank: stats.maxFuel(state, unit), perDay: stats.fuelPerDay(state, unit), perSquare: stats.fuelPerMove(state, unit) };
  };

  it("multiplies an aircraft's move, fuel tank and daily burn, but not the fuel it burns per square", () => {
    const state = makeGame([".."], [u("fighter", 0, 0), u("bomber", 0, 1)], { airRange: 2 });
    expect(stat(state, 0)).toEqual({ move: 18, tank: 180, perDay: 10, perSquare: 2 });
    expect(stat(state, 1)).toEqual({ move: 14, tank: 140, perDay: 8, perSquare: 2 });
  });

  it("rounds down a part multiplier, as every modifier does (00-master-design §7)", () => {
    const state = makeGame(["."], [u("fighter", 0, 0)], { airRange: 2.5 });
    expect(stat(state, 0)).toEqual({ move: 22, tank: 225, perDay: 12, perSquare: 2 });
  });

  it("leaves land units and ships alone", () => {
    const plain = makeGame([".~"], [u("infantry", 0, 0), u("destroyer", 0, 1)]);
    const scaled = makeGame([".~"], [u("infantry", 0, 0), u("destroyer", 0, 1)], { airRange: 2 });
    expect([stat(scaled, 0), stat(scaled, 1)]).toEqual([stat(plain, 0), stat(plain, 1)]);
  });

  it("aircraft start full with the bigger tank, and are built and refuelled to it", () => {
    const state = makeGame(["A"], [u("fighter", 0, 0, { fuel: 50 })], {
      players: [{ name: "A", nation: "us", funds: 50_000 }, { name: "B", nation: "germany" }],
      propertyOwners: [{ pos: P(0, 0), owner: 0 }],
      airRange: 2,
    });
    expect(makeGame(["."], [u("fighter", 0, 0)], { airRange: 2 }).units[0]?.fuel).toBe(180);
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(180);
    const built = run({ ...state, units: [] }, { type: "build", unitType: "bomber", pos: P(0, 0) });
    expect(built.units[0]?.fuel).toBe(140);
  });

  it("an aircraft away from home burns the bigger daily amount", () => {
    const state = makeGame(["."], [u("fighter", 0, 0, { fuel: 100 })], { airRange: 2 });
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(90);
  });

  it("a map without one leaves aircraft as they are", () => {
    expect(stat(makeGame(["."], [u("fighter", 0, 0)]), 0)).toEqual({ move: 9, tank: 90, perDay: 5, perSquare: 2 });
    expect(makeGame(["."], [u("fighter", 0, 0)], { airRange: 1 }).modifiers).toEqual([]);
  });

  it("must be a number above 0", () => {
    expect(() => makeGame(["."], [], { airRange: 0 })).toThrow(/airRange/);
    expect(() => makeGame(["."], [], { airRange: -1 })).toThrow(/airRange/);
  });
});

describe("airfields (04-economy §1, §5)", () => {
  const owned = (terrain: string, unit: UnitSetup, funds = 50_000) => makeGame([terrain], [unit], {
    players: [{ name: "A", nation: "us", funds }, { name: "B", nation: "germany" }],
    propertyOwners: [{ pos: P(0, 0), owner: 0 }],
    settings: { incomePerProperty: 0 },
  });

  it("an aircraft on its own airfield burns nothing, so it can't crash there", () => {
    const { state, events } = nextRound(owned("A", u("fighter", 0, 0, { fuel: 3 })));
    expect(byId(state, 0)?.fuel).toBe(UNITS.fighter.maxFuel);
    expect(events.map((e) => e.type)).not.toContain("unitOutOfFuel");
  });

  it("airfields repair and resupply air units", () => {
    // Serviced at the start of day 1, then again on day 2.
    const state = nextRound(owned("A", u("bomber", 0, 0, { hp: 50, fuel: 20, ammo: 1 }))).state;
    expect(byId(state, 0)).toMatchObject({ hp: 90, fuel: 70, ammo: 2 });
  });

  it("repair costs 10% of the unit's cost per HP, as for land units", () => {
    // 2 HP on day 1 and 2 HP on day 2, at 2,200 per HP for a 22,000 Bomber.
    expect(nextRound(owned("A", u("bomber", 0, 0, { hp: 50 }), 10_000)).state.players[0]?.funds).toBe(10_000 - 8800);
  });

  it("cities don't service aircraft, so one parked there still burns fuel", () => {
    const state = nextRound(owned("C", u("fighter", 0, 0, { fuel: 50, hp: 50 }))).state;
    expect(byId(state, 0)).toMatchObject({ fuel: 45, hp: 50 });
  });

  it("an enemy airfield doesn't service aircraft either", () => {
    const state = makeGame(["A"], [u("fighter", 0, 0, { fuel: 50 })], { propertyOwners: [{ pos: P(0, 0), owner: 1 }] });
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(45);
  });

  it("airfields build Fighters, Bombers, Transport Aircraft, Dive Bombers and Torpedo Bombers, which can't act until next turn", () => {
    const state = owned("A", u("infantry", 1, 0, { pos: P(0, 0) }));
    const empty: GameState = { ...state, units: [] };
    expect(buildOptions(empty, P(0, 0)).map((o) => o.type)).toEqual(["transportAircraft", "diveBomber", "torpedoBomber", "fighter", "bomber"]);
    const built = run(empty, { type: "build", unitType: "bomber", pos: P(0, 0) });
    expect(built.units[0]).toMatchObject({ type: "bomber", hasActed: true, fuel: 70, ammo: 2 });
  });

  it("infantry can capture an airfield", () => {
    const state = makeGame(["A="], [u("infantry", 0, 0), u("infantry", 1, 1)], { propertyOwners: [{ pos: P(0, 0), owner: 1 }] });
    const capture = order(0, [], { type: "capture" });
    const after = run(state, capture, endTurn, endTurn, capture);
    expect(after.properties[0]?.owner).toBe(0);
  });

  it("a Halftrack can't refuel an aircraft: it has to fly back to an airfield (05-supply-transport §5)", () => {
    const state = makeGame(["==.", "..."], [u("halftrack", 0, 0), { type: "fighter", owner: 0, pos: P(2, 1), fuel: 50 }]);
    expect(apply(state, order(0, [P(1, 0), P(2, 0)], { type: "supply" }))).toMatchObject({ ok: false, code: "cannotSupply" });
  });
});

describe("air combat (03-combat §5)", () => {
  const luckless = { settings: { luck: false } };

  it("Fighters beat Bombers, and Bombers can't hit back or attack air at all", () => {
    const state = makeGame(["=="], [u("fighter", 0, 0), u("bomber", 1, 1)], luckless);
    const { events } = must(state, attack(0, 1));
    expect(events).toContainEqual(expect.objectContaining({ type: "combat", counter: null }));
    expect(attackTargets(state, { ...(state.units[1] as Unit) }, false)).toEqual([]);
  });

  it("a Fighter doesn't down a full-strength Bomber in one attack: it leaves it on half strength, so it takes both its rounds (03-combat §5c)", () => {
    const state = makeGame(["=="], [u("fighter", 0, 0), u("bomber", 1, 1)], luckless);
    expect(byId(run(state, attack(0, 1)), 1)?.hp).toBe(50);
  });

  it("Bombers hit ground units hard", () => {
    const state = makeGame(["=="], [u("bomber", 0, 0), u("mediumTank", 1, 1)], luckless);
    expect(must(state, attack(0, 1)).state.units.map((x) => x.id)).toEqual([0]); // 105 on 0 stars
  });

  it("Fighters strafe weakly: at most 15 against ground units", () => {
    const state = makeGame(["=="], [u("fighter", 0, 0), u("infantry", 1, 1)], luckless);
    expect(byId(run(state, attack(0, 1)), 1)?.hp).toBe(85);
  });

  it("ground units with no anti-air weapon can't touch aircraft", () => {
    const state = makeGame(["=="], [u("mediumTank", 0, 0), u("fighter", 1, 1)]);
    expect(apply(state, attack(0, 1))).toMatchObject({ ok: false, code: "invalidTarget" });
  });

  it("a Mobile AA shoots aircraft down, and terrain doesn't protect them", () => {
    const state = makeGame(["=H"], [u("mobileAA", 0, 0), u("fighter", 1, 1)], luckless);
    expect(byId(run(state, attack(0, 1)), 1)?.hp).toBe(35); // 65 with 0 stars, even over hills
  });

  it("aircraft can attack from over the sea", () => {
    const state = makeGame(["S="], [u("bomber", 0, 0), u("infantry", 1, 1)]);
    expect(apply(state, attack(0, 1)).ok).toBe(true);
  });

  it("Bombers can break fortifications; Fighters can't (03-combat §5b)", () => {
    const bomber = makeGame(["=X"], [u("bomber", 0, 0)], luckless);
    expect(run(bomber, order(0, [], { type: "attackFort", target: P(1, 0) })).fortifications[0]?.hp).toBe(45);
    const fighter = makeGame(["=X"], [u("fighter", 0, 0)]);
    expect(apply(fighter, order(0, [], { type: "attackFort", target: P(1, 0) }))).toMatchObject({ ok: false, code: "invalidTarget" });
  });
});

describe("Flak Gun (01-units §2)", () => {
  const luckless = { settings: { luck: false } };
  const flak = (x: number, target: UnitSetup["type"] = "fighter") =>
    makeGame(["======="], [u("flakGun", 0, 0), u(target, 1, x)], luckless);

  it("is a land unit built at a factory", () => {
    expect(UNITS.flakGun).toMatchObject({ category: "land", movementType: "tracks", movePoints: 3 });
    const state = makeGame(["f"], [], {
      players: [{ name: "A", nation: "us", funds: 11_000 }, { name: "B", nation: "germany" }],
      propertyOwners: [{ pos: P(0, 0), owner: 0 }],
    });
    expect(buildOptions(state, P(0, 0)).map((o) => o.type)).toContain("flakGun");
  });

  it("hits aircraft at range 3–5", () => {
    for (const x of [3, 4, 5]) expect(apply(flak(x), attack(0, 1)).ok, `range ${x}`).toBe(true);
    for (const x of [1, 2, 6]) expect(apply(flak(x), attack(0, 1)).ok, `range ${x}`).toBe(false);
  });

  it("leaves a full-strength Fighter on about a third of its strength: one battery doesn't destroy it (03-combat §5c)", () => {
    expect(byId(run(flak(4), attack(0, 1)), 1)?.hp).toBe(33);
  });

  it("can't attack ground units", () => {
    expect(apply(flak(4, "mediumTank"), attack(0, 1))).toMatchObject({ ok: false, code: "invalidTarget" });
  });

  it("can't move and fire", () => {
    expect(apply(flak(4), attack(0, 1, [P(1, 0)]))).toMatchObject({ ok: false, code: "invalidTarget" });
  });

  it("is never countered, and never counters", () => {
    const fired = must(flak(4), attack(0, 1));
    expect(fired.events).toContainEqual(expect.objectContaining({ type: "combat", counter: null }));
    const state = makeGame(["=="], [u("bomber", 1, 0), u("flakGun", 0, 1)], luckless);
    const passed = must(state, endTurn).state;
    const hit = must(passed, attack(0, 1));
    expect(hit.events).toContainEqual(expect.objectContaining({ type: "combat", counter: null }));
  });
});
