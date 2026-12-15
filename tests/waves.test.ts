import { describe, expect, it } from "vitest";
import { apply } from "../src/engine/apply";
import type { Command, GameEvent } from "../src/engine/commands";
import type { Point } from "../src/engine/map";
import { parseScenario } from "../src/engine/scenario";
import type { GameSetup, UnitSetup } from "../src/engine/setup";
import type { Arrival, ArrivingUnit, EscortPlan, GameState, StreamPlan, WaveGenerator } from "../src/engine/state";
import * as stats from "../src/engine/stats";
import { generateWaves, replaceEscorts, streamGap, waveBudget } from "../src/engine/waves";
import { waveLines } from "../src/game/objectives";
import { makeGame } from "./helpers";

const P = (x: number, y: number): Point => ({ x, y });
const endTurn: Command = { type: "endTurn" };

/** A small island in a sea, with an edge on each side. The east edge opens to the waves at wave 15. */
const ROWS = ["SSSSSSSSSSSS", "SSSSSSSSSSSS", "SSSS....SSSS", "SSSS....SSSS", "SSSSSSSSSSSS", "SSSSSSSSSSSS"];
const row = (y: number) => Array.from({ length: 12 }, (_, x) => P(x, y));
const column = (x: number) => Array.from({ length: 6 }, (_, y) => P(x, y));

const GENERATOR: WaveGenerator = {
  player: 1,
  patterns: "pacific",
  firstWave: 1,
  firstDay: 2,
  everyDays: 2,
  budget: 60000,
  growth: 0.12,
  edges: [
    { name: "north", zone: row(0) },
    { name: "south", zone: row(5) },
    { name: "west", zone: column(0) },
    { name: "east", zone: column(11), fromWave: 15 },
  ],
  convoy: { player: 0, fromWave: 4, every: 4, edge: "east", units: [{ type: "supplyShip" }] },
};

const setup = (overrides: Partial<Omit<GameSetup, "map" | "units">> = {}): Partial<Omit<GameSetup, "map" | "units">> => ({
  players: [
    { name: "US", nation: "us" },
    { name: "Japan", nation: "japan" },
  ],
  victory: [{ type: "hqCapture" }, { type: "rout", side: "allies" }],
  waveGenerator: GENERATOR,
  ...overrides,
});

const game = (overrides: Partial<Omit<GameSetup, "map" | "units">> = {}) =>
  makeGame(ROWS, [{ type: "infantry", owner: 0, pos: P(5, 2) }], setup(overrides));

/** Every event as both players end their turns for this many days. */
function play(state: GameState, days: number): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = [];
  let current = state;
  for (let i = 0; i < 2 * days; i++) {
    const result = apply(current, endTurn);
    if (!result.ok) throw new Error(result.message);
    events.push(...result.events);
    current = result.state;
  }
  return { state: current, events };
}

/** The arrivals generated for this wave (and its convoy), as if the wave before it had just arrived. */
const generated = (state: GameState, wave: number): Arrival[] => [...generateWaves({ ...state, wave: wave - 1, arrivals: [] }).arrivals];

const everyUnit = (arrivals: readonly Arrival[]): ArrivingUnit[] => arrivals.flatMap((a) => a.units);
const valueOf = (state: GameState, unit: ArrivingUnit): number =>
  stats.unitCost(state, 1, unit.type) + (unit.cargo ?? []).reduce((sum, c) => sum + valueOf(state, c), 0);

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);
const gameWithSeed = (seed: number) => game({ seed });

