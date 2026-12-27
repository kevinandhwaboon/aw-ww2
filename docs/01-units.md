# Topic Doc 01: Units

**Status:** Roster and roles decided. Provisional v0 stats set (section 8); expect them to change after playtesting. Damage values live in 03-combat.
**Last updated:** 2026-12-15 (Submarine fuel up by half, to 68; Supply Trucks resupply only with the Supply action)
**Depends on:** 00-master-design.md. **Feeds:** 02-terrain (movement types, fortifications), 03-combat (damage chart), 05-supply-transport (transport and resupply rules).

---

## 1. Principles

1. **Every unit has a distinct job.** Each unit is either a counter to something or a tool (capture, transport, supply). No unit is just "a slightly better version" of another.
2. **Stats are identical across sides.** A Medium Tank is the same unit whether the art is a Sherman or a Panzer IV.
3. **Historical asymmetry comes from availability, not stats.** Each scenario defines which unit types each side can build and which it starts with.
4. **Availability rule:** a nation has art for a unit type only if it historically fielded an equivalent, and a scenario only offers a nation the unit types it has art for. Example: the US has no Heavy Tank in Normandy; the UK has one (Churchill); Germany has one (Tiger). Japan has art for every unit type except the Heavy Tank: it fielded none. The Soviet Union has art for every land unit, Heavy Tank included (KV-1), and for the Fighter, Bomber and Transport Aircraft; no ships yet, and no Dive or Torpedo Bomber, since it had no carriers (since 2026-11-14). The UK has art for every unit type (since 2026-11-15), Rocket Artillery included (the Land Mattress, used from late 1944, still offered per scenario); Canada uses the UK's. The Supply Ship (since 2026-11-16) has art for the US, the UK and Japan, and Germany since 2026-12-20 (a Dithmarschen-class Trossschiff); Italy has none yet.
5. **Generic military names only.** No names from the original game (no "Mech", "Md Tank", "Neotank", "Lander", "B-Copter", etc.).

## 2. Land units (12 in phase 1 MVP, plus Flak Gun and Supply Truck in phase 2)

