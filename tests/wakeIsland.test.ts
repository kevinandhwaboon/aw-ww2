import { describe, expect, it } from "vitest";
import { apply } from "../src/engine/apply";
import type { Command, GameEvent } from "../src/engine/commands";
import { buildOptions } from "../src/engine/economy";
import { terrainAt, type Point } from "../src/engine/map";
import { createGame } from "../src/engine/setup";
import type { GameState } from "../src/engine/state";
import * as stats from "../src/engine/stats";
import { SCENARIOS, SURVIVAL_SCENARIOS } from "../src/scenarios";
import { SURVIVAL_MAPS } from "../src/survival/maps";
import { generateWaves, streamGap, waveBudget } from "../src/engine/waves";

const P = (x: number, y: number): Point => ({ x, y });
const endTurn: Command = { type: "endTurn" };
const US = 0;
const JAPAN = 1;

const wake = SURVIVAL_SCENARIOS.find((s) => s.id === "wake-island");
if (!wake) throw new Error("missing scenario");
const { map, units, players, propertyOwners, victory, arrivals, waveGenerator } = wake.setup;
const all = units ?? [];
const start = () => createGame({ ...wake.setup, seed: 1 });

/** Both players end their turns, without moving, for this many days; with every event. */
function play(state: GameState, days: number): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let current = state;
  for (let i = 0; i < 2 * days && !current.result; i++) {
    const result = apply(current, endTurn);
    if (!result.ok) throw new Error(result.message);
    events.push(...result.events);
    current = result.state;
  }
  return { state: current, events };
}

