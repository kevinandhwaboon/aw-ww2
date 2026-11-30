import { describe, expect, it } from "vitest";
import { apply } from "../src/engine/apply";
import type { Command, UnitAction } from "../src/engine/commands";
import type { Point } from "../src/engine/map";
import { createGame } from "../src/engine/setup";
import type { GameState } from "../src/engine/state";
import { currentStep, EMPTY_LOG, LESSONS, withOrder, type Lesson, type LessonLog } from "../src/tutorial/lessons";
import { readTutorial, TUTORIAL_KEY, withLesson, writeTutorial } from "../src/tutorial/progress";

const P = (x: number, y: number): Point => ({ x, y });
const endTurn: Command = { type: "endTurn" };
const order = (unitId: number, path: Point[], action: UnitAction = { type: "wait" }): Command => ({ type: "move", unitId, path, action });

function lesson(id: Lesson["id"]): Lesson {
  const found = LESSONS.find((l) => l.id === id);
  if (!found) throw new Error(`No lesson ${id}`);
  return found;
}

/** A lesson being played: the game, the coach's log and step, moved on after every order as in the game. */
class Playthrough {
  state: GameState;
  log: LessonLog = EMPTY_LOG;
  step = 0;
  constructor(readonly lesson: Lesson) {
    this.state = createGame({ ...lesson.scenario.setup, seed: 1 });
  }
  /** Sends the learner's order; End Turn also plays the enemy's turn, which holds still. */
  send(command: Command): this {
    this.play(command);
    if (command.type === "endTurn") this.play(endTurn);
    return this;
  }
  private play(command: Command): void {
    const result = apply(this.state, command);
    if (!result.ok) throw new Error(`Rejected (${result.code}): ${result.message}`);
    this.state = result.state;
    this.log = withOrder(this.log, command, result.events);
    this.step = currentStep(this.lesson, this.state, this.log, this.step);
  }
  unitAt(p: Point): number {
    const unit = this.state.units.find((u) => u.pos.x === p.x && u.pos.y === p.y);
    if (!unit) throw new Error(`No unit at (${p.x}, ${p.y})`);
    return unit.id;
  }
  get complete(): boolean {
    return this.step === this.lesson.steps.length;
  }
}

