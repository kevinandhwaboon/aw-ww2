# Topic Doc 08: Art Assets and Pipeline

**Status:** Asset list complete. US and German land unit sprites are approved and drawn in the game (section 12), terrain, buildings and fortifications are drawn in the game (sections 14–15), and art can be swapped with art packs (section 13). Battle scenes are built with figures drawn in code (section 18). Everything else is still open.
**Last updated:** 2026-11-07
**Depends on:** 00-master-design.md (sections 3, 6, 12, 13, 14), 01-units.md, 02-terrain.md.

This doc is written to start a new conversation on its own: it lists everything the game needs drawn, and the questions to answer before generating any of it.

---

## 1. The brief

- A turn-based WW2 tactics game in the browser, with mechanics inspired by the GBA-era Advance Wars games.
- **Style:** pixel art, GBA-era. Not the style of the recent remake.
- **Size:** 16×16 map tiles, shown at whole-number zoom with crisp, nearest-neighbor scaling. The test map is 15×10 tiles (240×160, the GBA screen). Later maps are much larger.
- **All art must be original.** Nothing copied or traced from Nintendo's games, including names, characters, UI layouts or sprites.
- **No Nazi or political symbols, ever.** The swastika is never used. Sides are told apart by color and equipment silhouette, and each army carries its own military marking (section 12).
- **Units mirror real WW2 equipment,** but stats are identical across nations. A Sherman and a Panzer IV are the same Medium Tank with different art.
- **Art is swappable.** Everything today is a placeholder drawn in code, so art can replace it piece by piece as long as sheet layouts stay consistent.

## 2. Terrain (map tiles)

Each is 16×16 unless noted. The tiles in this section are drawn and in the game (section 14). Properties, fortifications and rubble still use placeholders.

| Terrain | Needs | Notes |
|---|---|---|
| Plains | 1–3 variants | Most common tile, so variation matters |
| Forest | 1–3 variants | |
| Hills | 1–2 variants | Replaces mountains; low Normandy-style hills, not peaks |
| Bocage | 1–3 variants | Hedgerow country, the signature Normandy terrain. Has to read differently from Forest |
| Sea | 1 base, animated | 2–4 frames of water |
| Reef | 1 | Rocks in the sea |
| Road | Connected set | See below |
| River | Connected set, animated | See below |
| Bridge | 2 (horizontal, vertical) | Over river |
| Beach | Connected set | Where sand meets sea and land. The key tile for landings |
| Coastline | Connected set | Where sea meets land directly |

**Connected sets:** tiles that change shape based on their neighbors. A road needs roughly 16 pieces (straights, corners, T-junctions, crossing, ends). Coastlines need more if corners are smoothed, up to 47. Section 14 has how the game picks them.

## 3. Properties and fortifications

| Item | Needs | Notes |
|---|---|---|
| City | 1 sprite, 5 colorings | Neutral plus 4 player colors |
| Factory | 1 sprite, 5 colorings | |
| Airfield | 1 sprite, 5 colorings | |
| Port | 1 sprite, 5 colorings | Sits on the shoreline |
| HQ | 1 sprite, 5 colorings | Must stand out from a City |
| Bunker | 1, optionally damaged versions | Damaged state currently shows as an HP number |
| Rubble | 1 | What a destroyed Bunker becomes |
| Obstacle | 1 | Dragon's teeth or similar |
| Beach obstacle | 1 | For phase 2 landings |

Properties, Bunker, Rubble and Obstacle are drawn and in the game (section 15). The beach obstacle and damaged bunker versions aren't drawn yet.

## 4. Units (map sprites)

21 types, 16×16. The two-letter code is what the placeholder shows today.

**Land**

| Code | Unit | Allied examples | Axis examples |
|---|---|---|---|
| IN | Infantry | GI, Tommy | Wehrmacht rifleman |
| AI | Assault Infantry | Bazooka team, assault engineers | Panzerschreck team, Pioniere |
| MO | Mortar Team | US/UK mortar team | Granatwerfer team |
| RC | Recon | Willys jeep, Daimler | Zündapp KS 750 with sidecar, Sd.Kfz. 234 |
| HT | Halftrack | M3 | Sd.Kfz. 251 |
| LT | Light Tank | M5 Stuart | Panzer II |
| MT | Medium Tank | Sherman | Panzer IV |
| HV | Heavy Tank | Churchill (UK only) | Tiger |
| TD | Tank Destroyer | M10 | StuG III |
| AR | Artillery | M2 howitzer | leFH 18 |
| RK | Rocket Artillery | Calliope, Land Mattress | Nebelwerfer |
| AA | Mobile AA | M16 quad .50 | Flakvierling |
| FK | Flak Gun | 90mm AA | 88mm Flak |

**Air**

| Code | Unit | Allied examples | Axis examples |
|---|---|---|---|
| FT | Fighter | Spitfire, P-51 | Bf 109, Fw 190 |
| BM | Bomber | B-26, Lancaster | Ju 88 |
| TA | Transport Aircraft | C-47, Dakota | Ju 52 |
| DB | Dive Bomber | SBD Dauntless | D3A Val (Japan); Ju 87 Stuka (Germany, since 2026-12-02) |
| TR | Torpedo Bomber | TBF Avenger | B5N Kate (Japan); Germany none |

**Naval** (rules not built yet, milestone 10)

| Code | Unit | Allied examples | Axis examples |
|---|---|---|---|
| BB | Battleship | HMS Warspite, USS Texas | Rare; depends on scenario |
| DD | Destroyer | Fletcher, Tribal | Z-class |
| SS | Submarine | Allied subs | U-boat |
| LC | Landing Craft | LCT, LST | Rare |
| TB | Torpedo Boat | PT boat, MTB | E-boat |
| CV | Carrier | Essex class, Illustrious | Shōkaku (Japan); Germany none |

**Sprite count depends on a decision (section 9).** One sprite per unit type is 21. One per side is about 40. One per nation (US, UK, Canada, USSR, Germany) is far more, and is limited by the availability rule: a nation only needs art for units it historically fielded.

**Per sprite, also decide:** which way it faces, idle frames, and movement frames. Units that have acted dim to half opacity, which needs no extra art. Only the moving player's units dim: other players' units always show at full opacity so they stay easy to see (2026-12-05, developer request). Team color is meant to be a palette swap, so 4 player colors don't multiply the drawing work.

## 5. Unit overlays

Small marks drawn on top of unit sprites. All of these exist today as placeholders.

| Item | Needs |
|---|---|
| HP number | Digits 1–9, shown when a unit is damaged |
| Veterancy badges | Veteran (1 chevron), Elite (3 chevrons). Since 2026-11-16 the chevrons point up, like a sergeant's stripes, with no dark box behind them |
| Capturing | C badge |
| Carrying passengers | + badge |
| Low fuel warning | A flashing gas can (jerrycan) on the left edge, since 2026-11-10 (it was an F): orange when low, red when empty (since 2026-11-22); rule in 05-supply-transport §11 |
| Low ammo warning | A flashing olive ammo can with brass rounds, stacked above the gas can (since 2026-11-10); crossed out with a red X when empty (since 2026-11-22) |
| Transport's passengers | With the cursor on a transport, a panel beside it shows each passenger's sprite, name, HP and cans (05-supply-transport §11) |
| Submerged | A wave badge in the top-left corner, plus the sprite tinted with the pack's `submerged` color. Placeholder badge drawn in code today |

## 6. Map UI (drawn in the game canvas)

| Item | Needs | Notes |
|---|---|---|
| Cursor | 1–2 frames | Tile outline today |
| Move range | Tile tint | Blue overlay today |
| Threat range | Tile tints | Orange for move, red for attack today |
| Fog of war | Tile tint | Tiles out of sight darkened with the pack's `fog` color at half strength (19-fog-of-war §7) |
| Path arrow | About 10 pieces | Straights, corners and 4 arrowheads |
| Action menu | Panel frame, pointer, highlight | FIRE, CAPTURE, LOAD, JOIN, UNLOAD (or UNLOAD plus a unit name), SUPPLY, DIVE, SURFACE, WAIT, CANCEL, RESIGN, END TURN, KEEP PLAYING, RESIGN NOW, END TURN NOW |
| Forecast panel | Panel frame | "DMG 71-80%" style text |
| Pixel font | 1 full font | Open-licensed, with letters, digits and % - + ? |
| Floating numbers | Uses the pixel font | Damage, capture and repair labels |
| Supply crate | 1 small icon | Pops up over a unit resupplied at turn start (04-economy §2); the pack's `supplyCrate` color today |

## 7. HTML screens and panels

These are HTML, styled to look like the pixel art. Today they're plain colored boxes in a monospace font.

| Item | Needs |
|---|---|
| Panel frame | One pixel-art frame, as a CSS `border-image` |
| Buttons | Normal, hover, disabled |
| Title screen | Logo and background. The title itself is undecided (section 9) |
| Map select | A thumbnail per map, which could be generated from the map data |
| Turn bar | Icons for day and funds |
| Terrain panel | Small terrain icon, defense star icon |
| Unit panel | Unit portrait or icon, stat icons |
| Build list | A small icon per unit |
| Pass-the-device screen | Background or framing |
| Results screen | Victory and defeat treatment |
| Favicon | 1 |

## 8. Effects

Today's are simple flashes and tweens.

| Item | Needs |
|---|---|
| Hit flash | On the target |
| Explosion | Small and large, 4–6 frames |
| Muzzle flash | Direct-fire shots |
| Indirect fire | Shell or rocket impact |
| Smoke | Destroyed vehicles, optional |
| Bunker destroyed | Crumble or blast |
| Aircraft crash, ship sinking | An aircraft out of fuel, or any unit destroyed (a ship out of fuel is stranded instead and just shows "OUT OF FUEL", 05-supply-transport §7) |
| Capture | Flag raising |
| Repair, resupply | Small sparkle or icon |

**Later, not part of this round:**
- Commander portraits (phase 3).
- Phone layout (phase 3).

The split-screen battle scene came forward from phase 3 and is built (section 18).

## 9. Questions for the art conversation

**How to make it**
1. Which method? 00-master-design §14 compares two: pixel grids written as data and rendered to PNG by a script (exact grid, easy edits, weaker on detail), or AI image tools followed by downscaling, palette snapping and cleanup in Aseprite or LibreSprite (richer, but more manual). A mix may suit: data for tiles and icons, images for portraits.
2. Which tools will you use and pay for, if any?

**Style**
3. What's the master palette, and how many colors? A shared palette is what makes GBA art look coherent.
4. What are the team colors? Blue and red are placeholders. Side colors should work with the palette swap and shouldn't imply politics.
5. What reference style do you want, described in words rather than copied from a game?

**Scope**
6. Generic, per side, or per nation unit art? This sets the size of the job: about 21, 40 or many more sprites.
7. Which way do units face, and do they flip by side?
8. How many animation frames per unit: static, 2-frame idle, or full movement?
9. Can tall tiles overlap the tile above, as hills and tall buildings do in many tile games? It looks better but changes draw order.
10. How far do connected tiles go? 16 pieces or the full 47 for coastlines?

**Rules**
11. ~~What's the national insignia policy?~~ Decided per nation in section 12: the US star, the Soviet red star, the RAF roundel, the German Balkenkreuz (since 2026-11-19), the Japanese hinomaru on aircraft, for Italy its tank company rectangle in place of a national emblem, and for Free France the French tricolour roundel (both since 2026-12-03). The swastika is never used.
12. What's the game's title? It's needed for the logo, and it must not include "Advance Wars".

**Technical**
13. What are the sprite sheet layout and file naming? These need agreeing once the method is chosen, so art can be swapped without code changes.

## 10. Suggested first step

Make a small test set before committing to a method: Plains, Road, Forest, Sea, City, Infantry and Medium Tank in two team colors. Put them on a real map and judge how it reads at game zoom. That proves the style, palette and team colors cheaply, and then the rest of this list follows from a known recipe.

## 11. Where the art goes in the code

- Placeholder terrain: `src/game/placeholderTiles.ts`
- Placeholder units and overlays: `src/game/placeholderUnits.ts`
- Placeholder HUD flags: `src/game/placeholderFlags.ts`
- Pixel font: `src/game/pixelFont.ts`
- Map drawing: `src/game/MapScene.ts`; the map's animations for what happened (moves, hits, labels): `src/game/mapPlayback.ts`
- HTML panels and screens: `src/ui/`
- Finished art: `public/assets/`
- Unit pixel grids and the script that renders them: `tools/art/`

## 12. Unit sprites as built

Answers so far to section 9. Questions not listed here are still open.

