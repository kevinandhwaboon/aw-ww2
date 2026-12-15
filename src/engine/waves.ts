// The endless waves of a survival map (23-survival §4). Each wave is generated from the map's
// pattern set with the game's seeded RNG when the wave before it arrives, so it is always known in
// advance (the forecast) and the same seed always gives the same waves. Generated waves are ordinary
// arrivals (engine/arrivals.ts).

import { WAVE_PATTERNS, WAVE_PATTERN_SET_IDS, type WavePattern, type WaveUnitEntry } from "./data/waves";
import { unitProblem } from "./arrivals";
import { inBounds, type GameMap } from "./map";
import { nextFloat, type RngState } from "./rng";
import type { Loss } from "./losses";
import type { Arrival, ArrivingUnit, ConvoyPlan, EscortPlan, GameState, PlayerId, StreamPlan, WaveEdge, WaveGenerator } from "./state";
import type { UnitTypeId } from "./data/units";
import * as stats from "./stats";

/**
 * A generated wave's value in funds: the first one's budget, then each wave `growth` bigger than the
 * one before and `step` more (23-survival §4).
 */
export function waveBudget(generator: WaveGenerator, wave: number): number {
  const after = wave - generator.firstWave;
  return Math.round(generator.budget * (1 + generator.growth) ** after + (generator.step ?? 0) * after);
}

/** The day a generated wave is due (23-survival §4, §10 Q1: on fixed days). */
export function waveDay(generator: WaveGenerator, wave: number): number {
  return generator.firstDay + (wave - generator.firstWave) * generator.everyDays;
}

/** Whether a generated wave has a convoy for the defender with it. */
export function hasConvoy(convoy: ConvoyPlan, wave: number): boolean {
  return wave >= convoy.fromWave && (wave - convoy.fromWave) % convoy.every === 0;
}

const isWhole = (n: number, least: number) => Number.isInteger(n) && n >= least;

/** Why this generator can't be in a scenario, or null if it can. */
export function generatorProblem(generator: WaveGenerator, map: GameMap, playerCount: number): string | null {
  const { player, firstWave, firstDay, everyDays, budget, growth, edges, unitCap, convoy } = generator;
  const isPlayer = (id: PlayerId) => isWhole(id, 0) && id < playerCount;
  if (!isPlayer(player)) return `unknown player ${player}`;
  if (!WAVE_PATTERN_SET_IDS.includes(generator.patterns)) return `unknown pattern set ${generator.patterns}`;
  if (!isWhole(firstWave, 1)) return `"firstWave" must be 1 or more`;
  if (!isWhole(firstDay, 1)) return `"firstDay" must be day 1 or later`;
  if (!isWhole(everyDays, 1)) return `"everyDays" must be 1 or more`;
  if (!(budget > 0) || !Number.isFinite(budget)) return `"budget" must be more than 0`;
  if (!(growth >= 0) || !Number.isFinite(growth)) return `"growth" can't be negative`;
  if (generator.step !== undefined && (!(generator.step >= 0) || !Number.isFinite(generator.step))) return `"step" can't be negative`;
  if (unitCap !== undefined && !isWhole(unitCap, 1)) return `"unitCap" must be 1 or more`;
  if (edges.length === 0) return "list at least one edge";
  for (const edge of edges) {
    if (edges.filter((e) => e.name === edge.name).length > 1) return `two edges are called ${edge.name}`;
    if (edge.zone.length === 0) return `edge ${edge.name}: list at least one square`;
    const outside = edge.zone.find((p) => !inBounds(map, p));
    if (outside) return `edge ${edge.name}: (${outside.x}, ${outside.y}) is outside the map`;
    if (edge.fromWave !== undefined && !isWhole(edge.fromWave, 1)) return `edge ${edge.name}: "fromWave" must be 1 or more`;
  }
  if (openEdges(generator, firstWave).length === 0) return `no edge is open for wave ${firstWave}`;
  if (convoy) {
    if (!isPlayer(convoy.player)) return `convoy: unknown player ${convoy.player}`;
    if (!isWhole(convoy.fromWave, 1) || !isWhole(convoy.every, 1)) return `convoy: "fromWave" and "every" must be 1 or more`;
    if (!edges.some((e) => e.name === convoy.edge)) return `convoy: no edge called ${convoy.edge}`;
    if (convoy.units.length === 0) return "convoy: list at least one unit";
    for (const unit of convoy.units) {
      const problem = unitProblem(unit);
      if (problem) return `convoy: ${problem}`;
    }
  }
  if (generator.stream) {
    const problem = streamProblem(generator.stream, generator);
    if (problem) return `stream: ${problem}`;
  }
  if (generator.escorts) {
    const problem = escortProblem(generator.escorts, generator);
    if (problem) return `escorts: ${problem}`;
  }
  return null;
}