describe("The tutorial (25-tutorial)", () => {
  it("has three lessons: moving troops, buildings, and rock, paper, scissors (§1)", () => {
    expect(LESSONS.map((l) => l.id)).toEqual(["movement", "buildings", "matchups"]);
  });

  it("every lesson starts on its first step, with nothing done yet (§2)", () => {
    for (const l of LESSONS) {
      const game = createGame({ ...l.scenario.setup, seed: 1 });
      expect(currentStep(l, game, EMPTY_LOG), l.id).toBe(0);
    }
  });

  it("no lesson can be won or lost by the game's own rules: only the coach ends it (§3)", () => {
    for (const l of LESSONS) expect(l.scenario.setup.victory, l.id).toEqual([]);
  });

  it("lessons play without luck, so the forecast is exactly what happens (§3)", () => {
    for (const l of LESSONS) expect(l.scenario.setup.settings?.luck, l.id).toBe(false);
  });

  describe("Lesson 1: moving troops (§5)", () => {
    it("is done by walking the Infantry onto the hills, driving the tank, ending the turn and crossing the bridge to the town", () => {
      const play = new Playthrough(lesson("movement"));
      const infantry = play.unitAt(P(1, 4));
      const tank = play.unitAt(P(0, 3));
      play.send(order(infantry, [P(1, 3), P(1, 2)]));
      expect(play.step).toBe(1);
      play.send(order(tank, [P(1, 3), P(2, 3), P(3, 3), P(4, 3), P(5, 3), P(6, 3)]));
      expect(play.step).toBe(2);
      play.send(endTurn);
      expect(play.step).toBe(3);
      play.send(order(tank, [P(7, 3), P(8, 3), P(9, 3), P(10, 3), P(11, 3), P(12, 3)]));
      expect(play.complete).toBe(true);
    });

    it("the tank can't take a short cut over the river: the bridge is the only way across", () => {
      const play = new Playthrough(lesson("movement"));
      const tank = play.unitAt(P(0, 3));
      play.send(order(tank, [P(1, 3), P(2, 3), P(3, 3), P(4, 3), P(5, 3), P(6, 3)])).send(endTurn);
      expect(apply(play.state, order(tank, [P(7, 3), P(7, 4), P(8, 4)])).ok).toBe(false);
    });

    it("a step done ahead of time is skipped: moving the tank first, then the Infantry, goes straight to ending the turn", () => {
      const play = new Playthrough(lesson("movement"));
      play.send(order(play.unitAt(P(0, 3)), [P(1, 3), P(2, 3)]));
      expect(play.step).toBe(0);
      play.send(order(play.unitAt(P(1, 4)), [P(0, 4), P(0, 3)]));
      expect(play.step).toBe(0);
      play.send(endTurn).send(order(play.unitAt(P(0, 3)), [P(0, 2), P(1, 2)]));
      expect(play.step).toBe(3);
    });
  });

  describe("Lesson 2: buildings (§6)", () => {
    it("starts with 2,000 funds: a day's income from the HQ and the factory", () => {
      const play = new Playthrough(lesson("buildings"));
      expect(play.state.players[0]?.funds).toBe(2000);
    });

    it("is done by starting the capture, building an Infantry, ending the turn and finishing the capture", () => {
      const play = new Playthrough(lesson("buildings"));
      const infantry = play.unitAt(P(4, 3));
      play.send(order(infantry, [P(5, 3), P(6, 3)], { type: "capture" }));
      expect(play.step).toBe(1);
      play.send({ type: "build", unitType: "infantry", pos: P(1, 3) });
      expect(play.step).toBe(2);
      play.send(endTurn);
      expect(play.step).toBe(3);
      play.send(order(infantry, [], { type: "capture" }));
      expect(play.state.properties.find((p) => p.pos.x === 6 && p.pos.y === 3)?.owner).toBe(0);
      expect(play.complete).toBe(true);
    });
  });

  describe("Lesson 3: rock, paper, scissors (§7)", () => {
    it("each of the learner's units can reach the enemy it counters on the first turn", () => {
      const play = new Playthrough(lesson("matchups"));
      const enemy = (p: Point) => play.unitAt(p);
      play.send(order(play.unitAt(P(2, 1)), [P(3, 1), P(4, 1), P(5, 1)], { type: "attack", target: enemy(P(6, 1)) }));
      expect(play.log.attacks).toEqual([{ attacker: "mediumTank", defender: "infantry" }]);
      expect(play.step).toBe(1);
      play.send(order(play.unitAt(P(2, 3)), [P(3, 3), P(4, 3), P(5, 3)], { type: "attack", target: enemy(P(6, 3)) }));
      expect(play.step).toBe(2);
      play.send(order(play.unitAt(P(2, 4)), [P(3, 4), P(4, 4)], { type: "attack", target: enemy(P(5, 4)) }));
      expect(play.step).toBe(3);
    });

    it("a Tank Destroyer can't fire back at Assault Infantry: it has no machine gun", () => {
      const play = new Playthrough(lesson("matchups"));
      const result = apply(play.state, order(play.unitAt(P(2, 4)), [P(3, 4), P(4, 4)], { type: "attack", target: play.unitAt(P(5, 4)) }));
      if (!result.ok) throw new Error(result.message);
      const fight = result.events.find((e) => e.type === "combat");
      expect(fight?.type === "combat" && fight.counter).toBe(null);
    });

    it("the right counter does far more damage than the wrong unit", () => {
      const play = new Playthrough(lesson("matchups"));
      const tank = play.unitAt(P(6, 3));
      const damage = (attacker: Point, path: Point[]) => {
        const result = apply(play.state, order(play.unitAt(attacker), path, { type: "attack", target: tank }));
        if (!result.ok) throw new Error(result.message);
        const fight = result.events.find((e) => e.type === "combat");
        return fight?.type === "combat" ? fight.attack.damage : 0;
      };
      // The enemy Medium Tank, hit by the Tank Destroyer, then (instead) by the learner's own Medium Tank.
      expect(damage(P(2, 3), [P(3, 3), P(4, 3), P(5, 3)])).toBeGreaterThan(damage(P(2, 1), [P(3, 1), P(4, 1), P(5, 1), P(5, 2), P(6, 2)]));
    });

    it("is complete once every enemy unit is destroyed, over two turns with the right counters", () => {
      const play = new Playthrough(lesson("matchups"));
      const infantry = play.unitAt(P(6, 1));
      const tank = play.unitAt(P(6, 3));
      const destroyer = play.unitAt(P(5, 4));
      const ourTank = play.unitAt(P(2, 1));
      const ourDestroyer = play.unitAt(P(2, 3));
      const ourInfantry = play.unitAt(P(2, 4));
      play
        .send(order(ourTank, [P(3, 1), P(4, 1), P(5, 1)], { type: "attack", target: infantry }))
        .send(order(ourDestroyer, [P(3, 3), P(4, 3), P(5, 3)], { type: "attack", target: tank }))
        .send(order(ourInfantry, [P(3, 4), P(4, 4)], { type: "attack", target: destroyer }))
        .send(endTurn)
        .send(order(ourTank, [], { type: "attack", target: infantry }))
        .send(order(ourDestroyer, [], { type: "attack", target: tank }))
        .send(order(ourInfantry, [], { type: "attack", target: destroyer }));
      expect(play.state.units.filter((u) => u.owner === 1)).toEqual([]);
      expect(play.complete).toBe(true);
    });

    it("an attack on the wrong target is remembered but doesn't move the coach on", () => {
      const play = new Playthrough(lesson("matchups"));
      play.send(order(play.unitAt(P(2, 1)), [P(3, 1), P(4, 1), P(5, 1), P(5, 2), P(6, 2)], { type: "attack", target: play.unitAt(P(6, 3)) }));
      expect(play.log.attacks).toEqual([{ attacker: "mediumTank", defender: "mediumTank" }]);
      expect(play.step).toBe(0);
    });
  });

  describe("progress (§4)", () => {
    const memory = () => {
      const data = new Map<string, string>();
      return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), data };
    };

    it("a finished lesson is kept on the device, once", () => {
      const store = memory();
      writeTutorial(store, withLesson(withLesson(readTutorial(store), "movement"), "movement"));
      expect(readTutorial(store)).toEqual(["movement"]);
    });

    it("unreadable progress counts as none", () => {
      const store = memory();
      store.setItem(TUTORIAL_KEY, "not json");
      expect(readTutorial(store)).toEqual([]);
      expect(readTutorial(null)).toEqual([]);
    });
  });
});
