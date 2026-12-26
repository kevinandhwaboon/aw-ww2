import { describe, expect, it } from "vitest";
import { chooseCommand, greedyAi, scoreUnitCommands } from "../src/ai/greedy";
import { EASY_WEIGHTS, GREEDY_WEIGHTS, weightsFor } from "../src/ai/weights";
import type { MapPlan } from "../src/ai/mapPlan";
import { aiStep, COMMAND_LIMIT, makeView, playMatch, type AiPlayer } from "../src/ai/player";
import { apply } from "../src/engine/apply";
import type { Command } from "../src/engine/commands";
import { baseDamage } from "../src/engine/data/damage";
import { UNITS, type UnitTypeId } from "../src/engine/data/units";
import { legalCommands } from "../src/engine/legal";
import type { Point } from "../src/engine/map";
import { parseScenario } from "../src/engine/scenario";
import { createGame, type UnitSetup } from "../src/engine/setup";
import { propertyAt, type GameState, type Unit } from "../src/engine/state";
import { SCENARIOS } from "../src/scenarios";
import twinBridges from "./fixtures/maps/twin-bridges.json";
import { makeGame } from "./helpers";

const P = (x: number, y: number): Point => ({ x, y });
const greedy = greedyAi();

/** The unit of this type and owner (there's only one in these scenarios). */
function find(state: GameState, type: Unit["type"], owner: number): Unit {
  const unit = state.units.find((u) => u.type === type && u.owner === owner);
  if (!unit) throw new Error(`no ${type} for player ${owner}`);
  return unit;
}

function destination(state: GameState, command: Command): Point | null {
  if (command.type !== "move") return null;
  return command.path[command.path.length - 1] ?? state.units.find((u) => u.id === command.unitId)?.pos ?? null;
}

/** Lets the Greedy AI play the current player's whole turn; returns the state and what it sent. */
/** Has every unit of the current player wait in place, so the next command is a build or End Turn. */
function waitAll(start: GameState): GameState {
  let state = start;
  for (const unit of start.units.filter((u) => u.owner === start.currentPlayer)) {
    const next = apply(state, { type: "move", unitId: unit.id, path: [], action: { type: "wait" } });
    if (next.ok) state = next.state;
  }
  return state;
}

/** Three infantry of ours, enough capture-capable units that building isn't forced to infantry. */
const threeInfantry = (y: number) => [1, 2, 3].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, y) }));

/** What the AI builds next, once its units have acted. */
function nextBuild(state: GameState): UnitTypeId | null {
  const command = chooseCommand(waitAll(state));
  return command.type === "build" ? command.unitType : null;
}

async function playTurn(start: GameState): Promise<{ state: GameState; commands: Command[] }> {
  let state = start;
  const commands: Command[] = [];
  for (let sent = 0; ; sent++) {
    const step = await aiStep(state, greedy, sent);
    expect(step.bug).toBeNull();
    commands.push(step.command);
    state = step.state;
    if (step.command.type === "endTurn") return { state, commands };
  }
}

describe("the AI interface (09-ai §2–3)", () => {
  it("an AI sees the whole game except the luck generator, so it can't predict luck rolls", () => {
    const state = makeGame(["...."], [{ type: "infantry", owner: 0, pos: P(0, 0) }]);
    const view = makeView(state);
    expect(view.state.rng).not.toBe(state.rng);
    expect({ ...view.state, rng: state.rng }).toEqual(state);
    expect(view.me).toBe(0);
  });

  it("an AI is offered exactly the commands a human could send, ending with End Turn", () => {
    const state = makeGame(["f..."], [{ type: "infantry", owner: 0, pos: P(1, 0) }], {
      propertyOwners: [{ pos: P(0, 0), owner: 0 }],
    });
    const commands = makeView(state).legalCommands();
    expect(commands.at(-1)).toEqual({ type: "endTurn" });
    for (const command of commands) expect(apply(state, command).ok).toBe(true);
  });

  it("an AI that sends a rejected command has its turn ended, and it's reported as an AI bug", async () => {
    const state = makeGame(["...."], [{ type: "infantry", owner: 0, pos: P(0, 0) }]);
    const broken: AiPlayer = { name: "Broken", chooseCommand: () => ({ type: "move", unitId: 99, path: [], action: { type: "wait" } }) };
    const step = await aiStep(state, broken, 0);
    expect(step.command).toEqual({ type: "endTurn" });
    expect(step.state.currentPlayer).toBe(1);
    expect(step.bug).toMatch(/rejected/);
  });

  it("an AI that crashes has its turn ended, and it's reported as an AI bug", async () => {
    const state = makeGame(["...."], [{ type: "infantry", owner: 0, pos: P(0, 0) }]);
    const crashing: AiPlayer = { name: "Crashing", chooseCommand: () => { throw new Error("oops"); } };
    const step = await aiStep(state, crashing, 0);
    expect(step.state.currentPlayer).toBe(1);
    expect(step.bug).toMatch(/oops/);
  });

  it(`an AI that sends ${COMMAND_LIMIT} commands in one turn without ending it has its turn ended for it`, async () => {
    const state = makeGame(["...."], [{ type: "infantry", owner: 0, pos: P(0, 0) }]);
    const step = await aiStep(state, greedy, COMMAND_LIMIT);
    expect(step.command).toEqual({ type: "endTurn" });
    expect(step.bug).toMatch(/without ending its turn/);
  });
});