describe("Endless waves (23-survival §4)", () => {
  it("the first generated wave is known from the start of the game (23-survival §4)", () => {
    const coming = game().arrivals;
    expect(coming.length).toBeGreaterThan(0);
    expect(coming.every((a) => a.wave === 1 && a.day === 2 && a.player === 1)).toBe(true);
  });

  it("the same seed generates the same endless waves (23-survival §4)", () => {
    expect(play(gameWithSeed(7), 9).state.arrivals).toEqual(play(gameWithSeed(7), 9).state.arrivals);
    expect(play(gameWithSeed(7), 9).events).toEqual(play(gameWithSeed(7), 9).events);
  });

  it("different seeds bring different kinds of wave (23-survival §4)", () => {
    const names = new Set(SEEDS.map((seed) => gameWithSeed(seed).arrivals[0]?.name));
    expect(names.size).toBeGreaterThan(2);
  });

  it("endless waves come on fixed days, every few days from the first (23-survival §4, §10 Q1)", () => {
    // A small budget, so the waves never fill their edges: these test units never move away.
    const arrived = play(game({ waveGenerator: { ...GENERATOR, budget: 20000, growth: 0 } }), 9).events.flatMap((e) => (e.type === "unitsArrived" && e.player === 1 ? [[e.wave, e.day]] : []));
    const firstDays = new Map<number | undefined, number>();
    for (const [wave, day] of arrived) if (!firstDays.has(wave)) firstDays.set(wave, day as number);
    expect([...firstDays]).toEqual([
      [1, 2],
      [2, 4],
      [3, 6],
      [4, 8],
    ]);
  });

  it("the next wave is generated when the one before it arrives, so it is always known (23-survival §4)", () => {
    // Wave 1 arrives on Japan's turn on day 2.
    const { state } = play(game(), 1);
    expect(state.arrivals.map((a) => a.wave)).not.toContain(2);
    const afterWave1 = apply(state, endTurn);
    if (!afterWave1.ok) throw new Error(afterWave1.message);
    expect(afterWave1.state.wave).toBe(1);
    const coming = afterWave1.state.arrivals.filter((a) => a.player === 1);
    expect(coming.length).toBeGreaterThan(0);
    expect(coming.every((a) => a.wave === 2 && a.day === 4)).toBe(true);
  });

  it("each endless wave's budget is 12% more than the one before (23-survival §4)", () => {
    expect([1, 2, 3, 11].map((wave) => waveBudget(GENERATOR, wave))).toEqual([60000, 67200, 75264, Math.round(60000 * 1.12 ** 10)]);
  });

  it("with a step, each endless wave's budget is that many funds more than the one before (23-survival §4)", () => {
    const steady = { ...GENERATOR, budget: 200000, growth: 0, step: 20000 };
    expect([1, 2, 3, 11].map((wave) => waveBudget(steady, wave))).toEqual([200000, 220000, 240000, 400000]);
  });

  it("a wave's units, with their passengers, never cost more than its budget (23-survival §4)", () => {
    const state = game();
    for (const seed of SEEDS) {
      for (const wave of [1, 5, 12, 20]) {
        const units = everyUnit(generated({ ...state, rng: seed }, wave).filter((a) => a.player === 1));
        expect(units.length).toBeGreaterThan(0);
        const value = units.reduce((sum, u) => sum + valueOf(state, u), 0);
        expect(value).toBeLessThanOrEqual(waveBudget(GENERATOR, wave));
      }
    }
  });

  it("waves never enter from an edge before the wave it opens on, and Japan's waves never from the east: only its Battleships and replacements do (23-survival §4, §4a, §4b)", () => {
    const state = game();
    const japanFromEast = (wave: number) =>
      SEEDS.some((seed) => generated({ ...state, rng: seed }, wave).some((a) => a.player === 1 && a.from === "east"));
    for (const wave of [1, 6, 14, 15, 18, 25]) expect(japanFromEast(wave)).toBe(false);
    const replacedFrom = (wave: number) =>
      SEEDS.map((seed) => replaceEscorts({ ...escorted({ edges: ["east", "north"] }), rng: seed, wave }, [{ type: "destroyer", owner: 1 }]).arrivals.at(-1)?.from);
    expect(replacedFrom(14).every((from) => from === "north")).toBe(true);
    expect(replacedFrom(15)).toContain("east");
  });

  it("each group of a wave comes from a different edge where it can (23-survival §4)", () => {
    const state = game();
    for (const seed of SEEDS) {
      const groups = generated({ ...state, rng: seed }, 20).filter((a) => a.player === 1);
      expect(new Set(groups.map((a) => a.from)).size).toBe(groups.length);
    }
  });

  it("raids bring Fighters only from wave 12, and combined assaults come only from wave 14 (23-survival §4)", () => {
    const state = game();
    const waves = (wave: number) => SEEDS.map((seed) => generated({ ...state, rng: seed }, wave));
    const raids = (wave: number) => waves(wave).filter((w) => w[0]?.name === "Air raid");
    expect(raids(11).flatMap(everyUnit).some((u) => u.type === "fighter")).toBe(false);
    expect(raids(12).flatMap(everyUnit).some((u) => u.type === "fighter")).toBe(true);
    expect(waves(13).some((w) => w[0]?.name === "Combined assault")).toBe(false);
    expect(waves(14).some((w) => w[0]?.name === "Combined assault")).toBe(true);
  });

  it("landings bring Mobile AA ashore, so an aircraft parked on the HQ can't hold it alone (23-survival §6)", () => {
    const state = game();
    const landings = SEEDS.map((seed) => generated({ ...state, rng: seed }, 10)).filter((w) => w[0]?.name === "Landing");
    expect(landings.length).toBeGreaterThan(0);
    for (const wave of landings) expect(everyUnit(wave).some((u) => u.cargo?.some((c) => c.type === "mobileAA"))).toBe(true);
  });

  it("generated waves bring no Battleships: they come only in the stream, one at a time (23-survival §4a)", () => {
    const state = game();
    for (const seed of SEEDS) {
      for (const wave of [5, 14, 20, 30]) {
        const units = everyUnit(generated({ ...state, rng: seed }, wave));
        expect(units.some((u) => u.type === "battleship"), `seed ${seed}, wave ${wave}`).toBe(false);
      }
    }
  });

  it("Japan's endless waves bring no Bombardment and no Wolf pack: Battleships come in the stream, and escorts are capped and replaced (23-survival §4a, §4b)", () => {
    const state = game();
    for (const seed of SEEDS) {
      for (const wave of [5, 14, 20]) {
        const name = generated({ ...state, rng: seed }, wave)[0]?.name;
        expect(["Air raid", "Landing", "Carrier strike", "Combined assault"]).toContain(name);
      }
    }
  });

  it("a save from before the Bomber limit has no limit (23-survival §4)", () => {
    const old: GameState = { ...game() };
    delete (old as { waveMost?: unknown }).waveMost;
    const most = Math.max(...SEEDS.map((seed) => everyUnit(generated({ ...old, rng: seed }, 20)).filter((u) => u.type === "bomber").length));
    expect(most).toBeGreaterThan(3);
  });

  it("a wave with Bombers is never followed by another: an Air raid or Combined assault always has a break after it (23-survival §4)", () => {
    for (const seed of SEEDS) {
      let state = gameWithSeed(seed);
      let last: string | undefined;
      for (let wave = 1; wave <= 40; wave++) {
        state = generateWaves({ ...state, wave: wave - 1, arrivals: [] });
        const name = state.arrivals.find((a) => a.player === 1)?.name;
        const bombers = name === "Air raid" || name === "Combined assault";
        if (bombers) expect(last === "Air raid" || last === "Combined assault", `seed ${seed}, wave ${wave}`).toBe(false);
        last = name;
      }
    }
  });

  it("a generated wave's warships never sail home: Carriers, Destroyers and Battleships stay until sunk (23-survival §4a)", () => {
    const state = game();
    const ships = SEEDS.flatMap((seed) => [12, 15, 20].flatMap((wave) => everyUnit(generated({ ...state, rng: seed }, wave))));
    const warships = ships.filter((u) => u.type === "carrier" || u.type === "destroyer" || u.type === "battleship");
    expect(warships.some((u) => u.type === "carrier")).toBe(true);
    expect(warships.some((u) => u.type === "destroyer")).toBe(true);
    expect(warships.every((u) => u.sortieTurns === undefined && u.leavesWhenEmpty === undefined)).toBe(true);
  });

  it("Destroyers are a small share of a generated landing, carrier strike or combined assault (23-survival §4)", () => {
    const state = game();
    for (const seed of SEEDS) {
      const wave = generated({ ...state, rng: seed }, 15).filter((a) => a.player === 1);
      const destroyers = everyUnit(wave).filter((u) => u.type === "destroyer");
      expect(destroyers.reduce((sum, u) => sum + valueOf(state, u), 0)).toBeLessThanOrEqual(0.3 * waveBudget(GENERATOR, 15));
    }
  });

  it("land-based raiders in a generated wave go home after two turns, carrier aircraft don't (23-survival §3, §5c)", () => {
    const state = game();
    const units = SEEDS.flatMap((seed) => everyUnit(generated({ ...state, rng: seed }, 12).filter((a) => a.player === 1)));
    expect(units.filter((u) => u.type === "bomber").every((u) => u.sortieTurns === 2)).toBe(true);
    const carried = units.filter((u) => u.type === "carrier").flatMap((u) => u.cargo ?? []);
    expect(carried.length).toBeGreaterThan(0);
    expect(carried.every((c) => c.sortieTurns === undefined)).toBe(true);
  });

  it("a convoy arrives for the defender with every fourth wave from its first (23-survival §4)", () => {
    const state = game();
    const convoy = (wave: number) => generated(state, wave).filter((a) => a.player === 0);
    expect(convoy(3)).toEqual([]);
    expect(convoy(4)).toEqual([{ day: 8, player: 0, name: "Convoy", from: "east", zone: column(11), units: [{ type: "supplyShip" }] }]);
    expect(convoy(5)).toEqual([]);
    expect(convoy(8)).toHaveLength(1);
  });

  it("a wave's units over the waves' unit cap wait for room (23-survival §4)", () => {
    const state = game({ waveGenerator: { ...GENERATOR, unitCap: 2 } });
    const { state: after } = play(state, 2);
    expect(after.units.filter((u) => u.owner === 1).reduce((n, u) => n + 1 + u.cargo.length, 0)).toBeLessThanOrEqual(2);
    expect(after.arrivals.some((a) => a.wave === 1)).toBe(true);
  });

  it("generated waves follow the map's own scripted waves (23-survival §3, §4)", () => {
    const scripted: Arrival = { day: 1, player: 1, wave: 1, name: "The noon raid", zone: row(5), units: [{ type: "bomber", sortieTurns: 2 }] };
    const state = game({ arrivals: [scripted], waveGenerator: { ...GENERATOR, firstWave: 2 } });
    expect(state.arrivals).toEqual([scripted]);
    const result = apply(state, endTurn);
    if (!result.ok) throw new Error(result.message);
    expect(result.state.wave).toBe(1);
    const coming = result.state.arrivals;
    expect(coming.length).toBeGreaterThan(0);
    expect(coming.every((a) => a.wave === 2 && a.day === 2)).toBe(true);
  });
});