| Unit | Role | Movement type (tentative) | Key traits | Allied / Axis art examples |
|---|---|---|---|---|
| Infantry | Cheap, captures, holds terrain | Foot | Can capture. Can be carried by Halftrack, Transport Aircraft, Landing Craft | GI, Tommy / Wehrmacht rifleman |
| Assault Infantry | Anti-armor and engineering infantry | Heavy foot (slower) | Can capture. Strong vs. armor and vs. fortifications/obstacles (see section 6). Costs more than Infantry | Bazooka team, assault engineers / Panzerschreck team, Pioniere |
| Mortar Team | Short-range indirect fire | Heavy foot (slower than Infantry) | Indirect, range exactly 2. Low ammo (~3). Cannot capture. Fits in all infantry transports, including Transport Aircraft | US/UK mortar team / Granatwerfer team |
| Recon | Fast scout, kills infantry | Wheels | High movement and vision. Weak vs. armor | Willys jeep, Daimler / Zündapp KS 750 with sidecar, Sd.Kfz. 234 |
| Halftrack | Infantry transport | Tracks | Carries 1 foot unit. Moves 7. Unarmed. No longer resupplies anyone (since 2026-11-27): the Supply Truck does | M3 / Sd.Kfz. 251 |
| Supply Truck (added 2026-11-27) | Resupply | Wheels | Refuels and rearms adjacent land units only, never ships or aircraft. 5 supplies, one spent per resupply, refilled on an owned city, factory or HQ (05-supply-transport §3, §3b). Carries nobody. Unarmed | GMC CCKW, Bedford OY, Renault AHN, ZiS-5 / Opel Blitz, Isuzu Type 94, SPA Dovunque |
| Light Tank | Cheap, fast armor | Tracks | Good vs. infantry and light vehicles | M5 Stuart / Panzer II |
| Medium Tank | Main battle unit | Tracks | Balanced attack and defense | Sherman / Panzer IV |
| Heavy Tank | Expensive breakthrough armor | Tracks | Strong armor, slow, fuel-hungry. Availability limited by nation | Churchill (UK) / Tiger |
| Tank Destroyer | Anti-armor specialist | Tracks | High damage vs. armor, weak defense. No machine gun, so poor vs. infantry | M10 / StuG III |
| Artillery | Indirect fire | Tracks | Indirect, range 2–3 | M2 howitzer / leFH 18 |
| Rocket Artillery | Long-range indirect fire | Wheels | Indirect, range 3–5. Expensive, fragile. Mainly German and Soviet; limited Western Allied availability (see section 7a) | Calliope, Land Mattress / Nebelwerfer |
| Mobile AA | Air defense | Tracks | Strong vs. aircraft and infantry, weak vs. tanks | M16 quad .50 / Flakvierling |
| Flak Gun (phase 2) | Long-range air defense | Tracks (towed; slow) | Indirect, attacks air units only, long range. Cannot move and fire. Arrives with air units in phase 2 | 90mm AA / 88mm Flak |
| Radar Station (phase 2, scenario only) | Early warning | None (can't move) | Sees enemy aircraft 10 squares away, everything else only next to it (19-fog-of-war §2a). Unarmed. Never built: only a scenario places one (§2a below) | Chain Home (UK) / — |
| Railway Gun (phase 2, scenario only) | Siege gun | Rail (Railway squares only) | Indirect, range 3–20, one huge shot a turn, 3 shells. Moves 1 square, on track only. Rearmed by a Supply Truck next to it. Never built: only a scenario places one (§2b below) | — / Schwerer Gustav (80 cm Krupp gun) |

### 2a. Radar Station (added 2026-11-19)

Added at the developer's request for the Battle of Britain (20-scenarios-battle-of-britain), which is always played in fog of war. It's a **unit, not a building**, so fog hides it from the enemy until one of their units has it in sight, and it's destroyed by attacking it like any unit (03-combat §5c: Bombers do 75). It has 0 movement points, no weapon and no fuel tank (it never runs short, and shows no fuel line). Vision 1, plus **air vision 10** (a new modifiable stat, `airVision`): enemy aircraft within 10 squares are seen, though the squares under them stay in the fog (19-fog-of-war §2a). Rain doesn't reduce it. It's **never built** (`neverBuilt`): no property offers it, even to a player with no build list, so a destroyed station is gone for good. Only the UK has art for it (two Chain Home masts and the transmitter hut). Cost 12,000, which only sets how much the computer wants to destroy it.

### 2b. Railway Gun (added 2026-11-19)

Added at the developer's request for Sevastopol (15-scenarios-eastern-front §3), where Germany's 80 cm gun *Schwerer Gustav* shelled the Soviet forts in June 1942. The rules, as the developer chose them:

- **Moves only on track.** Its movement type is `rail` (02-terrain §4c): it can enter Railway squares and nothing else, so the map decides where it can go. **1 movement point**, so at most one square of track a turn. The real gun couldn't move at all once assembled; one square a turn lets it creep up the line behind an advance.
- **Huge range: 3–20.** Indirect fire, like Artillery: it can't move and fire in the same turn and is never countered, and it can't hit anything within 2 squares, so it needs other units to guard it. The real gun reached about 47 km; at Sevastopol's scale (about 1.5 km a square) 20 squares covers the northern forts from its firing spur near Bakhchisaray, but not the city, so it has to creep forward to reach the city.
- **One huge shot a turn, no splash.** It can fire every turn. Its damage chart row (03-combat §5) is the biggest in the game: 130 against every land unit, so a full-strength shot destroys almost anything on open ground, and 110 against fortifications, so one shot breaks a full bunker and kills its garrison (03-combat §4). Splash damage was considered and left out at the developer's request: the real shells were made to go through concrete, not to blast an area.
- **3 shells.** Then it has to be rearmed, like any unit, by a **Supply Truck** next to it (05-supply-transport §3; a Halftrack until 2026-11-27): with the truck's Supply action (since 2026-12-15 only that way: nothing rearms it on its own at turn start). A Supply Truck parked beside it that uses its Supply action keeps it firing every turn until the truck's own 5 supplies run out and it drives off to a town to refill (§3b), so the way to silence it is to destroy or drive off that truck, or the gun itself. It can't stand on a property, so a property never rearms it.
- **Fuel 50**, one per square moved, refilled with its ammo. It has no secondary weapon and no AA, and can't hit aircraft.
- **Defends like Artillery**: its damage chart column copies Artillery's (Bombers do 105, Infantry 15). It's big and unarmored.
- **Can't be carried** by any transport, and can't capture.
- **Never built** (`neverBuilt`), like the Radar Station (§2a): no property offers it. Cost 30,000, which only sets how much the computer wants to destroy it.
- Vision 1: it needs spotters, in fog of war as in the real siege, where artillery observers and aircraft called its targets.
- Only Germany has art for it.

### Mortar Team vs. Artillery

| | Mortar Team | Artillery |
|---|---|---|
| Range | Exactly 2 | 2–3 |
| Movement | Heavy foot; can cross forest and hills | Tracks |
| Transportable | Halftrack, Transport Aircraft, Landing Craft | Landing Craft only |
| Ammo | Low (~3) | Normal |
| Cost | Cheap | Mid |

## 3. Air units (phase 2)

| Unit | Role | Key traits | Allied / Axis art examples |
|---|---|---|---|
| Fighter | Air superiority, light ground attack | Strong vs. air units. Can attack ground units with very limited effectiveness (strafing). Burns fuel each day | Spitfire, P-51 / Bf 109, Fw 190 |
| Bomber | Air-to-ground strike | The only dedicated air-to-ground unit. Heavy damage vs. ground units; bombing from high up, it rarely hits a ship (25–55%, since 2026-11-29). Cannot attack air | B-26, Lancaster / Ju 88 |
| Transport Aircraft | Airborne drops | Carries 2 foot units, reusable (see section 5). Unarmed | C-47, Dakota / Ju 52 |
| Dive Bomber | Carrier strike, light | Flies from Carriers and airfields. Hits land units about half as hard as a Bomber, but ships harder (55–75%, since 2026-11-29), 1 bomb (2 until 2026-11-14), moves one less. Cannot attack air | SBD Dauntless / D3A (Japan) |
| Torpedo Bomber | Carrier strike vs. ships | Flies from Carriers and airfields. 1 torpedo, which hits a Battleship or Carrier for 75% and any other surface ship for 65% (120% until 2026-11-14, 60% until 2026-11-29: two are needed to sink a full-strength ship). Can't attack land units, aircraft, submarines or fortifications | TBF Avenger / B5N (Japan) |

Dive and Torpedo Bombers: added 2026-11-09 so Carriers carry their own lighter aircraft instead of Bombers. Built at airfields like other aircraft. Only the US, UK and Japan get them as carrier aircraft. Germany gets the Dive Bomber alone, as the land-based Ju 87 Stuka, so far only on the Battle of Britain (decided 2026-12-02, 20-scenarios-battle-of-britain); it has no Torpedo Bomber.

## 4. Naval units (phase 2)

| Unit | Role | Key traits | Allied / Axis art examples |
|---|---|---|---|
| Battleship | Shore bombardment | Long-range indirect fire vs. land and sea. Light AA that only fires back at aircraft that attack it (03-combat §5d) | HMS Warspite, USS Texas / (rare; scenario-dependent) |
| Destroyer | Escort | Hunts submarines, anti-air, close bombardment | Fletcher, Tribal / Z-class |
| Submarine | Anti-ship | Can dive (see 05-supply-transport §9). Attacks ships only | Allied subs / U-boat |
| Landing Craft | Amphibious transport | Carries 2 land units of any type. Must stand on a Beach or Port tile to unload. Unarmed | LCT, LST / Sea Lion barge (Prahm, 1940) |
| Torpedo Boat | Cheap anti-ship raider | Fast, fragile | PT boat, MTB / E-boat (S-boot) |
| Supply Ship | Fleet supply at sea | Refuels and rearms every friendly unit next to it except aircraft, like a Supply Truck, and repairs its own player's ships next to it 1 HP a day (05-supply-transport §3a). 5 supplies, one spent per resupply, refilled at a port (§3b). Unarmed | Cimarron-class oiler, Dale-class RFA oiler / Kazahaya (Japan), Dithmarschen-class Trossschiff (Germany) |
| Carrier | Mobile airfield | Carries 2 Fighters, Dive Bombers or Torpedo Bombers, which launch and strike the same turn, and repairs them 1 HP a day (05-supply-transport §10). Built empty: its aircraft are built at airfields and flown aboard. Its threat range is its aircraft's. Its only gun is light AA that fires back at aircraft that attack it (03-combat §5d), so it still needs escorts | Essex class, Illustrious / Shōkaku (Japan); Germany none (the Graf Zeppelin was never finished) |

Supply Ship: added 2026-11-16 at the developer's request, to fill the gap in the naval roster: land units had the Halftrack (the Supply Truck since 2026-11-27) and carrier aircraft their Carrier, but ships could only refuel at a port. It follows the original game's later naval supply boat, which repaired and resupplied the ships next to it; unlike that boat it carries no troops, since the Landing Craft already does. The US, UK and Japan get fleet oilers; Germany (since 2026-12-20, at the developer's request, for Normandy) gets a Dithmarschen-class Trossschiff, the Kriegsmarine's purpose-built fleet supply ship.

Carrier: added 2026-11-09 for the Pacific, built the same day. Only the US, UK and Japan get Carrier art: an Essex class for the US, HMS Illustrious for the UK (since 2026-11-15; it was the Essex), the Shōkaku for Japan (08-art-pipeline §17, §18).

## 5. Transport rules (summary; details in 05-supply-transport)

| Transport | Capacity | Can carry | Unload |
|---|---|---|---|
| Halftrack | 1 | Infantry, Assault Infantry, Mortar Team | Adjacent land tile |
| Transport Aircraft | 2 | Infantry, Assault Infantry, Mortar Team | Airborne drop (below) |
| Landing Craft | 2 | Any land unit | Standing on a Beach or Port tile, onto adjacent land tiles (05-supply-transport §8) |
| Carrier | 2 | Fighter, Dive Bomber, Torpedo Bomber | Launch: the aircraft flies off and acts that turn, if the Carrier hasn't moved (05-supply-transport §10) |

**Airborne drops (Transport Aircraft):**
- There is no separate Paratrooper unit. Any foot unit can be air-dropped.
- Foot units load at an airfield.
- After moving, the aircraft drops its passengers onto adjacent tiles, not its own (05-supply-transport §6).
- Units cannot drop onto water or occupied tiles.
- Dropped units cannot act on the turn they land.
- A dropped unit is remembered as air-dropped. No rule reads this: it only lets US Infantry be drawn as 101st Airborne paratroopers (08-art-pipeline §17).
- The aircraft is reusable: it flies back to an airfield to refuel and load again.
- Possible later addition: a one-way **Glider** for specific scenarios that can carry a light vehicle. Not planned for now.

## 6. Fortifications, obstacles and engineering

- **Fortifications are terrain** with a large defense bonus (decided). They do nothing on their own; the defending player must place units on them. Atlantic Wall positions are only dangerous when occupied.
- **Clearing works like attacking**, similar to the original's breakable pipe seams. Fortifications and obstacles are terrain objects with HP. Units attack them; at 0 HP they become broken or cleared terrain.
- There is no separate engineer unit. Engineering is mostly expressed through the damage chart: **Assault Infantry deals high damage to fortifications and obstacles.** The one special engineering action is **blowing and rebuilding Major Bridges** (added 2026-11-15), which only Assault Infantry can do (02-terrain §4a). Ordinary bridges can't be blown.
- To settle in 02-terrain: which units can attack these objects, their HP, what the broken versions become, and how attacking an occupied fortification works (attack the unit, the fortification, or both).

## 7. Cut or deferred

| Unit | Decision | Reason |
|---|---|---|
| Separate Engineer unit | Cut | Folded into Assault Infantry |
| Anti-tank gun | Cut | Overlaps with Tank Destroyer and Assault Infantry |
| Separate Paratrooper unit | Cut | Any foot unit can be air-dropped |
| Glider | Deferred | Possible scenario-specific addition |
| Carrier | Added 2026-11-09 | Deferred until a Pacific map existed; Iwo Jima now does |
| Fighter-Bomber | Cut | Fighters get weak ground attack; Bombers cover ground strike |

## 7a. Rocket artillery availability (historical note)

Rocket artillery was common on the Eastern Front: the Soviets (Katyusha) and Germans (Nebelwerfer, including Werfer units in Normandy) used it heavily. The Western Allies used it far less: the US Calliope saw limited use from summer 1944, the British Land Mattress from late 1944, and rocket-firing landing craft supported the D-Day beaches. Under the availability rule, Germany and the USSR get Rocket Artillery freely; US and UK availability is limited and decided per scenario.

## 8. Provisional stats (v0)

These are starting points for the first playable build, based on the original game's values and intuition. **They will be tuned after playtesting.** All numbers live in data files, so changing them is a data edit.

**Baseline assumptions:**
- Funds use the original's scale: a city pays about 1,000 per day, Infantry costs 1,000.
- Unit HP is 10 (displayed), as in the original.
- "—" means the unit has no weapon of that kind.
- Primary weapons use ammo; secondary weapons (machine guns, rifles) are unlimited.

### Land (phase 1 MVP)

| Unit | Cost | Move | Movement type | Vision | Fuel | Primary (ammo) | Secondary | Range |
|---|---|---|---|---|---|---|---|---|
| Infantry | 1,000 | 3 | Foot | 2 | 50 | — | Rifle/MG | 1 |
| Assault Infantry | 3,000 | 2 | Heavy foot | 2 | 50 | Bazooka (3) | MG | 1 |
| Mortar Team | 3,000 | 2 | Heavy foot | 2 | 50 | Mortar (3) | — | 2 |
| Recon | 4,000 | 8 | Wheels | 5 | 50 | — | MG | 1 |
| Halftrack | 5,000 | 7 (6 until 2026-11-27) | Tracks | 1 | 45 | — | — | — |
| Supply Truck (phase 2, added 2026-11-27) | 4,000 | 6 | Wheels | 1 | 50 | — (5 supplies, 05-supply-transport §3b; 2 for cities where they run out, §3c) | — | — |
| Light Tank | 6,000 | 7 | Tracks | 3 | 28 | Gun (9) | MG | 1 |
| Medium Tank | 8,000 | 6 | Tracks | 2 | 30 | Gun (9) | MG | 1 |
| Tank Destroyer | 9,000 | 5 | Tracks | 2 | 33 | AT gun (6) | — | 1 |
| Heavy Tank | 15,000 | 4 | Tracks | 1 | 20 | Gun (8) | MG | 1 |
| Artillery | 6,000 | 5 | Tracks | 1 | 40 | Howitzer (9) | — | 2–3 |
| Rocket Artillery | 14,000 | 5 | Wheels | 1 | 38 | Rockets (5) | — | 3–5 |
| Mobile AA | 8,000 | 6 | Tracks | 2 | 43 | AA guns (9) | — | 1 |

### Air and naval (phase 2, rougher)

| Unit | Cost | Move | Vision | Fuel | Fuel/day | Primary (ammo) | Secondary | Range | Carries |
|---|---|---|---|---|---|---|---|---|---|
| Flak Gun (land) | 11,000 | 3 (tracks) | 2 | 40 | — | Flak (6) | — | 3–5 | — |
| Radar Station (land, never built) | 12,000 | 0 | 1 (aircraft 10) | 0 | — | — | — | — | — |
| Railway Gun (land, never built) | 30,000 | 1 (rail) | 1 | 50 | — | 80 cm gun (3) | — | 3–20 | — |
| Fighter | 20,000 | 9 | 2 | 90 | 5 | Guns (2) | — | 1 | — |
| Bomber | 22,000 | 7 | 2 | 70 | 4 | Bombs (2) | — | 1 | — |
| Transport Aircraft | 10,000 | 8 | 2 | 99 | 3 | — | — | — | 2 foot |
| Dive Bomber | 14,000 | 6 | 2 | 70 | 5 | Bomb (1) | — | 1 | — |
| Torpedo Bomber | 16,000 | 6 | 2 | 70 | 5 | Torpedo (1) | — | 1 | — |
| Battleship | 28,000 | 5 | 2 | 80 | 1 | Main guns (9) | AA guns (return fire only) | 2–6 | — |
| Destroyer | 16,000 | 6 | 3 | 65 | 2 | Guns/depth charges (9) | AA guns | 1 | — |
| Submarine | 20,000 | 5 | 5 | 68 | 1 (10 dived) | Torpedoes (6) | — | 1 | — |
| Landing Craft | 12,000 | 6 | 1 | 35 | 1 | — | — | — | 2 land |
| Torpedo Boat | 8,000 | 7 | 3 | 20 | 2 | Torpedoes (4) | MG | 1 | — |
| Carrier | 40,000 | 5 | 2 | 85 | 1 | — | AA guns (return fire only) | its aircraft's | 2 air (Fighter, Dive Bomber, Torpedo Bomber) |
| Supply Ship | 10,000 | 5 | 1 | 99 | 1 | — (5 supplies, 05-supply-transport §3b) | — | — | — |

Fighter ground attack (strafing) uses the same guns, with very low damage values in the damage chart.

## 8a. Fuel and ammo from the real machines (decided 2026-11-10)

At the developer's request, fuel was rescaled so each unit's tank reflects the machine it stands for. **Land:** fuel is roughly the vehicle's road range in km divided by 6, capped at 50 (first set at ÷ 3, capped at 99; halved the same day at the developer's request, rounding halves up). The table below gives the halved values. **Air:** the full tank and the daily burn together give roughly how long the real machine could stay out; the developer's balance requests for Bombers override realism where they conflict. **Naval** (rescaled 2026-11-16, at the developer's request): the days a ship can sail at full speed on a full tank, its move plus its daily burn each day, follow the **square root** of the real ship's endurance at cruising speed, times 2.33, so the longest-legged (the Supply Ship, about 50 real days) fills the 99 tank. Straight proportion would give a PT boat (about one real day) 3 fuel and make small craft useless on any map; the square root keeps the real order and the gaps between classes while leaving them playable. Endurance is averaged over the ships the art shows, and tanks are rounded to 5.

