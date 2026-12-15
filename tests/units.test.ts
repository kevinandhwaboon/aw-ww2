import { describe, expect, it } from "vitest";
import { UNITS, UNIT_TYPE_IDS } from "../src/engine/data/units";

const phase1 = UNIT_TYPE_IDS.filter((id) => UNITS[id].phase === 1);

describe("unit roster (01-units)", () => {
  it("has 16 land, 5 air and 7 naval unit types, the Radar Station, Railway Gun and Supply Truck among the land units (01-units §2–4)", () => {
    const count = (category: string) => UNIT_TYPE_IDS.filter((id) => UNITS[id].category === category).length;
    expect(count("land")).toBe(16);
    expect(count("air")).toBe(5);
    expect(count("naval")).toBe(7);
  });

  it("the phase 1 MVP has the 12 land units, everything else is phase 2 (01-units §2)", () => {
    expect(phase1).toHaveLength(12);
    for (const id of phase1) expect(UNITS[id].category).toBe("land");
    expect(UNITS.flakGun.phase).toBe(2);
  });

  it("the Halftrack is a troop transport that moves 7, and the Supply Truck carries 5 supplies and nobody (01-units §2, since 2026-11-27)", () => {
    expect(UNITS.halftrack).toMatchObject({ movePoints: 7, specialActions: [] });
    expect(UNITS.halftrack.transport.capacity).toBe(1);
    expect(UNITS.supplyTruck).toMatchObject({ category: "land", movementType: "wheels", supplyLoads: 5, transport: null, primaryWeapon: null });
    expect(UNITS.supplyTruck.specialActions).toContain("resupply");
  });

  it("the Radar Station can't move, is unarmed, sees enemy aircraft 10 squares away and is never built (01-units §2a)", () => {
    const radar = UNITS.radarStation;
    expect(radar.movePoints).toBe(0);
    expect(radar.range).toBeNull();
    expect(radar.airVision).toBe(10);
    expect(radar.vision).toBe(1);
    expect(radar.neverBuilt).toBe(true);
  });

  it("only the Radar Station and the Railway Gun are never built: a scenario places them (01-units §2a, §2b)", () => {
    expect(UNIT_TYPE_IDS.filter((id) => UNITS[id].neverBuilt)).toEqual(["radarStation", "railwayGun"]);
  });

  it("the Railway Gun moves 1 square on rail, fires at range 3–20 and can't move and fire, with 3 shells (01-units §2b)", () => {
    expect(UNITS.railwayGun).toMatchObject({ category: "land", movePoints: 1, movementType: "rail", range: { min: 3, max: 20 }, canMoveAndFire: false, maxFuel: 50 });
    expect(UNITS.railwayGun.primaryWeapon.maxAmmo).toBe(3);
    expect(UNITS.railwayGun.secondaryWeapon).toBeNull();
  });

  it("matches the v0 stat table for a few units (01-units §8)", () => {
    expect(UNITS.infantry).toMatchObject({ cost: 1000, movePoints: 3, movementType: "foot", vision: 2, maxFuel: 50 });
    expect(UNITS.mediumTank).toMatchObject({ cost: 8000, movePoints: 6, movementType: "tracks", maxFuel: 30 });
    expect(UNITS.mediumTank.primaryWeapon.maxAmmo).toBe(9);
    expect(UNITS.heavyTank).toMatchObject({ cost: 15000, movePoints: 4, maxFuel: 20 });
    expect(UNITS.rocketArtillery).toMatchObject({ cost: 14000, movementType: "wheels", range: { min: 3, max: 5 } });
    expect(UNITS.fighter).toMatchObject({ cost: 20000, movePoints: 9, fuelPerDay: 5 });
  });

  it("only Infantry and Assault Infantry can capture (01-units §2)", () => {
    expect(UNIT_TYPE_IDS.filter((id) => UNITS[id].canCapture)).toEqual(["infantry", "assaultInfantry"]);
  });

  it("indirect units have minimum range above 1 and can't move and fire (01-units §9)", () => {
    for (const id of UNIT_TYPE_IDS) {
      const { range, canMoveAndFire } = UNITS[id];
      if (range) expect(canMoveAndFire, id).toBe(range.min === 1);
    }
    expect(UNITS.mortar.range).toEqual({ min: 2, max: 2 });
    expect(UNITS.artillery.range).toEqual({ min: 2, max: 3 });
  });

  it("unarmed units have no weapons and no range (01-units §8)", () => {
    for (const id of ["halftrack", "transportAircraft", "landingCraft"] as const) {
      expect(UNITS[id]).toMatchObject({ primaryWeapon: null, secondaryWeapon: null, range: null });
    }
  });

  it("Halftrack carries 1 foot unit, Transport Aircraft 2 foot units, Landing Craft 2 land units (01-units §5)", () => {
    expect(UNITS.halftrack.transport).toEqual({ capacity: 1, carries: ["infantry", "assaultInfantry", "mortar"] });
    expect(UNITS.transportAircraft.transport.capacity).toBe(2);
    expect(UNITS.transportAircraft.transport.carries).toEqual(["infantry", "assaultInfantry", "mortar"]);
    expect(UNITS.landingCraft.transport.capacity).toBe(2);
    expect(UNITS.landingCraft.transport.carries).toContain("heavyTank");
    expect(UNITS.landingCraft.transport.carries).not.toContain("fighter");
  });

  it("land units burn no fuel per day; air and naval units do (05-supply-transport §1)", () => {
    for (const id of UNIT_TYPE_IDS) {
      const { category, fuelPerDay } = UNITS[id];
      if (category === "land") expect(fuelPerDay, id).toBe(0);
      else expect(fuelPerDay, id).toBeGreaterThan(0);
    }
  });
});

