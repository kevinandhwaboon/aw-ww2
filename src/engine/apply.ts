// The single entry point for changing the game: apply(state, command) → new state + events,
// or a rejection. Pure and deterministic: never mutates its input, uses only state.rng for luck.

import { withoutSortie } from "./arrivals";
import { weatherOn } from "./weather";
import { applyBlow, applyRebuild, blowProblem, rebuildProblem } from "./bridges";
import { fortTargetProblem, resolveCombat, resolveFortAttack, targetProblem } from "./combat";
import { applySupplyCity, citySupplyTargets } from "./citySupply";
import type { ApplyResult, Command, GameEvent, RejectionCode, UnitAction } from "./commands";
import { UNIT_TYPE_IDS } from "./data/units";
import { applyBuild, applyCapture, buildProblem, captureProblem, clearAbandonedCaptures } from "./economy";
import { destroyedUnits, recordLosses } from "./losses";
import { inBounds, type Point } from "./map";
import { ambushOnPath, checkPath } from "./movement";
import { unitAt, type GameState, type PlayerId, type Unit } from "./state";
import * as stats from "./stats";
import {
  applyJoin,
  applyLoad,
  applySupply,
  applyUnload,
  joinProblem,
  launchable,
  launchProblem,
  launchState,
  loadProblem,
  supplyTargets,
  unloadTiles,
  usesSupplyLoads,
} from "./transport";
import { diveProblem, surfaceProblem } from "./submarine";
import { isHiddenFrom } from "./visibility";
import { startTurn } from "./turn";
import { replaceEscorts } from "./waves";
import { checkAfterCapture, checkAtDayStart, checkAtTurnEnd, checkEvacuations, defeatPlayers } from "./victory";

const reject = (code: RejectionCode, message: string): ApplyResult => ({ ok: false, code, message });

export function apply(state: GameState, command: Command): ApplyResult {
  const result = dispatch(state, command);
  if (!result.ok) return result;
  const evacuated = checkEvacuations(result.state, result.events);
  const events = evacuated.events.length > 0 ? [...result.events, ...evacuated.events] : result.events;
  const dead = destroyedUnits(state, events);
  // Lost escorts are replaced some days later (23-survival §4b).
  return { ...result, state: replaceEscorts(recordLosses(evacuated.state, dead), dead), events };
}

function dispatch(state: GameState, command: Command): ApplyResult {
  if (state.result) return reject("gameOver", "The game is over");
  // Commands may come from untyped JavaScript (custom AIs), so check the shape at runtime too.
  const type = (command as { type?: unknown } | null)?.type;
  switch (type) {
    case "move":
      return move(state, command as Extract<Command, { type: "move" }>);
    case "launch":
      return launch(state, command as Extract<Command, { type: "launch" }>);
    case "build":
      return build(state, command as Extract<Command, { type: "build" }>);
    case "endTurn":
      return endTurn(state);
    case "resign":
      return resign(state);
    default:
      return reject("invalidCommand", `Unknown command type: ${String(type)}`);
  }
}

const isPoint = (p: unknown): p is Point =>
  typeof p === "object" && p !== null && Number.isInteger((p as Point).x) && Number.isInteger((p as Point).y);

const isUnloadStep = (step: unknown): boolean => {
  const s = step as { passenger?: unknown; to?: unknown } | null;
  return typeof s === "object" && s !== null && Number.isInteger(s.passenger) && isPoint(s.to);
};

function isAction(action: unknown): action is UnitAction {
  const a = action as { type?: unknown; target?: unknown; passenger?: unknown; to?: unknown; second?: unknown } | null;
  switch (a?.type) {
    case "wait":
    case "capture":
    case "load":
    case "join":
    case "supply":
    case "dive":
    case "surface":
    case "blowBridge":
    case "rebuildBridge":
      return true;
    case "attack":
      return Number.isInteger(a.target);
    case "attackFort":
    case "supplyCity":
      return isPoint(a.target);
    case "unload":
      return isUnloadStep(a) && (a.second === undefined || isUnloadStep(a.second));
    default:
      return false;
  }
}