describe("the Greedy AI (09-ai §4)", () => {
  it("takes a free kill", () => {
    const state = makeGame(["....."], [
      { type: "infantry", owner: 0, pos: P(0, 0) },
      { type: "infantry", owner: 1, pos: P(3, 0), hp: 10 },
    ]);
    const target = find(state, "infantry", 1);
    expect(chooseCommand(state)).toMatchObject({ type: "move", action: { type: "attack", target: target.id } });
  });

  it("hits the more expensive of two targets", () => {
    const state = makeGame([".....", ".....", "....."], [
      { type: "mediumTank", owner: 0, pos: P(2, 1) },
      { type: "infantry", owner: 1, pos: P(0, 0) },
      { type: "artillery", owner: 1, pos: P(4, 2) },
    ]);
    const artillery = find(state, "artillery", 1);
    expect(chooseCommand(state)).toMatchObject({ action: { type: "attack", target: artillery.id } });
  });

  it("doesn't attack when the trade is clearly bad: infantry leaves a Heavy Tank alone", () => {
    const state = makeGame([".....", ".....", "....."], [
      { type: "infantry", owner: 0, pos: P(1, 1) },
      { type: "heavyTank", owner: 1, pos: P(2, 1) },
    ]);
    const command = chooseCommand(state);
    expect(command.type === "move" && command.action.type).not.toBe("attack");
  });

  it("captures an undefended HQ and wins the game", async () => {
    const state = makeGame(["Q....Q"], [{ type: "infantry", owner: 0, pos: P(3, 0) }], {
      propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(5, 0), owner: 1 }],
    });
    const result = await playMatch(state, [greedy, greedy], 10);
    expect(result.bugs).toEqual([]);
    expect(result.state.result).toMatchObject({ winners: [0], reason: "hqCapture" });
  });

  it("sends capturers to different properties rather than all to the same one", async () => {
    const state = makeGame(["C.....C", ".......", "Q.....Q"], [
      { type: "infantry", owner: 0, pos: P(3, 0) },
      { type: "infantry", owner: 0, pos: P(3, 2) },
    ], { propertyOwners: [{ pos: P(0, 2), owner: 1 }, { pos: P(6, 2), owner: 1 }] });
    const { state: after } = await playTurn(state);
    const capturing = after.properties.filter((p) => p.capturingUnit !== null || p.owner === 0);
    expect(capturing.length).toBe(2);
  });

  it("retreats to a property it owns for repairs at 3 HP or less", () => {
    const state = makeGame(["C.....", "......", "......"], [
      { type: "mediumTank", owner: 0, pos: P(4, 1), hp: 30 },
      { type: "infantry", owner: 1, pos: P(5, 2) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    expect(destination(state, chooseCommand(state))).toEqual(P(0, 0));
  });

  it("an aircraft low on fuel heads back to its airfield", () => {
    const state = makeGame(["A.........", ".........."], [
      { type: "fighter", owner: 0, pos: P(9, 1), fuel: 20 },
      { type: "fighter", owner: 1, pos: P(9, 0) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    expect(destination(state, chooseCommand(state))?.x).toBeLessThan(9);
  });

  it("an infantry squad far from any property boards a ready Halftrack, which carries it forward", async () => {
    const state = makeGame(["=================C"], [
      { type: "infantry", owner: 0, pos: P(0, 0) },
      { type: "halftrack", owner: 0, pos: P(1, 0) },
    ]);
    const { commands, state: after } = await playTurn(state);
    expect(commands.some((c) => c.type === "move" && c.action.type === "load")).toBe(true);
    const halftrack = find(after, "halftrack", 0);
    const infantry = after.units.find((u) => u.type === "infantry") ?? halftrack.cargo[0];
    expect(infantry?.pos.x).toBeGreaterThan(3);
  });

  it("builds capture-capable infantry first when it has too few units that can capture", () => {
    const state = makeGame(["f...C"], [{ type: "mediumTank", owner: 1, pos: P(3, 0) }], {
      players: [{ name: "Allies", nation: "us", funds: 20000 }, { name: "Axis", nation: "germany" }],
      propertyOwners: [{ pos: P(0, 0), owner: 0 }],
    });
    const command = chooseCommand(state);
    expect(command).toMatchObject({ type: "build", pos: P(0, 0) });
    expect(command.type === "build" && UNITS[command.unitType].canCapture).toBe(true);
  });

  it("with enough infantry, builds what hits the enemy's army hardest: anti-tank against Heavy Tanks", () => {
    const state = makeGame(["f.....", "......"], [
      { type: "infantry", owner: 0, pos: P(1, 1), hp: 100 },
      { type: "infantry", owner: 0, pos: P(2, 1) },
      { type: "infantry", owner: 0, pos: P(3, 1) },
      { type: "heavyTank", owner: 1, pos: P(5, 0) },
      { type: "heavyTank", owner: 1, pos: P(5, 1) },
    ], {
      players: [{ name: "Allies", nation: "us", funds: 20000 }, { name: "Axis", nation: "germany" }],
      propertyOwners: [{ pos: P(0, 0), owner: 0 }],
    });
    let current = state;
    for (const unit of state.units.filter((u) => u.owner === 0)) {
      const next = apply(current, { type: "move", unitId: unit.id, path: [], action: { type: "wait" } });
      if (next.ok) current = next.state;
    }
    const command = chooseCommand(current);
    expect(command.type).toBe("build");
    if (command.type !== "build") return;
    expect(UNITS[command.unitType].canCapture).toBe(false);
    expect(baseDamage(command.unitType, "heavyTank")?.base ?? 0).toBeGreaterThanOrEqual(50);
  });

  it("with no stranded units to collect, a Landing Craft stays where it is and none is built", () => {
    const state = makeGame(["P.SSS", "SSSSS"], [{ type: "landingCraft", owner: 0, pos: P(2, 0) }], {
      players: [{ name: "Allies", nation: "us", funds: 50000, buildable: ["landingCraft"] }, { name: "Axis", nation: "germany" }],
      propertyOwners: [{ pos: P(0, 0), owner: 0 }],
    });
    expect(chooseCommand(state)).toMatchObject({ type: "move", path: [], action: { type: "wait" } });
    const after = apply(state, { type: "move", unitId: 0, path: [], action: { type: "wait" } });
    expect(after.ok && chooseCommand(after.state)).toEqual({ type: "endTurn" });
  });

  it("every command it sends is legal (09-ai §1)", () => {
    const state = makeGame(["f.C.F.=.C", ".F.ob..C.", "C..HX=.F.", ".=.C..F.f"], [
      { type: "infantry", owner: 0, pos: P(1, 0) },
      { type: "mediumTank", owner: 0, pos: P(0, 1) },
      { type: "artillery", owner: 0, pos: P(1, 1) },
      { type: "halftrack", owner: 0, pos: P(2, 1) },
      { type: "infantry", owner: 1, pos: P(7, 3) },
      { type: "lightTank", owner: 1, pos: P(8, 2) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(8, 3), owner: 1 }] });
    let current = state;
    for (let i = 0; i < 200 && !current.result; i++) {
      const command = chooseCommand(current);
      expect(legalCommands(current)).toContainEqual(command);
      const result = apply(current, command);
      if (!result.ok) throw new Error(result.message);
      current = result.state;
    }
  });
});

describe("Greedy v2: threat-aware production (09-ai §4a)", () => {
  const rich = { players: [{ name: "Allies", nation: "us" as const, funds: 30000 }, { name: "Axis", nation: "germany" as const }] };
  const ownFactory = { propertyOwners: [{ pos: P(0, 0), owner: 0 }] };
  const wide = (rows: number) => Array.from({ length: rows }, (_, y) => (y === 0 ? "f" : ".") + ".".repeat(23));

  it("builds anti-air when an enemy Bomber is near its factory, even with six Heavy Tanks far away", () => {
    const state = makeGame(wide(3), [
      ...threeInfantry(2),
      { type: "bomber", owner: 1, pos: P(4, 0) },
      ...[0, 1, 2].flatMap((y) => [22, 23].map((x) => ({ type: "heavyTank" as const, owner: 1, pos: P(x, y) }))),
    ], { ...rich, ...ownFactory });
    const built = nextBuild(state);
    expect(built).not.toBeNull();
    expect(baseDamage(built ?? "infantry", "bomber")?.base ?? 0).toBeGreaterThanOrEqual(50);
  });

  it("a threat near the factory counts more than one far away: a Heavy Tank on the doorstep beats a distant Bomber", () => {
    const state = makeGame(wide(3), [
      ...threeInfantry(2),
      { type: "heavyTank", owner: 1, pos: P(4, 0) },
      { type: "bomber", owner: 1, pos: P(23, 2) },
    ], { ...rich, ...ownFactory });
    const built = nextBuild(state);
    expect(baseDamage(built ?? "infantry", "heavyTank")?.base ?? 0).toBeGreaterThanOrEqual(50);
  });

  it("doesn't build anti-air for a Bomber that two Mobile AA by the factory already cover: it answers the tank instead", () => {
    const units = [
      ...threeInfantry(2),
      { type: "bomber" as const, owner: 1, pos: P(5, 0) },
      { type: "mediumTank" as const, owner: 1, pos: P(6, 1) },
    ];
    const uncovered = nextBuild(makeGame(wide(3), units, { ...rich, ...ownFactory }));
    expect(baseDamage(uncovered ?? "infantry", "bomber")?.base ?? 0).toBeGreaterThanOrEqual(50);

    const twoMobileAA = [P(1, 1), P(0, 1)].map((pos) => ({ type: "mobileAA" as const, owner: 0, pos }));
    const covered = nextBuild(makeGame(wide(3), [...units, ...twoMobileAA], { ...rich, ...ownFactory }));
    expect(covered).not.toBeNull();
    expect(baseDamage(covered ?? "infantry", "bomber")).toBeNull();
    expect(baseDamage(covered ?? "infantry", "mediumTank")?.base ?? 0).toBeGreaterThanOrEqual(50);
  });

  it("a port only builds ships against enemies it can reach by sea: none from a lake", () => {
    // Our port at the right end; the enemy Destroyer sails the sea on the left.
    const lake = ["SSSS..............PS", "SSSS...............S"];
    const open = ["SSSSSSSSSSSSSSSSSSPS", "SSSS...............S"];
    const setup = { ...rich, propertyOwners: [{ pos: P(18, 0), owner: 0 }] };
    const destroyer = [{ type: "destroyer" as const, owner: 1, pos: P(0, 0) }];
    expect(chooseCommand(makeGame(lake, destroyer, setup))).toEqual({ type: "endTurn" });
    expect(chooseCommand(makeGame(open, destroyer, setup))).toMatchObject({ type: "build", pos: P(18, 0) });
  });

  it("a factory an enemy could reach soon always builds something, even when nothing trades well", () => {
    const infantryOnly = { players: [{ name: "Allies", nation: "us" as const, funds: 30000, buildable: ["infantry" as const] }, { name: "Axis", nation: "germany" as const }] };
    const far = makeGame(wide(3), [...threeInfantry(2), { type: "heavyTank", owner: 1, pos: P(23, 0) }], { ...infantryOnly, ...ownFactory });
    expect(nextBuild(far)).toBeNull();
    const near = makeGame(wide(3), [...threeInfantry(2), { type: "heavyTank", owner: 1, pos: P(5, 0) }], { ...infantryOnly, ...ownFactory });
    expect(nextBuild(near)).toBe("infantry");
  });

  it("with plenty of funds and one factory, buys a strong unit rather than the cheapest", () => {
    const state = makeGame(wide(3), [
      ...threeInfantry(2),
      { type: "mediumTank", owner: 1, pos: P(23, 0) },
      { type: "mediumTank", owner: 1, pos: P(23, 1) },
    ], { players: [{ name: "Allies", nation: "us", funds: 50000 }, { name: "Axis", nation: "germany" }], ...ownFactory });
    const built = nextBuild(state);
    expect(built).not.toBeNull();
    expect(UNITS[built ?? "infantry"].cost).toBeGreaterThanOrEqual(6000);
  });

  it("moves a unit off its own factory so it can build there", () => {
    const state = makeGame(["f....", "....."], [
      { type: "infantry", owner: 0, pos: P(0, 0) },
      { type: "infantry", owner: 1, pos: P(1, 0), hp: 40 },
    ], ownFactory);
    const command = chooseCommand(state);
    expect(command).toMatchObject({ type: "move", action: { type: "attack" } });
    expect(destination(state, command)).not.toEqual(P(0, 0));
  });
});

describe("Greedy v2: landings, drops and carriers (09-ai §4b)", () => {
  const twoIslands = ["..._SSSS_..Q", "..._SSSS_..."];
  const enemyHq = { propertyOwners: [{ pos: P(11, 0), owner: 1 }] };
  const unloads = (commands: readonly Command[]) => commands.flatMap((c) => (c.type === "move" && c.action.type === "unload" ? [c.action] : []));

  it("a stranded infantry squad boards a Landing Craft, is carried across and landed, and takes the enemy HQ", async () => {
    const state = makeGame(twoIslands, [
      { type: "infantry", owner: 0, pos: P(0, 0) },
      { type: "landingCraft", owner: 0, pos: P(5, 1) },
    ], enemyHq);
    const result = await playMatch(state, [greedy, greedy], 12);
    expect(result.bugs).toEqual([]);
    expect(result.state.result).toMatchObject({ winners: [0], reason: "hqCapture" });
  });

  it("a Landing Craft waits for a second unit that can reach it soon, then lands both in one action", async () => {
    const state = makeGame(twoIslands, [
      { type: "infantry", owner: 0, pos: P(2, 0) },
      { type: "infantry", owner: 0, pos: P(0, 1) },
      { type: "landingCraft", owner: 0, pos: P(3, 0) },
    ], enemyHq);
    const dayOne = await playMatch(state, [greedy, greedy], 1);
    const waitingCraft = find(dayOne.state, "landingCraft", 0);
    expect(waitingCraft.pos).toEqual(P(3, 0));
    expect(waitingCraft.cargo.length).toBe(1);

    const later = await playMatch(state, [greedy, greedy], 8);
    expect(later.bugs).toEqual([]);
    expect(unloads(later.commands).some((u) => u.second !== undefined)).toBe(true);
    expect(later.state.units.filter((u) => u.type === "infantry" && u.pos.x >= 9).length).toBe(2);
  });

  it("a unit with something still to do on its own island doesn't board", async () => {
    const state = makeGame(["C.._SSSS_..Q", "..._SSSS_..."], [
      { type: "infantry", owner: 0, pos: P(2, 0) },
      { type: "landingCraft", owner: 0, pos: P(3, 0) },
    ], enemyHq);
    const { commands } = await playTurn(state);
    expect(commands.some((c) => c.type === "move" && c.action.type === "load")).toBe(false);
  });

  it("builds a Landing Craft at its port when its troops have no way across by land, and not when they can walk", () => {
    const setup = { players: [{ name: "Allies", nation: "us" as const, funds: 30000 }, { name: "Axis", nation: "germany" as const }], propertyOwners: [{ pos: P(3, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }] };
    const troops = [0, 1, 2].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, 1) }));
    expect(nextBuild(makeGame(["...PSSSS_..Q", "..._SSSS_..."], troops, setup))).toBe("landingCraft");
    expect(nextBuild(makeGame(["...PSSSS_..Q", "............"], troops, setup))).not.toBe("landingCraft");
  });

  it("keeps its funds for a Landing Craft it can't afford yet, rather than spending them at the factory", () => {
    const setup = { players: [{ name: "Allies", nation: "us" as const, funds: 9000 }, { name: "Axis", nation: "germany" as const }], propertyOwners: [{ pos: P(3, 0), owner: 0 }, { pos: P(0, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }] };
    const troops = [0, 1, 2].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, 1) }));
    const state = makeGame(["f..PSSSS_..Q", "..._SSSS_..."], [...troops, { type: "mediumTank", owner: 1, pos: P(10, 1) }], setup);
    expect(nextBuild(state)).toBeNull();
  });

  it("builds an army to ship overseas: with Landing Craft enough, the factory answers enemy tanks across the water", () => {
    const setup = { players: [{ name: "Allies", nation: "us" as const, funds: 20000 }, { name: "Axis", nation: "germany" as const }], propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }] };
    const state = makeGame(["f.._SSSS_..Q", "..._SSSS_..."], [
      ...[0, 1, 2].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, 1) })),
      { type: "landingCraft", owner: 0, pos: P(4, 0) },
      { type: "landingCraft", owner: 0, pos: P(4, 1) },
      { type: "mediumTank", owner: 1, pos: P(10, 0) },
      { type: "mediumTank", owner: 1, pos: P(10, 1) },
    ], setup);
    const built = nextBuild(state);
    expect(built).not.toBeNull();
    expect(UNITS[built ?? "infantry"].category).toBe("land");
    expect(baseDamage(built ?? "infantry", "mediumTank")?.base ?? 0).toBeGreaterThanOrEqual(50);
  });

  it("infantry boards a Transport Aircraft at its airfield, is dropped beside the enemy HQ and takes it", async () => {
    const state = makeGame(["A...SSSS...Q", "....SSSS...."], [
      { type: "infantry", owner: 0, pos: P(1, 0) },
      { type: "transportAircraft", owner: 0, pos: P(0, 0) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }] });
    const result = await playMatch(state, [greedy, greedy], 8);
    expect(result.bugs).toEqual([]);
    expect(result.state.result).toMatchObject({ winners: [0], reason: "hqCapture" });
    expect(unloads(result.commands).length).toBe(1);
  });

  it("builds a Transport Aircraft at its airfield for infantry cut off by water, when it has none", () => {
    const setup = { players: [{ name: "Allies", nation: "us" as const, funds: 30000 }, { name: "Axis", nation: "germany" as const }], propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }] };
    const troops = [1, 2, 3].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, 1) }));
    expect(nextBuild(makeGame(["A...SSSS...Q", "....SSSS...."], troops, setup))).toBe("transportAircraft");
    const withOne = [...troops, { type: "transportAircraft" as const, owner: 0, pos: P(3, 0) }];
    expect(nextBuild(makeGame(["A...SSSS...Q", "....SSSS...."], withOne, setup))).not.toBe("transportAircraft");
  });

  it("an aircraft heads home while it still has fuel for the trip, counting the daily burn on the way", () => {
    // 18 tiles from its airfield: 36 fuel to fly, plus 2 days' burn of 5. With 55 it must turn back now.
    const state = makeGame(["A" + ".".repeat(39)], [
      { type: "fighter", owner: 0, pos: P(18, 0), fuel: 55 },
      { type: "fighter", owner: 1, pos: P(39, 0) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    expect(destination(state, chooseCommand(state))?.x).toBeLessThan(18);
  });

  it("a ship doesn't sail on past the point it could still get home from", () => {
    // 14 tiles from port with 30 fuel: 4 more tiles out still leaves enough to return, 5 doesn't.
    const state = makeGame(["P" + "S".repeat(39)], [
      { type: "torpedoBoat", owner: 0, pos: P(14, 0), fuel: 30 },
      { type: "destroyer", owner: 1, pos: P(39, 0) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    const x = destination(state, chooseCommand(state))?.x ?? 99;
    expect(x).toBeGreaterThan(14);
    expect(x).toBeLessThanOrEqual(18);
  });

  const sea = (width: number) => ["S".repeat(width), "S".repeat(width), "S".repeat(width)];
  const carrier = (pos: Point) => ({ type: "carrier" as const, owner: 0, pos, cargo: [{ type: "torpedoBomber" as const }] });

  it("a Carrier launches its Torpedo Bomber at an enemy Battleship within reach", () => {
    const state = makeGame(sea(10), [carrier(P(0, 1)), { type: "battleship", owner: 1, pos: P(5, 1) }]);
    const battleship = find(state, "battleship", 1);
    expect(chooseCommand(state)).toMatchObject({ type: "launch", action: { type: "attack", target: battleship.id } });
  });

  it("with nothing in reach it keeps its aircraft aboard and the Carrier sails closer, stopping short of the enemy", async () => {
    const state = makeGame(sea(24), [carrier(P(0, 1)), { type: "battleship", owner: 1, pos: P(23, 1) }]);
    const { commands, state: after } = await playTurn(state);
    expect(commands.some((c) => c.type === "launch")).toBe(false);
    const moved = find(after, "carrier", 0);
    expect(moved.pos.x).toBeGreaterThan(0);
    expect(moved.cargo.length).toBe(1);
  });

  it("an aircraft out of ammo lands on a Carrier with room", () => {
    const state = makeGame(sea(24), [
      { type: "torpedoBomber", owner: 0, pos: P(4, 1), ammo: 0 },
      { type: "carrier", owner: 0, pos: P(1, 1) },
      { type: "battleship", owner: 1, pos: P(23, 1) },
    ]);
    const command = chooseCommand(state);
    expect(command).toMatchObject({ type: "move", action: { type: "load" } });
    expect(destination(state, command)).toEqual(P(1, 1));
  });
});

describe("Greedy v3: coordination, fuel and difficulty (09-ai §4c)", () => {
  /** The score of this unit's attack on that target from where it stands. */
  const attackScore = (state: GameState, unit: Unit, targetId: number, weights = GREEDY_WEIGHTS) =>
    scoreUnitCommands(state, unit, weights).find((c) => c.command.path.length === 0 && c.command.action.type === "attack" && c.command.action.target === targetId)?.score ?? NaN;
  /** The score of this unit moving to that tile and waiting. */
  const waitScore = (state: GameState, unit: Unit, to: Point, weights = GREEDY_WEIGHTS) =>
    scoreUnitCommands(state, unit, weights).find((c) => c.command.action.type === "wait" && (c.command.path.at(-1) ?? unit.pos).x === to.x && (c.command.path.at(-1) ?? unit.pos).y === to.y)?.score ?? NaN;
  const acted = (state: GameState, id: number): GameState => ({ ...state, units: state.units.map((u) => (u.id === id ? { ...u, hasActed: true } : u)) });

  it("focus fire: hitting a unit is worth more when a friend who hasn't acted yet could finish it off", () => {
    const state = makeGame([".....", "....."], [
      { type: "infantry", owner: 0, pos: P(1, 0) },
      { type: "mediumTank", owner: 0, pos: P(1, 1) },
      { type: "infantry", owner: 1, pos: P(2, 0), hp: 60 },
    ], { settings: { luck: false } });
    const [infantry, tank, target] = state.units;
    if (!infantry || !tank || !target) throw new Error("setup");
    const together = attackScore(state, infantry, target.id);
    const alone = attackScore(acted(state, tank.id), infantry, target.id);
    expect(together - alone).toBeCloseTo(GREEDY_WEIGHTS.focusKillBonus * UNITS.infantry.cost);
  });

  it("artillery fires before a tank moves in, though the tank is the more valuable unit", () => {
    const state = makeGame(["......", "......"], [
      { type: "mediumTank", owner: 0, pos: P(1, 0) },
      { type: "artillery", owner: 0, pos: P(1, 1) },
      { type: "mediumTank", owner: 1, pos: P(4, 1) },
    ]);
    const first = chooseCommand(state);
    expect(first).toMatchObject({ type: "move", unitId: find(state, "artillery", 0).id, action: { type: "attack" } });
    const easyFirst = chooseCommand(state, EASY_WEIGHTS);
    expect(easyFirst).toMatchObject({ type: "move", unitId: find(state, "mediumTank", 0).id });
  });

  it("the look ahead: ending a move where the enemy can fire next turn costs a tenth of what the unit stands to lose there", () => {
    // The enemy Medium Tank at x=14 can reach x=8 and fire on x=7. Our artillery at x=5 can move to x=7 or stay back at x=6.
    // Road all the way, so no terrain stars soften the hit.
    const state = makeGame(["==============="], [
      { type: "artillery", owner: 0, pos: P(5, 0) },
      { type: "mediumTank", owner: 1, pos: P(14, 0) },
    ], { settings: { luck: false } });
    const artillery = find(state, "artillery", 0);
    const blind = { ...GREEDY_WEIGHTS, dangerWeight: 0 };
    expect(waitScore(state, artillery, P(6, 0))).toBeCloseTo(waitScore(state, artillery, P(6, 0), blind));
    const hit = baseDamage("mediumTank", "artillery")?.base ?? 0;
    const expected = GREEDY_WEIGHTS.dangerWeight * (hit / 100) * UNITS.artillery.cost;
    expect(waitScore(state, artillery, P(7, 0), blind) - waitScore(state, artillery, P(7, 0))).toBeCloseTo(expected);
  });

  it("far ahead, it presses: with an army worth twice the enemy's, the look ahead no longer counts", () => {
    const state = makeGame(["===============", "==============="], [
      { type: "artillery", owner: 0, pos: P(5, 0) },
      { type: "heavyTank", owner: 0, pos: P(0, 1) },
      { type: "mediumTank", owner: 1, pos: P(14, 0) },
    ], { settings: { luck: false } });
    const artillery = find(state, "artillery", 0);
    const blind = { ...GREEDY_WEIGHTS, dangerWeight: 0 };
    expect(waitScore(state, artillery, P(7, 0))).toBeCloseTo(waitScore(state, artillery, P(7, 0), blind));
  });

  it("a Torpedo Boat doesn't sail past the point of no return to hit a ship worth no more than itself", () => {
    // 14 tiles from port with 30 fuel, and an enemy Torpedo Boat 6 tiles further out.
    const state = makeGame(["P" + "S".repeat(39)], [
      { type: "torpedoBoat", owner: 0, pos: P(14, 0), fuel: 30 },
      { type: "torpedoBoat", owner: 1, pos: P(21, 0) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    const command = chooseCommand(state);
    expect(command.type === "move" && command.action.type).not.toBe("attack");
    const reckless = chooseCommand(state, { ...GREEDY_WEIGHTS, noReturnOwnValue: 0, noReturnPenalty: 0 });
    expect(reckless).toMatchObject({ type: "move", action: { type: "attack" } });
  });

  it("a ship low on fuel still moves toward its port, even with none to spare", () => {
    const state = makeGame(["P" + "S".repeat(39)], [
      { type: "torpedoBoat", owner: 0, pos: P(9, 0), fuel: 13 },
      { type: "destroyer", owner: 1, pos: P(39, 0) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    expect(destination(state, chooseCommand(state))?.x).toBeLessThan(9);
  });

  it("a port isn't built on while one of our ships is coming in to it for fuel", () => {
    const setup = { players: [{ name: "Allies", nation: "us" as const, funds: 30000 }, { name: "Axis", nation: "germany" as const }], propertyOwners: [{ pos: P(0, 0), owner: 0 }] };
    const units = (fuel: number) => [
      { type: "torpedoBoat" as const, owner: 0, pos: P(6, 0), fuel },
      { type: "destroyer" as const, owner: 1, pos: P(12, 0) },
    ];
    expect(nextBuild(makeGame(["P" + "S".repeat(12)], units(8), setup))).toBeNull();
    expect(nextBuild(makeGame(["P" + "S".repeat(12)], units(50), setup))).not.toBeNull();
  });

  it("a ship coming in for fuel keeps only the nearest port free: our other ports still build (09-ai §4l)", () => {
    // Two ports, both within two turns of a Torpedo Boat low on fuel: the nearer one is kept for it.
    const setup = {
      players: [{ name: "Allies", nation: "us" as const, funds: 30000 }, { name: "Axis", nation: "germany" as const }],
      propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(10, 0), owner: 0 }],
    };
    const state = makeGame(["P" + "S".repeat(9) + "P" + "S".repeat(6)], [
      { type: "torpedoBoat", owner: 0, pos: P(7, 0), fuel: 6 },
      { type: "destroyer", owner: 1, pos: P(16, 0) },
    ], setup);
    const build = chooseCommand(waitAll(state));
    expect(build).toMatchObject({ type: "build", pos: P(0, 0) });
  });

  it("an airfield whose cheapest aircraft isn't worth building still builds a better one the funds pay for, though it costs more than the site's share (09-ai §4n)", () => {
    // Two airfields share 30,000: 15,000 each, enough for a Dive Bomber but not a Fighter. A Dive
    // Bomber can't touch the enemy Bombers; a Fighter can.
    const state = makeGame(["A.A" + ".".repeat(17), ".".repeat(20)], [
      { type: "bomber", owner: 1, pos: P(18, 1) },
      { type: "bomber", owner: 1, pos: P(19, 1) },
    ], {
      players: [{ name: "Allies", nation: "us", funds: 30000, buildable: ["fighter", "diveBomber"] }, { name: "Axis", nation: "germany" }],
      propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(2, 0), owner: 0 }],
    });
    expect(nextBuild(state)).toBe("fighter");
  });

  it("however many aircraft are coming home, at most half our airfields are kept free for them: the rest still build (09-ai §4n)", () => {
    // Four airfields, a Fighter low on fuel beside each: before, every airfield was kept and nothing was built.
    const state = makeGame(["A.A.A.A" + ".".repeat(13), ".".repeat(20)], [
      ...[0, 2, 4, 6].map((x) => ({ type: "fighter" as const, owner: 0, pos: P(x, 1), fuel: 12 })),
      { type: "bomber", owner: 1, pos: P(19, 1) },
    ], {
      players: [{ name: "Allies", nation: "us", funds: 200000, buildable: ["fighter"] }, { name: "Axis", nation: "germany" }],
      propertyOwners: [0, 2, 4, 6].map((x) => ({ pos: P(x, 0), owner: 0 })),
    });
    let current = waitAll(state);
    const builtAt: Point[] = [];
    for (let command = chooseCommand(current); command.type === "build"; command = chooseCommand(current)) {
      builtAt.push(command.pos);
      const next = apply(current, command);
      if (!next.ok) throw new Error(next.message);
      current = next.state;
    }
    expect(builtAt).toHaveLength(2);
  });

  it("a map plan can steer what's built: a type it rules out is never built, and a bonus makes another the pick (22-campaign §6)", () => {
    const state = makeGame(["f" + ".".repeat(23), ".".repeat(24), ".".repeat(24)], [
      ...threeInfantry(2),
      { type: "mediumTank", owner: 1, pos: P(23, 0) },
      { type: "mediumTank", owner: 1, pos: P(23, 1) },
    ], { players: [{ name: "Allies", nation: "us", funds: 50000 }, { name: "Axis", nation: "germany" }], propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    const plain = nextBuild(state);
    if (!plain) throw new Error("builds nothing");
    const planned = (buildBonus: MapPlan["buildBonus"]) => {
      const command = chooseCommand(waitAll(state), GREEDY_WEIGHTS, { name: "test", ...(buildBonus ? { buildBonus } : {}) });
      return command.type === "build" ? command.unitType : null;
    };
    const without = planned((_s, type) => (type === plain ? -Infinity : 0));
    expect(without).not.toBeNull();
    expect(without).not.toBe(plain);
    expect(planned((_s, type) => (type === "mortar" ? 50000 : 0))).toBe("mortar");
  });

  it("an empty Landing Craft goes into our own port to collect stranded units", async () => {
    const state = makeGame(["..PSSSSS_..Q", "...SSSSS_..."], [
      { type: "infantry", owner: 0, pos: P(1, 0) },
      { type: "landingCraft", owner: 0, pos: P(4, 0) },
    ], { propertyOwners: [{ pos: P(2, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }] });
    const { state: after } = await playTurn(state);
    const craft = find(after, "landingCraft", 0);
    expect(craft.pos).toEqual(P(2, 0));
  });

  it("an empty Landing Craft with nobody to fetch sails back to wait by our factory, not off the enemy beach it landed on (09-ai §4q)", async () => {
    const state = makeGame(["f._SSSSSS_..Q"], [{ type: "landingCraft", owner: 0, pos: P(9, 0) }], {
      propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(12, 0), owner: 1 }],
    });
    const { state: after } = await playTurn(state);
    expect(find(after, "landingCraft", 0).pos.x).toBeLessThan(9);
    // The enemy's turn, then ours: home by the end of its second day's sailing.
    const home = (await playTurn((await playTurn(after)).state)).state;
    expect(find(home, "landingCraft", 0).pos).toEqual(P(2, 0));
  });

  it("the home garrison is the cheapest units, oldest first, so an Artillery next to the HQ still sails while two Infantry stay (09-ai §4q)", async () => {
    const state = makeGame(["Q..._SSSSS_..Q", "...._SSSSS_...", "...._SSSSS_..."], [
      { type: "artillery", owner: 0, pos: P(1, 0) },
      { type: "infantry", owner: 0, pos: P(2, 2) },
      { type: "infantry", owner: 0, pos: P(3, 2) },
      { type: "landingCraft", owner: 0, pos: P(4, 0) },
      { type: "landingCraft", owner: 1, pos: P(9, 2) },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(13, 0), owner: 1 }] });
    const { commands } = await playTurn(state);
    const loaded = commands.flatMap((c) => (c.type === "move" && c.action.type === "load" ? [state.units.find((u) => u.id === c.unitId)?.type] : []));
    expect(loaded).toEqual(["artillery"]);
  });

  it("a loaded Landing Craft nearer its landing than its port lands its troops rather than turning back for fuel", () => {
    // 3 tiles from the beach and 20 from port, with 15 fuel: not enough to land and get home, enough to land.
    const state = makeGame(["P" + "S".repeat(22) + "_.Q"], [
      { type: "landingCraft", owner: 0, pos: P(20, 0), fuel: 15, cargo: [{ type: "infantry" }] },
    ], { propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(25, 0), owner: 1 }] });
    const command = chooseCommand(state);
    expect(command).toMatchObject({ type: "move", action: { type: "unload", to: P(24, 0) } });
  });

  it("a Transport Aircraft doesn't take on infantry, and isn't built, for a drop it couldn't fly back from", async () => {
    const far = ["A." + "S".repeat(56) + ".Q", ".." + "S".repeat(56) + ".."];
    const setup = { players: [{ name: "Allies", nation: "us" as const, funds: 30000 }, { name: "Axis", nation: "germany" as const }], propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(59, 0), owner: 1 }] };
    const waiting = makeGame(far, [{ type: "infantry", owner: 0, pos: P(1, 0) }, { type: "transportAircraft", owner: 0, pos: P(0, 0) }], setup);
    const { commands } = await playTurn(waiting);
    expect(commands.some((c) => c.type === "move" && c.action.type === "load")).toBe(false);
    const troops = [P(1, 0), P(1, 1), P(0, 1)].map((pos) => ({ type: "infantry" as const, owner: 0, pos }));
    expect(nextBuild(makeGame(far, troops, setup))).not.toBe("transportAircraft");
  });

  const islands = ["...._SSSSS_..Q", "...._SSSSS_...", "...._SSSSS_..."];
  const enemyHq = { propertyOwners: [{ pos: P(13, 0), owner: 1 }] };

  it("massed landings: a loaded Landing Craft waits while another beside it is still loading, and they leave together", async () => {
    const state = makeGame(islands, [
      { type: "landingCraft", owner: 0, pos: P(4, 0), cargo: [{ type: "infantry" }, { type: "infantry" }] },
      { type: "landingCraft", owner: 0, pos: P(4, 2), cargo: [{ type: "infantry" }] },
      { type: "infantry", owner: 0, pos: P(0, 2) },
    ], enemyHq);
    const full = state.units.find((u) => u.cargo.length === 2);
    if (!full) throw new Error("setup");
    const dayOne = await playMatch(state, [greedy, greedy], 1);
    expect(dayOne.state.units.find((u) => u.id === full.id)?.pos).toEqual(P(4, 0));
    const dayTwo = await playMatch(state, [greedy, greedy], 2);
    const craft = dayTwo.state.units.filter((u) => u.type === "landingCraft");
    expect(craft.every((c) => c.pos.x > 4)).toBe(true);

    const easy = greedyAi(EASY_WEIGHTS);
    const alone = await playMatch(state, [easy, easy], 1);
    expect(alone.state.units.find((u) => u.id === full.id)?.pos.x).toBeGreaterThan(4);
  });

  it("escorts: a Destroyer with nothing to shoot nearby sails with a loaded Landing Craft, not off to a distant enemy", () => {
    const state = makeGame(["S".repeat(30), "S".repeat(30), "_".repeat(29) + "Q"], [
      { type: "landingCraft", owner: 0, pos: P(3, 0), cargo: [{ type: "infantry" }] },
      { type: "destroyer", owner: 0, pos: P(3, 1) },
      { type: "torpedoBoat", owner: 1, pos: P(29, 0) },
    ], { propertyOwners: [{ pos: P(29, 2), owner: 1 }] });
    const destroyer = find(state, "destroyer", 0);
    const best = scoreUnitCommands(state, destroyer)[0]?.command;
    const unescorted = scoreUnitCommands(state, destroyer, { ...GREEDY_WEIGHTS, escortsPerCraft: 0 })[0]?.command;
    // The craft makes for the beach along the bottom row, and its escort keeps to the row beside it;
    // without the escort rule the Destroyer heads along the top row for the enemy boat.
    expect(best && destination(state, best)?.y).toBe(1);
    expect(unescorted && destination(state, unescorted)?.y).toBe(0);
  });

  it("escorts: a Battleship isn't one, since it can't fire after moving; it goes for its own targets (09-ai §4c)", () => {
    const state = makeGame(["S".repeat(30), "S".repeat(30), "_".repeat(29) + "Q"], [
      { type: "landingCraft", owner: 0, pos: P(3, 0), cargo: [{ type: "infantry" }] },
      { type: "battleship", owner: 0, pos: P(3, 1) },
      { type: "torpedoBoat", owner: 1, pos: P(29, 0) },
    ], { propertyOwners: [{ pos: P(29, 2), owner: 1 }] });
    const battleship = find(state, "battleship", 0);
    const best = scoreUnitCommands(state, battleship)[0]?.command;
    const unescorted = scoreUnitCommands(state, battleship, { ...GREEDY_WEIGHTS, escortsPerCraft: 0 })[0]?.command;
    expect(best && destination(state, best)).toEqual(unescorted && destination(state, unescorted));
    expect(best && destination(state, best)?.x).toBeGreaterThan(3);
  });

  it("a garrison of two stays on the HQ's island when the enemy could invade, and nobody stays when it can't", async () => {
    const map = ["Q..._SSSSS_..Q", "...._SSSSS_...", "...._SSSSS_..."];
    const troops = [P(1, 0), P(1, 1), P(3, 0), P(3, 1)].map((pos) => ({ type: "infantry" as const, owner: 0, pos }));
    const craft = [P(4, 0), P(4, 1)].map((pos) => ({ type: "landingCraft" as const, owner: 0, pos }));
    const owners = { propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(13, 0), owner: 1 }] };
    const boarded = async (enemyBuilds: readonly UnitTypeId[], enemyUnits: Parameters<typeof makeGame>[1]) => {
      const state = makeGame(map, [...troops, ...craft, ...(enemyUnits ?? [])], {
        ...owners,
        players: [{ name: "Allies", nation: "us" }, { name: "Axis", nation: "germany", buildable: enemyBuilds }],
      });
      const { commands } = await playTurn(state);
      return commands.filter((c) => c.type === "move" && c.action.type === "load").length;
    };
    expect(await boarded(["infantry"], [{ type: "landingCraft", owner: 1, pos: P(9, 2) }])).toBe(2);
    expect(await boarded(["infantry"], [])).toBe(4);
  });

  it("Easy is the same AI without coordination: no focus fire, look ahead, waves, escorts or garrison", () => {
    expect(weightsFor("normal")).toBe(GREEDY_WEIGHTS);
    expect(weightsFor("easy")).toMatchObject({ focusKillBonus: 0, dangerWeight: 0, indirectFirst: false, waveSize: 1, escortsPerCraft: 0, garrisonSize: 0 });
    expect(greedyAi(weightsFor("easy")).name).toBe("Greedy (Easy)");
  });

  // The built-in maps are historical and lopsided, so their winner says more about the map than the
  // AI. These two fair test maps (no longer in the game) measure the AI itself.
  it("Normal beats Easy from either side on the fair test map Twin Bridges: at least 6 games of 8", async () => {
    // Bocage Country isn't used here: the same seat wins it whichever AI plays (09-ai §7).
    const normal = greedyAi(weightsFor("normal"));
    const easy = greedyAi(weightsFor("easy"));
    const scenario = parseScenario(twinBridges);
    let wins = 0;
    for (const seed of [1, 2, 3, 4]) {
      for (const seat of [0, 1]) {
        const state = createGame({ ...scenario.setup, seed });
        const result = await playMatch(state, state.players.map((p) => (p.id === seat ? normal : easy)), 60);
        expect(result.bugs).toEqual([]);
        if (result.state.result?.winners.includes(seat)) wins++;
      }
    }
    expect(wins).toBeGreaterThanOrEqual(6);
  }, 120_000);
});

