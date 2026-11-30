# Topic Doc 25: Tutorial

**Status:** v0 built (2026-11-30, at the developer's request): three hands-on lessons from a fourth card on the title screen.
**Last updated:** 2026-11-30
**Depends on:** 00-master-design.md (§12, the title screen), 02-terrain, 03-combat, 04-economy-production.

---

## 1. What it is

A fourth way in on the title screen, after Campaign, Skirmish and Survival: **Tutorial**. It opens a list of lessons; each is a small map played for real, with a **coach** telling the player what to do one step at a time. Every lesson is open from the start and can be replayed.

| # | Lesson | Teaches |
|---|---|---|
| 1 | Moving troops | Selecting a unit, moving it, WAIT, ending the turn, terrain costs (hills slow infantry, tanks can't climb hills or cross rivers), holding X to see a range |
| 2 | Buildings | Properties and daily income, capturing a town (20 points, two turns for full-strength Infantry), building at a factory |
| 3 | Rock, paper, scissors | The simplified triangle: **Tank beats Infantry, Tank Destroyer beats Tank, Assault Infantry beats Tank Destroyer**; the damage forecast; a Tank Destroyer can't fire back at foot soldiers |

The triangle is a simplification of the damage chart (03-combat §5) chosen to be easy to remember, and it holds there: Medium Tank vs Infantry 75, Tank Destroyer vs Medium Tank 85, Assault Infantry vs Tank Destroyer 60 with no counter (the Tank Destroyer has no weapon against foot units). The build list's guide (`src/game/unitGuide.ts`) agrees: each is in the attacker's "strong against" list.

## 2. The coach

- A panel over the middle of the map shows the lesson's name, "Step N of M", Restart and Leave, and the instruction. It sits at the bottom, or at the top while the cursor is in the bottom half of the view, so it never hides what's being done (with the phone pad it does the same over the small game screen, without the lesson's name). It never takes the keyboard.
- After every order has played out, the coach checks the game and moves on past every step that's done. Each step's check reads only the game as it stands and the player's attacks so far, so a step done early or another way is skipped and a lesson can't get stuck. Steps never go back, so an Undo doesn't repeat an instruction.
- After an attack, a note under the instruction says whether it was a good matchup ("Good matchup: Medium Tank is strong against Infantry"), a risky one (the target is strong against the attacker), or neither, read from the build list's guide, and whether the target couldn't fire back.
- Past the last step, a **Lesson complete** panel sums the lesson up, with **Next: (lesson)** and **Tutorial**, or after the last lesson just **Tutorial**.

## 3. Lesson rules

- The player is the US (player 0), the enemy Germany (player 1). The enemy **holds still**: its turn is ended straight away. It still fires back when attacked, as the rules say.
- No victory conditions: the lesson can't be won or lost by the game's own rules, only finished by the coach. Luck is off, so the forecast is exactly what happens. No fog, no commanders, default weather.
- Lessons aren't autosaved, so a game left unfinished stays the one Continue carries on.
- The lessons and their steps are data with pure checks in `src/tutorial/lessons.ts`; tests play each lesson through with the intended orders.

## 4. Progress

The lessons finished are kept on the device (`ww2-tactics.tutorial`), apart from the autosave. The title card shows "N of 3 lessons done" once one is; the tutorial screen marks finished lessons Done and opens on the first not yet done.

## 5. Lesson 1: Moving troops

A 14 × 7 map with a river down column 8, crossed only by a bridge on the road. The player has an Infantry below the hills and a Medium Tank at the west end of the road. Steps: move the Infantry onto the Hills (costs 2 of its 3 moves); move the tank; end the turn; drive the tank over the bridge onto the town on the far bank (two turns' drive along the road).

## 6. Lesson 2: Buildings

The player owns an HQ and a factory (2,000 funds on day 1) and has an Infantry two squares from a neutral town. Steps: start capturing the town; build an Infantry at the factory; end the turn; finish the capture. Buildable: Infantry, Assault Infantry, Recon, Light Tank and Medium Tank, so the prices show what bigger units cost.

## 7. Lesson 3: Rock, paper, scissors

The player's Medium Tank, Tank Destroyer and Assault Infantry (12 × 7 map) face an enemy Infantry, Medium Tank and Tank Destroyer, each within reach of its counter on the first turn. Steps: Medium Tank attacks Infantry; Tank Destroyer attacks Medium Tank; Assault Infantry attacks Tank Destroyer (each also done if that enemy is already destroyed); destroy every enemy unit. With the right counters this takes two turns.