/** Why this escort plan can't be in a scenario, or null if it can (23-survival §4b). */
function escortProblem(escorts: EscortPlan, generator: WaveGenerator): string | null {
  if (escorts.types.length === 0) return "list at least one unit type";
  if (!isWhole(escorts.cap, 0)) return `"cap" can't be negative`;
  if (!isWhole(escorts.replaceAfterDays, 1)) return `"replaceAfterDays" must be 1 or more`;
  if (escorts.edges.length === 0) return "list at least one edge";
  const unknown = escorts.edges.find((name) => !generator.edges.some((e) => e.name === name));
  if (unknown !== undefined) return `no edge called ${unknown}`;
  return null;
}

/**
 * How many of the waves' escorts the attacker has (23-survival §4b): on the map, and still to arrive,
 * so a wave never buys escorts that would take it over the cap when they come.
 */
export function escortCount(state: GameState, generator: WaveGenerator, escorts: EscortPlan): number {
  const isEscort = (type: UnitTypeId) => escorts.types.includes(type);
  const onMap = state.units.filter((u) => u.owner === generator.player && isEscort(u.type)).length;
  const coming = state.arrivals.filter((a) => a.player === generator.player).flatMap((a) => a.units).filter((u) => isEscort(u.type)).length;
  return onMap + coming;
}

/**
 * Each of the attacker's escorts lost to this command is replaced (23-survival §4b): one of the same
 * type is due `replaceAfterDays` days from today, from one of the plan's open edges picked by the
 * seeded RNG. It takes the lost one's place under the cap.
 */
export function replaceEscorts(state: GameState, lost: readonly Loss[]): GameState {
  const generator = state.waveGenerator;
  const escorts = generator?.escorts;
  if (!generator || !escorts) return state;
  const sunk = lost.filter((u) => u.owner === generator.player && escorts.types.includes(u.type));
  if (sunk.length === 0) return state;
  const edges = openEdges(generator, Math.max(state.wave, 1)).filter((e) => escorts.edges.includes(e.name));
  let rng = state.rng;
  const added: Arrival[] = [];
  for (const unit of sunk) {
    const chosen = pick(edges, () => 1, rng);
    rng = chosen.rng;
    if (!chosen.item) continue;
    added.push({
      day: state.day + escorts.replaceAfterDays,
      player: generator.player,
      name: "Replacement",
      from: chosen.item.name,
      zone: chosen.item.zone,
      units: [{ type: unit.type }],
      ...(generator.unitCap === undefined ? {} : { unitCap: generator.unitCap }),
    });
  }
  return { ...state, rng, arrivals: [...state.arrivals, ...added] };
}