describe("Greedy AI: building defenders while the enemy is still across the water (09-ai §4r)", () => {
  // Our factory on the left shore, the enemy's port and tanks on the right. We can't build ships.
  const rows = ["f........SSSSSSSSSSSS..P", ".........SSSSSSSSSSSS...", ".........SSSSSSSSSSSS..."];
  const landUnits: readonly UnitTypeId[] = ["infantry", "assaultInfantry", "lightTank", "mediumTank", "tankDestroyer", "artillery"];
  const setup = (funds: number, enemyBuilds: readonly UnitTypeId[]) => ({
    players: [{ name: "Allies", nation: "us" as const, funds, buildable: landUnits }, { name: "Axis", nation: "germany" as const, buildable: enemyBuilds }],
    propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(23, 0), owner: 1 }],
  });
  const tanks = [1, 2].flatMap((y) => [22, 23].map((x) => ({ type: "mediumTank" as const, owner: 1, pos: P(x, y) })));
  const units = [...threeInfantry(2), ...tanks];

  it("a factory with nothing to attack builds a strong defender against an army that could land, rather than nothing", () => {
    const state = waitAll(makeGame(rows, units, setup(30000, ["landingCraft"])));
    expect(chooseCommand(state, { ...GREEDY_WEIGHTS, buildDefenders: false })).toEqual({ type: "endTurn" });
    const command = chooseCommand(state);
    if (command.type !== "build") throw new Error(`built nothing: ${JSON.stringify(command)}`);
    expect(baseDamage(command.unitType, "mediumTank")?.base ?? 0).toBeGreaterThanOrEqual(50);
    expect(UNITS[command.unitType].cost).toBeGreaterThanOrEqual(6000);
  });

  it("an enemy with no way across is no reason to build defenders", () => {
    expect(chooseCommand(waitAll(makeGame(rows, units, setup(30000, ["infantry"]))))).toEqual({ type: "endTurn" });
  });

  it("a threatened factory that must build picks the best defender it can afford, not the cheapest unit", () => {
    // A Destroyer offshore threatens the factory; the tanks aboard the Landing Craft haven't landed yet.
    const offshore = [
      ...threeInfantry(2),
      { type: "destroyer" as const, owner: 1, pos: P(10, 0) },
      { type: "landingCraft" as const, owner: 1, pos: P(14, 1), cargo: [{ type: "mediumTank" as const }, { type: "mediumTank" as const }] },
    ];
    // No Artillery, which could shell the ships from the shore.
    const base = setup(30000, ["landingCraft"]);
    const noGuns = { ...base, players: base.players.map((p, i) => (i === 0 ? { ...p, buildable: landUnits.filter((t) => t !== "artillery") } : p)) };
    const state = waitAll(makeGame(rows, offshore, noGuns));
    const cost = (command: Command) => (command.type === "build" ? UNITS[command.unitType].cost : 0);
    expect(cost(chooseCommand(state, { ...GREEDY_WEIGHTS, buildDefenders: false }))).toBeLessThanOrEqual(3000);
    expect(cost(chooseCommand(state))).toBeGreaterThanOrEqual(6000);
  });

  it("defenders get only what's left: funds kept back for a Landing Craft stay kept back", () => {
    // Our own port wants a Landing Craft for troops with no way across, and can't afford it yet.
    const withPort = ["f...P....SSSSSSSSSSSS..P", "....S....SSSSSSSSSSSS...", "....SSSSSSSSSSSSSSSSS..."];
    const base = setup(8000, ["landingCraft"]);
    const state = waitAll(
      makeGame(withPort, [...[1, 2, 3].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, 1) })), { type: "infantry", owner: 0, pos: P(2, 0) }, { type: "infantry", owner: 0, pos: P(3, 0) }, ...tanks], {
        players: base.players.map((p, i) => (i === 0 ? { ...p, buildable: [...landUnits, "landingCraft"] } : p)),
        propertyOwners: [...base.propertyOwners, { pos: P(4, 0), owner: 0 }],
      }),
    );
    expect(chooseCommand(state)).toEqual({ type: "endTurn" });
  });

  it("Easy doesn't build defenders this way", () => {
    expect(EASY_WEIGHTS.buildDefenders).toBe(false);
  });
});

