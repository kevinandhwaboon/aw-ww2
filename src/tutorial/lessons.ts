// The tutorial's lessons (25-tutorial): small hands-on maps, each with a coach that gives one
// instruction at a time and moves on once the game shows it was done. Pure: no DOM, no clock.
//
// Each step's check reads only the game as it stands and the attacks made so far, so a step done
// early (or by a different route) is simply skipped, and the lesson can never get stuck on one.

import type { AiPlayer } from "../ai/player";
import type { Command, GameEvent } from "../engine/commands";
import type { UnitTypeId } from "../engine/data/units";
import { parseAsciiMap, terrainAt, type Point } from "../engine/map";
import type { Scenario } from "../engine/scenario";
import type { PlayerSetup } from "../engine/setup";
import type { GameState, Unit } from "../engine/state";

export type LessonId = "movement" | "buildings" | "matchups";

/** One attack the player made during the lesson. */
export interface Matchup {
  readonly attacker: UnitTypeId;
  readonly defender: UnitTypeId;
}

/** What the coach remembers besides the game itself: the player's attacks, in order. */
export interface LessonLog {
  readonly attacks: readonly Matchup[];
}

export const EMPTY_LOG: LessonLog = { attacks: [] };

export interface LessonStep {
  /** The instruction, in a sentence or three. */
  readonly text: string;
  /** Whether the step is done, judged from the game and the attacks so far. */
  readonly done: (state: GameState, log: LessonLog) => boolean;
}

export interface Lesson {
  readonly id: LessonId;
  readonly name: string;
  /** What the lesson teaches, for the tutorial screen. */
  readonly summary: string;
  /** The map, the units and the funds. The enemy holds still (25-tutorial §3). */
  readonly scenario: Scenario;
  readonly steps: readonly LessonStep[];
  /** What the lesson-complete screen says. */
  readonly wrapUp: string;
}

/** The player is always player 0, the US; the enemy player 1, Germany, holding still. */
export const LEARNER = 0;
const ENEMY = 1;

const ALLIES: PlayerSetup = { name: "Allies", nation: "us", funds: 0 };
const AXIS: PlayerSetup = { name: "Axis", nation: "germany", funds: 0, facing: "left" };
const PLAYERS: readonly PlayerSetup[] = [ALLIES, AXIS];

/** Luck off so the forecast is exactly what happens; no fog; no way to win or lose but the lesson's own. */
const SETTINGS = { luck: false, fogOfWar: false };

const P = (x: number, y: number): Point => ({ x, y });
const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
const mine = (state: GameState, type: UnitTypeId): Unit[] => state.units.filter((u) => u.owner === LEARNER && u.type === type);
const theirs = (state: GameState, type?: UnitTypeId): Unit[] =>
  state.units.filter((u) => u.owner === ENEMY && (type === undefined || u.type === type));
const attacked = (log: LessonLog, attacker: UnitTypeId, defender: UnitTypeId) =>
  log.attacks.some((a) => a.attacker === attacker && a.defender === defender);

// ── Lesson 1: moving troops ─────────────────────────────────────────────────────────────────────

const TANK_START = P(0, 3);
const FAR_TOWN = P(12, 3);

