# Topic Doc 26: Sedan

**Status:** designed and **built (v0) 2026-12-27**, at the developer's request: a map where the player is expected to lose, for blitzkrieg. Adds cities that run out of supplies (05-supply-transport §3c), a campaign mission that moves on when lost (22-campaign §2a), a map AI for Germany (22-campaign §6e) and France as a nation. Balance measured by AI games (§2), not yet by play.
**Last updated:** 2026-12-27
**Depends on:** 02-terrain (§4a Major Bridge), 04-economy-production §8 (victory conditions), 05-supply-transport §3c, 08-art-pipeline (§12, §17, §18), 09-ai (§4k, §4s). **Feeds:** 00-master-design §8, 22-campaign.

![Sedan](maps/sedan.png)

---

## 1. Sedan (`sedan`)

### Developer decisions (2026-12-27)

- **The player is the Allies and is expected to lose**, but the objectives are real.
- **Cities have a supply count and work like a Supply Truck that can't move**, on this map only. It stands for the last step of a blitzkrieg: whoever is cut off runs dry.
- **Supply Trucks haul from the rear**: a separate count for cities, filled only at an HQ or factory, each one filling a city with 5.
- **The computer's Germany uses blitzkrieg.**
- **Losing still moves the campaign on.**
- **France is drawn with its own art.**

### The history it follows

On 10 May 1940 Germany attacked in the west. The French First Army and the British Expeditionary Force marched into Belgium to meet Army Group B, as Germany hoped. Seven panzer divisions came through the Ardennes behind them, crossed the Meuse at Dinant, Monthermé and Sedan on 13 May, and turned west. By 15 May they were in open country; on 20 May they reached Abbeville and the sea, cutting off everyone to the north. Counterattacks at Montcornet and Arras were too small and too late. The rest of the story is Dunkirk.

### Area and scale

- **52 × 34 squares** of about 6 km, north up: from Dieppe and the Channel to the Ardennes, from Brussels to the Aisne. One day is one day; **day 1 is 14 May**.
- The coast comes from Natural Earth, as on the other generated maps.

### Players

- **France** (Allies) moves first, then the **United Kingdom**, then **Germany** (Axis). One person plays both Allied players by default.

### Places

| | France | United Kingdom | Germany |
|---|---|---|---|
| HQ | Compiègne | none (the side's is Compiègne) | Marche |
| Factories | Reims, Creil, Charleville, Maubeuge | Dieppe | Neufchâteau, Tongeren |
| Airfields | Champagne | Poix, Vitry | Saint-Hubert |
| Properties in all | 33 | 11 | 8 |

- **Sedan is German at the start**, the day after the crossing. **Two bridges over the Meuse stand**, at Sedan and Dinant. The others are blown, and with those two cut as well no tank can cross.
- **Charleville and Maubeuge** are French factories on the panzers' road. Taken, they are where German trucks reload far from home.

### Starting forces

77 German units, 40 French and 20 British (and 8 passengers in German Halftracks).

- **Germany:** the cut at Sedan and Dinant (most of its 19 tanks, 8 loaded Halftracks, 6 of its 7 Supply Trucks), Army Group B round Hannut and Tongeren, 4 Dive Bombers.
- **France:** thin, partly hurt infantry on the Meuse; its Somuas and best troops at Gembloux; two Char B1 bis groups that start too far back.
- **UK:** the BEF round Louvain and Brussels, tanks at Lille, aircraft at Poix and Vitry.

**Later arrivals:** day 5 a French armoured division at Soissons, day 9 the Weygand line at Compiègne, day 14 the British 1st Armoured at Dieppe.

### Build lists

- **France:** foot units, Recon, Halftrack, Supply Truck, Light, Medium and Heavy Tanks, Artillery, Flak Gun, Fighter, Bomber.
- **United Kingdom:** Supply Trucks and aircraft only. The BEF fights with what it brought.
- **Germany:** as France, without the Heavy Tank, with Mobile AA and the Dive Bomber.

### Income

100 a property a day. France starts with 1,000, the UK with 2,000 and Germany with 9,000.

### Victory

- **Germany** wins by holding **Abbeville for 3 days**, or by taking Compiègne. A first version asked for Abbeville and Boulogne; the computer took too long to get to the second.
- **The Allies** win by **holding out to the start of day 22**, or by taking Marche.
- Either side loses when it has no units left.

### How it plays

Cutting the two bridges, holding the towns of the corridor and striking at the trucks and soft units behind the tanks all work, because the panzers live on captured towns. The armies in Belgium run dry too once their trucks can't get through.

### How it's made

`node tools/maps/sedan.mjs` writes the scenario; `node tools/maps/overview.mjs sedan` redraws the picture above.

## 2. Balance (measured 2026-12-27)

- **Campaign setup, standard AI as the Allies, seeds 1–16:** Germany wins 14, taking Abbeville between day 12 and day 20 (most often 14 to 16). The Allies hold to day 22 in 2. History's 23 May is day 10, so the computer is slower than the real panzers.
- **Falk was the first choice of commander**; his 20% less fuel stranded the panzers. Wendt has no such cost.
- **Skirmish, standard AI on both sides, seeds 1–4:** the Allies win all 4. The blitzkrieg plan and the extra funds are the Campaign's only (22-campaign §6).

## 3. Known gaps

- How a human does against it is unknown: the measurements are AI against AI.
- In Skirmish the computer's Germany is too weak here.
- The computer's Allies don't try to cut the corridor on purpose.
- Belgium and the Netherlands aren't nations: Belgian towns start French or British.