describe("Wake Island (23-survival §2)", () => {
  it("is the US against Japan, the US moving first (23-survival §2)", () => {
    expect(players.map((p) => p.nation)).toEqual(["us", "japan"]);
  });

  it("is a survival map, not a Skirmish one (23-survival §1)", () => {
    expect(SCENARIOS.some((s) => s.id === "wake-island")).toBe(false);
    expect(SURVIVAL_MAPS.find((m) => m.map === "wake-island")).toMatchObject({ defender: US, attacker: JAPAN, historyDays: 16 });
  });

  it("the US holds all six properties: HQ, airfield, factory, port and two cities; Japan none (23-survival §2)", () => {
    const owned = (propertyOwners ?? []).map((o) => [terrainAt(map, o.pos), o.owner]);
    expect(owned.every(([, owner]) => owner === US)).toBe(true);
    expect(owned.map(([terrain]) => terrain).sort()).toEqual(["airfield", "city", "city", "factory", "hq", "port"]);
  });

  it("the three 5-inch batteries are Artillery in bunkers (23-survival §2)", () => {
    const batteries = all.filter((u) => u.type === "artillery");
    expect(batteries).toHaveLength(3);
    expect(batteries.every((u) => terrainAt(map, u.pos) === "bunker")).toBe(true);
  });

  it("the US starts with VMF-211's four Wildcats, three Flak Guns, the Marines and a Submarine (23-survival §2)", () => {
    const count = (type: string) => all.filter((u) => u.owner === US && u.type === type).length;
    expect([count("fighter"), count("flakGun"), count("infantry"), count("assaultInfantry"), count("submarine")]).toEqual([4, 3, 4, 1, 1]);
  });

  it("Japan starts with only two Supply Ships, one off the south of the atoll and one off the north (23-survival §2)", () => {
    const japanese = all.filter((u) => u.owner === JAPAN);
    expect(japanese.map((u) => u.type)).toEqual(["supplyShip", "supplyShip"]);
    const atollMiddle = map.height / 2;
    expect(japanese.some((u) => u.pos.y > atollMiddle + 5)).toBe(true);
    expect(japanese.some((u) => u.pos.y < atollMiddle - 5)).toBe(true);
  });

  it("Japan's Supply Ships carry 30 loads, since Japan has no port to refill them at (23-survival §2)", () => {
    const state = start();
    const oilers = state.units.filter((u) => u.owner === JAPAN && u.type === "supplyShip");
    expect(oilers.map((u) => [u.ammo, stats.maxAmmo(state, u)])).toEqual([
      [30, 30],
      [30, 30],
    ]);
    // The US's own Supply Ships keep the usual 5.
    const usOiler = { ...oilers[0], owner: US } as (typeof oilers)[number];
    expect(stats.maxAmmo(state, usOiler)).toBe(5);
  });

  it("the landing beaches are on the south shores of Wilkes and Wake (23-survival §2)", () => {
    const beaches: Point[] = [];
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (terrainAt(map, P(x, y)) === "beach") beaches.push(P(x, y));
    expect(beaches.length).toBeGreaterThan(8);
    expect(new Set(beaches.map((b) => b.y)).size).toBe(1);
    const hq = (propertyOwners ?? []).find((o) => terrainAt(map, o.pos) === "hq");
    expect(beaches[0]?.y).toBeGreaterThan(hq?.pos.y ?? Infinity);
  });

  it("Japan earns nothing and builds nothing, even from a property it captures (23-survival §5d)", () => {
    const state = start();
    const port = state.properties.find((p) => terrainAt(map, p.pos) === "port");
    if (!port) throw new Error("no port");
    const captured: GameState = { ...state, properties: state.properties.map((p) => (p === port ? { ...p, owner: JAPAN } : p)) };
    expect(stats.propertyIncome(captured, JAPAN)).toBe(0);
    expect(buildOptions({ ...captured, currentPlayer: JAPAN }, port.pos)).toEqual([]);
    expect(play(captured, 2).state.players[JAPAN]?.funds).toBe(0);
  });

  it("the US loses when Japan captures the HQ or it has no units left, and Japan never loses (23-survival §5b)", () => {
    expect(victory).toEqual([{ type: "hqCapture" }, { type: "rout", side: "allies" }]);
    // Japan is still in the game before its first raid, with only its Supply Ships.
    const { state } = play(start(), 1);
    expect(state.players[JAPAN]?.defeated).toBe(false);
  });

  it("the nine waves of the siege arrive on history's days (23-survival §3)", () => {
    const { events } = play(start(), 16);
    const firstDay = new Map<number, number>();
    for (const e of events) if (e.type === "unitsArrived" && e.player === JAPAN && e.wave !== undefined && !firstDay.has(e.wave)) firstDay.set(e.wave, e.day);
    expect([...firstDay].slice(0, 9)).toEqual([
      [1, 1],
      [2, 2],
      [3, 3],
      [4, 5],
      [5, 7],
      [6, 9],
      [7, 11],
      [8, 13],
      [9, 15],
    ]);
  });

  it("the first landing comes with two Destroyers and two Landing Craft of naval infantry (23-survival §3)", () => {
    const first = arrivals?.find((a) => a.wave === 3);
    expect(first?.name).toBe("The first landing");
    expect(first?.units.map((u) => [u.type, (u.cargo ?? []).map((c) => c.type)])).toEqual([
      ["destroyer", []],
      ["destroyer", []],
      ["landingCraft", ["infantry", "infantry"]],
      ["landingCraft", ["infantry", "infantry"]],
    ]);
  });

  it("Japan's warships never sail home: no Destroyer, Battleship or Carrier of the siege has a sortie (23-survival §4a)", () => {
    const warships = (arrivals ?? []).filter((a) => a.player === JAPAN).flatMap((a) => a.units).filter((u) => ["destroyer", "battleship", "carrier", "submarine"].includes(u.type));
    expect(warships.length).toBeGreaterThan(0);
    expect(warships.every((u) => u.sortieTurns === undefined)).toBe(true);
    // No more than a handful of Destroyers in the whole siege.
    const destroyers = (arrivals ?? []).filter((a) => a.player === JAPAN).flatMap((a) => a.units).filter((u) => u.type === "destroyer");
    expect(destroyers.length).toBeLessThanOrEqual(7);
  });

  it("the second landing brings an anti-aircraft gun ashore with the naval infantry (23-survival §3, §6)", () => {
    const second = arrivals?.find((a) => a.wave === 9);
    const cargo = (second?.units ?? []).flatMap((u) => u.cargo ?? []).map((c) => c.type);
    expect(cargo).toContain("mobileAA");
    expect(cargo.filter((t) => t === "infantry" || t === "assaultInfantry").length).toBeGreaterThanOrEqual(16);
  });

  it("from the first landing until the carriers, every raid brings a fighter, so a plane parked on the HQ is never safe for long (23-survival §3, §6)", () => {
    for (const n of [4, 5, 6, 7]) {
      const raidWave = arrivals?.find((a) => a.wave === n);
      expect(raidWave?.units.filter((u) => u.type === "fighter"), `wave ${n}`).toEqual([{ type: "fighter", sortieTurns: 2 }]);
    }
  });

  it("the raids from the Marshalls go home after two turns (23-survival §3, §5c)", () => {
    const raiders = (arrivals ?? []).filter((a) => a.player === JAPAN).flatMap((a) => a.units).filter((u) => u.type === "bomber");
    expect(raiders.length).toBeGreaterThan(0);
    expect(raiders.every((u) => u.sortieTurns === 2)).toBe(true);
  });

  it("the carriers come from the west on day 13, their aircraft staying with them (23-survival §3)", () => {
    const carriers = arrivals?.find((a) => a.wave === 8);
    expect(carriers).toMatchObject({ day: 13, from: "west", name: "Carrier Division 2" });
    const aboard = (carriers?.units ?? []).flatMap((u) => u.cargo ?? []);
    expect(aboard.map((u) => u.type).sort()).toEqual(["diveBomber", "diveBomber", "fighter", "fighter"]);
    expect(aboard.every((u) => u.sortieTurns === undefined)).toBe(true);
  });

  it("Task Force 14 arrives for the US on the east edge on day 15 (23-survival §3, §10 Q4)", () => {
    const { events } = play(start(), 15);
    const relief = events.find((e) => e.type === "unitsArrived" && e.player === US);
    expect(relief).toMatchObject({ day: 15, name: "Task Force 14" });
    const types = relief?.type === "unitsArrived" ? relief.units.map((u) => u.unitType).sort() : [];
    expect(types).toEqual(["carrier", "destroyer", "landingCraft", "supplyShip"]);
  });

  it("Battleships come only in the stream, not in any wave (23-survival §4a)", () => {
    const inWaves = (arrivals ?? []).flatMap((a) => a.units).filter((u) => u.type === "battleship");
    expect(inWaves).toEqual([]);
    expect(waveGenerator?.stream?.unit).toEqual({ type: "battleship" });
  });

  it("the first Battleship comes on day 9, history's bombardment, then one every 4 days, every 3 from wave 10, every 2 from wave 15 and every day from wave 20 (23-survival §4a)", () => {
    const stream = waveGenerator?.stream;
    if (!stream) throw new Error("no stream");
    expect(stream.firstDay).toBe(9);
    expect([1, 9, 10, 14, 15, 19, 20, 30].map((wave) => streamGap(stream, wave))).toEqual([4, 4, 3, 3, 2, 2, 1, 1]);
  });

  it("Battleships arrive on days 9 and 13 and are still there when the second landing comes (23-survival §4a)", () => {
    const { state, events } = play(start(), 15);
    const days = events.flatMap((e) => (e.type === "unitsArrived" && e.name === "Battleship" ? [e.day] : []));
    expect(days).toEqual([9, 13]);
    expect(state.units.filter((u) => u.owner === JAPAN && u.type === "battleship")).toHaveLength(2);
    // The next is known: due day 17, four days after the second, as wave 9 has come but not wave 10.
    expect(state.arrivals.find((a) => a.stream)?.day).toBe(17);
  });

  it("Japan has at most 8 escorts, Destroyers, Submarines and Torpedo Boats, each replaced three days after it's sunk (23-survival §4b)", () => {
    expect(waveGenerator?.escorts).toMatchObject({ types: ["destroyer", "submarine", "torpedoBoat"], cap: 8, replaceAfterDays: 3 });
    // History's waves bring exactly that: 6 Destroyers and 2 Submarines.
    const escorts = (arrivals ?? []).filter((a) => a.player === JAPAN).flatMap((a) => a.units).filter((u) => ["destroyer", "submarine", "torpedoBoat"].includes(u.type));
    expect(escorts).toHaveLength(8);
  });

  it("with all 8 escorts still afloat, the first endless wave brings none (23-survival §4b)", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { state } = play(createGame({ ...wake.setup, seed }), 15);
      const wave10 = state.arrivals.filter((a) => a.wave === 10).flatMap((a) => a.units);
      expect(wave10.length).toBeGreaterThan(0);
      expect(wave10.filter((u) => ["destroyer", "submarine", "torpedoBoat"].includes(u.type))).toEqual([]);
    }
  });

  it("Japan's Landing Craft still sail home once they've unloaded (23-survival §5c)", () => {
    const craft = (arrivals ?? []).filter((a) => a.player === JAPAN).flatMap((a) => a.units).filter((u) => u.type === "landingCraft");
    expect(craft.length).toBeGreaterThan(0);
    expect(craft.every((u) => u.leavesWhenEmpty === true)).toBe(true);
  });

  it("Bombers come one more at a time after history: the first generated raid brings at most six, one more than wave 7's five (23-survival §4)", () => {
    expect(start().waveMost?.bomber).toBe(5);
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      let state = { ...start(), rng: seed };
      for (let wave = 10; wave <= 25; wave++) {
        const before = state.waveMost?.bomber ?? 0;
        state = generateWaves({ ...state, wave: wave - 1, arrivals: [] });
        const bombers = state.arrivals.filter((a) => a.player === JAPAN).flatMap((a) => a.units).filter((u) => u.type === "bomber").length;
        expect(bombers).toBeLessThanOrEqual(before + 1);
      }
    }
  });

  it("the endless waves grow steadily: 200,000 at wave 10, then 20,000 more each wave (23-survival §4)", () => {
    if (!waveGenerator) throw new Error("no waves");
    expect([10, 11, 12, 15, 20, 30].map((wave) => waveBudget(waveGenerator, wave))).toEqual([200000, 220000, 240000, 300000, 400000, 600000]);
  });

  it("the endless waves begin with wave 10 on day 17, known once the second landing arrives (23-survival §4)", () => {
    expect(waveGenerator).toMatchObject({ player: JAPAN, firstWave: 10, firstDay: 17, everyDays: 2, unitCap: 60 });
    const beforeWave9 = play(start(), 14).state;
    expect(beforeWave9.arrivals.some((a) => a.wave === 10)).toBe(false);
    const { state } = play(start(), 15);
    expect(state.wave).toBe(9);
    expect(state.arrivals.filter((a) => a.wave === 10).every((a) => a.day === 17)).toBe(true);
    expect(state.arrivals.some((a) => a.wave === 10)).toBe(true);
  });

  it("Japan's waves don't come from the east, the US supply route, before wave 15 (23-survival §4)", () => {
    expect(waveGenerator?.edges.find((e) => e.name === "east")?.fromWave).toBe(15);
    expect((arrivals ?? []).filter((a) => a.player === JAPAN).every((a) => a.from !== "east")).toBe(true);
  });

  it("a raid from the south edge reaches the south shore on the turn after it arrives (23-survival §2)", () => {
    const south = waveGenerator?.edges.find((e) => e.name === "south");
    const shoreRow = Math.max(...(propertyOwners ?? []).map((o) => o.pos.y));
    const bomberMove = 7;
    // A bomber strikes from the square next to its target.
    expect(south?.zone.every((p) => p.y - (shoreRow + 1) <= bomberMove)).toBe(true);
  });
});