describe("Greedy v4: a mixed army and guarded objectives (09-ai §4d)", () => {
  const wide = Array.from({ length: 3 }, (_, y) => (y === 0 ? "f" : ".") + ".".repeat(23));
  const ownFactory = { propertyOwners: [{ pos: P(0, 0), owner: 0 }] };
  const players = (buildable: readonly UnitTypeId[], funds = 30000) => ({
    players: [{ name: "Allies", nation: "us" as const, funds, buildable }, { name: "Axis", nation: "germany" as const }],
  });
  const enemyTanks = [0, 1, 2].flatMap((y) => [22, 23].map((x) => ({ type: "heavyTank" as const, owner: 1, pos: P(x, y) })));
  const own = (type: UnitTypeId, count: number) => Array.from({ length: count }, (_, i) => ({ type, owner: 0, pos: P(1 + (i % 8), 1 + Math.floor(i / 8)) }));
  /** What the AI builds next with these weights, once its units have acted. */
  const builds = (state: GameState, weights = GREEDY_WEIGHTS): UnitTypeId | null => {
    const command = chooseCommand(waitAll(state), weights);
    return command.type === "build" ? command.unitType : null;
  };
  const unmixed = { ...GREEDY_WEIGHTS, mixWeight: 0, maxIndirectShare: 1, capturerShare: 0 };

  it("the more of a type it already has, the less another is worth: with six Tank Destroyers it builds something else", () => {
    const setup = { ...players(["infantry", "tankDestroyer", "artillery", "mediumTank"]), ...ownFactory };
    const army = [...own("infantry", 3), ...own("tankDestroyer", 6).map((u) => ({ ...u, pos: P(u.pos.x, 2) }))];
    const state = makeGame(wide, [...army, ...enemyTanks], setup);
    expect(builds(state, unmixed)).toBe("tankDestroyer");
    const mixed = builds(state);
    expect(mixed).not.toBeNull();
    expect(mixed).not.toBe("tankDestroyer");
  });

  it("no more indirect fire is built once it's a third of the land army", () => {
    const setup = { ...players(["infantry", "artillery", "lightTank"]), ...ownFactory };
    const army = [...own("infantry", 3), ...own("artillery", 3).map((u) => ({ ...u, pos: P(u.pos.x, 2) }))];
    const state = makeGame(wide, [...army, ...enemyTanks], setup);
    expect(builds(state, { ...GREEDY_WEIGHTS, mixWeight: 0, maxIndirectShare: 1 })).toBe("artillery");
    expect(builds(state, { ...GREEDY_WEIGHTS, mixWeight: 0 })).toBe("lightTank");
  });

  it("a Flak Gun isn't artillery: with a third of the army artillery, it's still built against Bombers (09-ai §4r)", () => {
    const setup = { ...players(["infantry", "artillery", "lightTank", "flakGun"]), ...ownFactory };
    const army = [...own("infantry", 3), ...own("artillery", 3).map((u) => ({ ...u, pos: P(u.pos.x, 2) }))];
    const bombers = [0, 1].map((y) => ({ type: "bomber" as const, owner: 1, pos: P(23, y) }));
    expect(builds(makeGame(wide, [...army, ...bombers], setup))).toBe("flakGun");
  });

  it("Flak Guns don't count towards the artillery cap: an army a third Flak Guns still builds Artillery (09-ai §4r)", () => {
    const setup = { ...players(["infantry", "artillery", "lightTank"]), ...ownFactory };
    const army = [...own("infantry", 3), ...own("flakGun", 3).map((u) => ({ ...u, pos: P(u.pos.x, 2) }))];
    expect(builds(makeGame(wide, [...army, ...enemyTanks], setup), { ...GREEDY_WEIGHTS, mixWeight: 0 })).toBe("artillery");
  });

  it("the artillery cap never forces a unit that isn't worth building: with only Infantry as the alternative, it builds Artillery (09-ai §4r)", () => {
    const setup = { ...players(["infantry", "artillery"]), ...ownFactory };
    const army = [...own("infantry", 3), ...own("artillery", 3).map((u) => ({ ...u, pos: P(u.pos.x, 2) }))];
    expect(builds(makeGame(wide, [...army, ...enemyTanks], setup))).toBe("artillery");
  });

  it("the minimum of capture-capable units grows with the army: a quarter of its land units", () => {
    const setup = { ...players(["infantry", "tankDestroyer"]), ...ownFactory };
    const army = [...own("infantry", 3), ...own("tankDestroyer", 13).map((u) => ({ ...u, pos: P(u.pos.x, u.pos.y === 1 ? 2 : 1) }))];
    const state = makeGame(wide, [...army.map((u, i) => ({ ...u, pos: P(1 + (i % 12), 1 + Math.floor(i / 12)) })), ...enemyTanks], setup);
    expect(builds(state, { ...GREEDY_WEIGHTS, mixWeight: 0, capturerShare: 0 })).toBe("tankDestroyer");
    expect(builds(state, { ...GREEDY_WEIGHTS, mixWeight: 0 })).toBe("infantry");
  });

  const atoll = ["C.._SSSS_..Q", "..._SSSS_..."];
  /** Our property at the top-left corner is one the Axis must capture to win. */
  const mustKeep = {
    victory: [{ type: "hqCapture" as const }, { type: "captureProperties" as const, side: "axis" as const, properties: [P(0, 0)] }],
    propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }],
  };

  it("the defenders of an objective the enemy must capture don't sail away, and one goes to stand on it", async () => {
    const setup = mustKeep;
    const state = makeGame(atoll, [
      { type: "infantry", owner: 0, pos: P(2, 0) },
      { type: "infantry", owner: 0, pos: P(2, 1) },
      { type: "landingCraft", owner: 0, pos: P(3, 0) },
    ], setup);
    const guarded = await playTurn(state);
    expect(guarded.commands.some((c) => c.type === "move" && c.action.type === "load")).toBe(false);
    expect(guarded.state.units.some((u) => u.type === "infantry" && u.pos.x === 0 && u.pos.y === 0)).toBe(true);

    const careless = chooseCommand(state, { ...GREEDY_WEIGHTS, guardObjectives: false });
    expect(careless).toMatchObject({ type: "move", action: { type: "load" } });
  });

  it("the guard on an objective stays put: it doesn't leave the property to chase an enemy", () => {
    const setup = mustKeep;
    const state = makeGame(["C....", "....."], [
      { type: "infantry", owner: 0, pos: P(0, 0) },
      { type: "infantry", owner: 1, pos: P(3, 0), hp: 20 },
    ], { ...setup, propertyOwners: [{ pos: P(0, 0), owner: 0 }] });
    expect(chooseCommand(state)).toMatchObject({ type: "move", path: [], action: { type: "wait" } });
    expect(chooseCommand(state, { ...GREEDY_WEIGHTS, guardObjectives: false })).toMatchObject({ type: "move", action: { type: "attack" } });
  });

  it("nobody stands on an airfield objective, so our own aircraft can still land there", () => {
    const setup = mustKeep;
    const state = makeGame(["A.._SSSS_..Q", "..._SSSS_..."], [{ type: "infantry", owner: 0, pos: P(1, 0) }], setup);
    expect(destination(state, chooseCommand(state))).not.toEqual(P(0, 0));
  });

  it("a loaded Landing Craft without the fuel for its trip refuels at a port first", () => {
    // On a beach one tile from our port with 10 fuel, and the landing 17 tiles away.
    const state = makeGame(["._P" + "S".repeat(17) + "_.Q", ".SS" + "S".repeat(17) + "S.."], [
      { type: "landingCraft", owner: 0, pos: P(1, 0), fuel: 10, cargo: [{ type: "infantry" }] },
    ], { propertyOwners: [{ pos: P(2, 0), owner: 0 }, { pos: P(22, 0), owner: 1 }] });
    expect(destination(state, chooseCommand(state))).toEqual(P(2, 0));
    const before = chooseCommand(state, { ...GREEDY_WEIGHTS, topUpTransports: false });
    expect(destination(state, before)).not.toEqual(P(2, 0));
  });

  it("an empty Landing Craft under half a tank refuels before it goes to collect anyone", () => {
    const state = makeGame(["._SP" + "S".repeat(8) + "_.Q", "..SS" + "S".repeat(8) + "S.."], [
      { type: "infantry", owner: 0, pos: P(0, 0) },
      { type: "landingCraft", owner: 0, pos: P(2, 1), fuel: 12 },
    ], { propertyOwners: [{ pos: P(3, 0), owner: 0 }, { pos: P(14, 0), owner: 1 }] });
    const craft = find(state, "landingCraft", 0);
    const best = scoreUnitCommands(state, craft)[0]?.command;
    expect(best && destination(state, best)).toEqual(P(3, 0));
  });

  it("midway: the US Marines stay on the atoll for the first three days", async () => {
    const scenario = SCENARIOS.find((s) => s.id === "midway");
    if (!scenario) throw new Error("no midway");
    const state = createGame({ ...scenario.setup, seed: 7 });
    const result = await playMatch(state, state.players.map(() => greedy), 3);
    expect(result.bugs).toEqual([]);
    let current = state;
    let boarded = 0;
    for (const command of result.commands) {
      const mover = command.type === "move" ? current.units.find((u) => u.id === command.unitId) : undefined;
      if (command.type === "move" && command.action.type === "load" && mover?.owner === 0 && UNITS[mover.type].category === "land") boarded++;
      const next = apply(current, command);
      if (!next.ok) throw new Error(next.message);
      current = next.state;
    }
    expect(boarded).toBe(0);
  }, 120_000);

  it("Easy doesn't mix its army or guard objectives", () => {
    expect(EASY_WEIGHTS).toMatchObject({ mixWeight: 0, maxIndirectShare: 1, capturerShare: 0, guardObjectives: false });
  });
});