const movement: Lesson = {
  id: "movement",
  name: "Moving troops",
  summary: "Select a unit, move it, and end your turn. How terrain slows units down, and where tanks can't go.",
  scenario: {
    id: "tutorial-movement",
    name: "Moving troops",
    description: "Tutorial: moving units over different terrain.",
    setup: {
      map: parseAsciiMap([
        "..F.....~.....",
        ".HH..F..~..F..",
        ".HH.....~.....",
        "========#===C.",
        "...F....~.....",
        "..FF....~..F..",
        "........~.....",
      ]),
      players: PLAYERS,
      units: [
        { type: "infantry", owner: LEARNER, pos: P(1, 4) },
        { type: "mediumTank", owner: LEARNER, pos: TANK_START },
      ],
      settings: SETTINGS,
      victory: [],
    },
  },
  steps: [
    {
      text: "Select your Infantry: put the cursor on it and press Z, or click it. The blue squares show where it can go. Move it up onto the Hills to the north, then choose WAIT. Hills cost foot soldiers 2 of their 3 moves, but give the best cover there is.",
      done: (state) => mine(state, "infantry").some((u) => terrainAt(state.map, u.pos) === "hills"),
    },
    {
      text: "Now your Medium Tank on the road. Tanks move 6 squares and roads are fast, but tanks can't climb hills or cross rivers: the bridge is the only way over. Drive it east along the road.",
      done: (state) => mine(state, "mediumTank").some((u) => !same(u.pos, TANK_START)),
    },
    {
      text: "A unit that has moved turns grey until your next turn. End your turn: press E, or press Z on empty ground and choose END TURN.",
      done: (state) => state.day >= 2,
    },
    {
      text: "Your units are ready again. Tip: hold X (or the right mouse button) on any unit to see how far it can reach. Get your tank over the bridge and park it on the town on the far bank.",
      done: (state) => mine(state, "mediumTank").some((u) => same(u.pos, FAR_TOWN)),
    },
  ],
  wrapUp: "Each unit has movement points, and each square costs some of them depending on the terrain and how the unit moves: on foot, on wheels or on tracks. Better cover, like forests and hills, usually costs more to enter.",
};

// ── Lesson 2: buildings ─────────────────────────────────────────────────────────────────────────

const TOWN = P(6, 3);
const town = (state: GameState) => state.properties.find((p) => same(p.pos, TOWN));

const buildings: Lesson = {
  id: "buildings",
  name: "Buildings",
  summary: "Capture a town with infantry, earn income from your properties, and build new units at a factory.",
  scenario: {
    id: "tutorial-buildings",
    name: "Buildings",
    description: "Tutorial: capturing, income and building.",
    setup: {
      map: parseAsciiMap([
        "....F.......",
        ".Q.....F....",
        "............",
        ".f====C.....",
        "............",
        "...F....F...",
        "............",
      ]),
      players: [{ ...ALLIES, buildable: ["infantry", "assaultInfantry", "recon", "lightTank", "mediumTank"] }, AXIS],
      propertyOwners: [
        { pos: P(1, 1), owner: LEARNER },
        { pos: P(1, 3), owner: LEARNER },
      ],
      units: [{ type: "infantry", owner: LEARNER, pos: P(4, 3) }],
      settings: SETTINGS,
      victory: [],
    },
  },
  steps: [
    {
      text: "Towns, factories and your HQ are properties. Each one you own pays 1,000 funds at the start of your day: your funds are at the top of the screen. Move your Infantry onto the grey town and choose CAPTURE.",
      done: (state) => {
        const t = town(state);
        return t !== undefined && (t.owner === LEARNER || t.capturingUnit !== null);
      },
    },
    {
      text: "A capture needs 20 points, and Infantry add their HP each turn, so a full-strength one (10 HP) takes two turns. Now spend your funds: press Z on your factory (or click it) and build an Infantry.",
      done: (state) => state.units.filter((u) => u.owner === LEARNER).length >= 2,
    },
    {
      text: "A new unit waits until your next turn to move. End your turn: your income arrives as your next day starts.",
      done: (state) => state.day >= 2,
    },
    {
      text: "Finish the capture: select the Infantry on the town and choose CAPTURE again. If it left the town, it starts over from 20.",
      done: (state) => town(state)?.owner === LEARNER,
    },
  ],
  wrapUp: "The town is yours and pays 1,000 more every day. Only Infantry and Assault Infantry can capture. Factories build land units, and your own properties repair and resupply your units standing on them.",
};

// ── Lesson 3: matchups ──────────────────────────────────────────────────────────────────────────

