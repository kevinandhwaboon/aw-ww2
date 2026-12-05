import { describe, expect, it } from "vitest";
import { apply } from "../src/engine/apply";
import type { Point } from "../src/engine/map";
import { tileInfo } from "../src/game/tileInfo";
import { makeGame } from "./helpers";

const P = (x: number, y: number): Point => ({ x, y });

describe("tile info box (00-master-design §12)", () => {
  it("names the terrain and its defense, with no unit on an empty tile", () => {
    const state = makeGame(["f."]);
    const info = tileInfo(state, P(1, 0));
    expect(info.unit).toBeNull();
    expect(info.terrain).toBe("Plains");
    expect(tileInfo(state, P(0, 0)).stars).toBeGreaterThanOrEqual(0);
  });

  it("names the unit on the tile and who owns it", () => {
    const state = makeGame(["."], [{ type: "infantry", owner: 1, pos: P(0, 0) }]);
    expect(tileInfo(state, P(0, 0)).unit).toMatchObject({ name: "Infantry", owner: 1, cargo: null });
  });

  it("gives the nation of the unit's owner, for the flag beside its name", () => {
    const state = makeGame(["."], [{ type: "infantry", owner: 1, pos: P(0, 0) }]);
    expect(tileInfo(state, P(0, 0)).unit?.nation).toBe(state.players[1]?.nation);
    expect(state.players[1]?.nation).toBeDefined();
  });

  it("says when a submarine is submerged (05-supply-transport §9)", () => {
    const state = makeGame(["S"], [{ type: "submarine", owner: 0, pos: P(0, 0) }]);
    expect(tileInfo(state, P(0, 0)).unit?.name).toBe("Submarine");
    const dived = { ...state, units: state.units.map((u) => ({ ...u, submerged: true })) };
    expect(tileInfo(dived, P(0, 0)).unit?.name).toBe("Submarine (submerged)");
  });

  it("a transport lists the units aboard (05-supply-transport §8)", () => {
    const state = makeGame(["._."], [
      { type: "landingCraft", owner: 0, pos: P(1, 0) },
      { type: "infantry", owner: 0, pos: P(0, 0) },
      { type: "mediumTank", owner: 0, pos: P(2, 0) },
    ]);
    expect(tileInfo(state, P(1, 0)).unit?.cargo).toEqual([]);
    const board = (s: typeof state, unitId: number) => {
      const result = apply(s, { type: "move", unitId, path: [P(1, 0)], action: { type: "load" } });
      if (!result.ok) throw new Error(result.message);
      return result.state;
    };
    const cargo = tileInfo(board(board(state, 1), 2), P(1, 0)).unit?.cargo;
    expect(cargo?.map((c) => c.name)).toEqual(["Infantry", "Medium Tank"]);
  });

  it("hovering a Landing Craft or Carrier shows each unit aboard with its HP, fuel and ammo", () => {
    const fresh = makeGame(["S"], [{ type: "carrier", owner: 0, pos: P(0, 0), cargo: [{ type: "fighter", hp: 70 }, { type: "torpedoBomber" }] }]);
    // Drained after setup: the Carrier's turn-start service would otherwise top the Fighter up.
    const state = { ...fresh, units: fresh.units.map((u) => ({ ...u, cargo: u.cargo.map((c, i) => (i === 0 ? { ...c, fuel: 12, ammo: 1 } : c)) })) };
    expect(tileInfo(state, P(0, 0)).unit?.cargo).toEqual([
      { name: "Fighter", hp: 7, fuel: { label: "Fuel", left: 12, max: 90, low: true, empty: false }, ammo: { label: "Ammo", left: 1, max: 2, low: true, empty: false } },
      { name: "Torpedo Bomber", hp: 10, fuel: { label: "Fuel", left: 70, max: 70, low: false, empty: false }, ammo: { label: "Ammo", left: 1, max: 1, low: false, empty: false } },
    ]);
  });

  it("a unit that isn't a transport has no cargo line", () => {
    const state = makeGame(["."], [{ type: "mediumTank", owner: 0, pos: P(0, 0) }]);
    expect(tileInfo(state, P(0, 0)).unit?.cargo).toBeNull();
  });

  it("a property shows the capture points it has left out of 20 (04-economy §3)", () => {
    const state = makeGame(["C."], [{ type: "infantry", owner: 0, pos: P(1, 0) }]);
    expect(tileInfo(state, P(0, 0)).capture).toEqual({ left: 20, total: 20 });
    const result = apply(state, { type: "move", unitId: 0, path: [P(0, 0)], action: { type: "capture" } });
    if (!result.ok) throw new Error(result.message);
    expect(tileInfo(result.state, P(0, 0)).capture).toEqual({ left: 10, total: 20 }); // full-strength Infantry takes 10
  });

  it("an owned property gives its owner's nation, for the flag beside its name", () => {
    const state = makeGame(["CC"], [], { propertyOwners: [{ pos: P(0, 0), owner: 1 }] });
    expect(tileInfo(state, P(0, 0)).propertyNation).toBe("germany");
  });

  it("a neutral property and terrain that isn't a property show no owner's flag", () => {
    const state = makeGame(["CF"]);
    expect(tileInfo(state, P(0, 0)).propertyNation).toBeNull();
    expect(tileInfo(state, P(1, 0)).propertyNation).toBeNull();
  });

  it("terrain that isn't a property has no capture points", () => {
    expect(tileInfo(makeGame(["F"]), P(0, 0)).capture).toBeNull();
  });

  it("shows the terrain's defense stars (02-terrain §1)", () => {
    expect(tileInfo(makeGame(["F"]), P(0, 0)).stars).toBe(2);
  });

  it("an aircraft gets no defense from terrain (02-terrain §1)", () => {
    const state = makeGame(["F"], [{ type: "fighter", owner: 0, pos: P(0, 0) }]);
    expect(tileInfo(state, P(0, 0))).toMatchObject({ stars: 0 });
  });

  it("shows a unit's fuel and ammo left out of the most it can carry (05-supply-transport §1, §2)", () => {
    const state = makeGame(["."], [{ type: "mediumTank", owner: 1, pos: P(0, 0) }]);
    const tank = state.units[0];
    if (!tank) throw new Error("no tank");
    const used = { ...state, units: [{ ...tank, fuel: tank.fuel - 10, ammo: tank.ammo - 2 }] };
    const unit = tileInfo(used, P(0, 0)).unit;
    expect(unit?.fuel).toEqual({ label: "Fuel", left: tank.fuel - 10, max: tank.fuel, low: false, empty: false });
    expect(unit?.ammo).toEqual({ label: "Ammo", left: tank.ammo - 2, max: tank.ammo, low: false, empty: false });
  });

  it("a unit with no main weapon shows no ammo (05-supply-transport §2)", () => {
    const state = makeGame(["."], [{ type: "infantry", owner: 0, pos: P(0, 0) }]);
    expect(tileInfo(state, P(0, 0)).unit?.ammo).toBeNull();
  });

  it("shows a Supply Ship's supplies left, flagged low at a quarter or less, like ammo (05-supply-transport §3b, §11)", () => {
    const state = makeGame(["S"], [{ type: "supplyShip", owner: 0, pos: P(0, 0) }]);
    const withSupplies = (ammo: number) => tileInfo({ ...state, units: state.units.map((u) => ({ ...u, ammo })) }, P(0, 0)).unit?.ammo;
    expect(withSupplies(5)).toEqual({ label: "Supplies", left: 5, max: 5, low: false, empty: false });
    expect(withSupplies(3)?.low).toBe(false);
    expect(withSupplies(2)?.low).toBe(true);
    expect(withSupplies(0)?.low).toBe(true);
    expect(withSupplies(1)?.empty).toBe(false);
    expect(withSupplies(0)?.empty).toBe(true);
  });

  it("shows a Supply Truck's supplies the same way (05-supply-transport §3b, §11)", () => {
    const state = makeGame(["."], [{ type: "supplyTruck", owner: 0, pos: P(0, 0), ammo: 2 }]);
    expect(tileInfo(state, P(0, 0)).unit?.ammo).toEqual({ label: "Supplies", left: 2, max: 5, low: true, empty: false });
  });

  it("flags ammo as low once it is used up (05-supply-transport §2)", () => {
    const state = makeGame(["."], [{ type: "mediumTank", owner: 0, pos: P(0, 0) }]);
    const empty = { ...state, units: state.units.map((u) => ({ ...u, ammo: 0 })) };
    expect(tileInfo(empty, P(0, 0)).unit?.ammo?.low).toBe(true);
  });

  it("a Radar Station has no fuel tank, so it's never flagged as low on fuel", () => {
    const state = makeGame(["."], [{ type: "radarStation", owner: 0, pos: P(0, 0) }]);
    expect(tileInfo(state, P(0, 0)).unit?.fuel).toEqual({ label: "Fuel", left: 0, max: 0, low: false, empty: false });
  });

  it("flags fuel as low for an aircraft within two turns of running dry, like the map's gas can (05-supply-transport §11)", () => {
    // A Bomber burning 10 a day (4 plus a test modifier), so two days' burn is more than a quarter tank.
    const modifiers = [{ source: "test", stat: "fuelPerDay", op: "add", value: 6 }] as const;
    const state = makeGame(["."], [{ type: "bomber", owner: 0, pos: P(0, 0) }], { modifiers: [...modifiers] });
    expect(tileInfo(state, P(0, 0)).unit?.fuel.low).toBe(false);
    const withFuel = (fuel: number) => ({ ...state, units: state.units.map((u) => ({ ...u, fuel })) });
    expect(tileInfo(withFuel(21), P(0, 0)).unit?.fuel.low).toBe(false);
    expect(tileInfo(withFuel(20), P(0, 0)).unit?.fuel.low).toBe(true); // two days at 10 a day
  });

  describe("an aircraft or ship warns while it can still get home (05-supply-transport §11)", () => {
    const owned = (x: number) => ({ propertyOwners: [{ pos: P(x, 0), owner: 0 }] });
    const lowAt = (state: ReturnType<typeof makeGame>, x: number, fuel: number) =>
      tileInfo({ ...state, units: state.units.map((u) => ({ ...u, fuel })) }, P(x, 0)).unit?.fuel.low;

    it("a Fighter a full move (9) from its airfield warns once one more turn out would leave it unable to fly back", () => {
      // Out 9 more and back 18 at 2 fuel a square is 54, plus two nights at 5.
      const state = makeGame(["A........."], [{ type: "fighter", owner: 0, pos: P(9, 0) }], owned(0));
      expect(lowAt(state, 9, 64)).toBe(false);
      expect(lowAt(state, 9, 63)).toBe(true);
    });

    it("the further from home, the sooner it warns", () => {
      const state = makeGame(["A..........."], [{ type: "fighter", owner: 0, pos: P(11, 0) }], owned(0));
      expect(lowAt(state, 11, 63)).toBe(true);
      const near = makeGame(["A..........."], [{ type: "fighter", owner: 0, pos: P(2, 0) }], owned(0));
      expect(lowAt(near, 2, 63)).toBe(false);
    });

    it("an aircraft on its own airfield doesn't warn this way: it refuels there", () => {
      const state = makeGame(["A."], [{ type: "fighter", owner: 0, pos: P(0, 0) }], owned(0));
      expect(lowAt(state, 0, 30)).toBe(false);
    });

    it("an enemy airfield isn't home", () => {
      const state = makeGame(["A........A"], [{ type: "fighter", owner: 0, pos: P(9, 0) }], { propertyOwners: [{ pos: P(9, 0), owner: 1 }, { pos: P(0, 0), owner: 0 }] });
      expect(lowAt(state, 9, 63)).toBe(true);
    });

    it("a Carrier with room counts as home for its aircraft", () => {
      // 2 squares from the Carrier: out 9, back 11, at 2 fuel a square, plus two nights at 5.
      const state = makeGame(["SSSSSSSSSS"], [{ type: "fighter", owner: 0, pos: P(9, 0) }, { type: "carrier", owner: 0, pos: P(7, 0) }]);
      expect(lowAt(state, 9, 50)).toBe(false);
      expect(lowAt(state, 9, 49)).toBe(true);
    });

    it("for a ship, the squares next to a friendly Supply Ship count as home (05-supply-transport §3a)", () => {
      // 9 squares from the Supply Ship's side: out 6 and back 15 at 1 fuel a square, plus three nights at 2.
      const state = makeGame(["SSSSSSSSSSS"], [{ type: "destroyer", owner: 0, pos: P(10, 0) }, { type: "supplyShip", owner: 0, pos: P(0, 0) }]);
      expect(lowAt(state, 10, 27)).toBe(false);
      expect(lowAt(state, 10, 26)).toBe(true);
      const alone = makeGame(["SSSSSSSSSSS"], [{ type: "destroyer", owner: 0, pos: P(10, 0) }]);
      expect(lowAt(alone, 10, 26)).toBe(false);
    });

    it("a Supply Ship with no supplies left isn't home: it can't refuel anyone (05-supply-transport §3b)", () => {
      const dry = makeGame(["SSSSSSSSSSS"], [{ type: "destroyer", owner: 0, pos: P(10, 0) }, { type: "supplyShip", owner: 0, pos: P(0, 0), ammo: 0 }]);
      expect(lowAt(dry, 10, 26)).toBe(false);
    });

    it("with no home anywhere (a full Carrier, no airfield), only the simple rules apply", () => {
      const full = makeGame(["SSSSSSSSSS"], [
        { type: "fighter", owner: 0, pos: P(9, 0) },
        { type: "carrier", owner: 0, pos: P(7, 0), cargo: [{ type: "fighter" }, { type: "fighter" }] },
      ]);
      expect(lowAt(full, 9, 49)).toBe(false);
      expect(lowAt(full, 9, 20)).toBe(true); // a quarter of 80
    });

    it("a ship with no sea route to any port only gets the simple rules (Japan's port on Midway is cut off)", () => {
      const state = makeGame(["P.SSSSSSSSSS"], [{ type: "destroyer", owner: 0, pos: P(10, 0) }], owned(0));
      expect(lowAt(state, 10, 29)).toBe(false);
      expect(lowAt(state, 10, 17)).toBe(false);
      expect(lowAt(state, 10, 16)).toBe(true); // a quarter of 65, rounded down
    });

    it("a ship measures the sea route to its nearest port", () => {
      // Destroyer: moves 6, burns 2 a day, 1 fuel a square. Land in the way makes the port 12 squares
      // away, not 10: out 6 and back 18 is 24 fuel, plus three nights at 2.
      const state = makeGame(["P.SSSSSSSSSS", "SSSSSSSSSSSS"], [{ type: "destroyer", owner: 0, pos: P(10, 0) }], owned(0));
      expect(lowAt(state, 10, 30)).toBe(false);
      expect(lowAt(state, 10, 29)).toBe(true);
    });
  });

  it("flags fuel as low for any unit down to a quarter of its tank (05-supply-transport §11)", () => {
    const state = makeGame(["."], [{ type: "mediumTank", owner: 0, pos: P(0, 0) }]);
    const withFuel = (fuel: number) => ({ ...state, units: state.units.map((u) => ({ ...u, fuel })) });
    expect(tileInfo(withFuel(8), P(0, 0)).unit?.fuel.low).toBe(false);
    expect(tileInfo(withFuel(7), P(0, 0)).unit?.fuel.low).toBe(true); // 30 / 4, rounded down
  });

  it("flags ammo as low at a quarter or less, but a single torpedo still loaded is a full load (05-supply-transport §11)", () => {
    const tank = makeGame(["."], [{ type: "mediumTank", owner: 0, pos: P(0, 0), ammo: 4 }]);
    expect(tileInfo(tank, P(0, 0)).unit?.ammo?.low).toBe(false);
    const short = makeGame(["."], [{ type: "mediumTank", owner: 0, pos: P(0, 0), ammo: 3 }]);
    expect(tileInfo(short, P(0, 0)).unit?.ammo?.low).toBe(true); // 9 / 4, rounded up
    const fighter = makeGame(["."], [{ type: "fighter", owner: 0, pos: P(0, 0), ammo: 1 }]);
    expect(tileInfo(fighter, P(0, 0)).unit?.ammo?.low).toBe(true);
    const torpedo = makeGame(["."], [{ type: "torpedoBomber", owner: 0, pos: P(0, 0) }]);
    expect(tileInfo(torpedo, P(0, 0)).unit?.ammo?.low).toBe(false);
  });

  it("tells low fuel (orange) apart from none at all (red), like the map's gas can (05-supply-transport §11)", () => {
    const state = makeGame(["."], [{ type: "mediumTank", owner: 0, pos: P(0, 0) }]);
    const fuelAt = (fuel: number) => tileInfo({ ...state, units: state.units.map((u) => ({ ...u, fuel })) }, P(0, 0)).unit?.fuel;
    expect(fuelAt(30)).toMatchObject({ low: false, empty: false });
    expect(fuelAt(1)).toMatchObject({ low: true, empty: false });
    expect(fuelAt(0)).toMatchObject({ low: true, empty: true });
  });

  it("tells low ammo (the plain can) apart from none at all (the can crossed out in red) (05-supply-transport §11)", () => {
    const state = makeGame(["."], [{ type: "mediumTank", owner: 0, pos: P(0, 0) }]);
    const ammoAt = (ammo: number) => tileInfo({ ...state, units: state.units.map((u) => ({ ...u, ammo })) }, P(0, 0)).unit?.ammo;
    expect(ammoAt(9)).toMatchObject({ low: false, empty: false });
    expect(ammoAt(1)).toMatchObject({ low: true, empty: false });
    expect(ammoAt(0)).toMatchObject({ low: true, empty: true });
  });

  it("says when a property is a scenario objective (04-economy §8)", () => {
    const state = makeGame(["C.C"]);
    const withObjective = { ...state, victoryConditions: [{ type: "captureProperties" as const, side: "allies" as const, properties: [P(0, 0)] }] };
    expect(tileInfo(withObjective, P(0, 0)).objective).toBe(true);
    expect(tileInfo(withObjective, P(2, 0)).objective).toBe(false);
  });
});

describe("tile info: Major Bridges (02-terrain §4a)", () => {
  it("a Major Bridge says Assault Infantry can blow it", () => {
    expect(tileInfo(makeGame(["%"]), { x: 0, y: 0 }).bridge).toEqual({ action: "blow", by: "Assault Infantry" });
  });

  it("a Blown Bridge says Assault Infantry can rebuild it, with the progress so far", () => {
    const state = makeGame(["!."], [{ type: "assaultInfantry", owner: 0, pos: { x: 0, y: 0 }, hp: 60 }]);
    expect(tileInfo(state, { x: 0, y: 0 }).bridge).toEqual({ action: "rebuild", by: "Assault Infantry", left: 20, total: 20 });
    const result = apply(state, { type: "move", unitId: 0, path: [], action: { type: "rebuildBridge" } });
    if (!result.ok) throw new Error(result.message);
    expect(tileInfo(result.state, { x: 0, y: 0 }).bridge).toEqual({ action: "rebuild", by: "Assault Infantry", left: 14, total: 20 });
  });

  it("an ordinary Bridge says nothing about blowing it", () => {
    expect(tileInfo(makeGame(["#"]), { x: 0, y: 0 }).bridge).toBeNull();
  });
});