describe("Greedy: Supply Ships (09-ai §4f, 05-supply-transport §3a)", () => {
  const sea = (width: number) => ["S".repeat(width), "S".repeat(width), "S".repeat(width)];
  const best = (state: GameState, unit: Unit) => scoreUnitCommands(state, unit)[0]?.command;

  it("a Supply Ship sails toward one of our ships that is low on fuel", () => {
    const state = makeGame(sea(40), [
      { type: "supplyShip", owner: 0, pos: P(2, 1) },
      { type: "destroyer", owner: 0, pos: P(14, 1), fuel: 30 },
      { type: "battleship", owner: 1, pos: P(39, 1) },
    ]);
    const command = best(state, find(state, "supplyShip", 0));
    expect(command && destination(state, command)?.x).toBe(7);
  });

  it("a Supply Ship goes to a ship that is already out of fuel before one that is only low (05-supply-transport §7)", () => {
    const state = makeGame(sea(40), [
      { type: "supplyShip", owner: 0, pos: P(20, 1) },
      { type: "destroyer", owner: 0, pos: P(26, 1), fuel: 10 },
      { type: "destroyer", owner: 0, pos: P(10, 1), fuel: 0 },
      { type: "battleship", owner: 1, pos: P(39, 2) },
    ]);
    const command = best(state, find(state, "supplyShip", 0));
    expect(command && destination(state, command)?.x).toBe(15);
  });

  it("next to one of our ships low on fuel, it refuels it with the Supply action (05-supply-transport §3)", () => {
    const state = makeGame(sea(40), [
      { type: "supplyShip", owner: 0, pos: P(13, 1) },
      { type: "destroyer", owner: 0, pos: P(14, 1), fuel: 10 },
      { type: "battleship", owner: 1, pos: P(39, 1) },
    ]);
    expect(best(state, find(state, "supplyShip", 0))).toMatchObject({ type: "move", action: { type: "supply" } });
  });

  it("with nobody in need, it keeps company with our warships", () => {
    const state = makeGame(sea(40), [
      { type: "supplyShip", owner: 0, pos: P(2, 1) },
      { type: "destroyer", owner: 0, pos: P(14, 1) },
      { type: "battleship", owner: 1, pos: P(39, 1) },
    ]);
    const command = best(state, find(state, "supplyShip", 0));
    expect(command && destination(state, command)?.x).toBeGreaterThan(2);
  });

  it("a ship low on fuel heads for a nearby Supply Ship rather than its distant port", () => {
    const units = (withSupply: boolean) => [
      { type: "torpedoBoat" as const, owner: 0, pos: P(20, 1), fuel: 25 },
      ...(withSupply ? [{ type: "supplyShip" as const, owner: 0, pos: P(26, 1) }] : []),
      { type: "destroyer" as const, owner: 1, pos: P(39, 1) },
    ];
    const port = { propertyOwners: [{ pos: P(0, 1), owner: 0 }] };
    const alone = makeGame(["S".repeat(40), "P" + "S".repeat(39), "S".repeat(40)], units(false), port);
    expect(destination(alone, best(alone, find(alone, "torpedoBoat", 0)) as Command)?.x).toBeLessThan(20);
    const helped = makeGame(["S".repeat(40), "P" + "S".repeat(39), "S".repeat(40)], units(true), port);
    const dest = destination(helped, best(helped, find(helped, "torpedoBoat", 0)) as Command);
    expect(dest && Math.abs(dest.x - 26) + Math.abs(dest.y - 1)).toBe(1); // right beside it
  });

  it("a Supply Ship out of supplies goes back to port to refill them (05-supply-transport §3b)", () => {
    const map = ["S".repeat(40), "P" + "S".repeat(39), "S".repeat(40)];
    const units = (ammo: number) => [
      { type: "supplyShip" as const, owner: 0, pos: P(10, 1), ammo },
      { type: "destroyer" as const, owner: 0, pos: P(24, 1), fuel: 20 },
      { type: "battleship" as const, owner: 1, pos: P(39, 1) },
    ];
    const port = { propertyOwners: [{ pos: P(0, 1), owner: 0 }] };
    const dry = makeGame(map, units(0), port);
    expect(destination(dry, best(dry, find(dry, "supplyShip", 0)) as Command)?.x).toBeLessThan(10);
    const stocked = makeGame(map, units(5), port);
    expect(destination(stocked, best(stocked, find(stocked, "supplyShip", 0)) as Command)?.x).toBeGreaterThan(10);
  });

  it("our ships don't count on a Supply Ship that has no supplies left", () => {
    const units = [
      { type: "torpedoBoat" as const, owner: 0, pos: P(20, 1), fuel: 25 },
      { type: "supplyShip" as const, owner: 0, pos: P(26, 1), ammo: 0 },
      { type: "destroyer" as const, owner: 1, pos: P(39, 1) },
    ];
    const state = makeGame(["S".repeat(40), "P" + "S".repeat(39), "S".repeat(40)], units, { propertyOwners: [{ pos: P(0, 1), owner: 0 }] });
    expect(destination(state, best(state, find(state, "torpedoBoat", 0)) as Command)?.x).toBeLessThan(20);
  });

  it("builds a Supply Ship at its port once it has four warships, and not with three", () => {
    const setup = { players: [{ name: "Allies", nation: "us" as const, funds: 12000 }, { name: "Axis", nation: "japan" as const }], propertyOwners: [{ pos: P(0, 0), owner: 0 }] };
    const fleet = (n: number) => [
      ...Array.from({ length: n }, (_, i) => ({ type: "destroyer" as const, owner: 0, pos: P(3 + i, 1) })),
      { type: "battleship" as const, owner: 1, pos: P(39, 2) },
    ];
    const map = ["P" + "S".repeat(39), "S".repeat(40), "S".repeat(40)];
    expect(nextBuild(makeGame(map, fleet(4), setup))).toBe("supplyShip");
    expect(nextBuild(makeGame(map, fleet(3), setup))).not.toBe("supplyShip");
  });

  it("builds a second only at eight warships, and never more than two", () => {
    const setup = { players: [{ name: "Allies", nation: "us" as const, funds: 12000 }, { name: "Axis", nation: "japan" as const }], propertyOwners: [{ pos: P(0, 0), owner: 0 }] };
    const fleet = (n: number, supply: number) => [
      ...Array.from({ length: n }, (_, i) => ({ type: "destroyer" as const, owner: 0, pos: P(3 + i, 1) })),
      ...Array.from({ length: supply }, (_, i) => ({ type: "supplyShip" as const, owner: 0, pos: P(3 + i, 2) })),
      { type: "battleship" as const, owner: 1, pos: P(39, 2) },
    ];
    const map = ["P" + "S".repeat(39), "S".repeat(40), "S".repeat(40)];
    expect(nextBuild(makeGame(map, fleet(7, 1), setup))).not.toBe("supplyShip");
    expect(nextBuild(makeGame(map, fleet(8, 1), setup))).toBe("supplyShip");
    expect(nextBuild(makeGame(map, fleet(12, 2), setup))).not.toBe("supplyShip");
  });
});