const matchups: Lesson = {
  id: "matchups",
  name: "Rock, paper, scissors",
  summary: "Every unit beats some units and fears others. Tanks beat infantry, tank destroyers beat tanks, and assault infantry beat tank destroyers.",
  scenario: {
    id: "tutorial-matchups",
    name: "Rock, paper, scissors",
    description: "Tutorial: which units beat which.",
    setup: {
      map: parseAsciiMap([
        "........F...",
        "............",
        "....F.......",
        "............",
        "............",
        "..........F.",
        "...F........",
      ]),
      players: PLAYERS,
      units: [
        { type: "mediumTank", owner: LEARNER, pos: P(2, 1) },
        { type: "tankDestroyer", owner: LEARNER, pos: P(2, 3) },
        { type: "assaultInfantry", owner: LEARNER, pos: P(2, 4) },
        { type: "infantry", owner: ENEMY, pos: P(6, 1) },
        { type: "mediumTank", owner: ENEMY, pos: P(6, 3) },
        { type: "tankDestroyer", owner: ENEMY, pos: P(5, 4) },
      ],
      settings: SETTINGS,
      victory: [],
    },
  },
  steps: [
    {
      text: "Like rock, paper, scissors, every unit beats some units and fears others. Tanks beat infantry. Move your Medium Tank next to the enemy Infantry and choose FIRE. Before you confirm, the forecast shows the damage you'll do.",
      done: (state, log) => attacked(log, "mediumTank", "infantry") || theirs(state, "infantry").length === 0,
    },
    {
      text: "Tank destroyers beat tanks: their big guns are made to punch through armor. Attack the enemy Medium Tank with your Tank Destroyer.",
      done: (state, log) => attacked(log, "tankDestroyer", "mediumTank") || theirs(state, "mediumTank").length === 0,
    },
    {
      text: "A tank destroyer has no machine gun, so it can't shoot at soldiers, not even to fire back. Attack the enemy Tank Destroyer with your Assault Infantry and its bazookas.",
      done: (state, log) => attacked(log, "assaultInfantry", "tankDestroyer") || theirs(state, "tankDestroyer").length === 0,
    },
    {
      text: "That's the triangle: Tank beats Infantry, Tank Destroyer beats Tank, Assault Infantry beats Tank Destroyer. Now destroy every enemy unit, each with its counter. End your turn when your units have all moved.",
      done: (state) => theirs(state).length === 0,
    },
  ],
  wrapUp: "Tank beats Infantry, Tank Destroyer beats Tank, Assault Infantry beats Tank Destroyer. The build menu lists what each unit is strong and weak against, and the forecast shows the damage before every attack. Strike first: a damaged unit hits back weaker.",
};

/** The lessons, in the order the tutorial screen lists them. */
export const LESSONS: readonly Lesson[] = [movement, buildings, matchups];

/** The log with this order's attacks added: only the learner's attacks count. */
export function withOrder(log: LessonLog, command: Command, events: readonly GameEvent[]): LessonLog {
  if (command.type !== "move" && command.type !== "launch") return log;
  const fights = events.flatMap((e) =>
    e.type === "combat" && e.attacker.owner === LEARNER ? [{ attacker: e.attacker.type, defender: e.defender.type }] : [],
  );
  return fights.length === 0 ? log : { attacks: [...log.attacks, ...fights] };
}

/**
 * The step the learner is on: the first from `from` on that isn't done yet, or steps.length when
 * the lesson is complete. Steps never go back, so an Undo doesn't repeat an instruction.
 */
export function currentStep(lesson: Lesson, state: GameState, log: LessonLog, from = 0): number {
  let index = from;
  while (index < lesson.steps.length && lesson.steps[index]?.done(state, log)) index++;
  return index;
}

/** The enemy in every lesson: it holds still and ends its turn straight away (25-tutorial §3). */
export const HOLD_STILL: AiPlayer = { name: "Holds still", chooseCommand: () => ({ type: "endTurn" }) };