- **Method (Q1):** pixel grids written as data, rendered to PNG by `npm run art`. The grids are the source; don't hand-edit the PNGs.
- **Facing (Q7):** all sprites are drawn facing right, and each map decides which way each player's units face. Set `"facing": "left"` on a player in the scenario file to mirror that player's sprites; the default is right. On the built-in maps, a side that starts on the left faces right and a side that starts on the right faces left, so the armies face each other, and a test checks this against the starting units' average column. **Since 2026-11-14 a unit turns to face the way it moves** (section 22), then goes back to its side's facing when it stops. No rule reads facing. Mirroring means no second set of art, but it also means unit art can't carry lettering, which would read backwards. Badges and placeholder markers are never mirrored, for the same reason.
- **Animation (Q8):** every unit has 2 idle frames that alternate, so it looks alive while the game is idle. While a unit moves, the same frames (or its front and back views' frames) play four times as fast (section 22). What moves depends on the unit:

| Unit | Idle animation |
|---|---|
| Vehicles | Hull bobs 1 pixel; treads or wheels shift |
| Infantry, Assault Infantry | Step in place |
| Mortar Team | Crew aims, then ducks |
| Artillery | Barrel recoils 1 pixel |
| Flak Gun | Barrel lifts 1 pixel |
| Mobile AA | Turret swings from forward to back |

- **Sheet layout (Q13):** `public/assets/units/{nation}-land-{team}.png`, 32 pixels wide, with 2 frames across and one row per unit in section 4 order: IN, AI, MO, RC, HT, LT, MT, HV, TD, AR, RK, AA, FK. A nation with no art for a unit leaves that row empty, so the US and Japanese HV rows are blank. `{nation}` is a two-letter code: `us`, `de`, `jp`, `su` (the Soviet Union) or `uk`.
- **Team colors:** only the body colors change per team. Wheels, tracks, skin, the stars and the hinomaru stay the same. **Since 2026-11-14 each army wears its own nation's color**, whichever player fields it: the US olive drab (team `olive`), Germany field grey (`grey`), Japan khaki (`khaki`), the Soviet Union 4BO protective green (`green4bo`) and, since 2026-11-15, the UK Service Colour No. 2 brown (`brown`), the battledress and vehicle color from 1942. It's browner and darker than Japan's khaki, so a US and a UK player on the same map (Market Garden) are green and brown. So the Allies are green and the Axis grey or khaki on every built-in map, and no army is red. The color covers the unit sprites, the battle-scene machines and uniforms, the buildings a player owns, and the player's name and flags in the panels.
  - **When two players would wear the same color** (two American players, say), or a nation has no color of its own, the player takes a slot color instead: the first of army green, red, blue and gold, starting from their own slot, that nobody else in the game is wearing. Every nation's sheets are still rendered in army green, red and blue for this.
  - The US and Soviet greens are different colors, so they'd both keep them, but they're close; no built-in map pits the two against each other.
  - German grey is the iconic field-grey uniform and the panzer grey vehicles wore until 1943; from 1943 German vehicles were painted dark yellow with green and brown camouflage, which isn't drawn. On buildings the German grey is darker than the slate grey of neutral properties, so the two can't be confused.
  - **Canada borrows the UK's art** (since 2026-11-15): its sprites, battle figures and brown, through `ART_LOANS` in `src/game/artPack.ts`. A pack can still give Canada sheets of its own, which come first. A game with both a UK and a Canadian player gives both a slot color, by the rule above.
- Since 2026-11-08 the first player slot is army green; that's now the slot color list above, used only for the fallback.
- **Naming:** Allies and Axis are the sides. Germany and German are the nation. Wehrmacht is only a description of equipment or uniforms, not a label.
- **German insignia (Q11, since 2026-11-19):** the Balkenkreuz, the German armed forces' own marking: black arms running out to the ends of a white cross, so the white edges each arm along its sides, as on the HUD flag (a black Balkenkreuz on grey). Every vehicle carries it on the hull side or skirts, where the US carries its star: the motorcycle's sidecar, the Sd.Kfz. 251, Panzer II, Panzer IV (on the skirts), Tiger, StuG III (on the skirts) and the Flakvierling's Sd.Kfz. 7. On the map it's 7×7 or 5×5 pixels on the side view, and on the engine deck or the halftrack's rear door going away. Aircraft carry it on both wings (3×3 on a fighter's thin wing seen from above) and, in battle scenes, on the fuselage. The fin is plain: the swastika is never drawn. Towed guns (leFH 18, Nebelwerfer, 88) and ships carry none, as for every nation. Camouflage patches stay around the cross. Japan's and Italy's battle-scene machines that borrow the German shapes never carry it.
- **Japanese insignia (Q11):** Japan's HUD flag is its national flag, the plain red disc. Japanese aircraft carry the same disc (the hinomaru) in a thin white ring, as the US carries its star. Land units and ships carry no marking. The rising-sun ensign is never drawn: it's widely seen as a political symbol.
- **Soviet insignia (Q11, since 2026-11-14):** the plain red star, the Red Army's own marking, as the US carries its white star. Tanks, trucks and guns carry a small red star on the turret, casemate or cab door; aircraft carry it with a thin white edge on the tail and wing, as from 1943. The HUD and capture flag is a white-edged red star on a plain green field. The hammer and sickle and the Soviet state flag are never drawn: they're political symbols.
- **Italian insignia (Q11, since 2026-12-03):** Italy's own emblems of the time can't be drawn: the air force's fasces roundel is a fascist party symbol and the Savoy crest is banned (00-master-design §6). The green, white and red roundel would be wrong for 1942: Italy used it in WWI and again from late 1943, after it changed sides. So Italian armour carries its unit marking instead, the **company rectangle**: a rectangle in the company's color with white vertical bars for the platoon, as on the turret sides and rear of Italian tanks. The game draws the 3rd company's yellow, the one of the three wartime company colors (red, sky blue, yellow) that shows on every team color, with one white bar. The L6/40, M13/40, Semovente 75/18 and AB 41 carry it: on the map a 5×3-pixel patch on the side view (the turret or casemate on the M13/40 and Semovente, the upper hull on the smaller L6/40 and AB 41) and on the turret or casemate rear going away; in battle scenes on the turret or casemate side, and on the AB 41's hull side where the UK's Daimler carries its roundel. Lorries (the SPA Halftrack, the Supply Truck, the autocannone), towed guns and soldiers carry none. Aircraft keep the white fuselage band and the plain white rudder cross. The white air-recognition disc some sources put on Italian turret roofs isn't drawn: the only source found for it was a forum post. The HUD flag stays the plain tricolour.
- **Free French insignia (Q11, since 2026-12-03):** the French tricolour roundel: the RAF roundel's rings the other way round, a blue centre, a white ring and a red outer ring, matching Free France's plain tricolour flag. Free France borrows the UK's art (`ART_LOANS`), so it paints this where the UK carries the RAF roundel. Of the units it fields (18-scenarios-north-africa §2) only the Recon carries a marking: on the map it has a sprite of its own, the Daimler with the tricolour roundel on the hull side and rear deck (`tools/art/freefrench32.mjs`, one row per sheet: `ff-recon-32-{olive,red,blue}.png`, preview `docs/art/ff-recon-32.png`), and in battle scenes the Daimler carries it on the hull side. Battle halves keep the player's own nation (`ownNation`) beside the borrowed one so the scene knows which roundel to paint. The Cross of Lorraine, the Free French forces' own emblem, was considered and not used, as on the flag: after the war it was also a Gaullist party emblem. If Free France ever fields tanks, halftracks or trucks, they need the tricolour roundel too.
- **French insignia (Q11, since 2026-12-27):** France in 1940 (26-scenarios-sedan) carries the same tricolour roundel, on its vehicles and aircraft, whose rudders are also striped blue, white and red. It wears blue, its *bleu horizon*, and flies the plain tricolour.
- **UK insignia (Q11, since 2026-11-15):** the RAF roundel (red centre, white ring, blue ring) is the UK's only marking, on aircraft and on vehicles where the US carries its star; aircraft also carry a red, white and blue fin flash in battle scenes. Ships carry none. The HUD flag is the Union Flag.
- **Preview:** `docs/art/us-land-units.png` and `docs/art/de-land-units.png` show every unit.