| Ship | Real endurance at cruising speed | Real days | Days at full speed in the game | Fuel |
|---|---|---|---|---|
| Supply Ship | Cimarron-class oiler, about 18,000 nautical miles | ~50 | 16.5 | 99 |
| Submarine | Gato 11,000 nmi at 10 knots, Type VII 8,500 at 10 | ~40 | 11.3 | 68 (the formula gives 90; halved to 45 on 2026-11-20 at the developer's request, then raised by half to 68 on 2026-12-15, also at the developer's request) |
| Carrier | Essex 20,000 nmi at 15 knots, Shōkaku 9,700 at 18, Illustrious 11,000 at 14 | ~37 | 14 | 85 |
| Battleship | Iowa 15,000 nmi at 15 knots, Yamato 7,200 at 16, Warspite 8,600 at 10 | ~32 | 13 | 80 |
| Destroyer | Fletcher 6,500 nmi at 15 knots, Kagero 5,000 at 18, Tribal 5,700 at 15, Z-class 1936A about 2,900 at 19 | ~13 | 8 | 65 |
| Landing Craft | LCT about 700 nmi at 7 knots; the Daihatsu much less | ~4 | 5 | 35 |
| Torpedo Boat | PT boat about 500 nmi at 23 knots, S-boot about 800 at 30 | ~1 | 2 | 20 |

