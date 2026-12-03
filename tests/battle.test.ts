import { describe, expect, it } from "vitest";
import { apply } from "../src/engine/apply";
import type { Command, GameEvent } from "../src/engine/commands";
import type { UnitTypeId } from "../src/engine/data/units";
import type { Point } from "../src/engine/map";
import type { UnitSetup } from "../src/engine/setup";
import type { GameState } from "../src/engine/state";
import { figureCount, fireKind, planCombat, planFortAttack, squadWeapon, type BattlePlan } from "../src/game/battle/plan";
import { buildTimeline, deathTimes, FIRE_TIMING, figureTiming, hpAt, TORPEDO_RUN, torpedoRun } from "../src/game/battle/timeline";
import { BATTLE_VIEW, project, rampShade, RAMP_STEPS, type Face } from "../src/game/battle/angled/mesh";
import { TANK_MODELS } from "../src/game/battle/angled/models";
import { bunker, calliope, daimler, flakGun, howitzer, m3, nebelwerfer, quadAA, r75, sdkfz251, willys } from "../src/game/battle/angled/vehicleModels";
import { FALL_MS, fallAt } from "../src/game/battle/fall";
import { C, rimLight } from "../src/game/battle/colors";
import { makeGame } from "./helpers";

const P = (x: number, y: number): Point => ({ x, y });

function duel(rows: string[], a: Partial<UnitSetup> & { type: UnitTypeId }, d: Partial<UnitSetup> & { type: UnitTypeId }, facing?: ["left" | "right", "left" | "right"]): GameState {
  return makeGame(
    rows,
    [
      { owner: 0, pos: P(0, 0), ...a },
      { owner: 1, pos: P(1, 0), ...d },
    ],
    {
      settings: { luck: false },
      ...(facing
        ? {
            players: [
              { name: "Allies", nation: "us", facing: facing[0] },
              { name: "Axis", nation: "germany", facing: facing[1] },
            ],
          }
        : {}),
    },
  );
}

function combat(state: GameState, attacker = 0, target = 1): Extract<GameEvent, { type: "combat" }> {
  const command: Command = { type: "move", unitId: attacker, path: [], action: { type: "attack", target } };
  const result = apply(state, command);
  if (!result.ok) throw new Error(result.message);
  const event = result.events.find((e): e is Extract<GameEvent, { type: "combat" }> => e.type === "combat");
  if (!event) throw new Error("No combat");
  return event;
}