/** Battleships one at a time: every 4 days, 3 from wave 10, 2 from wave 15, 1 from wave 20. */
const STREAM: StreamPlan = {
  unit: { type: "battleship" },
  name: "Battleship",
  firstDay: 2,
  gaps: [
    { fromWave: 1, days: 4 },
    { fromWave: 10, days: 3 },
    { fromWave: 15, days: 2 },
    { fromWave: 20, days: 1 },
  ],
  edges: ["north", "south", "east"],
};
const streamed = (stream: Partial<StreamPlan> = {}, generator: Partial<WaveGenerator> = {}) =>
  game({ waveGenerator: { ...GENERATOR, ...generator, stream: { ...STREAM, ...stream } } });
const streamArrivals = (state: GameState) => state.arrivals.filter((a) => a.stream);
/** The stream ship scheduled next, as if the one due on `last` had just arrived with this wave reached on this day. */
const nextShip = (state: GameState, last: number, wave: number, day: number) =>
  streamArrivals(generateWaves({ ...state, day, wave, streamDay: last, arrivals: [] }))[0];

describe("The capital-ship stream (23-survival §4a)", () => {
  it("the first stream ship is known from the start of the game, due on the stream's first day (23-survival §4a)", () => {
    const state = streamed();
    expect(streamArrivals(state)).toHaveLength(1);
    expect(streamArrivals(state)[0]).toMatchObject({ day: 2, player: 1, name: "Battleship", units: [{ type: "battleship" }] });
    expect(streamArrivals(state)[0]?.wave).toBeUndefined();
  });

  it("each stream ship is due a gap after the one before, the gap shrinking as the waves go on, to one a day (23-survival §4a)", () => {
    expect([1, 9, 10, 14, 15, 19, 20, 40].map((wave) => streamGap(STREAM, wave))).toEqual([4, 4, 3, 3, 2, 2, 1, 1]);
    const state = streamed();
    expect([9, 10, 15, 25].map((wave) => nextShip(state, 30, wave, 30)?.day)).toEqual([34, 33, 32, 31]);
  });

  it("stream ships come one at a time: the next is scheduled only once the one before has arrived (23-survival §4a)", () => {
    const state = streamed();
    const again = generateWaves(generateWaves(state));
    expect(streamArrivals(again)).toEqual(streamArrivals(state));
  });

  it("never more than one stream ship a day: one that came late pushes the next to a later day (23-survival §4a)", () => {
    // Due on day 20 but held back by the unit cap until day 25: the next is on day 26, not day 21.
    expect(nextShip(streamed(), 20, 25, 25)?.day).toBe(26);
  });

  it("a stream ship arrives on its day and never sails home (23-survival §4a)", () => {
    const state = streamed({ gaps: [{ fromWave: 1, days: 2 }] }, { firstDay: 50 });
    const { state: after, events } = play(state, 9);
    const battleships = after.units.filter((u) => u.owner === 1 && u.type === "battleship");
    expect(battleships).toHaveLength(4);
    expect(battleships.every((u) => u.sortie === undefined && u.homeward === undefined)).toBe(true);
    const days = events.flatMap((e) => (e.type === "unitsArrived" && e.name === "Battleship" ? [e.day] : []));
    expect(days).toEqual([2, 4, 6, 8]);
    expect(events.some((e) => e.type === "unitHomeward" || e.type === "unitLeft")).toBe(false);
  });

  it("a stream ship comes only from the waves' edges that are open (23-survival §4a)", () => {
    for (const seed of SEEDS) {
      const state = { ...streamed({ edges: ["north", "east"] }), rng: seed };
      expect(nextShip(state, 10, 14, 10)?.from).toBe("north");
      expect(["north", "east"]).toContain(nextShip(state, 10, 15, 10)?.from);
    }
  });
});