describe("Greedy: steady pressure from the sea (09-ai §4h)", () => {
  const allies = (funds: number) => ({ players: [{ name: "Allies", nation: "us" as const, funds }, { name: "Axis", nation: "germany" as const }] });
  const twoAtHome = [0, 1].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, 1) }));

  it("a Landing Craft too low on fuel to get home doesn't count, so the port builds another for the troops left behind", () => {
    const map = ["...P" + "S".repeat(15) + "_..Q", "...." + "S".repeat(15) + "_..."];
    const setup = { ...allies(30000), propertyOwners: [{ pos: P(3, 0), owner: 0 }, { pos: P(22, 0), owner: 1 }] };
    const spent = { type: "landingCraft" as const, owner: 0, pos: P(16, 1), fuel: 3 };
    expect(nextBuild(makeGame(map, [...twoAtHome, spent], setup))).toBe("landingCraft");
    // The same craft with a full tank can still come back for them, so none is built.
    expect(nextBuild(makeGame(map, [...twoAtHome, { ...spent, fuel: 35 }], setup))).not.toBe("landingCraft");
  });

  it("stranded troops don't board a Landing Craft too low on fuel to carry them anywhere", () => {
    const state = makeGame(["._" + "S".repeat(12) + "_.Q", ".." + "S".repeat(12) + "S.."], [
      { type: "infantry", owner: 0, pos: P(0, 0) },
      { type: "landingCraft", owner: 0, pos: P(1, 0), fuel: 2 },
    ], { propertyOwners: [{ pos: P(16, 0), owner: 1 }] });
    const command = chooseCommand(state);
    expect(command.type === "move" && command.action.type === "load").toBe(false);
  });

  it("funds kept back for a Landing Craft aren't spent while one of our ships is in the port refuelling", () => {
    const setup = { ...allies(9000), propertyOwners: [{ pos: P(3, 0), owner: 0 }, { pos: P(0, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }] };
    const troops = [0, 1, 2].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, 1) }));
    const state = makeGame(["f..PSSSS_..Q", "..._SSSS_..."], [
      ...troops,
      { type: "destroyer", owner: 0, pos: P(3, 0) },
      { type: "mediumTank", owner: 1, pos: P(10, 1) },
    ], setup);
    expect(nextBuild(state)).toBeNull();
  });

  it("funds kept back for a Landing Craft aren't spent at the factory, not even on one cheap unit", () => {
    const setup = { ...allies(9000), propertyOwners: [{ pos: P(3, 0), owner: 0 }, { pos: P(0, 0), owner: 0 }, { pos: P(11, 0), owner: 1 }] };
    const troops = [0, 1, 2].map((x) => ({ type: "infantry" as const, owner: 0, pos: P(x, 1) }));
    const state = makeGame(["f..PSSSS_..Q", "..._SSSS_..."], [
      ...troops,
      { type: "infantry", owner: 1, pos: P(10, 1) },
      { type: "infantry", owner: 1, pos: P(10, 0) },
    ], setup);
    expect(nextBuild(state)).toBeNull();
  });

  it("landings aim at the property our side must capture, not at a nearer neutral city", () => {
    // A neutral city 6 tiles west of the craft; the objective airfield 9 tiles east.
    const map = ["C._" + "S".repeat(13) + "_.A.Q", "..." + "S".repeat(13) + "_...."];
    const setup = {
      victory: [{ type: "hqCapture" as const }, { type: "captureProperties" as const, side: "allies" as const, properties: [P(18, 0)] }],
      propertyOwners: [{ pos: P(18, 0), owner: 1 }, { pos: P(20, 0), owner: 1 }],
    };
    const state = makeGame(map, [{ type: "landingCraft", owner: 0, pos: P(8, 1), cargo: [{ type: "infantry" }] }], setup);
    const east = (weights = GREEDY_WEIGHTS) => (destination(state, chooseCommand(state, weights))?.x ?? 0) > 8;
    expect(east()).toBe(true);
    expect(east({ ...GREEDY_WEIGHTS, landOnObjectives: false })).toBe(false);
  });
});