Daily burns are unchanged: 2 for Destroyers and Torpedo Boats, 1 for the rest (5 for a dived Submarine). Before 2026-11-16 the tanks were Battleship and Carrier 99, Destroyer and Submarine 80, Landing Craft 70 and Torpedo Boat 50: Destroyers, Landing Craft and above all Torpedo Boats went much further than the real ones.

| Unit | Fuel | Per day | Real basis |
|---|---|---|---|
| Infantry, Assault Infantry, Mortar Team | 50 | — | On foot: no fuel to run out of |
| Recon | 50 | — | Jeep and M8 armored car, 450–560 km |
| Halftrack | 45 | — | M3 and Sd.Kfz. 251, about 300 km |
| Supply Truck | 50 | — | GMC CCKW about 480 km, Opel Blitz about 410 km: capped at 50 |
| Mobile AA | 43 | — | Halftrack-mounted (M16, Flakvierling), about 280 km |
| Artillery, Flak Gun | 40 | — | Towed by trucks or prime movers, 250–480 km |
| Rocket Artillery | 38 | — | Truck- or tank-mounted launchers, about 230 km |
| Tank Destroyer | 33 | — | M10 (diesel) about 300 km, StuG III about 155 km |
| Medium Tank | 30 | — | Sherman and Panzer IV, about 190–210 km |
| Light Tank | 28 | — | M5 Stuart and Panzer II, about 160–200 km |
| Heavy Tank | 20 | — | Tiger and Churchill, about 120–145 km: famously thirsty |
| Fighter | 90 | 5 | Short-legged single-seaters (Spitfire, Bf 109): 1–3 hours aloft. Raised from 80 on 2026-11-15 to meet the range rule below |
| Bomber | 70 | 4 | Developer's balance call: first half the old tank (50), raised to 70 on 2026-11-14 at the developer's request. The daily burn was 8, the heaviest of any aircraft, until it was halved to 4 later on 2026-11-14 at the developer's request, so Bombers can stay out longer on long runs such as Iwo Jima's from the Marianas airfield |
| Transport Aircraft | 99 | 3 | C-47 and Ju 52: economical, about 8 hours aloft |
| Dive Bomber, Torpedo Bomber | 70 | 5 | SBD, TBF, D3A, B5N: about 1,600–1,800 km |
| Supply Ship | 99 | 1 | Fleet oilers carried fuel for a whole task force. It doesn't refuel itself: two side by side refuel each other |
| Submarine | 68 | 1 (10 dived) | Long-ranged on the surface; batteries only last a day or two dived. Since 2026-11-20, at the developer's request, the dived burn is doubled from 5 and the tank was halved from 90 to 45; on 2026-12-15, again at the developer's request, the tank went up by half to 68 (67.5 rounded up). A full tank lasts 6 days dived without moving, about 4 if it moves its full 5 each day, so a submarine still has to surface, and be seen, to stay out. On the surface at full speed it now outlasts a Destroyer (11 days against 9), though not a Carrier |
| Carrier | 85 | 1 | See the naval table above |
| Battleship | 80 | 1 | See the naval table above |
| Destroyer | 65 | 2 | Notoriously thirsty: refuelled at sea every few days |
| Landing Craft | 35 | 1 | LCTs were short-ranged coastal craft |
| Torpedo Boat | 20 | 2 | PT boats and E-boats: fast coastal raiders that went out at night and were back by morning |