describe("figures on screen (08-art-pipeline §18)", () => {
  it("a full-strength squad shows eight soldiers, and every vehicle or gun unit shows five", () => {
    expect(figureCount("infantry", 10)).toBe(8);
    for (const kind of ["recon", "halftrack", "lightTank", "mediumTank", "heavyTank", "tankDestroyer", "artillery", "rocketArtillery", "mobileAA", "flakGun"] as const) {
      expect(figureCount(kind, 10)).toBe(5);
    }
  });

  it("a unit with 1 HP left still shows one figure; a destroyed one shows none", () => {
    expect(figureCount("infantry", 1)).toBe(1);
    expect(figureCount("mediumTank", 1)).toBe(1);
    expect(figureCount("infantry", 0)).toBe(0);
  });

  it("figures drop in step with HP, rounded up: a squad at 5 HP shows four of its eight soldiers", () => {
    expect([10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((hp) => figureCount("infantry", hp))).toEqual([8, 8, 7, 6, 5, 4, 4, 3, 2, 1]);
    expect([10, 8, 6, 4, 2, 1].map((hp) => figureCount("mediumTank", hp))).toEqual([5, 4, 3, 2, 1, 1]);
  });

  it("every naval unit is one ship at any HP", () => {
    for (const kind of ["battleship", "destroyer", "submarine", "landingCraft", "torpedoBoat"] as const) {
      expect(figureCount(kind, 10)).toBe(1);
      expect(figureCount(kind, 2)).toBe(1);
    }
  });
});

describe("an infantry squad's weapons (08-art-pipeline §18)", () => {
  const squad = (nation: "us" | "germany" | "japan" | "ussr" | "uk" | "italy", paratrooper = false) => Array.from({ length: 8 }, (_, i) => squadWeapon(i, nation, paratrooper));
  const count = (weapons: string[], weapon: string) => weapons.filter((w) => w === weapon).length;

  it("a German squad is six riflemen, a squad leader with an MP 40 and an MG 42", () => {
    const de = squad("germany");
    expect([count(de, "rifle"), count(de, "smg"), count(de, "lmg")]).toEqual([6, 1, 1]);
  });

  it("a Japanese squad is six riflemen with Arisakas, a squad leader with a Type 100 and a Type 99 light machine gun", () => {
    const jp = squad("japan");
    expect([count(jp, "rifle"), count(jp, "smg"), count(jp, "lmg")]).toEqual([6, 1, 1]);
  });

  it("a Soviet squad is mostly riflemen with Mosins, with two PPSh-41s and a DP light machine gun", () => {
    const su = squad("ussr");
    expect([count(su, "rifle"), count(su, "smg"), count(su, "lmg")]).toEqual([5, 2, 1]);
  });

  it("a British section is six riflemen with Lee-Enfields, a section leader with a Sten and a Bren gunner", () => {
    const uk = squad("uk");
    expect([count(uk, "rifle"), count(uk, "smg"), count(uk, "lmg")]).toEqual([6, 1, 1]);
  });

  it("an Italian squad is six riflemen with Carcanos, a squad leader with a MAB 38 and a Breda 30 gunner", () => {
    const it_ = squad("italy");
    expect([count(it_, "rifle"), count(it_, "smg"), count(it_, "lmg")]).toEqual([6, 1, 1]);
  });

  it("a US squad is mostly riflemen, with two Thompsons and a BAR", () => {
    const us = squad("us");
    expect([count(us, "rifle"), count(us, "smg"), count(us, "lmg")]).toEqual([5, 2, 1]);
  });

  it("paratroopers carry a third Thompson, and riflemen still outnumber them", () => {
    const para = squad("us", true);
    expect(count(para, "smg")).toBe(3);
    expect(count(para, "rifle")).toBeGreaterThan(count(para, "smg"));
  });

  it("riflemen fire single shots while the SMG and the automatic weapon fire bursts", () => {
    const us = { kind: "infantry" as const, nation: "us" as const, paratrooper: false };
    const rifle = figureTiming("rifle", us, 0);
    const smg = figureTiming("rifle", us, 1);
    const lmg = figureTiming("rifle", us, 4);
    expect(rifle.shots).toHaveLength(1);
    expect(smg.shots.length).toBeGreaterThan(rifle.shots.length);
    expect(lmg.shots.length).toBeGreaterThan(smg.shots.length);
  });
});

describe("which weapon the scene shows (08-art-pipeline §18)", () => {
  it("a tank fires its cannon with its primary weapon and its machine gun with its secondary", () => {
    expect(fireKind("mediumTank", "primary", "mediumTank")).toBe("tankGun");
    expect(fireKind("mediumTank", "secondary", "infantry")).toBe("mg");
  });

  it("a Destroyer drops depth charges on a submarine, surfaced or submerged, and uses its deck gun on other ships", () => {
    expect(fireKind("destroyer", "primary", "submarine")).toBe("depthCharges");
    expect(fireKind("destroyer", "primary", "destroyer")).toBe("deckGun");
  });

  it("Battleships and Carriers fire back at aircraft with their AA guns (03-combat §5d)", () => {
    expect(fireKind("battleship", "secondary", "torpedoBomber")).toBe("aaGuns");
    expect(fireKind("carrier", "secondary", "diveBomber")).toBe("aaGuns");
    expect(fireKind("battleship", "primary", "destroyer")).toBe("navalGuns");
  });

  it("a Mortar Team lobs mortar rounds and Assault Infantry fires its launcher", () => {
    expect(fireKind("mortar", "primary", "infantry")).toBe("mortar");
    expect(fireKind("assaultInfantry", "primary", "mediumTank")).toBe("bazooka");
  });
});

describe("planning a battle scene from a combat (08-art-pipeline §18)", () => {
  it("the attacker strikes first and the defender's counter comes second", () => {
    const state = duel([".."], { type: "infantry" }, { type: "infantry" });
    const plan = planCombat(state, combat(state));
    expect(plan.strikes.map((s) => s.from)).toEqual(["left", "right"]);
    expect(plan.left.kind).toBe("infantry");
  });

  it("the scene shows HP before and after each strike, matching what the engine decided", () => {
    const state = duel([".."], { type: "mediumTank" }, { type: "infantry" });
    const event = combat(state);
    const plan = planCombat(state, event);
    const [attack] = plan.strikes;
    expect(attack?.hpBefore).toBe(10);
    expect(attack?.hpAfter).toBe(Math.ceil(event.defender.hp / 10));
  });

  it("an indirect attack has no counter in the scene, because the engine gave none (03-combat §2)", () => {
    const state = makeGame(["..."], [
      { owner: 0, pos: P(0, 0), type: "artillery" },
      { owner: 1, pos: P(2, 0), type: "infantry" },
    ], { settings: { luck: false } });
    const plan = planCombat(state, combat(state));
    expect(plan.strikes).toHaveLength(1);
  });

  it("each side stands on the half its army faces from: a side facing left is on the right", () => {
    const state = duel([".."], { type: "infantry" }, { type: "infantry" }, ["left", "right"]);
    const plan = planCombat(state, combat(state));
    expect(plan.right.owner).toBe(0);
    expect(plan.strikes[0]?.from).toBe("right");
  });

  it("each half's background is the terrain that unit stands on", () => {
    const state = duel([".F"], { type: "infantry" }, { type: "infantry" });
    const plan = planCombat(state, combat(state));
    expect(plan.left.terrain).toBe("plains");
    expect(plan.right.terrain).toBe("forest");
  });

  it("an attack on a bunker shows the bunker as the defender, and it never fires back", () => {
    const state = makeGame([".X"], [{ owner: 0, pos: P(0, 0), type: "mediumTank" }], { settings: { luck: false } });
    const result = apply(state, { type: "move", unitId: 0, path: [], action: { type: "attackFort", target: P(1, 0) } });
    if (!result.ok) throw new Error(result.message);
    const event = result.events.find((e): e is Extract<GameEvent, { type: "fortAttacked" }> => e.type === "fortAttacked");
    if (!event) throw new Error("No fort attack");
    const plan = planFortAttack(state, event);
    expect(plan?.right.kind).toBe("bunker");
    expect(plan?.strikes).toHaveLength(1);
  });

  function fortPlan(rows: string[], attacker: UnitTypeId): BattlePlan | null {
    const state = makeGame(rows, [{ owner: 0, pos: P(0, 0), type: attacker }], { settings: { luck: false } });
    const result = apply(state, { type: "move", unitId: 0, path: [], action: { type: "attackFort", target: P(1, 0) } });
    if (!result.ok) throw new Error(result.message);
    const event = result.events.find((e): e is Extract<GameEvent, { type: "fortAttacked" }> => e.type === "fortAttacked");
    if (!event) throw new Error("No fort attack");
    return planFortAttack(state, event);
  }

  it("attacking a minefield plays against a minefield, not a bunker (08-art-pipeline §18)", () => {
    const plan = fortPlan([".m"], "assaultInfantry");
    expect(plan?.right.kind).toBe("minefield");
    expect(plan?.right.terrain).toBe("minefield");
    expect(plan?.right.owner).toBeNull();
    expect(plan?.strikes).toHaveLength(1);
  });

  it("attacking an obstacle plays against dragon's teeth, not a bunker (08-art-pipeline §18)", () => {
    const plan = fortPlan([".o"], "mediumTank");
    expect(plan?.right.kind).toBe("obstacle");
    expect(plan?.right.terrain).toBe("obstacle");
    expect(plan?.strikes).toHaveLength(1);
  });

  it("a minefield's stretches of wire and a dragon's teeth fall away as the fortification's HP drops (08-art-pipeline §18)", () => {
    expect(figureCount("minefield", 10)).toBe(6);
    expect(figureCount("minefield", 5)).toBe(3);
    expect(figureCount("minefield", 1)).toBe(1);
    expect(figureCount("obstacle", 10)).toBe(9);
    expect(figureCount("obstacle", 4)).toBe(4);
    expect(figureCount("obstacle", 0)).toBe(0);
  });
});

const plan = (counter: boolean, defenderAfter: number): BattlePlan => ({
  left: { half: "left", kind: "infantry", owner: 0, nation: "us", terrain: "plains", hp: 10, submerged: false, paratrooper: false, suit: 0 },
  right: { half: "right", kind: "infantry", owner: 1, nation: "germany", terrain: "plains", hp: 10, submerged: false, paratrooper: false, suit: 0 },
  strikes: [
    { from: "left", fire: "rifle", hpBefore: 10, hpAfter: defenderAfter, atAir: false },
    ...(counter ? [{ from: "right" as const, fire: "rifle" as const, hpBefore: 10, hpAfter: 8, atAir: false }] : []),
  ],
});

describe("the order things happen in a battle scene (08-art-pipeline §18)", () => {
  it("every attacking shot lands before the counterattack starts", () => {
    const timeline = buildTimeline(plan(true, 6));
    const [attack, counter] = timeline.strikes;
    const attackShots = timeline.shots.filter((s) => s.strike === 0);
    expect(counter).toBeDefined();
    expect(Math.max(...attackShots.map((s) => s.landAt))).toBeLessThan(counter?.start ?? 0);
    expect(attack?.end).toBeLessThanOrEqual(counter?.start ?? 0);
  });

  it("HP ticks down as shots land and ends exactly where the engine put it", () => {
    const timeline = buildTimeline(plan(false, 4));
    const [attack] = timeline.strikes;
    expect(hpAt(timeline, "right", 10, attack?.start ?? 0)).toBe(10);
    expect(hpAt(timeline, "right", 10, timeline.total)).toBe(4);
    const midway = timeline.shots[Math.floor(timeline.shots.length / 2)]?.landAt ?? 0;
    const hpMid = hpAt(timeline, "right", 10, midway);
    expect(hpMid).toBeLessThan(10);
    expect(hpMid).toBeGreaterThan(4);
  });

  it("as many figures fall as the HP loss calls for, from the back of the formation", () => {
    const timeline = buildTimeline(plan(false, 4)); // 8 soldiers down to 4
    const deaths = deathTimes(timeline, "right");
    expect([...deaths.keys()].sort()).toEqual([4, 5, 6, 7]);
  });

  it("figures that fall during the attack don't fire in the counterattack", () => {
    const timeline = buildTimeline({ ...plan(true, 4), strikes: [...plan(false, 4).strikes, { from: "right", fire: "rifle", hpBefore: 10, hpAfter: 9, atAir: false }] });
    expect(timeline.strikes[1]?.figureStarts).toHaveLength(4);
  });

  it("mortar, artillery and rocket rounds stay in the air over a second before they land", () => {
    for (const fire of ["mortar", "howitzer", "rockets"] as const) expect(FIRE_TIMING[fire].flight).toBeGreaterThanOrEqual(1200);
    expect(FIRE_TIMING.tankGun.flight).toBeLessThan(500);
  });

  it("ships fight at long range: naval shells, torpedoes and depth charges take over a second to arrive", () => {
    for (const fire of ["navalGuns", "deckGun", "torpedo", "depthCharges"] as const) expect(FIRE_TIMING[fire].flight).toBeGreaterThanOrEqual(1000);
  });

  it("a Torpedo Bomber dives nose-down to skim the water, drops its torpedo flying level, then climbs back (08-art-pipeline §18)", () => {
    const { cycle, shots } = FIRE_TIMING.aerialTorpedo;
    expect(shots).toEqual([TORPEDO_RUN.release]);
    expect(torpedoRun(null)).toEqual({ depth: 0, pitch: 0 });
    expect(torpedoRun(0).depth).toBe(0);
    expect(torpedoRun(TORPEDO_RUN.descend / 2).pitch).toBeGreaterThan(0); // nose down on the way in
    expect(torpedoRun(TORPEDO_RUN.release)).toEqual({ depth: 1, pitch: 0 }); // level, at wave-top height
    const climbing = torpedoRun((TORPEDO_RUN.level + TORPEDO_RUN.climb) / 2);
    expect(climbing.pitch).toBeLessThan(0);
    expect(climbing.depth).toBeGreaterThan(0);
    expect(torpedoRun(cycle - 1).depth).toBe(0); // back where it started before the cycle ends
  });

  it("a strike that does no damage still plays its shots and takes no figures", () => {
    const timeline = buildTimeline(plan(false, 10));
    expect(timeline.shots.length).toBeGreaterThan(0);
    expect(deathTimes(timeline, "right").size).toBe(0);
  });
});

describe("tanks drawn turned 5° toward the viewer (08-art-pipeline §18)", () => {
  const team = { hi: "#88aaff", mid: "#4466cc", lo: "#334488", deep: "#223366", cloth: "#556677", clothLo: "#445566" };
  const kinds = ["light", "medium", "heavy", "td"] as const;

  it("every tank and tank destroyer has its own model for the US and for Germany", () => {
    for (const kind of kinds) {
      const us = TANK_MODELS[kind].us(team);
      const de = TANK_MODELS[kind].de(team);
      expect(us.faces.length).toBeGreaterThan(20);
      expect(de.faces.length).toBeGreaterThan(20);
      expect(TANK_MODELS[kind].us).not.toBe(TANK_MODELS[kind].de);
    }
  });

  it("the UK has its own tank models: Stuart, Sherman Firefly, Churchill and Achilles", () => {
    for (const kind of kinds) expect(TANK_MODELS[kind].uk(team).faces.length).toBeGreaterThan(20);
    expect(TANK_MODELS.medium.uk(team).muzzle[0]).toBeGreaterThan(TANK_MODELS.medium.us(team).muzzle[0]);
  });

  it("Italy has its own tank models: L6/40, M13/40 and Semovente 75/18; with no heavy tank, the M13/40 stands in", () => {
    for (const kind of ["light", "medium", "td"] as const) {
      expect(TANK_MODELS[kind].it(team).faces.length).toBeGreaterThan(20);
      expect(TANK_MODELS[kind].it).not.toBe(TANK_MODELS[kind].de);
    }
    expect(TANK_MODELS.heavy.it).toBe(TANK_MODELS.medium.it);
    // The L6/40 is the small one, and the Semovente sits lower than the M13/40's turret.
    expect(TANK_MODELS.light.it(team).muzzle[2]).toBeLessThan(TANK_MODELS.medium.it(team).muzzle[2]);
    expect(TANK_MODELS.td.it(team).muzzle[2]).toBeLessThan(TANK_MODELS.medium.it(team).muzzle[2]);
  });

  it("each gun points forward, ahead of the hull's middle, and slides back when it recoils", () => {
    for (const kind of kinds) {
      for (const make of [TANK_MODELS[kind].us, TANK_MODELS[kind].de]) {
        const still = make(team).muzzle;
        const recoiled = make(team, 4).muzzle;
        expect(still[0]).toBeGreaterThan(20);
        expect(recoiled[0]).toBe(still[0] - 4);
      }
    }
  });

  it("at 5° the view is mostly side-on: a tank's length on screen is nearly its full length", () => {
    const tip = project([40, 0, 0], BATTLE_VIEW).x;
    expect(tip).toBeGreaterThan(39);
    expect(Math.round((-BATTLE_VIEW.yaw * 180) / Math.PI)).toBe(5);
  });
});

describe("the other land machines drawn turned 5° too (08-art-pipeline §18)", () => {
  const team = { hi: "#88aaff", mid: "#4466cc", lo: "#334488", deep: "#223366", cloth: "#556677", clothLo: "#445566" };
  const all = (m: { far: readonly unknown[]; near: readonly unknown[]; front?: readonly unknown[] }) => m.far.length + m.near.length + (m.front?.length ?? 0);

  it("recon, halftracks, Mobile AA, flak guns, howitzers and rocket launchers each have a US and a German model", () => {
    const pairs = [
      [willys(team), r75(team)],
      [m3(team), sdkfz251(team)],
      [quadAA(team, false, 1, -1), quadAA(team, true, 1, -1)],
      [flakGun(team, false, 1, 0), flakGun(team, true, 1, 0)],
      [howitzer(team, "us", 0.85, 0), howitzer(team, "de", 0.85, 0)],
      [calliope(team, 0.38), nebelwerfer(team, 0.75)],
    ] as const;
    for (const [us, de] of pairs) {
      expect(all(us)).toBeGreaterThan(20);
      expect(all(de)).toBeGreaterThan(20);
      expect(all(us)).not.toBe(all(de));
    }
    expect(all(bunker(team))).toBeGreaterThan(20);
  });

  it("anti-aircraft guns point high at aircraft and nearly level at ground targets", () => {
    const high = quadAA(team, false, 1.05, -1).at.muzzle0;
    const low = quadAA(team, false, 0.13, -1).at.muzzle0;
    expect(high[2]).toBeGreaterThan(low[2] + 15);
    expect(flakGun(team, true, 1, 0).at.muzzle[2]).toBeGreaterThan(flakGun(team, true, 0.07, 0).at.muzzle[2] + 30);
  });

  it("howitzers and rocket launchers are raised, so their rounds leave climbing", () => {
    const gun = howitzer(team, "us", 0.85, 0);
    expect(gun.at.muzzle[2]).toBeGreaterThan(gun.at.breech[2] + 30);
    expect(nebelwerfer(team, 0.75).at.muzzle0[2]).toBeGreaterThan(30);
    expect(calliope(team, 0.38).at.muzzle4[2]).toBeGreaterThan(calliope(team, 0.38).at.muzzle0[2]);
  });

  it("every barrel of a quad mount and every Nebelwerfer tube fires from its own muzzle", () => {
    const quad = quadAA(team, true, 1, -1).at;
    expect(new Set([quad.muzzle0, quad.muzzle1, quad.muzzle2, quad.muzzle3].map((m) => m.join())).size).toBe(4);
    const nebel = nebelwerfer(team, 0.75).at;
    expect(new Set([nebel.muzzle0, nebel.muzzle1, nebel.muzzle2, nebel.muzzle3, nebel.muzzle4, nebel.muzzle5].map((m) => m.join())).size).toBe(6);
  });
});

describe("national markings on battle machines (08-art-pipeline §12)", () => {
  const team = { hi: "#88aaff", mid: "#4466cc", lo: "#334488", deep: "#223366", cloth: "#556677", clothLo: "#445566" };
  /** The Balkenkreuz: a white cross under a black one, both painted on as markings. */
  const crossed = (faces: readonly Face[]) =>
    faces.some((f) => f.decal && f.color === C("battleStar")) && faces.some((f) => f.decal && f.color === C("battleInk"));
  const faces = (m: { far: readonly Face[]; near: readonly Face[]; front?: readonly Face[] }) => [...m.far, ...m.near, ...(m.front ?? [])];

  it("every German tank and tank destroyer carries the Balkenkreuz", () => {
    for (const kind of ["light", "medium", "heavy", "td"] as const) expect(crossed(TANK_MODELS[kind].de(team).faces)).toBe(true);
  });

  it("Germany's recon, halftrack and Mobile AA carry the Balkenkreuz", () => {
    expect(crossed(faces(r75(team)))).toBe(true);
    expect(crossed(faces(sdkfz251(team)))).toBe(true);
    expect(crossed(faces(quadAA(team, true, 1, -1)))).toBe(true);
  });

  it("Japan and Italy drive the German shapes without the cross", () => {
    expect(crossed(faces(r75(team, 0, false)))).toBe(false);
    expect(crossed(faces(sdkfz251(team, 0, false)))).toBe(false);
    expect(crossed(faces(quadAA(team, true, 1, -1, C("battleStar"), false)))).toBe(false);
    for (const kind of ["light", "medium", "td"] as const) {
      expect(crossed(TANK_MODELS[kind].jp(team).faces)).toBe(false);
      expect(crossed(TANK_MODELS[kind].it(team).faces)).toBe(false);
    }
  });

  /** Italy's company rectangle: a yellow patch with a white platoon bar, both painted on. */
  const companyMarked = (faces: readonly Face[]) =>
    faces.some((f) => f.decal && f.color === C("battleCompany")) && faces.some((f) => f.decal && f.color === C("battleStar"));

  it("Italy's tanks, Semovente and AB 41 carry the company rectangle, a yellow patch with a white platoon bar, as their only marking", () => {
    for (const kind of ["light", "medium", "td"] as const) expect(companyMarked(TANK_MODELS[kind].it(team).faces)).toBe(true);
    expect(companyMarked(faces(daimler(team, "company")))).toBe(true);
    // Never the roundel the UK's Daimler carries.
    expect(faces(daimler(team, "company")).some((f) => f.color === C("battleRoundel"))).toBe(false);
  });

  it("only Italy's machines carry the company rectangle", () => {
    for (const kind of ["light", "medium", "heavy", "td"] as const) {
      for (const nation of ["us", "de", "jp", "su", "uk"] as const) {
        expect(TANK_MODELS[kind][nation](team).faces.some((f) => f.color === C("battleCompany"))).toBe(false);
      }
    }
    expect(faces(daimler(team)).some((f) => f.color === C("battleCompany"))).toBe(false);
  });

  it("Free France's armoured car carries the French tricolour roundel, blue in the middle and red outside, never the RAF's", () => {
    const rings = (m: ReturnType<typeof daimler>) => faces(m).filter((f) => f.decal && f.points.length >= 10).map((f) => f.color);
    expect(rings(daimler(team, "cockade"))).toEqual([C("battleSun"), C("battleStar"), C("battleRoundel")]);
    expect(rings(daimler(team, "roundel"))).toEqual([C("battleRoundel"), C("battleStar"), C("battleSun")]);
  });

  it("Free France fights in the UK's equipment but keeps its own nation for its marking", () => {
    const state = makeGame(
      [".."],
      [
        { owner: 0, pos: P(0, 0), type: "recon" },
        { owner: 1, pos: P(1, 0), type: "infantry" },
      ],
      { settings: { luck: false }, players: [{ name: "Free France", nation: "freeFrance" }, { name: "Axis", nation: "italy" }] },
    );
    const plan = planCombat(state, combat(state));
    expect(plan.left.nation).toBe("uk");
    expect(plan.left.ownNation).toBe("freeFrance");
    // Italy has art of its own, so it has nothing to keep apart.
    expect(plan.right.nation).toBe("italy");
    expect(plan.right.ownNation).toBeUndefined();
  });
});

describe("soldiers falling in battle scenes (08-art-pipeline §18)", () => {
  it("a man who is hit topples onto his back about his own feet, so the mortar or sandbags beside him stay put", () => {
    expect(fallAt(0, false).angle).toBeGreaterThan(0);
    expect(fallAt(400, false).angle).toBeCloseTo(Math.PI / 2);
    expect(fallAt(400, false).sink).toBe(0);
  });

  it("a man lying prone slumps where he lies instead of toppling", () => {
    expect(fallAt(400, true).angle).toBe(0);
    expect(fallAt(400, true).sink).toBeGreaterThan(0);
  });

  it("fallen men fade out by the time the scene moves on", () => {
    expect(fallAt(100, false).alpha).toBe(1);
    expect(fallAt(FALL_MS, false).alpha).toBe(0);
    expect(fallAt(FALL_MS, true).alpha).toBe(0);
  });
});

describe("polish (08-art-pipeline §18 Polish)", () => {
  const shadeTint = "#1c2048";
  const lightTint = "#fff0c8";
  const red = "#a04838";
  const lum = (c: string) => {
    const n = parseInt(c.slice(1), 16);
    return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
  };

  it("polish shades each color in exactly five steps, from facing away to facing the light", () => {
    const shades = Array.from({ length: 101 }, (_, i) => rampShade(red, i / 100, shadeTint, lightTint));
    expect(new Set(shades).size).toBe(RAMP_STEPS);
    const steps = [...new Set(shades)];
    for (let i = 1; i < steps.length; i++) expect(lum(steps[i] ?? "")).toBeGreaterThan(lum(steps[i - 1] ?? ""));
  });

  it("polish shadows lean cool (toward the shade tint) instead of just getting darker", () => {
    const dark = rampShade(red, 0, shadeTint, lightTint);
    const n = parseInt(dark.slice(1), 16);
    const [r, b] = [(n >> 16) & 255, n & 255];
    // The base red has far more red than blue; its shadow has moved toward blue.
    expect(b / r).toBeGreaterThan(0x38 / 0xa0);
  });

  it("a fully lit red face stays red rather than washing out to pink (saturation kept)", () => {
    const sat = (c: string) => {
      const n = parseInt(c.slice(1), 16);
      const v = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => x / 255);
      const max = Math.max(...v);
      const min = Math.min(...v);
      const l = (max + min) / 2;
      return max === min ? 0 : (max - min) / (l > 0.5 ? 2 - max - min : max + min);
    };
    const lit = rampShade(red, 1, shadeTint, lightTint);
    expect(lum(lit)).toBeGreaterThan(lum(red));
    expect(sat(lit)).toBeGreaterThanOrEqual(sat(red) - 0.02);
  });

  it("a face lit halfway keeps the color as it is", () => {
    expect(rampShade(red, 0.5, shadeTint, lightTint)).toBe(red);
  });
});