function move(state: GameState, command: Extract<Command, { type: "move" }>): ApplyResult {
  const { unitId, path, action } = command;
  if (!Array.isArray(path) || !path.every(isPoint)) return reject("invalidCommand", "path must be a list of {x, y} points");
  if (!isAction(action)) return reject("invalidCommand", `Unknown action: ${JSON.stringify(action)}`);

  const unit = state.units.find((u) => u.id === unitId);
  if (!unit) return reject("unitNotFound", `No unit with id ${String(unitId)}`);
  if (unit.owner !== state.currentPlayer) return reject("notYourUnit", `Unit ${unitId} belongs to player ${unit.owner}`);
  if (unit.hasActed) return reject("unitAlreadyActed", `Unit ${unitId} has already acted this turn`);
  if (unit.launched === true && path.length > 0) {
    return reject("unitAlreadyActed", "a Carrier that launched aircraft this turn can't move (05-supply-transport §10)");
  }

  // Load and Join end on a friendly unit; every other action needs an empty tile.
  const boarding = action.type === "load" || action.type === "join";
  const check = checkPath(state, unit, path, { throughOnly: boarding });
  if (!check.ok) return reject("invalidPath", check.reason);
  // A unit can only attack what its player could see when giving the order (05-supply-transport §9).
  if (action.type === "attack") {
    const target = state.units.find((u) => u.id === action.target);
    if (target && isHiddenFrom(state, target, unit.owner)) return reject("invalidTarget", `Can't attack unit ${action.target}: you can't see it`);
  }
  const ambush = ambushOnPath(state, unit, path);
  if (ambush) return ambushed(state, unit, ambush.path, ambush.by);

  const events: GameEvent[] = [];
  const end = path[path.length - 1] ?? unit.pos;
  const fuelUsed = stats.moveFuel(state, unit, check.cost);
  if (path.length > 0) {
    events.push({ type: "unitMoved", unitId, path: [unit.pos, ...path], fuelUsed });
  }

  const moved: Unit = { ...unit, pos: end, fuel: unit.fuel - fuelUsed, hasActed: true };

  if (boarding) {
    const host = path.length > 0 ? unitAt(state, end) : undefined;
    const code = action.type === "load" ? "cannotLoad" : "cannotJoin";
    if (!host) return reject(code, "move onto the unit first");
    const problem = action.type === "load" ? loadProblem(state, moved, host) : joinProblem(moved, host);
    if (problem) return reject(code, problem);
    // A raider that lands on a Carrier has found a base, and stays (23-survival §5c).
    const result = action.type === "load" ? applyLoad(state, withoutSortie(moved), host) : applyJoin(state, moved, host);
    return { ok: true, state: clearAbandonedCaptures(result.state), events: [...events, result.event] };
  }

  const afterMove = clearAbandonedCaptures({ ...state, units: state.units.map((u) => (u.id === unitId ? moved : u)) });

  if (action.type === "wait") {
    return { ok: true, state: afterMove, events: [...events, { type: "unitWaited", unitId }] };
  }

  if (action.type === "dive" || action.type === "surface") {
    const diving = action.type === "dive";
    const problem = diving ? diveProblem(moved) : surfaceProblem(moved);
    if (problem) return reject(diving ? "cannotDive" : "cannotSurface", `Can't ${action.type}: ${problem}`);
    const changed = { ...afterMove, units: afterMove.units.map((u) => (u.id === unitId ? { ...moved, submerged: diving } : u)) };
    return { ok: true, state: changed, events: [...events, { type: diving ? "unitDived" : "unitSurfaced", unitId }] };
  }

  if (action.type === "blowBridge") {
    const problem = blowProblem(afterMove, moved);
    if (problem) return reject("cannotBlowBridge", `Can't blow the bridge: ${problem}`);
    const blown = applyBlow(afterMove, moved);
    return { ok: true, state: blown.state, events: [...events, blown.event] };
  }

  if (action.type === "rebuildBridge") {
    const problem = rebuildProblem(afterMove, moved);
    if (problem) return reject("cannotRebuildBridge", `Can't rebuild the bridge: ${problem}`);
    const rebuilt = applyRebuild(afterMove, moved);
    return { ok: true, state: rebuilt.state, events: [...events, rebuilt.event] };
  }

  if (action.type === "capture") {
    const problem = captureProblem(afterMove, moved);
    if (problem) return reject("cannotCapture", `Can't capture: ${problem}`);
    const capture = applyCapture(afterMove, moved);
    if (capture.event.type !== "propertyCaptured") {
      return { ok: true, state: capture.state, events: [...events, capture.event] };
    }
    const after = checkAfterCapture(capture.state, capture.event);
    return { ok: true, state: after.state, events: [...events, capture.event, ...after.events] };
  }

  if (action.type === "unload") {
    // One passenger, or both one after the other: the second can't land where the first did.
    let current = afterMove;
    for (const { passenger: passengerId, to } of [action, ...(action.second ? [action.second] : [])]) {
      const transport = current.units.find((u) => u.id === unitId) ?? moved;
      const passenger = transport.cargo.find((c) => c.id === passengerId);
      if (!passenger) return reject("cannotUnload", `Unit ${passengerId} isn't aboard`);
      if (!unloadTiles(current, transport, passenger, state).some((p) => p.x === to.x && p.y === to.y)) {
        return reject("cannotUnload", `Can't unload onto (${to.x}, ${to.y})`);
      }
      // An enemy there its player couldn't see: the passenger stays aboard, and the transport's
      // turn is over (19-fog-of-war §5). One already unloaded stays unloaded.
      const hidden = unitAt(current, to);
      if (hidden) return { ok: true, state: current, events: [...events, { type: "unitAmbushed", unitId, by: hidden.id, pos: to }] };
      const unloaded = applyUnload(current, transport, passenger, to);
      current = unloaded.state;
      events.push(unloaded.event);
    }
    return { ok: true, state: current, events };
  }

  if (action.type === "supply") {
    const targets = supplyTargets(afterMove, moved);
    if (targets.length === 0) {
      const dry = usesSupplyLoads(moved) && moved.ammo <= 0;
      return reject("cannotSupply", dry ? "it has no supplies left: refill at a port (05-supply-transport §3b)" : "no adjacent unit needs supplying");
    }
    const supplied = applySupply(afterMove, moved, targets);
    return { ok: true, state: supplied.state, events: [...events, ...supplied.events] };
  }

  if (action.type === "supplyCity") {
    if ((moved.cityLoads ?? 0) <= 0) return reject("cannotSupply", "it has no city supplies left: reload at an HQ or factory (05-supply-transport §3c)");
    if (!citySupplyTargets(afterMove, moved).some((p) => p.x === action.target.x && p.y === action.target.y)) {
      return reject("cannotSupply", "that isn't a friendly city next to it that's short of supplies");
    }
    const filled = applySupplyCity(afterMove, moved, action.target);
    return { ok: true, state: filled.state, events: [...events, filled.event] };
  }

  if (action.type === "attackFort") {
    const problem = fortTargetProblem(afterMove, moved, action.target, path.length > 0, state);
    if (problem) return reject("invalidTarget", `Can't attack there: ${problem}`);
    const attacked = resolveFortAttack(afterMove, moved, action.target);
    return { ok: true, state: attacked.state, events: [...events, attacked.event] };
  }

  const defender = afterMove.units.find((u) => u.id === action.target);
  if (!defender) return reject("invalidTarget", `No unit with id ${action.target}`);
  const problem = targetProblem(afterMove, moved, defender, path.length > 0);
  if (problem) return reject("invalidTarget", `Can't attack unit ${action.target}: ${problem}`);
  const combat = resolveCombat(afterMove, moved, defender);
  return { ok: true, state: clearAbandonedCaptures(combat.state), events: [...events, combat.event] };
}

