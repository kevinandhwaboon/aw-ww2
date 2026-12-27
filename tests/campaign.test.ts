// The campaign (22-campaign): the missions and their order, the computer's advantage, and progress.

import { describe, expect, it } from "vitest";
import { advantageLines } from "../src/campaign/describe";
import { MISSIONS, type CampaignMission } from "../src/campaign/missions";
import { alliesWon, CAMPAIGN_KEY, heldNote, missionStatus, NO_PROGRESS, readProgress, withResult, withWin, writeProgress, type ProgressStore } from "../src/campaign/progress";
import { axisPlayers, missionScenario } from "../src/campaign/setup";
import { NATIONS } from "../src/engine/data/nations";
import { COMMANDERS } from "../src/engine/data/commanders";
import { TERRAIN } from "../src/engine/data/terrain";
import { terrainAt, type Point } from "../src/engine/map";
import type { Scenario } from "../src/engine/scenario";
import { createGame } from "../src/engine/setup";
import { propertyIncome } from "../src/engine/stats";
import type { GameState } from "../src/engine/state";
import { SCENARIOS } from "../src/scenarios";

const scenarioOf = (map: string): Scenario => {
  const scenario = SCENARIOS.find((s) => s.id === map);
  if (!scenario) throw new Error(`no map ${map}`);
  return scenario;
};
const start = (scenario: Scenario): GameState => createGame({ ...scenario.setup, seed: 1 });

function memoryStore(): ProgressStore & { readonly items: Map<string, string> } {
  const items = new Map<string, string>();
  return { items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value) };
}

describe("the missions (22-campaign §2)", () => {
  it("every built-in map is one campaign mission, and no mission is on a map that isn't built", () => {
    expect(MISSIONS.map((m) => m.map).sort()).toEqual(SCENARIOS.map((s) => s.id).sort());
  });

  it("the missions come in the order the battles were fought", () => {
    expect(MISSIONS.map((m) => m.map)).toEqual([
      "sedan",
      "dunkirk",
      "battle-of-britain",
      "gazala",
      "midway",
      "sevastopol",
      "guadalcanal",
      "el-alamein",
      "stalingrad",
      "the-slot",
      "kursk",
      "normandy",
      "market-garden",
      "bastogne",
      "iwo-jima",
      "ten-go",
    ]);
  });

  it("every mission starts: the game accepts every extra unit and property", () => {
    for (const mission of MISSIONS) expect(() => missionScenario(scenarioOf(mission.map), mission), mission.map).not.toThrow();
  });
});

describe("who plays what (22-campaign §3)", () => {
  it("on every map the first player, who moves first, is on the Allied side, and the computer has every Axis player", () => {
    for (const scenario of SCENARIOS) {
      expect(NATIONS[scenario.setup.players[0]?.nation ?? "germany"].side, scenario.id).toBe("allies");
      const axis = axisPlayers(scenario);
      expect(axis.length, scenario.id).toBeGreaterThan(0);
      expect(axis.every((id) => NATIONS[scenario.setup.players[id]?.nation ?? "us"].side === "axis")).toBe(true);
    }
  });

  it("every Axis player has a fixed commander of their own side, and no Allied player has one chosen for them", () => {
    for (const mission of MISSIONS) {
      const game = start(missionScenario(scenarioOf(mission.map), mission));
      for (const player of game.players) {
        if (player.side === "axis") {
          expect(player.commander, `${mission.map} ${player.name}`).toBeDefined();
          expect(NATIONS[COMMANDERS[player.commander ?? "falk"].nation].side).toBe("axis");
        } else expect(player.commander, `${mission.map} ${player.name}`).toBeUndefined();
      }
    }
  });
});