/** At most 2 Destroyers, Submarines and Torpedo Boats; each one lost replaced 3 days later. */
const ESCORTS: EscortPlan = { types: ["destroyer", "submarine", "torpedoBoat"], cap: 2, replaceAfterDays: 3, edges: ["north", "south", "east"] };
const escorted = (escorts: Partial<EscortPlan> = {}, units: readonly UnitSetup[] = [{ type: "infantry", owner: 0, pos: P(5, 2) }]) =>
  makeGame(ROWS, units, setup({ waveGenerator: { ...GENERATOR, escorts: { ...ESCORTS, ...escorts } } }));
const isEscort = (u: { readonly type: string }) => u.type === "destroyer" || u.type === "submarine" || u.type === "torpedoBoat";
const landings = (state: GameState, wave: number) =>
  SEEDS.map((seed) => generated({ ...state, rng: seed }, wave).filter((a) => a.player === 1)).filter((w) => w[0]?.name === "Landing");

describe("Escorts: capped, and replaced when lost (23-survival §4b)", () => {
  it("a wave buys escorts only up to the cap, counting those already on the map (23-survival §4b)", () => {
    const state = escorted({}, [{ type: "infantry", owner: 0, pos: P(5, 2) }, { type: "destroyer", owner: 1, pos: P(0, 0) }]);
    const waves = landings(state, 20);
    expect(waves.length).toBeGreaterThan(0);
    for (const wave of waves) expect(everyUnit(wave).filter(isEscort).length).toBeLessThanOrEqual(1);
    // Without the cap the same waves bring more.
    expect(Math.max(...landings(game(), 20).map((w) => everyUnit(w).filter(isEscort).length))).toBeGreaterThan(1);
  });

  it("escorts on the way count toward the cap too (23-survival §4b)", () => {
    const state = escorted();
    const coming: Arrival = { day: 30, player: 1, name: "Replacement", from: "north", zone: row(0), units: [{ type: "destroyer" }, { type: "submarine" }] };
    const next = generateWaves({ ...state, wave: 19, arrivals: [coming] });
    expect(everyUnit(next.arrivals.filter((a) => a.wave === 20)).filter(isEscort)).toEqual([]);
  });

  it("the budget escorts can't use buys more of the wave's other units (23-survival §4b)", () => {
    const full = escorted({ cap: 0 });
    for (const seed of SEEDS) {
      const capped = generated({ ...full, rng: seed }, 20);
      const free = generated({ ...game(), rng: seed }, 20);
      if (capped[0]?.name !== "Landing" || free[0]?.name !== "Landing") continue;
      const craft = (w: Arrival[]) => everyUnit(w).filter((u) => u.type === "landingCraft").length;
      expect(everyUnit(capped).filter(isEscort)).toEqual([]);
      expect(craft(capped)).toBeGreaterThan(craft(free));
    }
  });

  it("an escort sunk is replaced by one of the same type, due three days later from one of the plan's edges (23-survival §4b)", () => {
    const state = escorted({}, [
      { type: "destroyer", owner: 0, pos: P(1, 1) },
      { type: "destroyer", owner: 1, pos: P(2, 1), hp: 5 },
    ]);
    const ours = state.units.find((u) => u.owner === 0);
    const theirs = state.units.find((u) => u.owner === 1);
    if (!ours || !theirs) throw new Error("missing unit");
    const result = apply(state, { type: "move", unitId: ours.id, path: [], action: { type: "attack", target: theirs.id } });
    if (!result.ok) throw new Error(result.message);
    expect(result.state.units.some((u) => u.id === theirs.id)).toBe(false);
    const replacement = result.state.arrivals.find((a) => a.name === "Replacement");
    expect(replacement).toMatchObject({ day: state.day + 3, player: 1, units: [{ type: "destroyer" }] });
    expect(["north", "south"]).toContain(replacement?.from);
  });

  it("only the waves' player's escorts are replaced: not its Battleships, nor the defender's ships (23-survival §4b)", () => {
    const state = escorted();
    const after = replaceEscorts(state, [
      { type: "battleship", owner: 1 },
      { type: "destroyer", owner: 0 },
      { type: "submarine", owner: 1 },
    ]);
    const added = after.arrivals.filter((a) => a.name === "Replacement");
    expect(added.map((a) => a.units)).toEqual([[{ type: "submarine" }]]);
  });

  it("an escort that would go over the cap on the map waits for room (23-survival §4b)", () => {
    const state = escorted({ cap: 1 }, [{ type: "infantry", owner: 0, pos: P(5, 2) }, { type: "destroyer", owner: 1, pos: P(0, 0) }]);
    const due: Arrival = { day: 1, player: 1, name: "Replacement", from: "north", zone: row(0), units: [{ type: "destroyer" }] };
    const { state: after } = play({ ...state, arrivals: [due] }, 1);
    expect(after.units.filter((u) => u.owner === 1 && u.type === "destroyer")).toHaveLength(1);
    expect(after.arrivals.some((a) => a.name === "Replacement")).toBe(true);
  });
});