**Moving burns more for aircraft:** every aircraft spends 2 fuel per tile flown (`fuelPerMove`), on top of its daily burn (05-supply-transport §1). Land units and ships spend 1 per movement point.

**Range rule for Fighters and Bombers** (since 2026-11-15, at the developer's request): a full tank must cover **two days of full movement out from an airfield and two days back**. That is four full moves at 2 fuel a tile, plus three nights' daily burn away from the airfield (it burns nothing the night it's home). Fighter: 4 × 9 × 2 + 3 × 5 = 87, so its tank is 90. Bomber: 4 × 7 × 2 + 3 × 4 = 68, within its 70. Dive and Torpedo Bombers (63) already meet it too. An engine test flies the trip for both. A map's air range multiplier (05-supply-transport §5a) scales move, tank and daily burn together, so the rule holds on every map; the same test flies it at ×2 and ×2.5.

**Ammo:** Fighters and Bombers carry **2** rounds of ammo (was 9), at the developer's request: they were too strong. A sortie is one or two attacks, then back to an airfield (or, for Fighters, a Carrier) to rearm. The **Dive Bomber** carries **1** bomb (2 until 2026-11-14, reduced at the developer's request): one strike per sortie, like the Torpedo Bomber.

### Reasoning behind the main choices

- **Tank ladder:** Light (6k, fast, scouting armor) → Medium (8k, the workhorse, like the original's basic tank) → Heavy (15k, slow, thirsty, like the original's medium tank). The jump to Heavy is deliberately steep so it stays rare.
- **Tank Destroyer** costs a bit more than a Medium Tank and beats it, but has no machine gun and weaker defense, so cheap Infantry or Mortars can wear it down.
- **Mortar Team** costs the same as Assault Infantry: half the price of Artillery, with shorter range, little ammo and foot movement, but it can go where vehicles can't and ride in transports.
- **Recon** keeps the original's high movement and vision; it's the scouting unit for fog of war (19-fog-of-war).
- **Halftrack** stays unarmed for now; it is a troop transport, not a fighter.
- **Halftrack and Supply Truck (2026-11-27, at the developer's request).** The Halftrack did the original's APC job: carry one foot unit and resupply its neighbors. In the war, front-line fuel and ammunition went forward in ordinary trucks (the Red Ball Express's GMCs, the Opel Blitz, Lend-Lease Studebakers), while half-tracks mostly carried infantry alongside the tanks. So the jobs are split: the **Halftrack** only carries troops, with one more square of movement (7, the Light Tank's) for keeping up with the armor; the **Supply Truck** only resupplies. Like the Supply Ship it carries **5 supplies** in its ammo count and refills them on its own (or an ally's) city, factory or HQ, so a column far from home has to drive back. It's cheaper than the Halftrack (4,000), unarmored and on wheels, so it's slow off the roads and in forest and hills. It never resupplies ships: trucks never refuelled ships in the war, which took on fuel in port or from oilers at sea.

## 9. Unit stat schema (for data files)

Every unit type in the data files defines:

- `id`, display name, category (land / air / naval)
- `cost`
- `movePoints`, `movementType` (foot, heavyFoot, wheels, tracks, air, sea, landingCraft; costs per terrain in 02-terrain)
- `vision`, and `airVision` (how far it sees enemy aircraft; only the Radar Station has one, 19-fog-of-war §2a)
- `maxFuel`, `fuelPerDay` (air and naval), `fuelPerMove` (fuel per movement point; 2 for aircraft, else 1)
- `primaryWeapon` + `maxAmmo` (may be none)
- `supplyLoads`: resupplies a supply unit can hand out before refilling at a property, kept in its ammo count (the Supply Ship's and Supply Truck's 5; 05-supply-transport §3b)
- `cityLoads`: how many times a supply unit can fill a city, on maps where cities run out (the Supply Truck's 2; 05-supply-transport §3c)
- `secondaryWeapon` (unlimited ammo; may be none)
- `attackRange` (min–max; direct = 1–1)
- `canMoveAndFire` (false for all indirect units)
- `canCapture`
- `neverBuilt`: placed only by a scenario, never offered at a property (the Radar Station)
- `transport`: capacity and allowed unit types (if any)
- `specialActions`: e.g. resupply, airDrop, dive, unloadOnBeach
- Per-nation art references (sprite keys), used to apply the availability rule

All values pass through the modifier layer (master doc section 7).

## 10. Open questions

- Tuning the v0 stats through playtesting.
- Movement type list and terrain costs (02-terrain).
- Damage chart, including vs. fortifications and obstacles (03-combat).
- Can Heavy Tank fuel use or Rocket Artillery fragility be expressed through existing stats, or do they need special rules?
- Which nations get art for which unit types (full matrix), especially Axis naval units and Allied heavy armor. Decided so far: the US has no Heavy Tank; Germany has no Battleship, Landing Craft, Carrier, Dive Bomber or Torpedo Bomber; Japan has no Heavy Tank; the Soviet Union has no seagoing ships, Dive Bomber or Torpedo Bomber, and only one boat, the Volga armored boat as its Landing Craft (since 2026-11-19, 08-art-pipeline §17).
