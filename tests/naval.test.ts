import { describe, expect, it } from "vitest";
import { apply } from "../src/engine/apply";
import { attackTargets } from "../src/engine/combat";
import type { Command, GameEvent, UnitAction } from "../src/engine/commands";
import { UNITS } from "../src/engine/data/units";
import { buildOptions, buildProblem } from "../src/engine/economy";
import type { Point } from "../src/engine/map";
import { moveDestinations } from "../src/engine/movement";
import type { GameSetup, UnitSetup } from "../src/engine/setup";
import type { GameState, Unit } from "../src/engine/state";
import * as stats from "../src/engine/stats";
import { makeGame } from "./helpers";

const P = (x: number, y: number): Point => ({ x, y });
const endTurn: Command = { type: "endTurn" };
const order = (unitId: number, path: Point[], action: UnitAction): Command => ({ type: "move", unitId, path, action });
const wait = (unitId: number, path: Point[] = []) => order(unitId, path, { type: "wait" });
const attack = (unitId: number, target: number, path: Point[] = []) => order(unitId, path, { type: "attack", target });
const dive = (unitId: number, path: Point[] = []) => order(unitId, path, { type: "dive" });
const surface = (unitId: number, path: Point[] = []) => order(unitId, path, { type: "surface" });

function must(state: GameState, command: Command) {
  const result = apply(state, command);
  if (!result.ok) throw new Error(`Rejected (${result.code}): ${result.message}`);
  return result;
}
const run = (state: GameState, ...commands: Command[]) => commands.reduce((s, c) => must(s, c).state, state);
/** Passes the turn back to player 0: the point where their daily fuel burns. */
const nextRound = (state: GameState) => must(must(state, endTurn).state, endTurn);
const byId = (state: GameState, id: number): Unit | undefined => state.units.find((u) => u.id === id);
const unit = (state: GameState, id: number): Unit => {
  const found = byId(state, id);
  if (!found) throw new Error(`No unit ${id}`);
  return found;
};
const ofType = (events: readonly GameEvent[], type: GameEvent["type"]) => events.filter((e) => e.type === type);
/** The counterattack in the combat among these events: null if the defender couldn't hit back. */
function counterIn(events: readonly GameEvent[]) {
  const combat = events.find((e) => e.type === "combat");
  if (!combat) throw new Error("no combat happened");
  return combat.counter;
}

const u = (type: UnitSetup["type"], owner: number, x: number, extra: Partial<UnitSetup> = {}): UnitSetup =>
  ({ type, owner, pos: P(x, 0), ...extra });

const rich: Partial<GameSetup> = {
  players: [
    { name: "Allies", nation: "us", funds: 100_000 },
    { name: "Axis", nation: "germany", funds: 100_000 },
  ],
};

describe("sailing (05-supply-transport §7)", () => {
  it("ships sail on Sea, Reef and Port, but never onto Beach or land", () => {
    const state = makeGame(["SrPS_."], [u("destroyer", 0, 0)]);
    expect(moveDestinations(state, unit(state, 0)).map((p) => p.x)).toEqual([0, 1, 2, 3]);
  });

  it("a ship gets the Port's 3 defense stars, 1 on Reef, and none at sea (03-combat §5c)", () => {
    const state = makeGame(["PrS"], [u("destroyer", 0, 0), u("destroyer", 0, 1), u("destroyer", 0, 2)]);
    expect(state.units.map((s) => stats.terrainStars(state, s))).toEqual([3, 1, 0]);
  });
});