describe("Greedy: the pull of the objectives (09-ai §4i)", () => {
  // The enemy HQ 5 tiles west of our infantry; the airfield our side must capture 5 tiles east.
  const map = ["Q.........A", "..........."];
  const objective = (type: "captureProperties" | "holdProperties") => ({
    victory: [{ type: "hqCapture" as const }, type === "captureProperties"
      ? { type, side: "allies" as const, properties: [P(10, 0)] }
      : { type, side: "allies" as const, properties: [P(10, 0)], days: 2 }],
    propertyOwners: [{ pos: P(0, 0), owner: 1 }, { pos: P(10, 0), owner: 1 }],
  });
  const eastward = (state: GameState, weights = GREEDY_WEIGHTS) => (destination(state, chooseCommand(state, weights))?.x ?? 5) > 5;

  it("between two equally near enemy properties, a land unit heads for the one its side must capture", () => {
    const state = makeGame(map, [{ type: "infantry", owner: 0, pos: P(5, 1) }], objective("captureProperties"));
    expect(eastward(state)).toBe(true);
    expect(eastward(state, { ...GREEDY_WEIGHTS, objectivePull: 0 })).toBe(false);
  });

  it("a property its side wins by holding pulls the same way", () => {
    const state = makeGame(map, [{ type: "infantry", owner: 0, pos: P(5, 1) }], objective("holdProperties"));
    expect(eastward(state)).toBe(true);
  });

  it("on a map won only by taking the HQ there is no pull, and play is unchanged", () => {
    const state = makeGame(map, [{ type: "infantry", owner: 0, pos: P(5, 1) }], { propertyOwners: [{ pos: P(0, 0), owner: 1 }, { pos: P(10, 0), owner: 1 }] });
    expect(chooseCommand(state)).toEqual(chooseCommand(state, { ...GREEDY_WEIGHTS, objectivePull: 0 }));
  });
});

describe("AI vs AI on the built-in maps (09-ai §7)", () => {
  const start = (id: string, seed = 7) => {
    const scenario = SCENARIOS.find((s) => s.id === id);
    if (!scenario) throw new Error(`no scenario ${id}`);
    return createGame({ ...scenario.setup, seed });
  };
  // A fresh AI for each player in each game, as the game itself does (src/main.ts): an AI remembers
  // enemies it saw in fog of war, and that memory belongs to one game.
  const everyone = (state: GameState) => state.players.map(() => greedyAi());

  // Maps whose day limit ends every game: Iwo Jima by day 18, Midway by day 12, Guadalcanal by day 15, Ten-Go by day 12. On the others the
  // AIs must defeat each other outright, landing troops where needed (09-ai §4b), and those games
  // often run past 40 days (Bastogne 59 to over 80).
  const LAND_MAPS = ["iwo-jima", "midway", "guadalcanal", "ten-go"];

  for (const id of LAND_MAPS) {
    it(`${id}: a game between AIs ends with a winner within 40 days, with no AI bugs`, async () => {
      const result = await playMatch(start(id), everyone(start(id)), 40);
      expect(result.bugs).toEqual([]);
      expect(result.state.result).not.toBeNull();
    }, 60_000);
  }

  for (const scenario of SCENARIOS.filter((s) => !LAND_MAPS.includes(s.id))) {
    it(`${scenario.id}: AIs play 10 days, or to the end of a shorter game, with no AI bugs`, async () => {
      const result = await playMatch(start(scenario.id), everyone(start(scenario.id)), 10);
      expect(result.bugs).toEqual([]);
      // Dunkirk is often over within a week (21-scenarios-dunkirk §1).
      if (result.state.result === null) expect(result.state.day).toBeGreaterThan(10);
    }, 60_000);
  }

  /** How many of these commands land passengers from this kind of transport, and how many are launches. */
  const tally = (start: GameState, commands: readonly Command[]) => {
    let state = start;
    const count = { landings: 0, drops: 0, launches: 0 };
    for (const command of commands) {
      const mover = command.type === "move" ? state.units.find((u) => u.id === command.unitId) : undefined;
      if (command.type === "launch") count.launches++;
      if (command.type === "move" && command.action.type === "unload" && mover?.type === "landingCraft") count.landings++;
      if (command.type === "move" && command.action.type === "unload" && mover?.type === "transportAircraft") count.drops++;
      const result = apply(state, command);
      if (!result.ok) throw new Error(result.message);
      state = result.state;
    }
    return count;
  };

  it("guadalcanal: Japan keeps landing troops on the island after its first convoy, from the Tokyo Express (14-scenarios-pacific §4)", async () => {
    const state = start("guadalcanal");
    const result = await playMatch(state, everyone(state), 12);
    expect(result.bugs).toEqual([]);
    let current = state;
    let later = 0;
    for (const command of result.commands) {
      const mover = command.type === "move" ? current.units.find((u) => u.id === command.unitId) : undefined;
      if (mover?.owner === 1 && mover.type === "landingCraft" && command.type === "move" && command.action.type === "unload" && current.day >= 5) later++;
      const next = apply(current, command);
      if (!next.ok) throw new Error(next.message);
      current = next.state;
    }
    expect(later).toBeGreaterThanOrEqual(3);
  }, 60_000);

  it("iwo-jima: the US launches its Dive Bombers and lands reinforcements from Landing Craft (09-ai §4b)", async () => {
    const state = start("iwo-jima");
    const result = await playMatch(state, everyone(state), 15);
    const count = tally(state, result.commands);
    expect(result.bugs).toEqual([]);
    expect(count.launches).toBeGreaterThan(0);
    expect(count.landings).toBeGreaterThan(0);
  }, 60_000);

  it("the-slot: both sides land on other islands, and properties change hands (09-ai §4b)", async () => {
    // Several games, since in any one game the landings can all be beaten off (seed 7 has no capture
    // since the change to which airfields and ports are kept for service, 09-ai §4l, and seed 1 none
    // since aircraft stopped blocking movement, 02-terrain §5).
    let captures = 0;
    for (const seed of [7, 1, 4]) {
      const state = start("the-slot", seed);
      const result = await playMatch(state, everyone(state), 25);
      const count = tally(state, result.commands);
      expect(result.bugs).toEqual([]);
      expect(count.launches).toBeGreaterThan(0);
      expect(count.landings).toBeGreaterThan(5);
      // Counted as they happen: a property taken and later retaken still changed hands.
      let replay = state;
      for (const command of result.commands) {
        const step = apply(replay, command);
        if (!step.ok) throw new Error(`replay rejected: ${step.message}`);
        replay = step.state;
        captures += step.events.filter((e) => e.type === "propertyCaptured" && e.previousOwner !== null).length;
      }
    }
    expect(captures).toBeGreaterThan(0);
  }, 360_000);

  it("same seed, same game: an AI vs AI game replays exactly", async () => {
    const first = await playMatch(start("bastogne", 3), everyone(start("bastogne")), 10);
    const second = await playMatch(start("bastogne", 3), everyone(start("bastogne")), 10);
    expect(second.commands).toEqual(first.commands);
    expect(second.state).toEqual(first.state);
  }, 60_000);

  it("thinks for under 100 ms per command on the largest map, Normandy (09-ai §6)", async () => {
    const state = start("normandy");
    const t0 = Date.now();
    const result = await playMatch(state, everyone(state), 5);
    const perCommand = (Date.now() - t0) / result.commands.length;
    expect(perCommand).toBeLessThan(100);
  }, 60_000);

  it("captures properties along the way: an AI game on Bastogne changes some owners", async () => {
    const state = start("bastogne");
    const result = await playMatch(state, everyone(state), 10);
    const changed = result.state.properties.filter((p) => propertyAt(state, p.pos)?.owner !== p.owner);
    expect(changed.length).toBeGreaterThan(0);
  }, 60_000); // A whole AI game: slow when several test runs share the machine.
});

describe("Greedy AI: Major Bridges (09-ai §4e, 02-terrain §4a)", () => {
  const blows = (commands: Command[]) => commands.some((c) => c.type === "move" && c.action.type === "blowBridge");

  it("blows a Major Bridge that enemy tanks could reach next turn when it has no vehicles near", async () => {
    const state = makeGame(["....~....", "....%....", "....~...."], [
      { type: "assaultInfantry", owner: 0, pos: P(3, 1) },
      { type: "mediumTank", owner: 1, pos: P(8, 1) },
    ]);
    const { state: after, commands } = await playTurn(state);
    expect(blows(commands)).toBe(true);
    expect(after.map.terrain[1 * 9 + 4]).toBe("blownBridge");
  });

  it("doesn't blow a bridge its own tanks are about to use", async () => {
    const state = makeGame(["....~....", "....%....", "....~...."], [
      { type: "assaultInfantry", owner: 0, pos: P(3, 1) },
      { type: "mediumTank", owner: 0, pos: P(1, 1) },
      { type: "mediumTank", owner: 1, pos: P(8, 1) },
    ]);
    expect(blows((await playTurn(state)).commands)).toBe(false);
  });

  it("rebuilds a Blown Bridge its tank is waiting to cross", async () => {
    const state = makeGame(["....~....", "....!....", "....~...."], [
      { type: "assaultInfantry", owner: 0, pos: P(4, 1) },
      { type: "mediumTank", owner: 0, pos: P(2, 1) },
      { type: "infantry", owner: 1, pos: P(8, 0) },
    ]);
    const { commands } = await playTurn(state);
    expect(commands.some((c) => c.type === "move" && c.unitId === 0 && c.action.type === "rebuildBridge")).toBe(true);
  });
});