/** Why this stream can't be in a scenario, or null if it can (23-survival §4a). */
function streamProblem(stream: StreamPlan, generator: WaveGenerator): string | null {
  const problem = unitProblem(stream.unit);
  if (problem) return problem;
  if (stream.unit.sortieTurns !== undefined || stream.unit.leavesWhenEmpty) return "its ships never go home";
  if (!isWhole(stream.firstDay, 1)) return `"firstDay" must be day 1 or later`;
  if (stream.gaps.length === 0) return "list at least one gap";
  for (const [i, gap] of stream.gaps.entries()) {
    if (!isWhole(gap.days, 1)) return `gap ${i}: "days" must be 1 or more`;
    if (!isWhole(gap.fromWave, 0)) return `gap ${i}: "fromWave" can't be negative`;
    const before = stream.gaps[i - 1];
    if (before && gap.fromWave <= before.fromWave) return `gap ${i}: "fromWave" must rise`;
  }
  if (stream.edges.length === 0) return "list at least one edge";
  const unknown = stream.edges.find((name) => !generator.edges.some((e) => e.name === name));
  if (unknown !== undefined) return `no edge called ${unknown}`;
  return null;
}

const openEdges = (generator: WaveGenerator, wave: number) => generator.edges.filter((e) => (e.fromWave ?? 1) <= wave);

/** Picks one of `items` by the RNG, each as likely as its weight. */
function pick<T>(items: readonly T[], weight: (item: T) => number, rng: RngState): { item: T | undefined; rng: RngState } {
  const total = items.reduce((sum, item) => sum + weight(item), 0);
  const roll = nextFloat(rng);
  let left = roll.value * total;
  for (const item of items) {
    left -= weight(item);
    if (left < 0) return { item, rng: roll.rng };
  }
  return { item: items[items.length - 1], rng: roll.rng };
}

/**
 * The units a pattern buys with this wave's budget, group by group, and the edge each group comes
 * from: a different open edge for each where the pattern allows it. Each entry gets its share of the
 * budget (shares of the entries in play scaled to add up to 1) and buys as many whole units, with
 * their passengers, as that pays for, at the waves' player's prices (the modifier layer). What's left
 * over then buys more, one unit at a time, biggest share first, while any entry is still affordable,
 * so a wave is never empty while its budget can pay for any of its units.
 */
function buyWave(state: GameState, generator: WaveGenerator, pattern: WavePattern, wave: number, rng: RngState) {
  const budget = waveBudget(generator, wave);
  const inPlay = (entry: { readonly fromWave?: number }) => (entry.fromWave ?? 1) <= wave;
  const cost = (type: ArrivingUnit["type"]) => stats.unitCost(state, generator.player, type);
  const open = openEdges(generator, wave);
  const used = new Set<string>();
  let current = rng;

  const groups: { edge: WaveEdge; units: ArrivingUnit[] }[] = [];
  const entries: { entry: WaveUnitEntry; group: number; price: number; count: number }[] = [];
  for (const part of pattern.parts) {
    const allowed = open.filter((e) => part.edges.includes(e.name));
    const fresh = allowed.filter((e) => !used.has(e.name));
    const choices = fresh.length > 0 ? fresh : allowed.length > 0 ? allowed : open;
    const chosen = pick(choices, () => 1, current);
    current = chosen.rng;
    if (!chosen.item) continue;
    used.add(chosen.item.name);
    groups.push({ edge: chosen.item, units: [] });
    for (const entry of part.units.filter(inPlay)) {
      const price = cost(entry.type) + (entry.cargo ?? []).reduce((sum, type) => sum + cost(type), 0);
      if (price > 0) entries.push({ entry, group: groups.length - 1, price, count: 0 });
    }
  }

  // A ramped type is held to one more than the most any wave has brought so far (23-survival §4).
  const room = (type: UnitTypeId) => {
    if (!state.waveMost) return Infinity;
    const limit = (state.waveMost[type] ?? 0) + 1;
    return limit - entries.reduce((sum, e) => sum + (e.entry.type === type && e.entry.ramp ? e.count : 0), 0);
  };
  // Escorts are held to the cap, counting those on the map and on the way (23-survival §4b).
  const { escorts } = generator;
  const isEscort = (type: UnitTypeId) => escorts?.types.includes(type) ?? false;
  const escortsBefore = escorts ? escortCount(state, generator, escorts) : 0;
  const escortRoom = () =>
    escorts ? escorts.cap - escortsBefore - entries.reduce((sum, e) => sum + (isEscort(e.entry.type) ? e.count : 0), 0) : Infinity;
  const totalShare = entries.reduce((sum, e) => sum + e.entry.share, 0);
  let left = budget;
  for (const e of entries) {
    const afford = totalShare > 0 ? Math.floor((budget * e.entry.share) / totalShare / e.price) : 0;
    let count = e.entry.ramp ? Math.min(afford, Math.max(0, room(e.entry.type))) : afford;
    // When the limit holds a ramped entry back, the rest of its share is left unspent, not spent on
    // more of the others.
    const rampHeld = count < afford;
    // But escorts held back by their cap leave their share to buy more of the wave's other units.
    if (isEscort(e.entry.type)) count = Math.min(count, Math.max(0, escortRoom()));
    e.count = count;
    left -= rampHeld ? (budget * e.entry.share) / totalShare : e.count * e.price;
  }
  const byShare = [...entries].sort((a, b) => b.entry.share - a.entry.share);
  for (let bought = true; bought; ) {
    bought = false;
    for (const e of byShare) {
      if (e.price > left || (e.entry.ramp && room(e.entry.type) <= 0) || (isEscort(e.entry.type) && escortRoom() <= 0)) continue;
      e.count++;
      left -= e.price;
      bought = true;
    }
  }

  for (const { entry, group, count } of entries) {
    const unit: ArrivingUnit = {
      type: entry.type,
      ...(entry.cargo ? { cargo: entry.cargo.map((type) => ({ type })) } : {}),
      ...(entry.sortieTurns === undefined ? {} : { sortieTurns: entry.sortieTurns }),
      ...(entry.leavesWhenEmpty ? { leavesWhenEmpty: true } : {}),
    };
    for (let i = 0; i < count; i++) groups[group]?.units.push(unit);
  }
  return { groups: groups.filter((g) => g.units.length > 0), rng: current };
}