describe("The wave forecast (23-survival §4)", () => {
  it("the HUD shows the wave reached and the next wave's day, kind and edge (23-survival §4)", () => {
    const next: Arrival = { day: 7, player: 1, wave: 5, name: "Air raid", from: "south", zone: row(5), units: [{ type: "bomber" }] };
    const state = { ...game(), wave: 4, arrivals: [next] };
    expect(waveLines(state)).toEqual([{ player: 1, text: "Wave 4 · Next: day 7, Air raid from the south" }]);
  });

  it("a wave in groups names every edge it comes from (23-survival §4)", () => {
    const group = (from: string): Arrival => ({ day: 9, player: 1, wave: 6, name: "Combined assault", from, zone: row(5), units: [{ type: "bomber" }] });
    const state = { ...game(), wave: 5, arrivals: [group("south"), group("west"), group("north")] };
    expect(waveLines(state)[0]?.text).toBe("Wave 5 · Next: day 9, Combined assault from the south, west and north");
  });

  it("the HUD also shows the day and edge of the next stream ship (23-survival §4a)", () => {
    const next: Arrival = { day: 7, player: 1, wave: 5, name: "Air raid", from: "south", zone: row(5), units: [{ type: "bomber" }] };
    const ship: Arrival = { day: 9, player: 1, name: "Battleship", from: "west", zone: column(0), units: [{ type: "battleship" }], stream: true };
    const state = { ...game(), wave: 4, arrivals: [next, ship] };
    expect(waveLines(state)).toEqual([{ player: 1, text: "Wave 4 · Next: day 7, Air raid from the south · Battleship: day 9 from the west" }]);
  });

  it("a map without waves shows no wave line (23-survival §4)", () => {
    expect(waveLines(makeGame(["...."], [{ type: "infantry", owner: 0, pos: P(0, 0) }]))).toEqual([]);
  });
});