/**
 * The unit ran into an enemy it couldn't see (05-supply-transport §9, 19-fog-of-war §5): it stops on the last tile
 * it could, burns fuel for what it moved, and its turn is over whatever it was ordered to do.
 */
function ambushed(state: GameState, unit: Unit, path: readonly Point[], by: Unit): ApplyResult {
  const check = checkPath(state, unit, path);
  const fuelUsed = check.ok ? stats.moveFuel(state, unit, check.cost) : 0;
  const moved: Unit = { ...unit, pos: path[path.length - 1] ?? unit.pos, fuel: unit.fuel - fuelUsed, hasActed: true };
  const events: GameEvent[] = path.length > 0 ? [{ type: "unitMoved", unitId: unit.id, path: [unit.pos, ...path], fuelUsed }] : [];
  events.push({ type: "unitAmbushed", unitId: unit.id, by: by.id, pos: by.pos });
  const after = clearAbandonedCaptures({ ...state, units: state.units.map((u) => (u.id === unit.id ? moved : u)) });
  return { ok: true, state: after, events };
}

/**
 * An aircraft takes off from a Carrier and makes a normal move from the Carrier's tile
 * (05-supply-transport §10). The Carrier can't move for the rest of the turn; once nothing aboard
 * can still take off, it's done for the turn.
 */