/**
 * Makes sure the next wave is known: once no wave of the generator's player is still to come, the
 * next generated wave is added to the arrivals, with the defender's convoy when one is due
 * (23-survival §4); and the next ship of the map's stream, if it has one (§4a). Runs at the start of
 * every turn, after arrivals.
 */
export function generateWaves(state: GameState): GameState {
  const generator = state.waveGenerator;
  if (!generator) return state;
  return generateStream(generateNextWave(state, generator), generator);
}

function generateNextWave(state: GameState, generator: WaveGenerator): GameState {
  const comingWave = state.arrivals.some((a) => a.player === generator.player && a.wave !== undefined && a.wave > state.wave);
  if (comingWave) return state;
  const wave = Math.max(state.wave + 1, generator.firstWave);
  const day = waveDay(generator, wave);
  const set = WAVE_PATTERNS[generator.patterns];
  // Not one with the same spacing as the wave before, so there's a break between them.
  const lastSpacing = set.find((p) => p.id === state.waveLastPattern)?.spacing;
  const patterns = set.filter((p) => (p.fromWave ?? 1) <= wave && p.weight > 0 && (lastSpacing === undefined || p.spacing !== lastSpacing));
  const chosen = pick(patterns, (p) => p.weight, state.rng);
  if (!chosen.item) return { ...state, rng: chosen.rng };
  const bought = buyWave(state, generator, chosen.item, wave, chosen.rng);
  const arrivals: Arrival[] = bought.groups.map(({ edge, units }) => ({
    day,
    player: generator.player,
    wave,
    name: chosen.item?.name ?? "",
    from: edge.name,
    zone: edge.zone,
    units,
    ...(generator.unitCap === undefined ? {} : { unitCap: generator.unitCap }),
  }));
  const { convoy } = generator;
  const convoyEdge = convoy && generator.edges.find((e) => e.name === convoy.edge);
  if (convoy && convoyEdge && hasConvoy(convoy, wave)) {
    arrivals.push({ day, player: convoy.player, name: convoy.name ?? "Convoy", from: convoyEdge.name, zone: convoyEdge.zone, units: convoy.units });
  }
  return {
    ...state,
    rng: bought.rng,
    arrivals: [...state.arrivals, ...arrivals],
    waveLastPattern: chosen.item.id,
    ...rampRecord(state, generator, bought.groups.flatMap((g) => g.units)),
  };
}