describe("the computer's advantage (22-campaign §4)", () => {
  it("the campaign never changes the map, the victory conditions, the settings or the Allies' starting forces and funds", () => {
    for (const mission of MISSIONS) {
      const base = scenarioOf(mission.map);
      const campaign = missionScenario(base, mission);
      expect(campaign.setup.map).toEqual(base.setup.map);
      expect(campaign.setup.victory).toEqual(base.setup.victory);
      expect(campaign.setup.settings).toEqual(base.setup.settings);
      const axis = axisPlayers(base);
      const allied = (s: Scenario) => (s.setup.units ?? []).filter((u) => !axis.includes(u.owner));
      expect(allied(campaign), mission.map).toEqual(allied(base));
      base.setup.players.forEach((p, id) => {
        if (!axis.includes(id)) expect(campaign.setup.players[id]?.funds ?? 0, `${mission.map} ${p.name}`).toBe(p.funds ?? 0);
      });
    }
  });

  it("extra funds and units go to the Axis player named, on top of what the map gives them", () => {
    const mission: CampaignMission = {
      map: "midway",
      commanders: { 1: "kuramochi" },
      advantage: { funds: { 1: 5000 }, units: [{ type: "carrier", owner: 1, pos: { x: 15, y: 8 }, cargo: [{ type: "diveBomber" }] }] },
    };
    const base = scenarioOf("midway");
    const game = start(missionScenario(base, mission));
    expect(game.players[1]?.funds).toBe((base.setup.players[1]?.funds ?? 0) + 5000);
    const extra = game.units.find((u) => u.pos.x === 15 && u.pos.y === 8);
    expect(extra?.type).toBe("carrier");
    expect(extra?.owner).toBe(1);
    expect(extra?.cargo.map((c) => c.type)).toEqual(["diveBomber"]);
  });

  it("more income is a percentage on each Axis player's daily income, through the modifier layer, and leaves the Allies' alone", () => {
    const mission: CampaignMission = { map: "gazala", commanders: {}, advantage: { incomePercent: 50 } };
    const base = start(scenarioOf("gazala"));
    const game = start(missionScenario(scenarioOf("gazala"), mission));
    for (const player of game.players) {
      const expected = player.side === "axis" ? propertyIncome(base, player.id) * 1.5 : propertyIncome(base, player.id);
      expect(propertyIncome(game, player.id), player.name).toBe(expected);
    }
  });

  it("an extra property starts the Axis player's instead of the Allies'", () => {
    const base = scenarioOf("midway");
    const airstrip = { x: 27, y: 16 };
    const game = start(missionScenario(base, { map: "midway", commanders: {}, advantage: { properties: [{ pos: airstrip, owner: 1 }] } }));
    expect(game.properties.find((p) => p.pos.x === airstrip.x && p.pos.y === airstrip.y)?.owner).toBe(1);
  });

  it("a mission can't give anything to an Allied player", () => {
    const base = scenarioOf("midway");
    expect(() => missionScenario(base, { map: "midway", commanders: {}, advantage: { funds: { 0: 1000 } } })).toThrow(/isn't on the Axis side/);
    expect(() => missionScenario(base, { map: "midway", commanders: { 0: "harlan" }, advantage: {} })).toThrow(/isn't on the Axis side/);
    expect(() =>
      missionScenario(base, { map: "midway", commanders: {}, advantage: { units: [{ type: "infantry", owner: 0, pos: { x: 22, y: 17 } }] } }),
    ).toThrow(/isn't on the Axis side/);
  });

  it("a mission with an extra unit where the game can't put it fails by name", () => {
    const base = scenarioOf("midway");
    // A tank in open ocean.
    expect(() => missionScenario(base, { map: "midway", commanders: {}, advantage: { units: [{ type: "mediumTank", owner: 1, pos: { x: 5, y: 5 } }] } })).toThrow(
      /campaign mission midway/,
    );
  });

  it("extra units are only types that nation fielded on the map: ones it can build there or already has", () => {
    const base = scenarioOf("battle-of-britain");
    // Germany has no warships on the Battle of Britain map (20-scenarios-battle-of-britain).
    expect(() => missionScenario(base, { map: "battle-of-britain", commanders: {}, advantage: { units: [{ type: "destroyer", owner: 1, pos: { x: 22, y: 5 } }] } })).toThrow(
      /doesn't field a destroyer/,
    );
  });

  it("the briefing counts units in plain English: 6 Infantry and 2 Artillery, but 2 Medium Tanks", () => {
    const mission: CampaignMission = {
      map: "midway",
      commanders: {},
      advantage: {
        units: [
          { type: "infantry", owner: 1, pos: { x: 0, y: 0 } },
          { type: "infantry", owner: 1, pos: { x: 1, y: 0 } },
          { type: "artillery", owner: 1, pos: { x: 2, y: 0 } },
          { type: "artillery", owner: 1, pos: { x: 3, y: 0 } },
          { type: "mediumTank", owner: 1, pos: { x: 4, y: 0 } },
          { type: "mediumTank", owner: 1, pos: { x: 5, y: 0 } },
        ],
      },
    };
    const names = { unit: (t: string) => ({ infantry: "Infantry", artillery: "Artillery", mediumTank: "Medium Tank" })[t] ?? t, commander: () => "" };
    expect(advantageLines(scenarioOf("midway"), mission, names)[0]).toContain("2 Infantry, 2 Artillery and 2 Medium Tanks more");
  });

  it("the briefing says what the computer has been given, player by player", () => {
    const mission: CampaignMission = {
      map: "gazala",
      commanders: { 2: "falk" },
      advantage: { funds: { 2: 3000 }, incomePercent: 25, units: [{ type: "mediumTank", owner: 2, pos: { x: 0, y: 0 } }, { type: "mediumTank", owner: 2, pos: { x: 1, y: 0 } }] },
    };
    const names = { unit: () => "Tank", commander: () => "Konrad Falk" };
    const scenario = scenarioOf("gazala");
    const [germany, italy] = axisPlayers(scenario).map((id) => scenario.setup.players[id]?.name ?? "");
    expect(advantageLines(scenario, mission, names)).toEqual([
      `${germany ?? ""}, under Konrad Falk: 2 Tanks more, 3,000 more funds and 25% more income.`,
      `${italy ?? ""}: 25% more income.`,
    ]);
  });
});

describe("the Battle of Britain mission (22-campaign §5)", () => {
  const base = scenarioOf("battle-of-britain");
  const mission = MISSIONS.find((m) => m.map === "battle-of-britain");
  if (!mission) throw new Error("no Battle of Britain mission");
  const game = start(missionScenario(base, mission));
  const UK = 0;
  const GERMANY = 1;
  const london = { x: 6, y: 4 };
  const invasionPorts = [{ x: 17, y: 13 }, { x: 19, y: 10 }, { x: 23, y: 9 }];
  const key = (p: Point) => `${p.x},${p.y}`;
  // England: every square a soldier can walk to from London. No land route crosses the Channel (20-scenarios-battle-of-britain).
  const england = new Set([key(london)]);
  for (const queue = [london]; queue.length > 0; ) {
    const p = queue.shift();
    if (!p) break;
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      const q = { x: p.x + dx, y: p.y + dy };
      if (q.x < 0 || q.y < 0 || q.x >= game.map.width || q.y >= game.map.height || england.has(key(q))) continue;
      if (TERRAIN[terrainAt(game.map, q)].moveCost.foot === null) continue;
      england.add(key(q));
      queue.push(q);
    }
  }
  const count = (state: GameState, type: string) => state.units.filter((u) => u.owner === GERMANY && u.type === type).length;
  const map = start(base);

  it("no German unit and no German property starts in England: the invasion has to cross the Channel", () => {
    expect(game.units.filter((u) => u.owner === GERMANY && england.has(key(u.pos)))).toEqual([]);
    expect(game.properties.filter((p) => p.owner === GERMANY && england.has(key(p.pos)))).toEqual([]);
    expect(mission.advantage.properties ?? []).toEqual([]);
  });

  it("the Luftwaffe gets 3 more Fighters, 2 more Bombers and 4 Stukas (Dive Bombers), which the map alone doesn't start with", () => {
    expect(count(game, "fighter") - count(map, "fighter")).toBe(3);
    expect(count(game, "bomber") - count(map, "bomber")).toBe(2);
    expect(count(map, "diveBomber")).toBe(0);
    expect(count(game, "diveBomber")).toBe(4);
  });

  it("three barges start at sea next to Boulogne, Calais and Dunkirk, each already carrying two units", () => {
    const atSea = game.units.filter((u) => u.owner === GERMANY && u.type === "landingCraft" && terrainAt(game.map, u.pos) === "sea");
    expect(atSea).toHaveLength(3);
    for (const port of invasionPorts) expect(atSea.some((b) => Math.abs(b.pos.x - port.x) + Math.abs(b.pos.y - port.y) <= 2), key(port)).toBe(true);
    for (const barge of atSea) expect(barge.cargo, key(barge.pos)).toHaveLength(2);
  });

  it("the Royal Navy and the RAF start as the map has them", () => {
    for (const type of ["fighter", "bomber", "destroyer", "torpedoBoat", "radarStation"]) {
      expect(game.units.filter((u) => u.owner === UK && u.type === type).length, type).toBe(map.units.filter((u) => u.owner === UK && u.type === type).length);
    }
  });
});

describe("progress (22-campaign §2)", () => {
  const index = (map: string) => MISSIONS.findIndex((m) => m.map === map);

  it("at first only the first mission is open", () => {
    expect(MISSIONS.map((_, i) => missionStatus(MISSIONS, NO_PROGRESS, i))).toEqual(MISSIONS.map((_, i) => (i === 0 ? "open" : "locked")));
  });

  it("winning a mission opens the next, and a mission won can always be played again", () => {
    const progress = withWin(NO_PROGRESS, "battle-of-britain");
    expect(missionStatus(MISSIONS, progress, index("battle-of-britain"))).toBe("won");
    expect(missionStatus(MISSIONS, progress, index("gazala"))).toBe("open");
    expect(missionStatus(MISSIONS, progress, index("midway"))).toBe("locked");
  });

  it("a mission counts as won only when the Allies are among the winners", () => {
    const game = start(scenarioOf("midway"));
    expect(alliesWon(game)).toBe(false);
    expect(alliesWon({ ...game, result: { winningSide: "allies", winners: [0], reason: "surviveDays" } })).toBe(true);
    expect(alliesWon({ ...game, result: { winningSide: "axis", winners: [1], reason: "captureProperties" } })).toBe(false);
  });

  it("progress is kept on the device apart from the autosave, and survives a reload", () => {
    const store = memoryStore();
    writeProgress(store, withWin(withWin(NO_PROGRESS, "battle-of-britain"), "gazala"));
    expect([...store.items.keys()]).toEqual([CAMPAIGN_KEY]);
    expect(readProgress(store).won).toEqual(["battle-of-britain", "gazala"]);
  });

  it("winning the same mission twice counts it once", () => {
    expect(withWin(withWin(NO_PROGRESS, "gazala"), "gazala").won).toEqual(["gazala"]);
  });

  it("missing or damaged progress is no progress, not an error", () => {
    expect(readProgress(null)).toEqual(NO_PROGRESS);
    const store = memoryStore();
    store.setItem(CAMPAIGN_KEY, "{not json");
    expect(readProgress(store)).toEqual(NO_PROGRESS);
    store.setItem(CAMPAIGN_KEY, JSON.stringify({ version: 1, won: [3] }));
    expect(readProgress(store)).toEqual(NO_PROGRESS);
  });
});

describe("a mission the player is expected to lose (22-campaign §2a)", () => {
  const sedan = MISSIONS.find((m) => m.map === "sedan");
  const dunkirk = MISSIONS.find((m) => m.map === "dunkirk");
  if (!sedan || !dunkirk) throw new Error("missing mission");
  const finished = (winningSide: "allies" | "axis", day: number): GameState => ({
    ...start(scenarioOf("sedan")),
    day,
    result: { winningSide, winners: winningSide === "allies" ? [0, 1] : [2], reason: winningSide === "allies" ? "surviveDays" : "holdProperties" },
  });
  const index = (map: string) => MISSIONS.findIndex((m) => m.map === map);

  it("Sedan is the only one", () => {
    expect(MISSIONS.filter((m) => m.expectedLoss).map((m) => m.map)).toEqual(["sedan"]);
  });

  it("losing Sedan still opens Dunkirk, and Sedan shows as fought, not won", () => {
    const progress = withResult(NO_PROGRESS, sedan, finished("axis", 12));
    expect(missionStatus(MISSIONS, progress, index("sedan"))).toBe("lost");
    expect(missionStatus(MISSIONS, progress, index("dunkirk"))).toBe("open");
    expect(progress.won).toEqual([]);
  });

  it("holding to the end wins it, also after losing it once", () => {
    const progress = withResult(withResult(NO_PROGRESS, sedan, finished("axis", 12)), sedan, finished("allies", 22));
    expect(missionStatus(MISSIONS, progress, index("sedan"))).toBe("won");
  });

  it("losing any other mission opens nothing", () => {
    expect(withResult(NO_PROGRESS, dunkirk, finished("axis", 9))).toEqual(NO_PROGRESS);
  });

  it("the results say how many days the player held, against what happened in history", () => {
    expect(heldNote(sedan, finished("axis", 13))).toBe("You held for 13 days. In history Germany had held Abbeville for three days on day 10, 23 May 1940: 3 days longer.");
    expect(heldNote(sedan, finished("axis", 9))).toMatch(/: 1 day less\.$/);
    expect(heldNote(sedan, finished("axis", 10))).toMatch(/: the same day\.$/);
    expect(heldNote(sedan, finished("allies", 22))).toMatch(/^You held to the end\./);
    expect(heldNote(dunkirk, finished("axis", 9))).toBeNull();
  });

  it("a lost mission is kept on the device too, and progress saved before there were any still loads", () => {
    const store = memoryStore();
    const progress = withResult(NO_PROGRESS, sedan, finished("axis", 12));
    writeProgress(store, progress);
    expect(readProgress(store)).toEqual(progress);
    store.setItem(CAMPAIGN_KEY, JSON.stringify({ version: 1, won: ["dunkirk"] }));
    expect(readProgress(store)).toEqual({ won: ["dunkirk"], lost: [] });
  });
});