describe("polish on sprite figures (08-art-pipeline §18 Polish)", () => {
  /** A w×h sprite from rows of "#" (solid grey) and "." (empty). */
  function sprite(rows: string[]): { data: Uint8ClampedArray; w: number; h: number } {
    const w = rows[0]?.length ?? 0;
    const data = new Uint8ClampedArray(w * rows.length * 4);
    rows.forEach((row, y) => Array.from(row).forEach((c, x) => {
      if (c === "#") data.set([120, 120, 120, 255], (y * w + x) * 4);
    }));
    return { data, w, h: rows.length };
  }
  const red = (s: { data: Uint8ClampedArray; w: number }, x: number, y: number) => s.data[(y * s.w + x) * 4] ?? 0;

  it("a sprite's top edge catches the light and its bottom edge shades, its middle stays as drawn", () => {
    const s = sprite([".....", ".###.", ".###.", ".###.", "....."]);
    rimLight(s.data, s.w, s.h, "#fff0c8", "#1c2048");
    expect(red(s, 2, 1)).toBeGreaterThan(120);
    expect(red(s, 2, 3)).toBeLessThan(120);
    expect(red(s, 2, 2)).toBe(120);
  });

  it("lines one pixel thick, like a rifle, are left alone so they don't wash out", () => {
    const s = sprite([".....", "#####", "....."]);
    rimLight(s.data, s.w, s.h, "#fff0c8", "#1c2048");
    expect(red(s, 2, 1)).toBe(120);
  });
});