**Art choices that differ from the rules (art only, stats don't change):**
- The US Recon is a Willys jeep, chosen because it can't be mistaken for a tank.
- The Halftrack shows a .50 cal, though the unit is unarmed in the rules (01-units).
- The US Rocket Artillery is the tracked T34 Calliope, though the unit moves on wheels in the rules.
- The German Recon is a Zündapp motorcycle with sidecar, chosen so it can't be mistaken for a tank or the jeep.
- The German Halftrack shows an MG 34, though the unit is unarmed in the rules.
- The German Rocket Artillery, a Nebelwerfer 41, is a towed launcher with no engine, though the unit moves on its own in the rules.
- Japan's Recon is the Type 97 motorcycle with sidecar; its Assault Infantry carries the Type 4 70mm rocket launcher, Japan's late-war bazooka; its Rocket Artillery, the Type 4 20cm launcher, and its Artillery, the Type 91 howitzer, are towed or static, though the units move on their own in the rules.
- The Soviet Assault Infantry carries the PTRD-41 anti-tank rifle, not a rocket launcher, and its battle scene fires a bullet, though the unit's weapon is the same as every Assault Infantry's in the rules. The Soviet Bomber is the Il-2 Sturmovik, a single-engined ground-attack plane. The Soviet Tank Destroyer is the SU-152, a heavy assault gun on the KV chassis. The ZiS-42 Halftrack is an unarmed truck, as the unit is in the rules.
- The UK Halftrack is the Universal Carrier, a small tracked carrier with a Bren, though the unit is unarmed in the rules. The UK Flak Gun is the Bofors 40mm, a light AA gun, and its Rocket Artillery, the Land Mattress, is a towed launcher with no engine. Its Recon, the Daimler armoured car, carries a 2-pounder, but its battle scene fires the coaxial machine gun, as Recon fights in the rules.

**Not done yet:** US air and naval units are first drafts in `tools/art/us-units.mjs`, not exported. German air and naval units aren't drawn.

## 13. Art packs

All art, colors and display names come from an **art pack**, so the game's look can be swapped without touching code or rebuilding. Art never affects the rules.

**To make a pack:** create `public/assets/packs/{your-pack}/pack.json`, using lowercase letters, numbers and hyphens for the folder name, and open the game with `?pack=your-pack`. `public/assets/packs/night-ops/` is a small working example.

Only `name` is required. Anything else you leave out keeps the built-in look, so a pack can change one color or everything. A file that won't load, or a pack with a mistake in it, logs a warning in the browser console and the game carries on.

| Field | What it does |
|---|---|
| `name` | The pack's name |
| `players` | One entry per player slot: `team`, `fill` and `outline`. `team` picks that player's unit sheets. Used when a player's nation has no color in `nationColors`, or two players would share one (section 12) |
| `nationColors` | Each nation's own color, the same `team`, `fill` and `outline` as a player entry, keyed by nation (`us`, `germany`, `japan`, `ussr`, ...). Optional: left out, the built-in ones are used (US `olive`, Germany `grey`, Japan `khaki`, Soviet Union `green4bo`); `{}` turns them off so every player keeps their slot's color |
| `colors` | Any of the color names in `src/game/artPack.ts`, as `"#rrggbb"`: HTML panels and screens, the phone game pad, ranges, path arrow, menus, effects |
| `unitSheets` | Sprite sheets: `nation`, `team`, `path`, `frames` and `rows`, and optionally `frameSize` (16 or 32, default 16), `paratroopers` (section 17) and `facings` (section 22) |
| `terrain` | One sheet: `path`, `tiles`, and optionally `frames`, `connected`, `bridges`, `shore` and `beach` (section 14). Tiles are numbered left to right, top to bottom |
| `unitNames` | Display names by unit id, such as `"mediumTank": "Sherman"` |
| `properties` | Buildings for properties: `path`, `columns` and `rows` (section 15) |
| `terrainNames` | Display names by terrain id |
| `commanderPortraits` | The folder of commander portraits, ending in `/`: `<id>.png` (48 × 64) and `<id>-bust.png` (48 × 48, the head, shoulders and chest) for each commander (06-commanders §4). Without it commanders show by name alone |
| `commanderNames` | Display names by commander id |
| `sounds` | Sound files by sound id, one file or a list to pick from (16-sound §7) |

**Unit sheets** use 16×16 or 32×32 frames (`frameSize`); either way a unit fills one map square, with one row per unit and frames running across: the side view's frames, then the front and back views' if `facings` lists them (section 22). Draw units facing right: maps mirror them when a side faces left (section 12). `rows` lists the unit on each row from the top, using `null` for an empty row. A sheet covers one nation and one team. A unit with no art for its nation and team keeps its placeholder, so German units never borrow American sprites.

**Paths** are relative to the pack's folder. Web addresses and absolute paths are refused.

**The default pack** (`public/assets/packs/default/`) is the game's normal look. It points at the sheets `npm run art` writes to `public/assets/units/`. If the art tool's row order changes, `rows` in the pack has to change with it.

**Not in packs yet:** the 3×5 map font, the HP and veterancy badges, the placeholder corner flags, HUD national flags, and menu words like FIRE. They can follow as that art gets made.

## 14. Terrain tiles

The terrain tiles are pixel grids in `tools/art/terrain.mjs`. `npm run art` renders them to `public/assets/terrain/terrain.png`, and the default pack points at that sheet. Properties are on their own sheet (section 15). Bunker, Rubble and Obstacle are terrain tiles 13–15.

**Answers to section 9:**
- **Tall tiles (Q9):** yes, since 2026-11-06. Trees, hills, hedges, fortifications and buildings rise into the tile behind (section 16).
- **Connected tiles (Q10):** roads and rivers have 16 pieces each. Coastlines are 8 foam pieces layered over sea, which gives the same result as the full 47 without drawing 47 tiles. Land next to the sea doesn't change.

**How the game picks tiles:**

| Terrain | What's drawn |
|---|---|
| Plains, Forest, Hills, Bocage | One of several variants, picked by map position. A cell always gets the same one. Since 2026-12-05, forests and hills come from the map's landscape sheet when it has one (section 23) |
| Beach | Since 2026-11-14, at the developer's request: **half sea, half sand**. Each side that faces open sea (Sea or Reef) is drawn as water, with surf along the waterline, so the beach runs down into the sea beside it. Pieces by the mask of those sides: one side gives half sand, two sides that meet a sand corner with a rounded tip, two opposite sides a sand spit, three a point, four a sandbar. The waterline always crosses a tile edge exactly halfway, so neighboring beaches meet. Where sea touches only a corner and a beach is beside it, an inner-corner piece rounds a quarter of sea into the sand, carrying the waterline on. A beach with no sea beside it is all sand, in its variants. Rivers, ports and land beside a beach stay sand. Since 2026-11-16, at the developer's request: **the sand flares out to the corner of full land beside it**. Where one side of a beach is sea and the side next to it is full land (anything but another beach or open sea, so plains, forest, a river or a port all count), a flare piece drawn over the beach sweeps the sand out to that land tile's corner, so the waterline carries on from the land's own edge instead of running into the middle of its side and leaving a quarter of sand beside a full tile. No flare toward another beach, the sea or the map's edge, where the waterline carries on halfway |
| Road | The piece matching which sides join a road or bridge. Roads are 10 pixels wide, most of the tile |
| River | The piece matching which sides join a river, bridge, sea or reef, so rivers flow into the sea |
| Bridge | The river piece beneath it, with a deck on top. Water above or below means the deck runs left to right, otherwise top to bottom |
| Sea, Reef | The water tile, then foam along each side that touches land. A foam corner shows where land touches only diagonally. Rivers, bridges, reefs and the map's edge count as water. Since 2026-11-14 there's **no foam against a Port** (its harbor runs straight into the sea; a line of foam read as a wall), nor against a Beach when the sheet has half-sea beach pieces (its side facing the sea is water already) |

A road or river that dead-ends at the map's edge runs straight on past it. One that turns or branches at the edge keeps its shape.

**Animation:** sea, reef, rivers and shore foam have 2 frames, swapped every 0.6 seconds. Everything else repeats the same tile in both frames.

**Bocage** is a small field with hedgerows on all four sides, so a patch of bocage reads as hedge country. Forest is round trees, so the two can't be confused.

**Sheet layout:** 8 tiles across, each 16 wide by 32 tall (section 16). The sheet holds one panel per animation frame, stacked top to bottom, each with the same layout:

| Tiles | What |
|---|---|
| 0–2 | Plains |
| 3–4 | Forest |
| 5–6 | Hills |
| 7–8 | Bocage |
| 9 | Sea |
| 10 | Reef |
| 11–12 | Beach |
| 13 | Bunker |
| 14 | Rubble |
| 15 | Obstacle (dragon's teeth) |
| 16–31 | Road, by neighbor mask: N=1, E=2, S=4, W=8, added together |
| 32–47 | River, by the same mask |
| 48–49 | Bridge deck: left to right, top to bottom |
| 50–57 | Shore foam: edges N, E, S, W, then corners NE, SE, SW, NW |
| 58–73 | Beach, half sea on the sides facing open sea, by the same mask (58 is all sand). 32-pixel sheet only |
| 74–77 | Beach inner corners, drawn over a beach piece: NE, SE, SW, NW. 32-pixel sheet only |
| 87–118 | Beach flares, drawn over a beach piece. 8 for each corner NE, SE, SW, NW: add 4 when the sea is on the corner's east or west side (and the land north or south) rather than the other way round, 1 when the side opposite the corner's north/south side is sea too, and 2 when the side opposite its east/west side is. 32-pixel sheet only |

**Pack fields** for a terrain sheet. Only `path` and `tiles` are required, so a pack with one tile per terrain still works:

| Field | What it does |
|---|---|
| `tiles` | Terrain to a tile number, or a list of numbers for variants |
| `frames` | How many animation panels the sheet holds. Default 1 |
| `tileHeight` | 16, or 32 for tiles that rise into the tile behind. Default 16 |
| `connected` | `road` and `river`: the first of their 16 pieces |
| `bridges` | `horizontal` and `vertical` deck tiles, drawn over the river piece |
| `majorBridges` | Optional. `horizontal` and `vertical` Major Bridge decks (02-terrain §4a), drawn over the river piece; the default pack's is a steel girder bridge with a paved deck. Without it, the `bridges` deck is used |
| `blownBridges` | Optional. `horizontal` and `vertical` Blown Bridge wrecks, drawn over the river piece: girder stubs at both banks and fallen spans in the water. Without it, a Blown Bridge is drawn as river |
| `shore` | The first of the 8 foam pieces |
| `beach` | The first of the 20 beach pieces: 16 by sea mask, then 4 inner corners. Without it, beaches are all sand from `tiles` and sea foams against them |
| `beachFlares` | Optional. The first of the 32 beach flare pieces. Without it, a beach's waterline meets full land halfway along its side |

**Railway (added 2026-11-19, 02-terrain §4c):** 16 joined pieces like roads (`connected.railway` in the pack): gravel ballast, dark sleepers across it and two steel rails along it. Where a Railway square has river on two opposite sides, it's drawn as the river piece with a girder span carrying the track over it (`railBridges`), and the river joins into it from both banks. Packs without them draw the placeholder.

## 15. Buildings

Properties are pixel grids in `tools/art/buildings.mjs`, rendered by `npm run art` to `public/assets/terrain/buildings.png`. The style is a Normandy village: cream stone walls with a roof, banner or trim in the owner's color.

| Property | Look |
|---|---|
| City | Two stone houses with a chimney |
| Factory | Brick shed with a sawtooth roof and a tall chimney |
| Airfield | Round-roofed hangar and windsock beside a runway |
| Port | Warehouse and crane on a paved quay beside a harbor basin, with pier posts in the water. Since 2026-11-14, at the developer's request, the basin **opens toward the sea**: the side facing open sea (Sea or Reef), or with sea on several sides the one with the most sea around it (ties go south, east, west, north); south if there's none. So the harbor runs straight into the sea beside it instead of a quay or a line of foam seeming to wall it off |
| HQ | A chateau with two towers and a tall banner, so it stands out from a City |

**Owner colors:** the sheet has one row per property and one column per owner: neutral, army green (`olive`), red, blue, green, gold, then the nations' own colors German grey (`grey`), Japanese khaki (`khaki`) and Soviet 4BO green (`green4bo`) (section 12). Neutral is weathered slate grey; German grey is a darker charcoal so it stands apart. A captured property switches column at once.

**Corner flags:** a property drawn from the sheet shows no corner flag, since its colors show the owner. A property with no art for its owner's team keeps the placeholder and its flag.

**Garrisoned bunkers:** a bunker with Infantry, Assault Infantry or a Mortar Team inside is drawn garrisoned, as in Red Alert 2: the firing slit boarded up in the holder's color and their flag on the roof. The soldier itself is hidden inside, though its HP and veterancy badges still show, and it reappears when it walks out. Vehicles on a bunker are drawn as usual. The art is a "bunker" row in the 32-pixel buildings sheet (`garrisonedBunker` in `tools/art/buildings32.mjs`), drawn on a clear background over the bunker tile. A pack without that row keeps plain bunkers and shows the soldier on top. Drawing only: no rule reads it.

**Draw order:** buildings are painted with the terrain, row by row, below the move and attack range tints, so ranges still show on them.

**Pack field** `properties`:

| Field | What it does |
|---|---|
| `path` | The buildings sheet |
| `columns` | The owner each column is for: `neutral`, or a player's `team` |
| `rows` | The property on each row, top to bottom. A row named like `port:E` is that property opening east; the plain `port` row opens south and is used when the sheet has no row for the way a port opens. The default pack has `port`, `port:N`, `port:E` and `port:W` |
| `tileHeight` | 16, or 32 for buildings that rise into the tile behind. Default 16 |

**Fortifications** are terrain tiles, not buildings, because no one owns them: a concrete pillbox for the Bunker, broken slabs and rebar for Rubble, and rows of dragon's teeth for the Obstacle. A unit standing on a bunker covers most of it, as before.

**Not done yet:** damaged bunker versions (damage shows as an HP number), and the phase 2 beach obstacle.

## 16. Depth and shadows

Terrain and buildings are drawn so the map looks solid rather than flat, using the same general techniques as GBA-era tactics games. The art itself is original.

- **Tall tiles:** every terrain and building tile is 16 wide by 32 tall. The bottom 16 rows are the map cell. The top 16 are room for anything that rises above it, and that part overlaps the tile behind.
- **Draw order:** the map is painted one row at a time from the top, so a tree, hill or building in front covers the bottom of the row behind it. Units, ranges, the cursor and menus still draw on top of everything.
- **View:** buildings are seen from the front and a little above: a front wall, a side wall receding to the right, and a roof.
- **Light** comes from the top left. Lit faces are lighter and faces turned away are darker.
- **Shadows** fall to the lower right, inside the object's own cell. A shadow darkens whatever ground it lands on, so the sheets stay fully opaque on the ground.
- **What rises:** Forest, Hills, Bocage hedges, Bunker, Rubble, Obstacle and every building. Plains, roads, rivers, bridges, beach, sea and reef stay flat.
- **Units** stay inside their 16×16 cell. Each one casts a shadow: a dark copy of its sprite, 2 pixels right and 1 down. The game draws it, not the sheet, so it falls to the right even when a unit is mirrored. The shadow color is `unitShadow` in the pack's colors.
- **Unit shading:** US land sprites are lit on the top edge of their team-colored body and shaded on the right edge. German sprites don't have this yet.
- **The map's top row:** anything rising from the top row is cut off at the map's edge.

The helpers for this are in `tools/art/depth.mjs`.

## 17. Art at 32 pixels

Every unit is drawn at 32×32 in a top-down 3/4 view, with five shades per team color, and terrain and buildings are drawn at 32 pixels per square too. **The game uses them since 2026-11-07,** without changing the map: a square is still 16 map pixels and the same size on screen. The game draws at screen resolution and scales the 32-pixel art down to fit a square, so its detail shows instead of being lost. Terrain and buildings are painted at double resolution, then scaled the same way. At an odd zoom (3×, 5×) each art pixel covers 1.5 or 2.5 screen pixels, so pixel edges are slightly uneven; at an even zoom they're exact. The 16-pixel sheets stay in `public/assets/` but no shipped pack uses them.

- **Source:** `tools/art/kit32.mjs` (shared shapes, helmets, rifles and running gear), `us-units32.mjs`, `de-units32.mjs`, `jp-units32.mjs`, `su-units32.mjs` and `uk-units32.mjs`. Sprites are built from shapes, then outlined and lit from the top left automatically.
- **Wheels** on the jeep, sidecar and halftracks sit in wheel wells: the body wraps round their top half.
- **View:** you look down on the vehicle: the whole hull top, the turret from above, the near side as a band, and the near track along the bottom. The far track isn't drawn, so it doesn't read as straight top-down.
- **Sheets:** `public/assets/units/{nation}-land-32-{team}.png`, one row per unit in section 4 order. Since 2026-11-14 each row is 192 pixels wide: 2 side frames, then 2 front and 2 back frames (section 22); before that, 64 pixels and side frames only. The US sheet adds four rows after the Flak Gun: the paratrooper with a spade, heart, diamond and club. The UK sheet adds two: the 1st Airborne in the airborne helmet and in the red beret.
- **Previews:** `docs/art/us-land-units-32.png`, `docs/art/de-land-units-32.png`, `docs/art/jp-land-units-32.png`, `docs/art/su-land-units-32.png`, `docs/art/uk-land-units-32.png` and `docs/art/it-land-units-32.png`.
- **Japan (IJA):** a rifleman with the Type 99 Arisaka at port arms and its long bayonet fixed, the Type 90 helmet with cloth neck flaps hanging behind, puttees; the Type 4 70mm rocket launcher on its bipod; the Type 97 81mm mortar; the Type 97 motorcycle and sidecar; the Type 1 Ho-Ha halftrack; the Type 95 Ha-Go (bellcrank suspension, big side muffler, small offset turret); the Type 97 Shinhoto Chi-Ha (riveted hull, long 47mm, handrail antenna round the turret); the Type 1 Ho-Ni I (open shield, 75mm); the Type 91 10cm howitzer on spoked wheels; the Type 4 20cm rocket launcher; a Type 98 20mm on a Type 94 truck; the Type 88 75mm AA gun. No Heavy Tank.
- **Soviet Union (Red Army, since 2026-11-14):** a rifleman with the Mosin-Nagant 91/30 at port arms and its spike bayonet fixed, the SSh-40 helmet (a tall dome with a short flared rim), tall boots, and the greatcoat rolled into a ring and worn across the chest; the PTRD-41 anti-tank rifle team as Assault Infantry (Soviet anti-tank infantry had rifles, not rocket launchers); the 82-PM-41 mortar; the BA-64 armored car; the ZiS-42 half-track truck; the T-70; the T-34/76 of 1943 (five big Christie road wheels, sloped hull, hexagonal turret, spare fuel tanks); the KV-1 as its Heavy Tank; the SU-152 as its Tank Destroyer; the 122mm M-30 howitzer; the BM-13 Katyusha on a ZiS-6 truck; a quad Maxim on a GAZ-AA truck; the 52-K 85mm AA gun. Vehicles carry the red star.
- **Italy (Regio Esercito, since 2026-11-18):** a fante with the Carcano M91/38 and its folding bayonet laid back under the barrel, the M33 helmet (a smooth deep dome with a short brim flaring out all round), puttees, leather cartridge pouches and a small pack; *guastatori* with the long Solothurn S-18/1000 anti-tank rifle as Assault Infantry; the 81mm Mod. 35 mortar; the AB 41 armoured car; a SPA Dovunque 35 lorry under a canvas tilt as its Halftrack; the L6/40 (a small turret with the long 20mm); the M13/40 (a tall riveted box on leaf-sprung bogies of four little wheels, the short 47/32, twin MGs in the bow); the Semovente 75/18 (a low casemate with a stubby howitzer); the 75/27 field gun on wooden spoked wheels; an autocannone (a Breda 20/65 on a lorry) as Mobile AA; and the 90/53 as its Flak Gun. Italy fielded no heavy tank or rocket artillery here, and has no ships yet. Instead of a national marking, the L6/40, M13/40, Semovente and AB 41 carry the yellow company rectangle with its white platoon bar (section 12, since 2026-12-03). Italy wears blue, its azzurro (section 12 colors, 18-scenarios-north-africa §1).
- **France (since 2026-12-27, `fr-units32.mjs`):** a *poilu* with the long Berthier rifle, the Adrian helmet (a round dome with a comb crest and a narrow sloping brim), a greatcoat buttoned back off the legs and puttees; a Boys anti-tank rifle team, on loan from the British, as Assault Infantry; the Brandt 81mm mortar; the Panhard 178 armoured car; the Lorraine 38L tracked carrier as its Halftrack; the Renault R35, the Somua S35 (armoured skirts over the suspension) and the Char B1 bis (tracks right round the hull, a 75mm in its nose), all with round cast turrets and a cupola; the 75mm mle 1897/33 and the 75mm AA gun. In the air the Dewoitine D.520 and the LeO 451. No Tank Destroyer, Rocket Artillery, Mobile AA or ships: it can't build them on its only map, and would borrow the UK's (`ART_LOANS`).
- **United Kingdom (British Army, since 2026-11-15; Canada uses it too):** a Tommy with the Lee-Enfield No. 4 and its spike bayonet, the Mk II Brodie helmet (a shallow dome on a wide flat brim), short web anklets and the '37 pattern webbing with its two big chest pouches and a small pack high on the back; the PIAT team as Assault Infantry; the 3-inch mortar; the Daimler armoured car; the Universal Carrier; the Stuart; the Sherman Firefly (long 17-pounder with muzzle brake, the radio box on the turret's back); the Churchill as its Heavy Tank (the tracks running up over the hull sides, small road wheels, the escape door); the Achilles (the M10 with the 17-pounder); the 25-pounder on its round firing platform; the Land Mattress; the Crusader AA Mk II (twin 20mm Oerlikons on the Crusader's five big road wheels); the Bofors 40mm. Vehicles carry the RAF roundel.

**Artillery and Flak Guns** (since 2026-12-05) are drawn by `tools/art/guns32.mjs` in every view, with more depth than the kit's flat shapes: barrels, recoil cylinders, trail legs and outriggers are shaded as round tubes (lit along the top, a highlight stripe, a dark underside), plates such as shields have bevelled edges lit at the top left, and parts on the far side are a shade darker. Gun steel is its own grey ramp rather than the team color, and the Bofors' clips are brass. Field guns show the tyre (or wooden spoked wheel), shield with its sight notch, breech block, recoil cylinder and the trail with its spade; flak guns the cruciform platform with jack pads, turntable, trunnion cheeks and a long barrel raised steeply. Coming toward you a field gun's barrel points down the screen at you over the shield; going away you see the breech, the barrel rising beyond, and the closed trail with its towing eye. Each nation keeps its own gun: the US M2 howitzer and 90mm M1, the leFH 18 and the 88 (shield, muzzle brake), the Type 91 (spoked wheels) and Type 88, the M-30 and 52-K (shield, brake), the 25-pounder (box trail, brake, round firing platform) and the Bofors 40mm (four-wheeled carriage, flash hider, brass clips), and the 75/27 (spoked wheels, box trail) and 90/53.

**Infantry** is the unit that matters most, so it's drawn to be unmistakable:

| Side | Helmet | Rifle |
|---|---|---|
| US | The M1: a rounded dome, widest at the rim, with chinstraps | M1 Garand: deep wooden stock, receiver with the clip on top, gas cylinder under the barrel |
| Germany | The Stahlhelm: a taller crown and a skirt flaring over the ears and neck | Kar98k: dark stock, bolt handle, long barrel |
| Japan | The Type 90: a low, round dome with a narrow rim, cloth neck flaps hanging behind | Type 99 Arisaka at port arms with the long Type 30 bayonet fixed |
| Soviet Union | The SSh-40: a tall dome with a short rim flaring out all round | Mosin-Nagant 91/30 at port arms with the spike bayonet fixed; the greatcoat roll across the chest |
| United Kingdom | The Brodie: a shallow dome on a wide flat brim | Lee-Enfield No. 4: a wooden fore-end almost to the muzzle, the spike bayonet; the big '37 pattern pouches on the chest |
| Italy | The M33: a smooth deep dome with a short brim flaring all round | Carcano M91/38: a pale stock, the folding bayonet laid back under the barrel; puttees |
| France | The Adrian: a round dome with a comb crest along the top | Berthier: long and slim, the wood almost to the muzzle, a small curved magazine |

**Paratroopers:** a US Infantry unit dropped by a Transport Aircraft is drawn as a 101st Airborne paratrooper: an M1 carbine instead of the Garand, and a card suit on the helmet, as the 101st's regiments marked theirs. It acts exactly like any other Infantry. The rules engine records that the unit was air-dropped (01-units §5); the art picks the suit from the unit's id, so each paratrooper keeps his suit all game. The suit is always white; only its shape changes. **A UK (or Canadian) Infantry unit dropped by a Transport Aircraft** (since 2026-11-15) is drawn as the 1st Airborne: a Denison smock brushed with camouflage and a Sten, under the rimless airborne helmet or the maroon red beret, picked by unit id like the US suits.

In a pack, a sheet's `paratroopers` lists the rows for an air-dropped Infantry (13–16 on the US sheets, 13–14 on the UK ones); the game picks one by unit id.

- **Aircraft** (`tools/art/air-naval32.mjs`): seen from above and a little behind, the far wing short above the fuselage and the near wing larger below it. They bob and their propellers spin. US: P-51, B-26, C-47. Germany: Bf 109, Ju 88, and a Ju 52 with its ribbed skin, each with the Balkenkreuz on the wing (since 2026-11-19). Japan: A6M Zero, G4M and Ki-57, each with the hinomaru on the fuselage and wing, also seen from above and behind. Soviet Union: Yak-9, the Il-2 Sturmovik as its Bomber (the ground-attack plane that hunted German tanks at Kursk) and the Li-2, each with the white-edged red star on the tail and wing. UK (since 2026-11-15): the Spitfire (elliptical wing), the Lancaster (four engines, twin fins), the Dakota, and for the Fleet Air Arm the Fairey Barracuda and the Fairey Swordfish (a biplane), each with the roundel on the fuselage and wing. Italy (since 2026-11-18): the Macchi C.202 Folgore, the SM.79 Sparviero (three engines and the dorsal hump) and the SM.82 transport, with only the white band round the rear fuselage and the plain white cross on the rudder: never the fasces roundels or the Savoy crest. Carrier aircraft (since 2026-11-09), single radial engine and a long canopy, with the bomb or torpedo under the fuselage: US SBD Dauntless and TBF Avenger, Japan D3A Val (fixed landing gear) and B5N Kate. Germany's one Dive Bomber (since 2026-12-02, for the Battle of Britain) is the land-based Ju 87 Stuka: the inverted gull wing bent down at the root, fixed legs in spats, a long canopy, a bomb on the crutch, mottle and the Balkenkreuz. Germany has no Torpedo Bomber.
- **Ships:** the deck from above, the hull side as a band, and foam at the bow and a wake that shift between frames. Since 2026-12-05 every ship, in all three views, is drawn by `tools/art/ships32.mjs` with the shading kit (`shade32.mjs`, shared with the guns): main turrets are gunhouses with an angled face, a lit roof, a rangefinder hood, a dark side wall and separate barrels (twin or triple), raised on a barbette where they fire over the turret ahead; deckhouses and bridges show their roof and the wall toward you, with windows; funnels are shaded round with a dark opening and raked aft; masts, tripods and radar are fine one-pixel lines. Destroyers are long, low and sharp with a raised forecastle; torpedo boats are slim planing hulls with their torpedoes along both sides. Light AA and secondary guns are left off: at this size they turn to noise. US: USS Texas, drawn with four of its twin turrets (battle scenes show an Iowa since 2026-11-09, section 18), Fletcher, Gato, LCT, PT boat. Germany fields a Z-class destroyer, a Type VII U-boat, an S-boot and (since 2026-11-19, for the Battle of Britain) a Sea Lion barge (*Prahm*) as its Landing Craft: a converted Rhine barge, long, low and blunt, with an open hold and a wheelhouse aft. Its Battleship row is empty (section 4: rare). Japan (IJN): a Yamato-class battleship, a Kagero-class destroyer, an I-boat, a Daihatsu landing craft and a Gyoraitei torpedo boat. The Soviet Union (since 2026-11-19, for Stalingrad) has one boat, its Landing Craft: a Project 1125 armored boat of the Volga Flotilla, a short river hull with a tank turret forward and an armored wheelhouse; battle scenes show it with riflemen on its open deck aft. Carriers (since 2026-11-09): a flat flight deck nearly bow to stern with a dashed white centerline and elevators, aircraft parked aft in the team color with their wings folded, and the island on the near (starboard) side; the US Essex class has a grey deck, hangar openings in the hull side, a stepped island with two bridge levels, its big funnel and a mast with a radar array, and twin 5-inch turrets fore and aft of it, and Japan's Shōkaku a wooden deck, a small island forward and two funnels on the hull side below the deck. Germany has no Carrier row. UK (since 2026-11-15): HMS Warspite (four twin turrets, one funnel), a Tribal-class destroyer, a T-class submarine, an LCT, a Vosper MTB and HMS Illustrious (a grey armored deck, a small island). Supply Ships (since 2026-11-16) are fleet oilers, drawn like a merchant ship so they don't read as warships: a long low hull, the bridge house amidships, the engine house and funnel aft, and kingposts for the fuelling gear along the tank deck. US: a Cimarron class. UK: a Dale-class RFA oiler. Japan: the Kazahaya, its bridge further forward under a tall mast, two funnel caps. Germany (since 2026-12-20, for Normandy): a Dithmarschen-class Trossschiff, the bridge forward of amidships, one broad capped funnel abaft it, a gun on the forecastle and the poop, and the Z-class's splinter camouflage on the side; its Carrier row is left empty. The **Radar Station** (since 2026-11-19, 20-scenarios-battle-of-britain; UK only) has its own sheet, `uk-radar-32-{team}.png`, one row drawn by `tools/art/radar32.mjs`: two Chain Home lattice masts with their cantilever platforms and a low transmitter hut in the team color; every view is the same picture, since it never moves, and the mast-top lights blink between the frames. In battle scenes it's three tall lattice masts (the front one with its earth-banked hut) that topple one by one as its HP falls, like the dragon's teeth.
- **Air and naval sheets:** `public/assets/units/{nation}-air-32-{team}.png` (rows FT, BM, TA, DB, TR) and `{nation}-naval-32-{team}.png` (rows BB, DD, SS, LC, TB, CV, SP), laid out like the land sheets with side, front and back views (section 22). Previews: `docs/art/us-air-naval-32.png`, `docs/art/de-air-naval-32.png`, `docs/art/jp-air-naval-32.png`, `docs/art/uk-air-naval-32.png` and `docs/art/su-air-naval-32.png` (the Soviet naval sheet has only the Landing Craft row, since 2026-11-19).
- **Terrain and buildings** (`tools/art/terrain32.mjs`, `buildings32.mjs`, `depth32.mjs`): tiles are 32 wide by 64 tall, the bottom 32 rows being the map cell and the top 32 room to rise. They use the same sheet layouts as sections 14–15, so tile numbers don't change. Grass has tufts and flowers, roads have wheel ruts, rivers have sandy banks, and buildings have stone courses and tiled roofs. Sheets: `public/assets/terrain/terrain-32.png` and `buildings-32.png`.
- **Pack fields:** terrain and building sheets take `tileWidth` (16 or 32). `tileHeight` is the width, or twice it for art that rises into the tile behind.


**The Supply Truck (added 2026-11-27, 01-units §2):** every nation that has a Halftrack, in the same team colors, on its own one-row sheet `{nation}-truck-32-{team}.png` from `tools/art/supplytruck32.mjs`, so the land sheets didn't have to be redrawn. Each army's lorry seen from the side, facing right: three axles, an open bed of wooden ammunition boxes and jerrycans, a cab (closed for the US GMC, Opel Blitz, Bedford and Isuzu; open with a canvas hood for the ZiS-5 and the SPA) and a bonnet with its grille. The nation's marking on the cab door where its trucks carried one (US star, Balkenkreuz, Soviet red star, RAF roundel; none for Japan or Italy). The down and up views are the shared truck front and rear from `facings32.mjs` with the same load (`load: "supplies"`). Preview: `docs/art/supply-trucks-32.png`. In battle scenes it's a three-axle lorry built like the Katyusha's truck (`supplyTruck` in `angled/vehicleModels.ts`), with the boxes and jerrycans on its bed and the marking on the door; five at full strength, like other vehicles.

**The Railway Gun (added 2026-11-19, 01-units §2b):** Germany only, `de-railgun-32-*.png` from `tools/art/railgun32.mjs`. Seen from the side, a girder carriage on two bogie groups with the Balkenkreuz, the cradle amidships and the barrel cocked up to the right; the down and up views show it end-on, muzzle toward or away from the viewer. The second idle frame puts a wisp of smoke at the muzzle. In battle scenes it's one figure the length of its half: double track, four bogie groups, the girder carriage, the ammunition hoist with a shell coming up while it loads, and the barrel sliding back in its cradle when it fires; two crew stand by, one covering his ears.

## 18. Battle scenes

**Since 2026-11-07,** every attack plays as a split-screen battle scene before the map updates, in the style of the original game's battle animations. The art is original. The scene only shows what the engine already decided (00-master-design §13): the combat event carries the damage, the counter and who was destroyed, and the scene plays it back.

**Layout.** The screen splits down the middle, with the horizon a little above the middle of each half so formations have room to stand in depth. A unit on Hills stands on a mountainside (since 2026-11-16, at the developer's request; a rounded grassy crest before, which read as a mound): the near ground climbs to a bare rock crag with ledges, cracks and scree, its peak toward the half's outer side, and ranges of jagged peaks fade into the haze behind. The side whose army faces right on the map stands on the left half, so the two face each other; if both face the same way, the attacker is on the left. Each half shows the unit's name at the top, its HP and 10 HP pips at the bottom, and a background for the terrain the unit stands on: fields and a treeline for Plains, trees for Forest, a hilltop (see Layout), a hedgerow bank for Bocage, houses for a City, a sawtooth factory, a hangar for an Airfield, a harbor for a Port (see "Ports" below), sand with the sea behind and beach obstacles for a Beach, open water for Sea and Reef. The Factory is a brick hall with a sawtooth roof of skylights, arched windows and a loading door, a banded chimney trailing smoke, a water tower, a gantry crane, crates and a railway siding. Aircraft fight against open sky. A submerged submarine fights underwater.

**Order.** The halves slide in, the attacker fires, its shots fly across and land, HP ticks down as each one lands, and figures fall. Then the defender counterattacks the same way if the engine says it did. The scene fades out and the map shows the result. A unit destroyed in the scene also blows up on the map, so it's clear which one is gone. Z, X, Enter, Space, Escape or a click skips the scene.

**Figures show HP.** A unit shows several figures, fewer as it loses HP: the most it shows, scaled by HP out of 10 and rounded up, so a unit with 1 HP still shows one.

| Unit | Figures at 10 HP |
|---|---|
| Infantry | 8 soldiers: the front three kneel, the squad's automatic weapon lies prone at the front, the rest stand |
| Every vehicle and gun: Recon, Halftrack, Light, Medium and Heavy Tank, Tank Destroyer, Artillery, Rocket Artillery, Mobile AA, Flak Gun | 5, in two staggered columns |
| Assault Infantry, Fighter | 4 (Assault Infantry: launcher teams of gunner and loader) |
| Mortar Team, Bomber, Transport Aircraft | 3 (Mortar Team: crews of loader and assistant) |
| Obstacle (attacked) | 9 dragon's teeth in three staggered rows |
| Minefield (attacked) | 6 stretches of wire and mines, in two rows |
| Every naval unit: Battleship, Destroyer, Submarine, Landing Craft, Torpedo Boat; Bunker | 1 (since 2026-11-09 each naval unit is one larger, more detailed ship; before, Destroyers, Submarines and Landing Craft showed 2 and Torpedo Boats 4) |

Figures fall from the back of the formation first, as the shots that take them land. Soldiers topple over and fade (a prone gunner slumps where he lies). Each man falls about his own feet; the gear around him stays where it is, so a Mortar Team's tube and its ammunition crate stay upright with the crew lying beside them, and a dug-in squad's sandbags stay put on a bunker (since 2026-11-08; before, the whole team rotated with its mortar); vehicles and guns blow up, go dark and keep burning; aircraft fall out of the sky trailing smoke; ships burn and settle.

**Infantry squads** carry what real squads did: mostly riflemen (Garand or Kar98k; the M1 carbine for paratroopers), the squad's automatic weapon (a BAR or an MG 42) fired prone off its bipod, and submachine guns. A German squad has one MP 40, the squad leader's. A US squad has two Thompsons, drawn as the drum-fed M1928 with its vertical foregrip; paratroopers carry a third. Riflemen fire single shots; the submachine guns and the automatic weapon fire bursts.

**Paratroopers.** US Infantry dropped by a Transport Aircraft (01-units §5) fights as 101st Airborne paratroopers: the tan M1942 jump suit toned with the team color, brown jump boots with a knife strapped to one, bulging cargo pockets, a musette bag instead of a pack, a scrim-netted helmet with the regiment's card suit on it, M1 carbines and the extra Thompson. The suit is the same one the map shows for that unit, picked by unit id: spade, heart, diamond or club.

**Fortifications as targets (since 2026-11-18).** An attack on a fortification shows the fortification that was hit, picked from the terrain of the attacked square, with the terrain's own name over its half and its own backdrop:
- **Bunker:** the concrete bunker, as before.
- **Minefield** (02-terrain §4b): a strip of churned ground with barbed wire on wooden pickets, a yellow triangular warning sign on each stretch, and mines buried in low humps in front. As its HP drops, stretches go up one by one: the mines go off in a blast and a dust cloud, leaving a crater, a snapped wire, one picket knocked flat and its sign lying in the dirt or blown away.
- **Obstacle** (02-terrain §4): rows of concrete dragon's teeth, cracking as HP drops; each fallen tooth is blown off its footing and lies broken beside the stump, rebar showing.
Before this, minefields and obstacles were drawn as a bunker. They are colored from the art pack, so a minefield on a desert map stands in sand (section 21). Fortifications never fire back. `?battle=demo&a=assaultInfantry&d=minefield&dt=minefield` previews one (`&d=obstacle&dt=obstacle` for the teeth).

**Dug in.** Infantry, Assault Infantry and Mortar Teams on a Bunker fight from behind sandbags, with a concrete casemate, camouflage netting and barbed wire behind them.

**Detail.** Battle figures are much larger than map sprites: a standing soldier is about 44 pixels tall, a tank 50 to 90 pixels long. Each unit's animation shows what makes it different:

| Unit | When it fires |
|---|---|
| Infantry | The squad aims and fires in a ragged volley. US riflemen eject Garand brass; German riflemen work the Kar98k's bolt between shots; the SMG and the BAR or MG 42 fire bursts |
| Assault Infantry | The loader slides a rocket into the tube, taps the gunner's helmet and ducks; the rocket leaves with a backblast. Bazooka for the US, Panzerschreck with its blast shield for Germany. With the secondary weapon the gunner slings the launcher and fires his SMG |
| Mortar Team | The loader lifts a round over the muzzle and lets it drop; both crew duck with their hands over their ears; the round arcs high and falls on the other half |
| Recon | The gunner behind the jeep's .30 cal (or the sidecar gunner on the German motorcycle) fires bursts |
| Tanks, Tank Destroyer | The gun recoils, the hull rocks, dust kicks up in front. With the secondary weapon, the hull machine gun fires instead |
| Artillery | The loader carries a shell up and rams it home, steps back covering his ears, and the gunner pulls the lanyard; the barrel recoils and the gun hops |
| Rocket Artillery | Six rockets ripple out with smoke trails and leave a cloud behind the launcher: a Calliope rack on a Sherman, or a Nebelwerfer fired from a sandbagged foxhole. A forward observer kneels out in front of the lead launcher, watching the target through binoculars, with a field telephone |
| Mobile AA, Flak Gun | Barrels fire in turn, aimed high at aircraft and flat at ground targets; the Flak Gun's loader brings the next round and the spent casing flies out |
| Fighter | Wing guns (and the Bf 109's nose guns) fire tracers |
| Bomber | The bomb bay opens and bombs fall out of the bottom of the half, then onto the target |
| Battleship | Turrets fire salvo by salvo, with huge flashes; the ship rolls |
| Destroyer | Deck guns fire; against a submarine, surfaced or submerged, it drops depth charges: they roll off the rack at the stern into the wake (since 2026-11-16; they were thrown in an arc before), then are seen sinking onto the submarine in its half |
| Submarine, Torpedo Boat | Torpedoes run just under the surface with a trail of bubbles |

Halftracks, Transport Aircraft and Landing Craft are unarmed in the rules (01-units), so they only ever take fire.

**What flies.** Every shot leaves the muzzle in the direction the barrel points, and the flash points the same way. Direct fire flies straight across the line between the halves. Indirect fire (mortars, artillery, rockets) is fired high: the round leaves fast along the raised barrel and climbs out of the top of the screen, there's a pause of about a second while it's overhead, and then it drops steeply onto the target from high above. On the way up it shows only over the firing half, and coming down only over the target's half. Ships fight at long range, so their fire takes a while to arrive (since 2026-11-09, at the developer's request). Naval shells (Battleship and Destroyer guns) leave along the barrel about 20° up, climb a short way and fade into the distance, then reappear well over a second later coming down at the same angle onto the target. A battleship's main guns are raised so every barrel looks 20° up on screen, all three turrets alike, so all three salvos fly the same way. Torpedoes run the whole way across, more slowly. Depth charges arc from the destroyer's stern and splash into the water in a pattern around the submarine, then sink for about a second before they go off. Ground fire at aircraft (Mobile AA, Flak Gun, or any other) climbs out of the top of its own half along the barrel and comes up into the other half from below, bursting under the aircraft. Bombs drop out of the bottom of their half and in at the top of the other.

**Landings.** A Landing Craft on a Beach is drawn run aground: sea toward the half's outer edge, sand toward the middle, the stern in the water and the bow ramp down on the sand.

**Nations.** Figures follow the map art (sections 12 and 17), with the details that tell the real equipment apart:

- **Soldiers.** US: the netted M1 helmet, canvas leggings, khaki web belt, a pack with a blanket roll and entrenching tool. Germany: the Stahlhelm, jackboots, Y-straps, the fluted gas-mask canister, a bread bag, and a stick grenade in the belt. Japan: the Type 90 helmet with its neck flaps, puttees, a small pack with the blanket rolled in a horseshoe over it, two leather cartridge boxes and a bayonet scabbard. Paratroopers carry the M1 carbine and a card suit on the helmet. Tank crews wear US tanker helmets, German headphones, or the Japanese padded tanker's helmet.
- **Japanese small arms:** riflemen carry the Arisaka with its long bayonet and work the bolt between shots; the squad leader has a Type 100 submachine gun, and the squad's automatic weapon is the Type 99 light machine gun, its curved magazine standing up out of the top. A Japanese squad, like a German one, has one submachine gun. Assault Infantry fire the Type 4 70mm rocket launcher from its bipod.
- **Japanese machines:** the Type 95 Ha-Go (bellcrank suspension in pairs, side muffler, small turret set to the left with a rear MG), the Type 97 Shinhoto Chi-Ha (riveted hull, long 47mm, the handrail antenna round the turret) and the Type 1 Ho-Ni I (an open three-sided shield round a 75mm) are their own 5° models. Japan's other machines take the German shapes their real counterparts resembled (the sidecar motorcycle, the open armored halftrack, the cross-platform AA gun, the shielded howitzer, the rocket launcher) with Japanese crews and khaki-toned coats. Japan has no Heavy Tank; the Chi-Ha stands in if one is ever drawn.
- **US vehicles** carry a white star: the Sherman (VVSS bogies, cast turret, .50 cal on the roof, spare track on the glacis), the Stuart (tall and narrow, a trailing idler, a 37mm in its recoil sleeve), the Churchill (track up the hull sides, escape doors), the M10 (open turret with counterweights), the Willys jeep (flat hood and fenders, upright windshield, spare wheel, whip antenna), the M3 halftrack (winch roller, armored windshield shutter), the M16 (Maxson quad .50s with ammunition chests), the M2A1 105mm and the 90mm AA gun, and the Calliope.
- **German vehicles** carry camouflage and the Balkenkreuz (since 2026-11-19, section 12): the Panzer IV (skirts, eight small road wheels, cupola, long 75 with a muzzle brake, spare road wheels), the Panzer II, the Tiger (Zimmerit, interleaved wheels, smoke dischargers, the 88), the StuG III (low casemate, rounded mantlet, MG shield), the motorcycle with sidecar and its rider in a long coat, the Sd.Kfz. 251, the Flakvierling behind its shield, the leFH 18, the 88 with its shield, and the Nebelwerfer.
- **Aircraft**: Allied aircraft carry D-Day invasion stripes; the P-51 its exhaust stacks and belly scoop, the Bf 109 its supercharger intake and wing radiators. The Zero has its long glazed canopy and round radial cowling, the G4M its cigar fuselage with glazed nose and tail cone; every Japanese aircraft carries the hinomaru on the fuselage and the near wing. German aircraft (since 2026-11-19) carry the Balkenkreuz on the fuselage and the near wing, over their mottle, and never anything on the fin. Carrier aircraft (since 2026-11-09): the SBD Dauntless (long canopy, perforated dive flaps), D3A Val (elliptical wing, spatted legs) and, since 2026-12-02, Germany's land-based Ju 87 Stuka (the inverted gull wing, big spats, dive brakes under the wing) carry one bomb on a crutch under the belly, which falls like a Bomber's bombs; the TBF Avenger (deep fuselage, ball turret) and B5N Kate carry a torpedo. **Torpedo run** (since 2026-11-10, at the developer's request): each Torpedo Bomber dives nose-down to just over the waves, flies level while the torpedo drops, then climbs back to its place, the three in turn. Over the sea the bottom of an aircraft's sky is a strip of water, so the dive visibly reaches it; the torpedo splashes in under the aircraft and runs just under the surface to the edge of the half, then on across the target's half to the ship. Over land (an aircraft on a shore airfield) it still drops out of the bottom of the half. Ships: see "Ships are 3D models too" below.
- **United Kingdom** (since 2026-11-15; Canada uses it too): soldiers in battledress with the Brodie helmet, short web anklets, the '37 pattern webbing with its big chest pouch, a small pack high on the back and the entrenching tool under it. A British section, like a German squad, is six riflemen with Lee-Enfields (worked bolt between shots, spike bayonet), a section leader with a Sten and a Bren gunner prone (the curved magazine standing up out of the top). Assault Infantry fire the PIAT, its loader laying the round-nosed bomb in the trough; it throws the bomb off a spring spigot, so there's no backblast. Paratroopers wear the Denison smock under the airborne helmet or the red beret and carry an extra Sten. Tank crews wear the Royal Armoured Corps black beret with a headset, over khaki denims. Machines are 3D models with the roundel: the Stuart, the Sherman Firefly (long 17-pounder and muzzle brake, the turret's back box, no bow gun), the Churchill, the Achilles, the Daimler armoured car (its commander up in the turret, the Besa firing), the Universal Carrier (the Bren on the front plate, the section's Brodies over its sides), the Crusader AA Mk II (twin Oerlikons in an open turret), the Bofors 40mm (cone flash hider, the clip of rounds in the breech), the 25-pounder (round firing platform, single box trail, muzzle brake) and the Land Mattress (thirty-two tubes, fired by cable from a foxhole like the Nebelwerfer). Aircraft: Spitfire, Lancaster, Dakota, Barracuda and Swordfish, with roundels and fin flashes. Ships: HMS Warspite (X and Y fire the third salvo together), a Tribal, a T class, the LCT carrying two Fireflies, a Vosper MTB and HMS Illustrious. `?battle=demo&allies=uk` puts the UK on the Allied side of every preview scene.
- **Italy** (since 2026-11-18): soldiers in khaki drill (the *sahariana*, toned with the team color) with the M33 helmet, puttees and two leather cartridge pouches, a small pack with the mess tin on it. A squad, like a German one, is six riflemen with the Carcano (folding bayonet), a leader with a Beretta MAB 38 (rifle stock, the magazine straight down, the two-slot compensator) and a Breda 30 gunner prone (the box magazine out of the near side). Assault Infantry fire the Solothurn S-18/1000, a long anti-tank rifle with a side magazine and a big box brake, its loader handing up 20mm rounds; like the PTRD it fires a bullet and has no backblast. Tank crews wear the padded leather *casco da carrista* with its rolled brim, over the black leather tanker's jacket. Machines are 3D models: the L6/40, the M13/40 (riveted hull and turret, leaf-sprung bogies, the twin bow MGs) and the Semovente 75/18 (low riveted casemate, the howitzer in a ball mantlet), each with the company rectangle on the turret or casemate side (section 12, since 2026-12-03; its yellow is `battleCompany`); the AB 41 is drawn as the Daimler with the company rectangle in place of its roundel. Italy's halftrack, guns and AA take the German shapes, as Japan's do. Aircraft: the C.202, the SM.79 (nose engine, the hump with its gun) and the SM.82, with the white band and rudder cross. `?battle=demo&axis=italy` puts Italy on the Axis side of every preview scene.
- **France** (since 2026-12-27): the Adrian helmet, puttees and brown leather. A French squad has no submachine gun: seven riflemen with the Berthier (needle bayonet, worked bolt) and an FM 24/29 gunner prone, its straight magazine on top. Assault Infantry fire the Boys rifle, a bullet with no backblast like the PTRD's, and carry the MAS 38. Tank crews wear the steel tank helmet with its padded leather brow. The R35, Somua S35, Char B1 bis, Panhard 178 and Lorraine 38L are 3D models of their own; the field gun and flak gun use the US shapes. The B1 bis fires its turret 47mm, not the hull gun. Preview with `&allies=france`.
- Canada uses the UK's look.

**Colors.** Uniforms and hulls are the team color toned toward olive (the US and the Soviet Union), British brown (the UK and Canada, `battleBrown`), field grey (Germany) or khaki (Japan, `battleKhaki`), so soldiers still read as soldiers. The hinomaru's red is `battleSun`, which is also the roundel's red; the roundel's blue is `battleRoundel` and the red beret `battleBeret`. Every other color comes from the art pack: the `battle…` colors in `src/game/artPack.ts` (sky, grass, sea, steel, skin, wood, flash, fire, smoke and so on), which a pack can override like any other color.

**Tanks and tank destroyers are seen turned 5° toward the viewer** (since 2026-11-08; the developer compared 5°, 10°, 15°, 20° and 47° samples and chose 5°). The view stays almost side-on, but the turret roof, hatches, the top of the hull and a sliver of the front show, so a cast Sherman turret reads round and a Tiger's reads as a slab. The camera also looks down about 24°. They're 3D models built from boxes, sloped plates, cylinders and wheels (`src/game/battle/angled/`), lit from the upper left, painted back to front as crisp pixel polygons with inked edges, markings drawn on top, and outlined like every figure. On the right half the picture is mirrored, as for every figure. Models: US M5 Stuart, M4 Sherman, Churchill and M10; German Panzer II, Panzer IV, Tiger I and StuG III; Japanese Type 95 Ha-Go, Type 97 Shinhoto Chi-Ha and Type 1 Ho-Ni I. Samples: `docs/art/angled/`; `?battle=demo&angled=on&deg=10` shows them at any angle.

**Since 2026-11-08 every other land machine is drawn the same way** (at the developer's request): Recon (US Willys jeep with a pedestal .30 cal; German R75 motorcycle with the sidecar on the near side and an MG 34 on its nose), Halftrack (M3 with a .50 on the ring mount; Sd.Kfz. 251 with angled plates and an MG 34 behind its shield, the squad's helmets showing over the side), Mobile AA (M16 with the Maxson quad .50s; a Sd.Kfz. 251 carrying the Flakvierling's four 20mm guns behind their shield, all four in a 2-by-2 block that tilts up at aircraft), Flak Gun (90mm and 88mm on the cross-shaped platform), Artillery (M2A1 105mm and leFH 18, the split trail opened out, shield wings swept back), Rocket Artillery (T34 Calliope: the Sherman model with the 60-tube rack, tube ends on the front and sides; Nebelwerfer 41: six barrels in a ring) and the bunker (sloped concrete walls, roof netting, the gun in an embrasure on the front wall). Guns are raised to their firing angle in 3D, so each round leaves along its barrel. Crews stay sprites: a model is split into parts drawn behind and in front of its crew, so a jeep's tub hides its gunner's legs and a sidecar hides its gunner's. Foot soldiers stay side-on. `?battle=demo&angled=on&sample=machines` shows every machine at rest.

**Ports** (since 2026-11-10, at the developer's request: the old quay block and crane didn't read as a port). A unit on a Port stands on the paved quay with a dock railway across it; behind it are the harbor water, a stone breakwater with a red-and-white lighthouse whose lamp flashes, a black-hulled freighter moored alongside (red boot-topping, white bridge, banded funnel, masts and derricks), a dockside gantry crane with a crate in a cargo net swinging on its hook, bollards along the quay's edge, and gulls. A ship in a Port sees the same harbor across the basin: the quay wall with a warehouse, the crane and the freighter, and the breakwater and lighthouse further out.

**Ships are 3D models too** (since 2026-11-09, at the developer's request), turned 5° and lit like the land machines, one ship per unit. The US Battleship is an Iowa-class battleship (it was the USS Texas): a long narrow hull with a clipper bow and sheer forward, three triple 16-inch turrets (two forward, the second superfiring, the aft one swung out toward the enemy), the tower bridge round the conning tower with a main-battery director on top, two tall stacks with a mast between them, five twin 5-inch mounts a side, 40mm quads, and two catapults with a floatplane and a crane on the fantail, in two-tone Measure 22 (dark hull below the lowest deck line, lighter above). The other ships: US Fletcher (five single 5-inch gunhouses, Mk 37 director, two raked stacks with black caps, quintuple torpedo mounts, depth-charge racks), Gato (round pressure hull mostly under water, deck casing with limber holes, periscope shears, 20mm platforms, deck gun), an LCT carrying two Shermans and their crews behind its side walls, and an Elco PT boat (twin .50 tubs, four torpedo tubes, radar dome). Germany: a 1936A Zerstörer (high Atlantic bow, twin 15cm turret forward, tripod mast, capped funnels, splinter camouflage, mine rails), a Type VII (saddle tanks, the "winter garden" flak platform, 88mm deck gun, net cutter), an S-boot (torpedo tubes opening at the bow, rounded armored bridge, mottled), and a landing craft on the LCT hull carrying Panzer IVs. Japan: the Yamato (deep flared bow, the deck stepping down to the quarterdeck, three triple 46cm turrets, a 15.5cm turret superfiring over the second, the tall stepped tower with its 15m rangefinder, one big raked funnel, the tripod mainmast, twin 12.7cm mounts, the aircraft deck), a Kagero (raised forecastle, enclosed twin turrets, tall layered bridge, raked funnels, shielded torpedo mounts), a B1-type I-boat (aircraft hangar forward of the tower, catapult to the bow), a Daihatsu carrying a Ha-Go, and a small torpedo boat with torpedoes on side racks. Carriers (since 2026-11-09): the US an Essex class (the UK too until 2026-11-15; since then HMS Illustrious) (open hangar bays under a wooden flight deck that overhangs fore and aft, a tall island on the starboard side with its bridge, broad funnel and lattice mast, twin 5-inch mounts, 40mm quads in sponsons, six aircraft parked aft with folded wings), Japan the Shōkaku (closed two-level hangar, a small island well forward, two funnels curving down and out below the deck edge, twin 12.7cm mounts and 25mm triples in sponsons); a Carrier is unarmed, so it never fires. Supply Ships (since 2026-11-16) are fleet oilers: a long, low tanker hull with a raised forecastle and poop, the bridge house amidships, the engine house and funnel aft, a catwalk over the tank deck with the cargo pipes and hatches under it, and kingposts with fuelling booms swung out over the near side, a hose hanging from each to the water. The US a Cimarron class (a 5-inch gun at bow and stern, 40mm on the bridge wings), the UK a Dale-class RFA oiler (a gun aft, a black-topped funnel), Japan the Kazahaya (the bridge further forward, a tripod mast, a tall funnel), Germany (since 2026-12-20) a Dithmarschen-class Trossschiff (the bridge further forward, a broad black-capped funnel at the front of the poop, a 15 cm gun at bow and stern). They never fire. Ships carry no insignia. Superstructures, turrets and mounts are a lighter shade of the team color than the hull, so they stand out. Main guns are raised about 20° and recoil salvo by salvo; a destroyer's forward guns fire in turn; a torpedo slides out of its tube before it drops.

**Ships are always under way.** Along the near side of every ship afloat, the sea rises over the foot of the hull in waves that run from bow to stern, flecked with foam streaming aft; a bow wave piles up against the stem and throws spray, and a churned wake trails the stern. The ship bobs on the swell while the waves keep the water level, so the waterline moves. A ship going down still sits in the water but the waves stop running past it. A Landing Craft run aground has only the water lapping round its stern. Faster ships run faster water: the PT boat's waves race past and its bow wave is biggest. `?battle=demo&a=destroyer&d=submarine&sub=on` shows a submerged submarine.

**How it's built.** The figures are drawn in code, not from sprite sheets: `src/game/battle/`. Each unit is a *rig*, a function that draws it at any moment of its animation from simple shapes (rectangles, lines, discs, polygons) on a 384×240 canvas, which is scaled up with nearest-neighbor so it stays pixel art. Figures get a dark outline. `plan.ts` and `timeline.ts` decide what happens when, and are tested; `soldiers.ts`, `vehicles.ts`, `airNaval.ts` (aircraft) and `ships.ts` hold the rigs; `backdrops.ts` the backgrounds; `renderer.ts` puts a frame together, with `effects.ts` drawing what's in flight and what it hits. Sprite-sheet battle art in packs can replace rigs unit by unit later (00-master-design §13); nothing in the pack format covers it yet.

**Option.** "Battle scenes" on the map select screen, on by default. `?battle=off` turns them off. Off, attacks play on the map as before. The same option covers captures and bunkers (section 19).

**Preview.** `?battle=demo` plays a battle for every unit in turn; `&a=mortar&d=infantry` plays one matchup, and `&at=…&dt=…` sets each side's terrain. `&t=fire` holds every matchup at its first shot, side by side, and `&zoom=x,y,w,h` enlarges a part of each. `&axis=japan` puts Japan in Germany's place (`&axis=italy` Italy) and `&allies=ussr` the Soviet Union in the US's place (`&allies=uk` the UK, `&allies=freeFrance` Free France); `&weather=desert` draws desert scenes (11-tech-setup §7).

**Polish (since 2026-11-09).** A finishing pass on every 3D machine model (tanks, other land machines, the bunker, ships), at the developer's request after comparing our tanks with detailed fan pixel art. `?polish=off` turns it off.

- **Five shades per color:** each face takes one of five steps by how much light it gets. Shadows lean toward a cool navy (`battleShadeTint`). Lit faces get lighter without losing saturation and turn a few degrees toward the warm hue of `battleLightTint`, so a lit red stays red instead of going pink. A face lit halfway keeps its color.
- **Plate edges:** a bright line along every edge facing the light (the lit lip of each plate, a wheel's rim) and a dark crease along edges facing down (the shadow under an overhang). Long thin faces such as barrel facets get neither, or they'd look striped.
- **Rivets:** a light head over a dark underside, every 6 pixels along the top of each big upright plate.
- **Cast shadow:** the model's own shape flattened onto the ground, pushed forward and toward the viewer by its height, in the shade tint at half strength. It mirrors with the figure, as its lighting does. For machines it replaces the faint oval; aircraft and ships cast none. A wreck keeps its shadow.
- **Outline:** the team's darkest shade toward the shade tint, instead of near-black.
- **Commanders** (`src/game/battle/crew.ts`) stand up out of a hatch ring with its lid swung open behind them: shoulders and chest in the tanker's jacket (US tan zip jacket, German black wrap jacket, Japanese khaki), one arm out over the rim, and goggles pushed up on the brow. US: the M1938 tanker helmet, a ribbed padded dome with ear flaps. Germany: the side cap under a headphone band and earpiece, with a throat microphone; no cap badge. Japan: the cork tanker's helmet with its ribs and short peak. Open-topped vehicles' crews (M10, Ho-Ni) are drawn the same way without the hatch. About 20 pixels tall, against 8 before. Only tanks and tank destroyers have them; other machines' crews are unchanged.

**Polish on sprite figures (since 2026-11-09).** Soldiers, aircraft and gun crews are drawn as sprites, not 3D models, so they get the same look another way:

- **Edge light:** after a soldier or aircraft is drawn, each pixel on its top edge catches the light and each on its bottom edge shades toward the shade tint; left and right edges the same, more gently. Lines one pixel thick (rifles, straps) are left alone so they don't wash out. Machines skip this: their models already have lit plate edges.
- **Team shades:** every figure's darker team and uniform shades lean toward the cool shade tint, and the lighter shade keeps its color, as on the models.
- **Outline:** navy for every figure, as on the machines.
- **Soldiers' shadows:** each soldier casts his own sprite on the ground, laid down the same way as a machine's shadow (the higher a part of him, the further forward and toward the viewer it falls), replacing the oval. Aircraft cast none.
- **Gun crews:** the Mobile AA gunner is the hatch commander's crewman in a soldier's steel helmet (M1, Stahlhelm or Type 90) and uniform. Other machines' crews are soldiers already.

`?battle=demo&angled=on&sample=polish` shows every tank without and with polish side by side, the close-up and the battle mock-up before and after. `?battle=demo&t=fire` and the same with `&polish=off` compare every matchup. Images: `docs/art/polish/`.

**The Soviet Union** (since 2026-11-14): soldiers in the SSh-40, tall boots and the greatcoat roll across the chest, with a canvas sack on the back; squads carry Mosins (worked bolt between shots, spike bayonet), two PPSh-41s with their drums, and a DP light machine gun with its flat pan magazine on top. Assault Infantry is a PTRD-41 team: the gunner kneels behind the long anti-tank rifle on its bipod while the loader hands up the big 14.5mm rounds; it fires a bullet, not a rocket, with no backblast. Tank crews wear the black ribbed shlemofon and dark overalls. Tanks are 3D models: T-70, T-34/76 (hexagonal turret with two round hatches, big road wheels, fuel tanks on the side), KV-1 and SU-152, each with a white-edged red star. Rocket Artillery is a BM-13 Katyusha: a ZiS-6 truck with eight rails raised over the cab. The jeep, halftrack, Mobile AA and guns are the US shapes (a Willys, an M3, the M16 quad .50, the 90mm and 105mm), as the Red Army received them under Lend-Lease, with the red star in place of the white. Aircraft: Yak-9 with a red spinner, the Il-2 with its armored nose, rear gunner and rockets, and the Li-2 with its dorsal turret. `?battle=demo&allies=ussr` puts the Soviet Union on the Allied side of every preview scene.

**Sound** (since 2026-11-15): battle, capture and drop scenes play gunfire, impacts and explosions on their own timeline (16-sound §3).

**Not done yet:** separate art for Canadian units (Canada uses the UK's); Soviet ships; Soviet versions of the jeep, halftrack, Mobile AA, flak gun and howitzer in battle scenes; a faster speed setting; pack-supplied battle sprites.

## 19. Storming scenes: captures and bunkers

**Since 2026-11-08,** two non-combat moments play as cut-in scenes, in the same style as battle scenes (section 18) and under the same "Battle scenes" option: an Infantry or Assault Infantry unit capturing a property, and foot soldiers going into a bunker. Like battle scenes they only show what the engine decided, can be skipped the same way, and fall back to the map's floating labels when scenes are off. No other non-combat action gets a scene (decided 2026-11-08).

**Layout.** One full-width view: open fields on the left, the building on the right, a track to its door. The top panel names the unit and the property; the bottom panel shows the capture count (20 pips in the old owner's color) or, for a bunker, the unit's HP.

**The buildings,** drawn large:

| Property | Look | Way in |
|---|---|---|
| City | A Normandy town: rooftops and a church spire behind, and on a cobbled square the mairie with its clock, a half-timbered house, and a café with a striped awning and tables | The mairie's arched door |
| HQ | A chateau with dormers and two round towers with conical roofs | Double door under a pediment |
| Factory | Brick hall with a sawtooth roof of skylights, a banded chimney trailing smoke | Sliding door rolled half open |
| Airfield | Curved-roof hangar with a control cabin, a tail fin in the dark interior; the runway in front, with its centre line, threshold bars and edge lights, and a windsock | Across the runway, through the open hangar doors |
| Port | A harbor instead of open fields (since 2026-11-10): sea, a breakwater with its lighthouse, a freighter moored at the quay with a gantry crane working over it, gulls, and the paved quay with bollards and a dock railway that the squad runs along. The warehouse has a loading hoist, a lifebuoy, sacks in a cargo sling and crates and drums by the wall | Wooden warehouse door |
| Bunker | Concrete casemate with camouflage netting and sandbags | Steel door in its side |

**Capturing.** The squad runs in from the left in lanes, one soldier at a time, and goes through the door; the count drops as each one gets inside, ending on the engine's number. For Infantry, the two front soldiers first kneel and fire at the windows (muzzle flashes, tracers, breaking glass) while the rest run past, then follow them in. One figure per soldier, as in battle scenes (an Infantry squad at 10 HP is 8 runners); Mortar and launcher teams show both men of each team. Riflemen carry their weapon at port arms, launcher gunners the tube on the shoulder, mortar crews the tube and the baseplate. When everyone is inside:
- **A capture that completes:** the old owner's flag comes down (none for a neutral property), the captor's goes all the way up, and "CAPTURED" appears.
- **A capture still in progress:** the old flag stays at the top, the captor's goes part of the way up below it, as far as the points taken (halfway at 10 left), and the scene shows how many points are left, such as "10 LEFT".

**Follow-up turns.** Only the first turn of a capture storms the building. On later turns the squad already holds it: one soldier hauls the captor's flag up the pole hand over hand while two stand guard, from where it was to where the new count puts it, and the count drops as it rises. When it reaches the top the old flag comes down and the guards raise their rifles.

Capture flags fly from a tall flagpole on the square in front of the building, drawn at twice the size of the bunker's, so the flags read clearly.

**Going into a bunker** plays when Infantry, Assault Infantry or a Mortar Team moves onto a bunker or is unloaded onto one. Nothing plays for a unit already inside, for one that only stops there to board a transport, or for vehicles. The soldiers run in through the steel door; the firing slit is boarded up in their color, rifle barrels poke out, their flag goes up on the roof (the garrisoned look, section 15), and "GARRISONED" appears.

**Flags** are the nations' HUD flags (`src/game/placeholderFlags.ts`), with a streamer in the player's color underneath so two players of one nation can be told apart.

**How it's built.** `src/game/battle/storm.ts` plans the scene from the engine's event and the state before it, and times it; it's pure and tested (`tests/storm.test.ts`). `stormRenderer.ts` draws it. The same Phaser scene that plays battles plays these.

**Preview.** `?battle=demo&storm=all` plays every storming scene in turn (`storm=capture` or `storm=garrison` for one kind); `&t=end` shows each at its outcome, side by side.

## 20. Airborne drops

**Since 2026-11-08,** a Transport Aircraft unloading soldiers (05-supply-transport §6) plays as a static-line jump, under the same "Battle scenes" option and skip keys. One scene per passenger dropped.

- **The plane** (the C-47 with invasion stripes, or the Ju 52) flies across the sky from left to right with its door open.
- **The jump:** as the door passes over the drop zone the men go out one after another, one figure per soldier as in section 19 (a full Infantry squad is 8 men). Each falls a moment in the slipstream while his static line pays out from the door, then his canopy snaps open from a streamer into a full dome on its rigging lines.
- **The descent:** they drift down and back, swaying under their canopies, hands up on the risers, a reserve chute on the chest and a leg bag.
- **Landing:** each hits the ground in a roll, his chute collapsing beside him, then stands with his weapon ready. "LANDED" appears once the last man is down.
- **Who jumps:** US Infantry jump as 101st Airborne paratroopers (section 18), and UK or Canadian Infantry as the 1st Airborne from a Dakota (since 2026-11-15), as the map shows them once they've landed. German soldiers jump in their own uniforms from the Ju 52. Mortar and launcher teams jump too.
- **The ground** is the terrain of the tile they land on.

`src/game/battle/drop.ts` plans and times it (tested in `tests/storm.test.ts`); `dropRenderer.ts` draws it. Preview: `?battle=demo&drop=on`, with `&t=end` for the landed squads.


## 21. Winter art

**Since 2026-11-08,** a scenario whose weather says `"season": "winter"` (12-weather §6) is drawn in snow from start to finish, even after the skies clear. Only drawing reads the season.

- **Map tiles:** the pack's terrain and building sheets can each name a `winterPath`, a second sheet with **the same layout**, so every tile number works for both. A winter map draws from the winter sheets; a pack without them draws its summer sheets.
- **The default pack's winter terrain** (`tools/art/terrain32-winter.mjs`, rendered by `npm run art` to `terrain-32-winter.png`): snow for grass, with blue shadows instead of green; packed, dirty snow on the roads with muddy ruts; cold dark water with ice at the banks; hedges dusted with snow. Forests are redrawn as **snow-laden firs**, as in the Ardennes, and hills as snowy ridges with dark rock showing on the steep, shaded side and a few small firs.
- **Winter buildings** (`buildings-32-winter.png`) are the summer buildings standing on snow. Roofs keep the owner's color, so ownership still reads at a glance.
- **Battle scenes on a winter map** swap the ground, dirt, road, hill and tree colors for winter ones (`battleSnow…` and `battleWinterTree…` in the pack's colors). While it **snows**, the sky is overcast grey and snow drifts down over the whole scene; under clear skies the sky is blue over the snow. While it **rains** (any season, since 2026-11-17, 12-weather §3a), the sky is overcast and short slanted streaks in the pack's `rainfall` color fall over the battle scene and the map. `?battle=demo&weather=rain` shows a rainy battle.
- **Snowfall over the map** while it snows: flakes near and far fall thickly over the visible part of the map, blown a little sideways, under the cursor and menus. About one flake for every 90 square map pixels (one for 700 until 2026-12-26), drawn a flurry at a time so it stays cheap (`src/game/mapSnow.ts`). Colors `snowfall` and `snowfallShadow`.

**Snowy days (since 2026-12-26),** at the developer's request: a day it's snowing on a winter map looked almost the same as a clear one, though tanks crawl off the roads. Now the ground itself is **snowed in** while it snows, and goes back to the plain winter art the day the skies clear. Only drawing changes.

- **Snowed-in sheets:** the terrain sheet, the building sheet and each landscape can name a `snowfallPath`, the winter sheet's layout again. They're only downloaded for a winter map with snow in its forecast; a pack without them keeps its winter sheets.
- **The default pack's** (`tools/art/terrain32-snowfall.mjs`, rendered by `npm run art` to `terrain-32-snowfall.png`, `buildings-32-snowfall.png` and `landscape-{ardennes,stalingrad}-snowfall.png`): fresh drifts on open ground; roads buried under packed snow between banks, with two dark wheel ruts, so they still read as the way for tanks; rivers frozen along both banks with dark water between, since they still can't be crossed; spruces white to their lower boughs; hills under deep snow with almost no rock showing; snow on roofs, bunkers and bridge decks. Roofs and flags keep enough of the owner's color to tell whose they are.
- **Grey light:** the ground is dulled a little under the `snowfallSky` color, so units and flakes stand out against it. Clear days look sunny beside it.
- **Battle scenes while it snows** on a winter map drift over the road, dirt, hills and trees too (`battleSnowed…` colors), under five times as many flakes, some of them large.
- To compare: `?map=bastogne&weather=snow` and `?map=bastogne&weather=clear`.

**Desert (since 2026-11-15),** for El Alamein (18-scenarios-north-africa): a scenario whose weather says `"season": "desert"` is drawn as desert all game, by the same mechanism.

- **Map tiles:** terrain and building sheets can each name a `desertPath`, with the same layout as the summer sheet. The default pack's desert terrain (`tools/art/terrain32-desert.mjs`, rendered by `npm run art` to `terrain-32-desert.png`) is every summer tile in a desert palette: sand and gravel for grass, camel thorn scrub for trees, tan rock for hills and ridges, pale gravel tracks for roads, warm brown shadows. **Desert buildings** (`buildings-32-desert.png`) are the summer buildings with whitewashed walls, on sand, keeping the owner's roof color.
- **New terrain tiles** (02-terrain §4b), in all three sheets: the **Minefield** (a wire fence on pickets with yellow warning triangles, buried mines humped in churned ground), the **Ridge** (a long, low rise with stones on its crest, two variants) and the **Salt Marsh** (white salt crust with cracks and dark wet patches, two variants).
- **Battle scenes on a desert map** swap the grass, dirt, road, hill and tree colors and the sky for desert ones (`battleDesert…` in the pack's colors). Treelines on the horizon become low dunes with the odd tuft of scrub. A Minefield backdrop shows the wire and warning signs, a Ridge one the ground rising into a crest, the Salt Marsh flat salt crust.
- **Not yet:** capture scenes still show European town squares, factories and harbors behind the sand.

## 22. Moving on the map

**Since 2026-11-14,** at the developer's request, a unit moving on the map turns to face the way it goes and looks like it's moving, as in the original game. Only drawing changes; no rule reads facing.

- **Facing each step:** moving right shows the side view as drawn, moving left mirrors it, moving **down** the map shows the unit's **front**, coming toward you, and moving **up** shows its **back**, going away. A tank coming down shows its gun and front plate; going up, its engine deck, exhausts and tail lights, with the gun pointing away. When the move ends, the unit is back side on, facing its side's way (section 12), as in the original.
- **Motion:** while it moves, a unit's frames play four times as fast (12 a second instead of 3): soldiers step, treads and wheels roll, propellers spin, bow waves and wakes churn. Once per square, soldiers hop (1.5 map pixels) and vehicles bump (half a pixel) while their shadow stays on the ground. Vehicles leave a puff of dust behind them on each square they leave, ships a puff of foam; aircraft glide. A move takes 90 ms a square (was 70), so each square shows about one step. Colors `moveDust` and `moveFoam`.
- **Front and back views:** every unit of every nation has them, two frames each, drawn in the same 3/4 view from above and lit from the top left. They're generated from shapes in `tools/art/facings32.mjs`, one builder per kind of unit, with each nation's details: soldiers (each nation's helmet seen head-on and from behind, its rifle at port arms or slung, the US paratrooper's card suit on his helmet, the Soviet greatcoat roll, Japanese puttees and neck flaps, the British Brodie, chest pouches and anklets, the 1st Airborne's helmet and red beret, launchers, the PTRD and mortar tubes over the shoulder, the baseplate on the back), tanks and tank destroyers (turret shape, gun, muzzle brake, open tops, casemates, Panzer IV skirts, T-34 fuel tanks, the Chi-Ha's handrail, the Calliope's rack, the US star or the UK roundel on the engine deck, the Soviet red star on the turret back), the Daimler, the Universal Carrier, the Land Mattress, the jeep, BA-64, motorcycles with the sidecar on the rider's right, trucks and halftracks with their loads and guns, towed guns with the trail closed for towing, AA guns, and the Nebelwerfer and Type 4 launchers. Aircraft and ships are built from the same specs as their side views (`air-naval32.mjs`): aircraft from above with the fin standing up and propeller discs spinning, ships with the bow wave at the bow and the wake behind, the carrier's island on the starboard side.
- **Sheet layout:** each 32-pixel sheet row runs six frames: side (2), front (2), back (2). A pack lists the views its sheets hold as `"facings": ["side", "down", "up"]`; left out, a sheet holds only side views, and a unit moving up or down keeps its side view, facing its side's way. Every shipped sheet has all three.
- **Previews:** `docs/art/{nation}-land-facings-32.png` and `{nation}-air-naval-facings-32.png` show each unit's side view, then its front and back views, both frames.
- **Placeholder markers** don't turn or animate: their letters would read wrong.

## 23. Landscapes: each map's own forests and hills

**Since 2026-12-05,** at the developer's request, forests and hills are drawn for the place each map shows, in more detail than the shared tiles: Guadalcanal's hills are jungle-clad volcanic peaks, Crete's are the snow-capped White Mountains, and Kursk's woods are white-barked birch. Only drawing changes: a forest is still a Forest and a hill still Hills, with the same rules everywhere (02-terrain).

- **A scenario names its landscape** (`"landscape": "crete"` in the scenario file). It's art only, like the season (§21): no rule reads it, and it isn't part of the game state or the autosave; the game takes it from the scenario when the map opens. A map that names none (the tutorial's) draws the terrain sheet's forests and hills as before.
- **The art pack draws each landscape** on its own small sheet, listed under the terrain sheet's `landscapes`: `{ "crete": { "path": "../../terrain/landscape-crete.png", "tiles": { "forest": [0, 1, 2], "hills": [3, 4] } } }`. Tiles are the terrain sheet's size (32×64 in the default pack) and don't animate; variants are picked by map position, as for other terrain. A landscape can redraw any terrain drawn as variants, but not terrain that joins its neighbors (roads, rivers, railways, bridges, sea, reef, beaches). Terrain a landscape doesn't list comes from the terrain sheet, summer, winter or desert. A map whose landscape the pack doesn't have draws the terrain sheet's tiles. Only the open map's landscape sheet is downloaded.
- **Each landscape is drawn for its map's season**, on the same ground as that season's plains (grass, snow or sand), so a forest cell meets the open ground beside it.
- **Source:** `tools/art/landscape-kit32.mjs` (the shapes: leaf crowns built of clumps each lit as a small ball, conifers in drooping tiers, palms, pines with their needles in flat pads, birches, bare winter trees, and hills and mountains drawn from a height map, lit from the top left, with spurs and gullies, cliffs that face you, and outlines along ridges in front of higher ground) and `tools/art/landscapes32.mjs` (each landscape). `npm run art` renders `public/assets/terrain/landscape-{id}.png`, one row each: three forests, then two hills. Preview of them all: `docs/art/landscapes-32.png`.

| Landscape | Maps | Forest | Hills |
|---|---|---|---|
| `normandy` | Normandy | Oak and beech woods; a cider apple orchard with red apples | Rolling green hills like Hill 112, crossed by hedgerows with oaks along them |
| `flanders` | Dunkirk, Sedan | Rows of tall Lombardy poplars and pollard willows along the canals | Green knolls standing out of the plain, one with a windmill, as on Mont Cassel |
| `veluwe` | Market Garden | Scots pines with their orange upper trunks, birch and beech, as round Oosterbeek | Heath, purple with heather, with a white sand track and a pine or two |
| `england` | Battle of Britain | The Weald's big spreading oaks, ash, and hawthorn in flower | White chalk cliffs under green turf, as at Dover and Beachy Head |
| `ardennes` | Bastogne (winter) | Norway spruce heavy with snow, and the odd bare beech | Rounded snowy hills wooded with spruce, rock showing on the shaded side |
| `stalingrad` | Stalingrad (winter) | Bare poplars, willows and birch in the snow, dead grass poking through | Mamayev Kurgan: a snow-covered mound pitted with shell craters and cut by a trench |
| `crimea` | Sevastopol | Crimean pines with broad flat crowns, dark juniper, scrub oak | Flat-topped limestone heights with layered cliffs and pale scree, as on the Mekenzie heights and Sapun ridge |
| `steppe` | Kursk | Birch groves and oak woods | Broad grassy rises with feather grass, cut by a balka with birches in it |
| `libya` | El Alamein, Gazala (desert) | Date palms and flat-topped camel thorn | Sandstone escarpments: a flat top, banded cliffs, fallen blocks at the foot |
| `solomons` | Guadalcanal, The Slot | Rainforest hung with vines; the coconut plantations at Lunga | Steep volcanic peaks under jungle, kunai grass on the sunny ridges, a bare rocky summit |
| `atoll` | Midway, Wake Island | Coconut palms leaning in the trade wind, beach naupaka in flower | Low dunes of coral sand with scrub |
| `iwoJima` | Iwo Jima | Stunted scrub on patches of bare ash | Black volcanic ground streaked with sulphur and rust: Suribachi's crater with steam rising, and the northern ridges |
| `ryukyu` | Ten-Go | Ryukyu pines, crooked, with needles in flat clouds, over dark evergreen woods | Steep green hills, grassy crests over wooded gullies, red earth where they're cut |
| `crete` | Crete (Survival) | Silver-grey olive groves and dark cypresses | The bare limestone White Mountains, snow-capped in May, with maquis on the lower slopes |

**Not yet:** battle scenes still show the same trees and hills on every map (only the season changes them, §21).