/**
 * The days between one stream ship and the next once this wave has been reached (23-survival §4a):
 * the gap of the last entry whose `fromWave` has been reached, or the first entry before any has.
 */
export function streamGap(stream: StreamPlan, wave: number): number {
  let days = stream.gaps[0]?.days ?? 1;
  for (const gap of stream.gaps) if (gap.fromWave <= wave) days = gap.days;
  return Math.max(1, days);
}

/**
 * Makes sure the next stream ship is known (23-survival §4a): once none is still to come, the next is
 * added to the arrivals, due the gap for the wave reached after the one before it (the stream's first
 * day for the first), and never on a day that has begun, so no more than one comes a day. Its edge
 * is picked by the seeded RNG among the stream's edges open for the wave reached.
 */
function generateStream(state: GameState, generator: WaveGenerator): GameState {
  const { stream } = generator;
  if (!stream || state.arrivals.some((a) => a.stream)) return state;
  const day = state.streamDay === undefined ? stream.firstDay : Math.max(state.streamDay + streamGap(stream, state.wave), state.day + 1);
  const edges = openEdges(generator, Math.max(state.wave, 1)).filter((e) => stream.edges.includes(e.name));
  const chosen = pick(edges, () => 1, state.rng);
  if (!chosen.item) return { ...state, rng: chosen.rng };
  const arrival: Arrival = {
    day,
    player: generator.player,
    name: stream.name,
    from: chosen.item.name,
    zone: chosen.item.zone,
    units: [stream.unit],
    ...(generator.unitCap === undefined ? {} : { unitCap: generator.unitCap }),
    stream: true,
  };
  return { ...state, rng: chosen.rng, arrivals: [...state.arrivals, arrival], streamDay: day };
}

/** The next stream ship still to come, for the forecast (23-survival §4a). */
export function nextStream(state: GameState): Arrival | undefined {
  return state.arrivals.find((a) => a.stream);
}

/** The unit types a pattern set brings in one more at a time (23-survival §4). */
export function rampedTypes(generator: WaveGenerator): UnitTypeId[] {
  const types = WAVE_PATTERNS[generator.patterns].flatMap((p) => p.parts.flatMap((part) => part.units.filter((u) => u.ramp).map((u) => u.type)));
  return [...new Set(types)];
}

/** The most of each ramped type in any one of these waves, each a list of its units. */
export function mostPerWave(generator: WaveGenerator, waves: readonly (readonly ArrivingUnit[])[]): Partial<Record<UnitTypeId, number>> {
  const most: Partial<Record<UnitTypeId, number>> = {};
  for (const type of rampedTypes(generator)) most[type] = Math.max(0, ...waves.map((units) => units.filter((u) => u.type === type).length));
  return most;
}

/** The state's record of the most of each ramped type a wave has brought, with a new wave's units counted in. */
function rampRecord(state: GameState, generator: WaveGenerator, units: readonly ArrivingUnit[]): Pick<GameState, "waveMost"> | Record<string, never> {
  if (!state.waveMost) return {};
  const added = mostPerWave(generator, [units]);
  const most = { ...state.waveMost };
  for (const [type, n] of Object.entries(added) as [UnitTypeId, number][]) most[type] = Math.max(most[type] ?? 0, n);
  return { waveMost: most };
}

/** The next wave still to come, for the forecast (23-survival §4): the earliest by wave number. */
export function nextWave(state: GameState): readonly Arrival[] {
  const coming = state.arrivals.filter((a) => a.wave !== undefined && a.wave > state.wave);
  const first = Math.min(...coming.map((a) => a.wave ?? Infinity));
  return coming.filter((a) => a.wave === first);
}