function launch(state: GameState, command: Extract<Command, { type: "launch" }>): ApplyResult {
  const { carrierId, unitId, path, action } = command;
  if (!Number.isInteger(carrierId) || !Number.isInteger(unitId)) return reject("invalidCommand", "launch needs a carrierId and a unitId");
  if (!Array.isArray(path) || !path.every(isPoint)) return reject("invalidCommand", "path must be a list of {x, y} points");
  const carrier = state.units.find((u) => u.id === carrierId);
  if (!carrier) return reject("unitNotFound", `No unit with id ${String(carrierId)}`);
  const problem = launchProblem(state, carrier, unitId);
  if (problem) return reject("cannotLaunch", `Can't launch: ${problem}`);
  const end = path[path.length - 1];
  if (!end) return reject("cannotLaunch", "Can't launch: the aircraft has to fly off the Carrier");
  if (end.x === carrier.pos.x && end.y === carrier.pos.y) return reject("cannotLaunch", "Can't launch: the aircraft has to leave the Carrier's tile");

  const out = launchState(state, carrierId, unitId);
  if (!out) return reject("cannotLaunch", "Can't launch: that aircraft isn't aboard");
  const moved = move(out, { type: "move", unitId, path, action });
  if (!moved.ok) return moved;
  // Ambushed before it could get clear of the Carrier: it stays aboard, done for the turn.
  const stuck = moved.state.units.find((u) => u.id === unitId && u.pos.x === carrier.pos.x && u.pos.y === carrier.pos.y);
  const landed = stuck
    ? moved.state.units.filter((u) => u.id !== unitId).map((u) => (u.id === carrierId ? { ...u, cargo: [...u.cargo, stuck] } : u))
    : moved.state.units;

  const units = landed
    .map((u) => (u.id === carrierId && launchable(u).length === 0 ? { ...u, hasActed: true } : u))
    .sort((a, b) => a.id - b.id);
  return {
    ok: true,
    state: { ...moved.state, units },
    events: [{ type: "unitLaunched", unitId, carrierId, pos: carrier.pos }, ...moved.events],
  };
}

function build(state: GameState, command: Extract<Command, { type: "build" }>): ApplyResult {
  const { unitType, pos } = command;
  if (!isPoint(pos) || !inBounds(state.map, pos) || !UNIT_TYPE_IDS.includes(unitType)) {
    return reject("invalidCommand", "build needs a known unit type and a position on the map");
  }
  const problem = buildProblem(state, unitType, pos);
  if (problem) return reject("cannotBuild", `Can't build: ${problem}`);
  const built = applyBuild(state, unitType, pos);
  return { ok: true, state: built.state, events: [built.event] };
}

function endTurn(state: GameState): ApplyResult {
  const checked = checkAtTurnEnd(state);
  const events: GameEvent[] = [{ type: "turnEnded", player: state.currentPlayer }, ...checked.events];
  return checked.state.result ? { ok: true, state: checked.state, events } : passTurn(checked.state, events);
}

function resign(state: GameState): ApplyResult {
  const defeated = defeatPlayers(state, [state.currentPlayer], "resign");
  return defeated.state.result
    ? { ok: true, state: defeated.state, events: defeated.events }
    : passTurn(defeated.state, defeated.events);
}

function passTurn(state: GameState, events: GameEvent[]): ApplyResult {
  const next = nextActivePlayer(state);
  let current = state;
  if (next <= state.currentPlayer) {
    // A new day: day-based victory conditions are checked before anyone's turn starts (04-economy §8).
    const day = state.day + 1;
    const checked = checkAtDayStart({ ...state, day });
    const weather = weatherOn(state, day);
    const changed: GameEvent[] = weather === weatherOn(state, state.day) ? [] : [{ type: "weatherChanged", day, weather }];
    events = [...events, { type: "dayStarted", day }, ...changed, ...checked.events];
    if (checked.state.result) return { ok: true, state: checked.state, events };
    current = checked.state;
  }
  const started = startTurn({ ...current, currentPlayer: next });
  return { ok: true, state: started.state, events: [...events, ...started.events] };
}

/** The next player in turn order who hasn't been defeated (wrapping around). */
function nextActivePlayer(state: GameState): PlayerId {
  const count = state.players.length;
  for (let step = 1; step <= count; step++) {
    const candidate = (state.currentPlayer + step) % count;
    if (!state.players[candidate]?.defeated) return candidate;
  }
  return state.currentPlayer;
}