describe("Supply Trucks rearm units that can't get to a property (09-ai §4j)", () => {
  // Our Railway Gun at the left end of a line of track, a town far off it can't reach, our infantry
  // over by the town, and an enemy beyond. Player 0 is to move.
  const map = [
    "RRRRRRRRRRRR",
    "............",
    "............",
    "..........C.",
  ];
  const setup = (trucks: Point[], gunAmmo = 1, truckAmmo = 5) =>
    makeGame(map, [
      { type: "railwayGun", owner: 0, pos: P(0, 0), ammo: gunAmmo },
      ...trucks.map((pos) => ({ type: "supplyTruck" as const, owner: 0, pos, ammo: truckAmmo })),
      { type: "infantry", owner: 0, pos: P(10, 2) },
      { type: "infantry", owner: 1, pos: P(11, 0) },
    ], { propertyOwners: [{ pos: P(10, 3), owner: 0 }], settings: { luck: false } });
  const best = (state: GameState, unit: Unit) => {
    const command = scoreUnitCommands(state, unit)[0]?.command;
    if (!command) throw new Error("no command");
    return destination(state, command);
  };
  const dist = (a: Point | null, b: Point) => (a ? Math.abs(a.x - b.x) + Math.abs(a.y - b.y) : Infinity);

  it("a Supply Truck beside the Railway Gun stays beside it instead of driving off to the infantry", () => {
    const state = setup([P(0, 1)]);
    expect(best(state, find(state, "supplyTruck", 0))).toEqual(P(0, 1));
  });

  it("a Supply Truck away from the gun drives back toward it", () => {
    const state = setup([P(7, 2)]);
    expect(dist(best(state, find(state, "supplyTruck", 0)), P(0, 0))).toBeLessThan(dist(P(7, 2), P(0, 0)));
  });

  it("it waits beside the gun off the track, so it doesn't block the line", () => {
    const state = setup([P(2, 1)]);
    expect(best(state, find(state, "supplyTruck", 0))).toEqual(P(0, 1));
  });

  it("beside a gun short of shells it rearms it with the Supply action, since nothing rearms it at turn start (05-supply-transport §3)", () => {
    const state = setup([P(0, 1)]);
    const command = scoreUnitCommands(state, find(state, "supplyTruck", 0))[0]?.command;
    expect(command).toMatchObject({ type: "move", path: [], action: { type: "supply" } });
  });

  it("supply units act after our other units, even cheaper ones, so the units they refill have moved and fired first", () => {
    const state = makeGame(["============", "============"], [
      { type: "supplyTruck", owner: 0, pos: P(0, 1) },
      { type: "infantry", owner: 0, pos: P(2, 0) },
      { type: "infantry", owner: 1, pos: P(11, 1) },
    ], { settings: { luck: false } });
    expect(chooseCommand(state)).toMatchObject({ type: "move", unitId: find(state, "infantry", 0).id });
  });

  it("it stays even when the gun is full, ready for the next shot", () => {
    const state = setup([P(0, 1)], 3);
    expect(best(state, find(state, "supplyTruck", 0))).toEqual(P(0, 1));
  });

  it("a Supply Truck with no supplies left isn't posted: it drives back to our town to refill (05-supply-transport §3b)", () => {
    const state = setup([P(0, 1)], 1, 0);
    expect(dist(best(state, find(state, "supplyTruck", 0)), P(10, 3))).toBeLessThan(dist(P(0, 1), P(10, 3)));
  });
});

describe("Supply Trucks in the field (09-ai §4j)", () => {
  const best = (state: GameState, unit: Unit) => {
    const command = scoreUnitCommands(state, unit)[0]?.command;
    if (!command) throw new Error("no command");
    return destination(state, command);
  };
  const dist = (a: Point | null, b: Point) => (a ? Math.abs(a.x - b.x) + Math.abs(a.y - b.y) : Infinity);
  const field = (tank: Partial<UnitSetup>) =>
    makeGame(["============", "============"], [
      { type: "supplyTruck", owner: 0, pos: P(0, 1) },
      { type: "mediumTank", owner: 0, pos: P(9, 0), ...tank },
      { type: "infantry", owner: 0, pos: P(2, 0) },
      { type: "infantry", owner: 1, pos: P(11, 1) },
    ], { settings: { luck: false } });

  it("drives to our land unit that's short of ammo or fuel", () => {
    const state = field({ ammo: 1 });
    expect(dist(best(state, find(state, "supplyTruck", 0)), P(9, 0))).toBeLessThan(dist(P(0, 1), P(9, 0)));
  });

  it("with nobody short it stays with our army rather than driving at the enemy", () => {
    const state = field({});
    const to = best(state, find(state, "supplyTruck", 0));
    expect(to && to.x).toBeLessThan(9);
  });
});

describe("Greedy: joining a hurt capturer to finish the capture sooner (09-ai §4o, 04-economy §3, §6)", () => {
  // A neutral city at x = 3, an enemy HQ far off to the east so the game goes on, and our HQ in the west.
  const map = ["Q..C.........Q"];
  const homes = { propertyOwners: [{ pos: P(0, 0), owner: 0 }, { pos: P(13, 0), owner: 1 }] };

  /** Our infantry `capturerId` is part way through capturing the city, with these capture points left. */
  function midCapture(state: GameState, capturerId: number, capturePoints: number): GameState {
    return {
      ...state,
      properties: state.properties.map((p) => (p.pos.x === 3 && p.pos.y === 0 ? { ...p, capturePoints, capturingUnit: capturerId } : p)),
    };
  }

  const joins = (commands: Command[]) => commands.filter((c) => c.type === "move" && c.action.type === "join");

  it("a nearby infantry joins a badly hurt capturer, and the merged unit keeps the capture going at 10 HP", async () => {
    // The fresh infantry is listed first, so it would normally act first; unit 1 is the capturer.
    const state = midCapture(
      makeGame(map, [
        { type: "infantry", owner: 0, pos: P(5, 0) },
        { type: "infantry", owner: 0, pos: P(3, 0), hp: 40 },
      ], homes),
      1,
      16,
    );
    const { state: after, commands } = await playTurn(state);
    expect(joins(commands)).toEqual([expect.objectContaining({ unitId: 0 })]);
    // The capturer captured first (16 − 4 = 12 left), then the join made it a 10 HP unit still capturing.
    const city = propertyAt(after, P(3, 0));
    expect(city).toMatchObject({ owner: null, capturePoints: 12, capturingUnit: 1 });
    expect(after.units.filter((u) => u.owner === 0)).toEqual([expect.objectContaining({ id: 1, pos: P(3, 0), hp: 100 })]);
  });

  it("the capturer captures before the join, so the join never costs it a turn of capturing", async () => {
    const state = midCapture(
      makeGame(map, [
        { type: "infantry", owner: 0, pos: P(5, 0) },
        { type: "infantry", owner: 0, pos: P(3, 0), hp: 40 },
      ], homes),
      1,
      16,
    );
    const { commands } = await playTurn(state);
    const captureAt = commands.findIndex((c) => c.type === "move" && c.unitId === 1 && c.action.type === "capture");
    const joinAt = commands.findIndex((c) => c.type === "move" && c.action.type === "join");
    expect(captureAt).toBeGreaterThanOrEqual(0);
    expect(joinAt).toBeGreaterThan(captureAt);
  });

  it("doesn't join a capturer that would take just as many turns without the help", async () => {
    // 8 HP with 20 points left: 12 after this turn, two more turns at 8 HP or at 10 HP alike.
    const state = midCapture(
      makeGame(map, [
        { type: "infantry", owner: 0, pos: P(5, 0) },
        { type: "infantry", owner: 0, pos: P(3, 0), hp: 80 },
      ], homes),
      1,
      20,
    );
    expect(joins((await playTurn(state)).commands)).toEqual([]);
  });

  it("doesn't join a capturer that finishes next turn anyway", async () => {
    // 4 HP with 8 points left: 4 after this turn, which it captures next turn on its own.
    const state = midCapture(
      makeGame(map, [
        { type: "infantry", owner: 0, pos: P(5, 0) },
        { type: "infantry", owner: 0, pos: P(3, 0), hp: 40 },
      ], homes),
      1,
      8,
    );
    expect(joins((await playTurn(state)).commands)).toEqual([]);
  });

  it("an infantry part way through a capture of its own doesn't leave it to join another", async () => {
    // Two cities side by side, each with one of our infantry capturing it; the one on the right is hurt.
    const state = makeGame(["Q..CC........Q"], [
      { type: "infantry", owner: 0, pos: P(4, 0) },
      { type: "infantry", owner: 0, pos: P(3, 0), hp: 40 },
    ], homes);
    const capturing: GameState = {
      ...state,
      properties: state.properties.map((p) =>
        p.pos.y === 0 && (p.pos.x === 3 || p.pos.x === 4) ? { ...p, capturePoints: 10, capturingUnit: p.pos.x === 3 ? 1 : 0 } : p,
      ),
    };
    const { commands } = await playTurn(capturing);
    expect(joins(commands)).toEqual([]);
    expect(commands.filter((c) => c.type === "move" && c.action.type === "capture")).toHaveLength(2);
  });

  it("the Easy computer doesn't coordinate this: where Normal joins the hurt capturer, Easy doesn't", () => {
    expect(EASY_WEIGHTS.joinCapturers).toBe(false);
    const start = midCapture(
      makeGame(map, [
        { type: "infantry", owner: 0, pos: P(5, 0) },
        { type: "infantry", owner: 0, pos: P(3, 0), hp: 40 },
      ], homes),
      1,
      16,
    );
    const captured = apply(start, { type: "move", unitId: 1, path: [], action: { type: "capture" } });
    if (!captured.ok) throw new Error("capture rejected");
    const joiner = find(captured.state, "infantry", 0);
    expect(scoreUnitCommands(captured.state, joiner, GREEDY_WEIGHTS)[0]?.command.action.type).toBe("join");
    expect(scoreUnitCommands(captured.state, joiner, EASY_WEIGHTS)[0]?.command.action.type).not.toBe("join");
  });
});

describe("Greedy: units that can't capture leave the enemy HQ and objectives free (09-ai §4p)", () => {
  // Our HQ in the west, the enemy's in the east. The enemy has no units left.
  const map = ["..........", "Q........Q", ".........."];
  const homes = { propertyOwners: [{ pos: P(0, 1), owner: 0 }, { pos: P(9, 1), owner: 1 }] };

  it("a Mobile AA standing on the enemy HQ moves off it first, before anything else acts", () => {
    const state = makeGame(map, [
      { type: "infantry", owner: 0, pos: P(5, 1) },
      { type: "mobileAA", owner: 0, pos: P(9, 1) },
    ], homes);
    const command = chooseCommand(state);
    expect(command).toMatchObject({ type: "move", unitId: 1 });
    expect(destination(state, command)).not.toEqual(P(9, 1));
  });

  it("with the enemy wiped out, a Mobile AA parked on their HQ makes way and our infantry captures it to win", async () => {
    const state = makeGame(map, [
      { type: "infantry", owner: 0, pos: P(5, 1) },
      { type: "mobileAA", owner: 0, pos: P(9, 1) },
    ], homes);
    const result = await playMatch(state, [greedy, greedy], 6);
    expect(result.bugs).toEqual([]);
    expect(result.state.result).toMatchObject({ winners: [0], reason: "hqCapture" });
  });

  it("a tank with nothing to shoot stops next to the enemy HQ, not on it", () => {
    const state = makeGame(map, [{ type: "mediumTank", owner: 0, pos: P(7, 1) }], homes);
    const command = chooseCommand(state);
    expect(destination(state, command)).not.toEqual(P(9, 1));
  });

  it("a unit that can't capture keeps off an objective our side has yet to capture", () => {
    const state = makeGame(["..C.......", "Q........Q", ".........."], [{ type: "mediumTank", owner: 0, pos: P(4, 1) }], {
      propertyOwners: [...homes.propertyOwners, { pos: P(2, 0), owner: 1 }],
      victory: [{ type: "hqCapture" }, { type: "captureProperties", side: "allies", properties: [P(2, 0)] }],
    });
    const scored = scoreUnitCommands(state, find(state, "mediumTank", 0));
    const onIt = scored.find((s) => destination(state, s.command)?.x === 2 && destination(state, s.command)?.y === 0);
    const beside = scored.find((s) => destination(state, s.command)?.x === 3 && destination(state, s.command)?.y === 0);
    expect(onIt && beside && onIt.score < beside.score).toBe(true);
  });

  it("infantry, which can capture, still heads onto the enemy HQ", () => {
    const state = makeGame(map, [{ type: "infantry", owner: 0, pos: P(7, 1) }], homes);
    expect(destination(state, chooseCommand(state))).toEqual(P(9, 1));
  });
});