describe("daily fuel for ships (05-supply-transport §7, 04-economy §2)", () => {
  it("ships burn fuel at the start of each of their owner's turns: 1 a day for big ships, 2 for thirsty Destroyers (01-units §8a)", () => {
    const state = makeGame(["SS"], [u("battleship", 0, 0, { fuel: 50 }), u("destroyer", 0, 1, { fuel: 50 })]);
    const after = nextRound(state).state;
    expect(byId(after, 0)?.fuel).toBe(49);
    expect(byId(after, 1)?.fuel).toBe(48);
  });

  it("a ship that runs out of fuel doesn't sink: it stays where it is, stranded, and nobody scores a kill (05-supply-transport §7)", () => {
    const state = makeGame(["SS"], [u("destroyer", 0, 0, { fuel: 1 }), u("destroyer", 1, 1)]);
    const { state: after, events } = nextRound(state);
    expect(byId(after, 0)).toMatchObject({ fuel: 0, pos: P(0, 0) });
    expect(ofType(events, "unitStranded")).toEqual([{ type: "unitStranded", unitId: 0, pos: P(0, 0) }]);
    expect(ofType(events, "unitOutOfFuel")).toEqual([]);
    expect(byId(after, 1)?.kills).toBe(0);
  });

  it("a ship with no fuel can't move, but can still fight with the ammo it has, like a land unit (05-supply-transport §1, §7)", () => {
    const state = nextRound(makeGame(["SS"], [u("destroyer", 0, 0, { fuel: 1 }), u("destroyer", 1, 1)])).state;
    expect(moveDestinations(state, unit(state, 0))).toEqual([P(0, 0)]);
    expect(ofType(must(state, attack(0, 1)).events, "combat")).toHaveLength(1);
  });

  it("a stranded ship is announced once, on the turn its tank runs dry", () => {
    const stranded = nextRound(makeGame(["S"], [u("battleship", 0, 0, { fuel: 1 })])).state;
    const { state: after, events } = nextRound(stranded);
    expect(byId(after, 0)?.fuel).toBe(0);
    expect(ofType(events, "unitStranded")).toEqual([]);
  });

  it("a ship loses nothing on the day its tank runs dry, then 1 HP at the start of each of its turns while it stays dry (05-supply-transport §7)", () => {
    const dryToday = nextRound(makeGame(["S"], [u("battleship", 0, 0, { fuel: 1 })]));
    expect(byId(dryToday.state, 0)?.hp).toBe(100);
    expect(ofType(dryToday.events, "unitAdrift")).toEqual([]);
    const dayTwo = nextRound(dryToday.state);
    expect(byId(dayTwo.state, 0)?.hp).toBe(90);
    expect(ofType(dayTwo.events, "unitAdrift")).toEqual([{ type: "unitAdrift", unitId: 0, pos: P(0, 0), hp: 90 }]);
    expect(byId(nextRound(dayTwo.state).state, 0)?.hp).toBe(80);
  });

  it("a ship adrift with 1 HP left sinks, taking anything aboard with it; nobody scores a kill, but its owner counts the losses (05-supply-transport §7)", () => {
    const state = makeGame(["SS"], [u("landingCraft", 0, 0, { fuel: 0, hp: 8, cargo: [{ type: "infantry" }] }), u("destroyer", 1, 1)]);
    const { state: after, events } = nextRound(state);
    expect(byId(after, 0)).toBeUndefined();
    expect(ofType(events, "unitOutOfFuel").map((e) => (e as { unitId: number }).unitId)).toEqual([0]);
    expect(after.units.some((x) => x.type === "infantry")).toBe(false);
    expect(byId(after, 1)?.kills).toBe(0);
    expect(after.players[0]?.unitsLost).toEqual({ landingCraft: 1, infantry: 1 });
  });

  it("a dry ship next to its own Supply Ship keeps losing HP until the Supply action refuels it, and then loses no more (05-supply-transport §3, §7)", () => {
    const state = makeGame(["SS"], [u("destroyer", 0, 0, { fuel: 0 }), u("supplyShip", 0, 1)], { settings: { incomePerProperty: 0 } });
    const adrift = nextRound(state).state;
    expect(byId(adrift, 0)).toMatchObject({ hp: 90, fuel: 0 });
    const refuelled = must(adrift, order(1, [], { type: "supply" })).state;
    expect(byId(refuelled, 0)?.fuel).toBe(65);
    const { state: after, events } = nextRound(refuelled);
    expect(byId(after, 0)?.fuel).toBe(63);
    expect(ofType(events, "unitAdrift")).toEqual([]);
  });

  it("land units out of fuel never lose HP: only ships wear down adrift (05-supply-transport §7)", () => {
    const state = makeGame([".."], [u("mediumTank", 0, 0, { fuel: 0 })]);
    expect(byId(nextRound(nextRound(state).state).state, 0)?.hp).toBe(100);
  });

  it("a Carrier out of fuel can still launch its aircraft, which fly on their own fuel (05-supply-transport §10)", () => {
    const state = nextRound(makeGame(["SSS"], [u("carrier", 0, 0, { fuel: 1, cargo: [{ type: "fighter" }] })])).state;
    const carrier = unit(state, 0);
    expect(carrier.fuel).toBe(0);
    const launched = must(state, { type: "launch", carrierId: 0, unitId: carrier.cargo[0]?.id ?? -1, path: [P(1, 0), P(2, 0)], action: { type: "wait" } });
    expect(launched.state.units.find((x) => x.type === "fighter")?.pos).toEqual(P(2, 0));
  });

  it("aircraft still crash when their fuel runs out: only ships are spared (05-supply-transport §5)", () => {
    const state = makeGame(["SS"], [u("fighter", 0, 0, { fuel: 5 }), u("destroyer", 0, 1, { fuel: 2 })]);
    const { state: after, events } = nextRound(state);
    expect(byId(after, 0)).toBeUndefined();
    expect(ofType(events, "unitOutOfFuel").map((e) => (e as { unitId: number }).unitId)).toEqual([0]);
    expect(byId(after, 1)?.fuel).toBe(0);
  });

  it("a ship in its own port burns nothing, so it can't sink there", () => {
    const state = makeGame(["P"], [u("destroyer", 0, 0, { fuel: 1 })], { propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(65); // and the port refuels it
  });

  it("an enemy port doesn't service ships, so one parked there still burns fuel", () => {
    const state = makeGame(["P"], [u("destroyer", 0, 0, { fuel: 50 })], { propertyOwners: [{ pos: P(0, 0), owner: 1 }] });
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(48);
  });
});

describe("ports (04-economy §1, §5)", () => {
  const port = (units: UnitSetup[] = [], owner = 0) =>
    makeGame(["P.f"], units, { ...rich, propertyOwners: [{ pos: P(0, 0), owner }, { pos: P(2, 0), owner }] });

  it("ports build warships, which can't act until their owner's next turn", () => {
    const built = must(port(), { type: "build", unitType: "destroyer", pos: P(0, 0) });
    const ship = built.state.units.find((s) => s.type === "destroyer");
    expect(ship?.pos).toEqual(P(0, 0));
    expect(apply(built.state, wait(ship?.id ?? -1)).ok).toBe(false);
  });

  it("by default a port offers every ship, the Landing Craft, Carrier and Supply Ship included", () => {
    expect(buildOptions(port(), P(0, 0)).map((o) => o.type).sort()).toEqual(["battleship", "carrier", "destroyer", "landingCraft", "submarine", "supplyShip", "torpedoBoat"]);
  });

  it("ports build only ships, and factories never build ships", () => {
    const state = port();
    expect(buildProblem(state, "infantry", P(0, 0))).toMatch(/builds naval units/);
    expect(buildProblem(state, "destroyer", P(2, 0))).toMatch(/builds land units/);
  });

  it("ports repair and resupply ships", () => {
    const state = port([u("destroyer", 0, 0, { hp: 50, fuel: 10, ammo: 2 })]);
    // +2 HP on day 1, when the game starts with player 0's turn, and +2 again on their next turn.
    expect(byId(nextRound(state).state, 0)).toMatchObject({ hp: 90, fuel: 65, ammo: 9 });
  });

  it("repair costs 10% of the ship's cost per HP, as for land units", () => {
    const state = port([u("destroyer", 0, 0, { hp: 50 })]);
    const repaired = ofType(nextRound(state).events, "unitRepaired");
    expect(repaired).toEqual([{ type: "unitRepaired", unitId: 0, hp: 2, cost: 3200 }]); // Destroyer: 16,000
  });

  it("infantry can capture a port, but ships can't capture (05-supply-transport §7)", () => {
    const land = makeGame(["P."], [u("infantry", 0, 1)]);
    expect(ofType(must(land, order(0, [P(0, 0)], { type: "capture" })).events, "captureProgress")).toHaveLength(1);
    const sea = makeGame(["PS"], [u("destroyer", 0, 1)]);
    const result = apply(sea, order(0, [P(0, 0)], { type: "capture" }));
    expect(result.ok ? null : result.code).toBe("cannotCapture");
  });

  it("a Halftrack on the shore never resupplies a ship: only a port or a Supply Ship can (05-supply-transport §3, §7)", () => {
    const state = makeGame(["._S"], [u("halftrack", 0, 0), u("destroyer", 0, 2, { fuel: 10, ammo: 1 })]);
    expect(apply(state, order(0, [P(1, 0)], { type: "supply" }))).toMatchObject({ ok: false, code: "cannotSupply" });
    const parked = makeGame(["_S"], [u("halftrack", 0, 0), u("destroyer", 0, 1, { fuel: 10, ammo: 1 })]);
    expect(byId(nextRound(parked).state, 1)).toMatchObject({ ammo: 1 });
  });
});

describe("submarines (05-supply-transport §9)", () => {
  const rejection = (state: GameState, command: Command) => {
    const result = apply(state, command);
    return result.ok ? null : result.code;
  };

  it("a submarine starts surfaced", () => {
    const state = makeGame(["S"], [u("submarine", 0, 0)]);
    expect(unit(state, 0).submerged ?? false).toBe(false);
  });

  it("a submarine can move and then dive, and surface again on a later turn", () => {
    const state = makeGame(["SS"], [u("submarine", 0, 0)]);
    const dived = must(state, dive(0, [P(1, 0)]));
    expect(unit(dived.state, 0)).toMatchObject({ pos: P(1, 0), submerged: true, hasActed: true });
    expect(ofType(dived.events, "unitDived")).toEqual([{ type: "unitDived", unitId: 0 }]);
    const surfaced = must(nextRound(dived.state).state, surface(0, [P(0, 0)]));
    expect(unit(surfaced.state, 0).submerged ?? false).toBe(false);
    expect(ofType(surfaced.events, "unitSurfaced")).toEqual([{ type: "unitSurfaced", unitId: 0 }]);
  });

  it("only submarines can dive", () => {
    const state = makeGame(["S"], [u("destroyer", 0, 0)]);
    expect(rejection(state, dive(0))).toBe("cannotDive");
  });

  it("a submarine can't dive while submerged, or surface while surfaced", () => {
    const state = makeGame(["S"], [u("submarine", 0, 0)]);
    expect(rejection(state, surface(0))).toBe("cannotSurface");
    expect(rejection(nextRound(run(state, dive(0))).state, dive(0))).toBe("cannotDive");
  });

  it("a submerged submarine burns 10 fuel a day instead of 1 (05-supply-transport §9)", () => {
    const state = makeGame(["S"], [u("submarine", 0, 0, { fuel: 40 })]);
    expect(byId(nextRound(state).state, 0)?.fuel).toBe(39);
    expect(byId(nextRound(run(state, dive(0))).state, 0)?.fuel).toBe(30);
  });

  it("a submarine's tank holds 68 fuel, 6 days dived without moving (01-units §8a)", () => {
    expect(UNITS.submarine.maxFuel).toBe(68);
    expect(Math.floor(UNITS.submarine.maxFuel / UNITS.submarine.fuelPerDaySubmerged)).toBe(6);
  });

  it("a submerged submarine that runs out of fuel surfaces instead of sinking, so it can't lurk unseen forever (05-supply-transport §7)", () => {
    const state = makeGame(["SSS"], [u("submarine", 0, 0, { fuel: 5 }), u("destroyer", 1, 2)]);
    const { state: after, events } = nextRound(run(state, dive(0)));
    expect(byId(after, 0)).toMatchObject({ fuel: 0, submerged: false });
    expect(events.filter((e) => e.type === "unitSurfaced" || e.type === "unitStranded").map((e) => e.type)).toEqual(["unitSurfaced", "unitStranded"]);
  });

  it("a submarine with no fuel can't dive until it's refuelled (05-supply-transport §7)", () => {
    const state = makeGame(["S"], [u("submarine", 0, 0, { fuel: 0 })]);
    expect(rejection(state, dive(0))).toBe("cannotDive");
  });

  it("submerged fuel burn goes through the modifier layer", () => {
    const state = makeGame(["S"], [u("submarine", 0, 0, { fuel: 40 })], {
      modifiers: [{ source: "test", stat: "fuelPerDay", op: "add", value: 1 }],
    });
    expect(byId(nextRound(run(state, dive(0))).state, 0)?.fuel).toBe(29);
  });

  describe("who can hit a submerged submarine (03-combat §5c)", () => {
    // Player 0's submarine at (1,1), with Axis ships and a Bomber next to it and a Battleship 3 tiles off.
    const setup = () =>
      makeGame(["SSSSS", "SSSSS", "SSSSS"], [
        { type: "submarine", owner: 0, pos: P(1, 1) },
        { type: "torpedoBoat", owner: 1, pos: P(0, 1) },
        { type: "destroyer", owner: 1, pos: P(2, 1) },
        { type: "battleship", owner: 1, pos: P(4, 1) },
        { type: "bomber", owner: 1, pos: P(1, 0) },
        { type: "submarine", owner: 1, pos: P(1, 2) },
      ]);
    const canHit = (state: GameState, attackerId: number) => attackTargets(state, unit(state, attackerId), false).some((t) => t.id === 0);

    it("anything that can hit ships can attack a surfaced submarine", () => {
      const state = must(setup(), endTurn).state;
      expect([1, 2, 3, 4, 5].map((id) => canHit(state, id))).toEqual([true, true, true, true, true]);
    });

    it("only Destroyers and Submarines can attack a submerged submarine", () => {
      const state = must(run(setup(), dive(0)), endTurn).state;
      // Torpedo Boat, Destroyer, Battleship, Bomber, Submarine
      expect([1, 2, 3, 4, 5].map((id) => canHit(state, id))).toEqual([false, true, false, false, true]);
    });

    it("a unit that can't attack a submerged submarine can't hit back at one either", () => {
      const surfacedAttack = must(nextRound(setup()).state, attack(0, 1));
      expect(counterIn(surfacedAttack.events)).not.toBeNull();
      const submergedAttack = must(nextRound(run(setup(), dive(0))).state, attack(0, 1));
      expect(counterIn(submergedAttack.events)).toBeNull();
    });

    it("a submerged submarine can still attack, and stays submerged", () => {
      const after = must(nextRound(run(setup(), dive(0))).state, attack(0, 1)).state;
      expect(unit(after, 0).submerged).toBe(true);
    });

    it("a Destroyer attacking a submerged submarine still takes its return fire", () => {
      const result = must(must(run(setup(), dive(0)), endTurn).state, attack(2, 0));
      expect(counterIn(result.events)).not.toBeNull();
    });
  });

  it("submarines attack ships only, never land units", () => {
    const state = makeGame(["S_"], [u("submarine", 0, 0), u("infantry", 1, 1)]);
    expect(attackTargets(state, unit(state, 0), false)).toEqual([]);
  });
});

describe("naval gunnery (01-units §4, 03-combat §2)", () => {
  it("a Battleship shells targets 2 to 6 tiles away", () => {
    const state = makeGame(["S.......", "S......."], [
      u("battleship", 0, 0),
      u("infantry", 1, 1),
      u("infantry", 1, 2),
      u("infantry", 1, 6),
      u("infantry", 1, 7),
    ]);
    expect(attackTargets(state, unit(state, 0), false).map((t) => t.pos.x)).toEqual([2, 6]);
  });

  it("a Battleship can't move and fire in the same turn", () => {
    const state = makeGame(["SS..."], [u("battleship", 0, 0), u("infantry", 1, 3)]);
    expect(apply(state, attack(0, 1, [P(1, 0)])).ok).toBe(false);
  });
});