describe("Waves in scenario files (23-survival §4)", () => {
  const scenario = (waves: Record<string, unknown>) => ({
    id: "waves-test",
    name: "Waves test",
    description: "A test",
    map: ROWS,
    players: [
      { name: "US", nation: "us" },
      { name: "Japan", nation: "japan" },
    ],
    units: [{ type: "infantry", owner: 0, pos: { x: 5, y: 2 } }],
    victory: [{ type: "hqCapture" }, { type: "rout", side: "allies" }],
    waves,
  });
  const WAVES = { ...GENERATOR, edges: GENERATOR.edges.map((e) => ({ ...e })) };

  it("a scenario file can describe its endless waves (23-survival §4)", () => {
    expect(parseScenario(scenario(WAVES)).setup.waveGenerator).toEqual(GENERATOR);
  });

  it("a scenario file is refused if its waves name an unknown pattern set, have no open edge or a convoy edge that isn't there (23-survival §4)", () => {
    expect(() => parseScenario(scenario({ ...WAVES, patterns: "arctic" }))).toThrow(/pattern set/);
    expect(() => parseScenario(scenario({ ...WAVES, edges: [{ name: "east", zone: column(11), fromWave: 15 }] }))).toThrow(/no edge is open/);
    expect(() => parseScenario(scenario({ ...WAVES, convoy: { ...GENERATOR.convoy, edge: "nowhere" } }))).toThrow(/convoy/);
    expect(() => parseScenario(scenario({ ...WAVES, everyDays: 0 }))).toThrow(/everyDays/);
  });

  it("a scenario file can describe a stream of capital ships beside its waves (23-survival §4a)", () => {
    expect(parseScenario(scenario({ ...WAVES, stream: STREAM })).setup.waveGenerator?.stream).toEqual(STREAM);
  });

  it("a scenario file can cap the waves' escorts and have them replaced, and is refused if a replacement is due in under a day or from an edge that isn't there (23-survival §4b)", () => {
    expect(parseScenario(scenario({ ...WAVES, escorts: ESCORTS })).setup.waveGenerator?.escorts).toEqual(ESCORTS);
    expect(() => parseScenario(scenario({ ...WAVES, escorts: { ...ESCORTS, replaceAfterDays: 0 } }))).toThrow(/replaceAfterDays/);
    expect(() => parseScenario(scenario({ ...WAVES, escorts: { ...ESCORTS, edges: ["nowhere"] } }))).toThrow(/nowhere/);
    expect(() => parseScenario(scenario({ ...WAVES, escorts: { ...ESCORTS, types: ["spaceship"] } }))).toThrow(/spaceship/);
  });

  it("a scenario file is refused if its stream's ships go home, a gap is under a day, or it names an edge that isn't there (23-survival §4a)", () => {
    expect(() => parseScenario(scenario({ ...WAVES, stream: { ...STREAM, unit: { type: "battleship", sortieTurns: 5 } } }))).toThrow(/never go home/);
    expect(() => parseScenario(scenario({ ...WAVES, stream: { ...STREAM, gaps: [{ fromWave: 1, days: 0 }] } }))).toThrow(/days/);
    expect(() => parseScenario(scenario({ ...WAVES, stream: { ...STREAM, edges: ["nowhere"] } }))).toThrow(/nowhere/);
    expect(() => parseScenario(scenario({ ...WAVES, stream: { ...STREAM, gaps: [] } }))).toThrow(/gap/);
  });
});