describe("fuel and ammo reflect the real machines (01-units §8a)", () => {
  it("heavy tanks have the shortest legs, then light and medium tanks; foot soldiers and jeeps the longest, at half the old scale", () => {
    expect(UNITS.heavyTank.maxFuel).toBeLessThan(UNITS.lightTank.maxFuel);
    expect(UNITS.lightTank.maxFuel).toBeLessThan(UNITS.mediumTank.maxFuel);
    expect(UNITS.mediumTank.maxFuel).toBeLessThan(UNITS.halftrack.maxFuel);
    for (const id of ["infantry", "assaultInfantry", "mortar", "recon"] as const) expect(UNITS[id].maxFuel, id).toBe(50);
  });

  it("Fighters and Bombers carry only 2 rounds of ammo", () => {
    expect(UNITS.fighter.primaryWeapon.maxAmmo).toBe(2);
    expect(UNITS.bomber.primaryWeapon.maxAmmo).toBe(2);
  });

  it("Bombers carry 70 fuel and burn 4 a day while idling, less than Fighters and carrier aircraft (01-units §8a)", () => {
    expect(UNITS.bomber.maxFuel).toBe(70);
    expect(UNITS.bomber.fuelPerDay).toBe(4);
    const airBurn = (["fighter", "diveBomber", "torpedoBomber"] as const).map((id) => UNITS[id].fuelPerDay);
    expect(UNITS.bomber.fuelPerDay).toBeLessThan(Math.min(...airBurn));
  });

  it("Destroyers and Torpedo Boats are thirstier than the big ships: they burn 2 a day, the rest 1", () => {
    for (const id of ["destroyer", "torpedoBoat"] as const) expect(UNITS[id].fuelPerDay, id).toBe(2);
    for (const id of ["battleship", "carrier", "submarine", "landingCraft", "supplyShip"] as const) expect(UNITS[id].fuelPerDay, id).toBe(1);
  });

  /** Days a ship can sail at full speed on a full tank: its move and its daily burn each day. */
  const daysAtSea = (id: "battleship" | "destroyer" | "submarine" | "landingCraft" | "torpedoBoat" | "carrier" | "supplyShip") =>
    UNITS[id].maxFuel / (UNITS[id].movePoints + UNITS[id].fuelPerDay);

  it("surface ships stay out at full speed in the order of their real endurance: Supply Ship, Carrier, Battleship, Destroyer, Landing Craft, Torpedo Boat", () => {
    const order = ["supplyShip", "carrier", "battleship", "destroyer", "landingCraft", "torpedoBoat"] as const;
    for (let i = 0; i + 1 < order.length; i++) {
      const [longer, shorter] = [order[i], order[i + 1]];
      if (!longer || !shorter) continue;
      expect(daysAtSea(longer), `${longer} vs ${shorter}`).toBeGreaterThan(daysAtSea(shorter));
    }
  });

  it("a surface ship's days at sea follow the square root of the real ship's endurance at cruising speed, within a day (01-units §8a)", () => {
    // Real endurance in days at cruising speed, averaged over the ships the art shows.
    const real = { supplyShip: 50, carrier: 37, battleship: 32, destroyer: 13, landingCraft: 4, torpedoBoat: 1 } as const;
    for (const [id, days] of Object.entries(real) as [keyof typeof real, number][]) {
      expect(Math.abs(daysAtSea(id) - 2.33 * Math.sqrt(days)), id).toBeLessThan(1);
    }
  });

  it("a Submarine's tank is three quarters of what its real endurance would give, at the developer's request, so it lasts longer at full speed than a Destroyer but not as long as a Carrier (01-units §8a)", () => {
    expect(Math.abs((4 / 3) * daysAtSea("submarine") - 2.33 * Math.sqrt(40))).toBeLessThan(1);
    expect(daysAtSea("submarine")).toBeGreaterThan(daysAtSea("destroyer"));
    expect(daysAtSea("submarine")).toBeLessThan(daysAtSea("carrier"));
  });

  it("a Torpedo Boat lasts about two days at full speed, a Landing Craft five: coastal craft that had to stay near a base", () => {
    expect(Math.round(daysAtSea("torpedoBoat"))).toBe(2);
    expect(Math.round(daysAtSea("landingCraft"))).toBe(5);
  });
});
