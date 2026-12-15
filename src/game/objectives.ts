// What the scenario's objectives are and how far each side has got, in words, for the HUD and the
// results screen, plus which tiles to mark on the map (04-economy §8). HQ capture and rout are the
// usual goals, so a plain map lists nothing; a map with goals of its own also lists each side's HQ
// goal, so a side whose only goal is the enemy HQ (the Soviets at Stalingrad) still sees one.

import type { Side } from "../engine/data/nations";
import type { Point } from "../engine/map";
import type { GameState, PlayerId, VictoryCondition } from "../engine/state";
import { tileIndex } from "../engine/movement";
import { sideOwnsAll } from "../engine/victory";
import { nextStream, nextWave } from "../engine/waves";

export interface ObjectiveLine {
  /** The first player on the side the objective is for, to color the line. */
  readonly player: PlayerId | null;
  readonly text: string;
}

/** Unit types that march, so an evacuation of only these says "foot units". */
const FOOT: readonly string[] = ["infantry", "assaultInfantry", "mortar"];

const SIDE_NAMES: Record<Side, string> = { allies: "Allies", axis: "Axis" };

const marked = (count: number) =>
  count === 1 ? "the marked objective" : count === 2 ? "both marked objectives" : `all ${count} marked objectives`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function describe(state: GameState, condition: VictoryCondition, index: number): string | null {
  switch (condition.type) {
    case "hqCapture":
    case "rout":
      return null;
    case "captureProperties": {
      const { properties, side } = condition;
      const owned = properties.filter((pos) => sideOwnsAll(state, side, [pos])).length;
      return `${SIDE_NAMES[side]}: capture ${marked(properties.length)} (${owned}/${properties.length})`;
    }
    case "holdProperties": {
      const { properties, side, days } = condition;
      const held = Math.min(days, state.holdStreaks[index] ?? 0);
      return `${SIDE_NAMES[side]}: hold ${marked(properties.length)} for ${plural(days, "day")} (${held}/${days})`;
    }
    case "surviveDays":
      return `${SIDE_NAMES[condition.side]}: hold out until day ${condition.days}`;
    case "evacuateUnits": {
      const done = Math.min(condition.count, state.evacuated[index] ?? 0);
      const who = condition.unitTypes?.every((t) => FOOT.includes(t)) === true ? "foot units" : "units";
      return `${SIDE_NAMES[condition.side]}: evacuate ${condition.count} ${who} to the shaded area (${done}/${condition.count})`;
    }
  }
}

const firstPlayerOn = (state: GameState, side: Side): PlayerId | null => state.players.find((p) => p.side === side)?.id ?? null;

/**
 * "Allies: capture the enemy HQ" for each side with an enemy HQ to take, in player order. After a
 * win by HQ capture the HQ is the winner's, so the winning side keeps its line on the results screen.
 */
function hqLines(state: GameState): ObjectiveLine[] {
  if (!state.victoryConditions.some((c) => c.type === "hqCapture")) return [];
  const sides = state.players.map((p) => p.side).filter((side, i, all) => all.indexOf(side) === i);
  return sides.flatMap((side) => {
    const enemyHqs = state.properties.filter((prop) => {
      const owner = prop.owner === null ? undefined : state.players[prop.owner];
      return owner !== undefined && owner.side !== side && state.map.terrain[tileIndex(state, prop.pos)] === "hq";
    }).length;
    const wonThatWay = state.result?.reason === "hqCapture" && state.result.winningSide === side;
    if (enemyHqs === 0 && !wonThatWay) return [];
    const what = enemyHqs <= 1 ? "the enemy HQ" : enemyHqs === 2 ? "both enemy HQs" : `all ${enemyHqs} enemy HQs`;
    return [{ player: firstPlayerOn(state, side), text: `${SIDE_NAMES[side]}: capture ${what}` }];
  });
}

/**
 * One line per scenario objective, with progress so far, after each side's HQ goal. Empty for a
 * plain HQ-and-rout game.
 */
export function objectiveLines(state: GameState): ObjectiveLine[] {
  const own = state.victoryConditions.flatMap((condition, index) => {
    const text = describe(state, condition, index);
    if (text === null || !("side" in condition)) return [];
    return [{ player: firstPlayerOn(state, condition.side), text }];
  });
  return own.length === 0 ? [] : [...hqLines(state), ...own];
}

/** Every property some objective names, for marking on the map. */
export function objectiveTiles(state: GameState): Point[] {
  const tiles = state.victoryConditions.flatMap((c) => ("properties" in c ? c.properties : []));
  return tiles.filter((p, i) => tiles.findIndex((q) => q.x === p.x && q.y === p.y) === i);
}

/** Every square some evacuation names, for shading on the map (21-scenarios-dunkirk §1). */
export function evacuationTiles(state: GameState): Point[] {
  return state.victoryConditions.flatMap((c) => (c.type === "evacuateUnits" ? c.zone : []));
}

/** "south", "south and west", "south, west and north". */
function listed(words: readonly string[]): string {
  const last = words[words.length - 1] ?? "";
  return words.length <= 1 ? last : `${words.slice(0, -1).join(", ")} and ${last}`;
}

/**
 * On a map with waves (23-survival §4): the wave reached and the forecast for the next one, e.g.
 * "Wave 4 · Next: day 7, Air raid from the south", and the next ship of the stream if the map has one
 * (§4a), e.g. "· Battleship: day 9 from the south". Empty on maps without waves.
 */
export function waveLines(state: GameState): ObjectiveLine[] {
  const next = nextWave(state);
  const first = next[0];
  const ship = nextStream(state);
  if (state.wave === 0 && !first && !ship) return [];
  const parts: string[] = [];
  if (state.wave > 0) parts.push(`Wave ${state.wave}`);
  if (first) {
    const edges = next.flatMap((a) => (a.from === undefined ? [] : [a.from])).filter((e, i, all) => all.indexOf(e) === i);
    const what = first.name ?? `wave ${first.wave ?? ""}`;
    parts.push(`Next: day ${first.day}, ${what}${edges.length > 0 ? ` from the ${listed(edges)}` : ""}`);
  }
  if (ship) parts.push(`${ship.name ?? "Reinforcements"}: day ${ship.day}${ship.from === undefined ? "" : ` from the ${ship.from}`}`);
  return [{ player: first?.player ?? ship?.player ?? null, text: parts.join(" · ") }];
}
