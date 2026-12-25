# Topic Doc 14: Pacific Scenarios

**Status:** five Pacific maps built (v0): Iwo Jima, The Slot, Midway, Guadalcanal and Ten-Go. Balance untested. Leyte Gulf (§7) designed but not to be built: too close to Ten-Go.
**Last updated:** 2026-12-05 (§4 Guadalcanal: air range ×2.5, the Tokyo Express)
**Depends on:** 00-master-design.md §6 and §8, 01-units.md, 04-economy-production.md §8 (victory conditions), 05-supply-transport.md (landings), 08-art-pipeline.md (Japanese art).

---

## 1. Iwo Jima (`iwo-jima`)

![Overview](maps/iwo-jima.png)

Army green properties are US, red Japanese. The inner mark shows the kind: yellow factory, white airfield, cyan port, black HQ. Dark squares are starting units.

### The history it follows

On 19 February 1945 the US 3rd, 4th and 5th Marine Divisions landed on the black volcanic sand of Iwo Jima's south-east coast. The island was wanted for its airfields, halfway between the Marianas and Japan. General Kuribayashi had given up defending the beaches: his 21,000 men waited in bunkers, caves and tunnels from Mount Suribachi to the northern plateau, to make the invasion as slow and costly as possible. Suribachi fell on 23 February, when the flag went up on its summit. The fighting through the northern ridges (the "Meat Grinder" round Hill 382, Turkey Knob and the Amphitheater) lasted until 26 March.

### Area and scale

- **36 × 26 squares**, about 300 m each. North is up. The island runs from Mount Suribachi at the south-west tip to Kitano Point and Tachiiwa Point in the north-east, about 27 squares long.
- The outline is a polygon traced from the real map in `tools/maps/iwo-jima.mjs`. The neck behind the landing beaches is 3 to 4 squares wide, as the real one was under a kilometre.
- **The US anchorage** is a block of land in the south-east corner. It stands for the transport area offshore, which the game can't show as ships that build units, and for the Marianas, where the bombers flew from: it holds the US HQ, a Factory, a Port and an Airfield. (It had a second Port, in its south-west corner, until 2026-11-14, when it was removed at the developer's request to cut US income.) No US unit starts on it. The fleet itself is real ships offshore (below). An anchorage Airfield standing in for the carriers was removed on 2026-11-09 when real Carriers arrived; **since 2026-11-14, at the developer's request, it's back as the Marianas airfield**, so Bombers have somewhere to refuel and rearm. It's in the anchorage's north-west corner (28,19), about 13 squares (two Bomber turns) from the nearest manned bunker. It's about 12 squares, two Landing Craft turns, from the beaches.

### Places

| | US | Japan |
|---|---|---|
| HQ | The anchorage | Kuribayashi's command post near Kitano Point |
| Factory | The anchorage | The supply depot north of Motoyama |
| Airfields | The anchorage (stands for the Marianas) | **No. 1** (objective), **No. 2** (objective), No. 3 (unfinished, north-east) |
| Ports | One at the anchorage | none |
| Cities | | **Mount Suribachi's summit** (objective), Motoyama, Nishi, Kita |

- **Mount Suribachi's summit is a City,** standing for the observation post on the crater rim, so it can be captured: taking it plays the capture scene with the US flag going up, as on 23 February. It's ringed by Hills and bunkers.
- **Income:** the US starts with 4 properties (4,000 a day), Japan with 9 (9,000 a day). Japan had 11 until 2026-11-14, when a third of its cities (Minami and Higashi, two of its six) were removed at the developer's request, to cut its income. US income is kept low by giving the anchorage few properties, not by a special rule: the second Port was removed on 2026-11-14 for this. Japan was cut off and short of everything; its income lets it replace losses slowly, but its starting army does most of the fighting.

### Terrain

- **Black sand beaches** (Beach) along the whole south-east coast from Suribachi to the East Boat Basin, and along the west coast below the plateau. The north coast is cliffs (Hills).
- **Mount Suribachi**: Hills round the summit, with bunkers on its flanks.
- **The airfields** sit across the middle of the island, with their runways running on as open ground and a road linking them to the villages.
- **The Motoyama plateau and the northern ridges**: Hills (Hill 382, Turkey Knob, the Amphitheater, Hill 362A, Nishi Ridge), broken ground of ash and rock (Rubble) and scrub (Forest). Hills stop vehicles (02-terrain), so tanks have to find the gaps and the roads, as they did.
- **Bunkers** (31): a beach line of pillboxes one square inland all along the south-east landing beaches, above the west beach by Airfield No. 1 and above the East Boat Basin; more on Suribachi, round both airfields and all through the north. Never on the sand. (20 until 2026-11-14, when the beach line was added.)

### Starting forces

**Since 2026-11-14 (at the developer's request) the US starts entirely afloat**, with no one ashore, and Japan is dug in harder, so the player has to bombard the beach line with Battleships and bombers before landing. Rushing the Landing Craft in on day 2 against a full garrison costs the first waves.

- **US** (6,000 funds), all at sea south-east of the island:
  - **Bombardment group:** three Battleships, each starting within its 6-square reach of a manned beach bunker, and two Destroyers.
  - **A Supply Ship** among them (19,19), since 2026-12-25 at the developer's request, within one move of every Battleship: it refuels, rearms and repairs the bombardment group on the gun line, where before every ship had to sail back to the anchorage's one Port (05-supply-transport §3a).
  - **Two Carriers**, each carrying two Dive Bombers (at 26,15 and 24,16), close enough for their Dive Bombers to reach a beach bunker on day 1. No Torpedo Bombers: Japan has no ships here. Each Dive Bomber has only 1 bomb before it has to land on a Carrier to rearm.
  - **Two Bombers** already over the sea, standing for the B-24 raids flown from the Marianas before the landing. They have two bombs each and fly back to the anchorage Airfield (the Marianas) to refuel and rearm: about two turns each way, so each Bomber strikes roughly once every four days. The US can build more aircraft there too.
  - **The landing force, all aboard six Landing Craft**, two units each: five Infantry, three Assault Infantry, two Medium Tanks, an Artillery and a Supply Truck. The craft start more than 6 squares (a Landing Craft's move) from every beach, so none can land on day 1: day 1 is bombardment and the approach, and the first troops go ashore on day 2 at the earliest (and can't act until day 3, 05-supply-transport §8).
  - **No Japanese gun can reach any US ship or aircraft at the start**, so the first strike is the US's.
- **Japan** (3,000 funds), 40 units, its foot soldiers almost all in bunkers:
  - **Mount Suribachi:** two Infantry, a Mortar and two Artillery, one of them on the summit.
  - **The beach line:** a manned pillbox behind every stretch of sand (eight Infantry and two Assault Infantry in all, including the west beach and the East Boat Basin), with two Mortars and four Artillery behind them. **Every beach on the island is next to a manned bunker or within range of a Japanese gun**, so there's no quiet stretch of sand to land on instead.
  - **The airfield line and the neck:** three Infantry, Assault Infantry, a Mortar and a Flak Gun.
  - **The northern main line:** four Infantry, Assault Infantry, two Rocket Artillery, an Artillery, a Mortar and a Flak Gun.
  - **Baron Nishi's 26th Tank Regiment** near Airfield No. 2: two Medium Tanks and a Light Tank.
- Until 2026-11-14 the US first wave (four Infantry, two Assault Infantry, two Medium Tanks) started ashore on the beaches, with two Battleships, two Landing Craft and three more units at the anchorage, against 23 Japanese units and 20 bunkers.

### Build lists

- **US**: every unit except the Heavy Tank: land, air and naval, the Supply Ship included since 2026-12-25 (at the developer's request). AI vs AI results didn't change (seeds 1 to 12, Skirmish and campaign: Japan holds out to day 18 every time, as before).
- **Japan**: Infantry, Assault Infantry, Mortar Team, Light and Medium Tanks, Artillery, Rocket Artillery and Flak Gun. No aircraft or ships (none reached the island), no Heavy Tank (Japan fielded none, 01-units §1).

### Victory

- **The US** wins by capturing **Mount Suribachi's summit and Airfields No. 1 and No. 2** (`captureProperties`), or Japan's HQ.
- **Japan** wins by still being in the game when **day 18** starts (`surviveDays`), or by capturing the US HQ at the anchorage. (Day 15 until 2026-11-14: three days were added for the bombardment and the landing, which used to be done before day 1.)
- Rout is on: a side that loses every unit loses. Resign is always available.

### Weather

- Clear all game (the default). The real battle had rain on some days; rain exists since 2026-11-17 (12-weather §3a) but isn't forecast here.

### How it's made

- `tools/maps/iwo-jima.mjs` builds the scenario file from the island polygon and lists of features, properties and units. Rerun it after editing; `tools/maps/overview.mjs iwo-jima` redraws the picture above.
- Tests (`tests/scenario.test.ts`, "Iwo Jima") check the nations, the objectives and their owner, the day-18 rule, Suribachi's place and hills, that the US starts entirely at sea with every soldier and tank aboard a Landing Craft, that no Landing Craft can reach a beach on day 1, that every beach is next to a manned bunker or under a Japanese gun, that no Japanese gun reaches a US ship or aircraft at the start, that each Battleship can shell a manned bunker on day 1 without moving, the two Carriers with their Dive Bombers, the Supply Ship within a move of every Battleship and on the US build list, the anchorage Airfield (the Bombers can fly home to it, a Bomber from it reaches a manned bunker in two turns, and no Japanese gun reaches it), that the Dive Bombers and Bombers can reach a manned bunker on day 1, the Japanese in bunkers, Japan's build list, and that US tanks can drive from the beaches to Japan's HQ.

## 2. The Slot (`the-slot`)

![Overview](maps/the-slot.png)

Same key as above: army green properties are US, red Japanese, grey neutral.

### What it is

An island campaign in the style of the Solomons, **not a historical map**. The US holds the south, Japan the north, with the same islands and the same forces: the north is the south turned 180° about the centre square, so neither side has a better position. Only moving first differs, and no unit starts within reach of an enemy, so the first player can't open with a strike.

### Area

- **29 × 37 squares**, north up. The odd size gives the map a centre square for the central airfield.
- **The Slot**: a channel of open sea down the middle, between two chains of islands, from one side's HQ island to the other's. No reefs, so ships move at full speed, but it runs right past the central airfield, so it's exposed to air attack. It splits into two passages round the central island.
- **The flanks**: open ocean east and west of the chains, with scattered Reefs (ships pay 2 to cross one). Room for carriers to work round the side and strike from out of the Slot's line.

### Places (each side; the other side's are the same turned round)

| Place | Where (US) | Properties |
|---|---|---|
| HQ island | The south end, across the Slot's mouth | HQ, Factory, City, and two Ports facing up the Slot (the major port) |
| Secondary city | The western chain | Two Cities |
| Forward port | The eastern chain | Port, City |
| Airstrip outpost | An islet in the south-west ocean | Airfield, the side's only one at the start |

- Each side's secondary city faces the enemy's forward port across the map: the US city and Japan's forward port are both on the western chain, Japan's city and the US forward port both on the eastern.
- **The neutral centre**: the central island in the middle of the Slot, with an **Airfield** on the centre square and two Cities; from there aircraft reach both halves. Two **anchorages**, neutral Ports on islets out on the west and east flanks level with the centre, each the same distance from both HQs. Taken by Infantry put ashore, they refuel and repair ships far from home (04-economy §5).
- **Income:** each side starts with 10 properties; 5 are neutral.

### Starting forces (each side)

- **Fleet:** two Carriers, one out on each flank ocean, each with a Destroyer escort and a Fighter aboard, plus a Dive Bomber on one and a Torpedo Bomber on the other. At the mouth of the Slot: two Battleships, two Destroyers and two Torpedo Boats. Two Landing Craft off the ports, each with two Infantry aboard.
- **Garrisons:** the HQ island has two Infantry, a Medium Tank, an Artillery and a Mobile AA; the secondary city two Infantry and a Flak Gun; the forward port an Infantry and an Artillery; the airstrip an Infantry.
- **Cruisers:** the concept called for four cruisers and some destroyers. The game has no Cruiser: our Destroyer already plays the original's Cruiser role (anti-air, hunts submarines), so the four cruisers are four Destroyers, and the destroyers' torpedo work is done by two Torpedo Boats.
- **Funds:** 5,000 each.

### Build lists

- The same for both: every unit except the Heavy Tank, which Japan never fielded (01-units §1). The Supply Ship is on the list since 2026-11-16 (05-supply-transport §3a); AI vs AI results didn't change.

### Victory

- Capture the enemy's HQ, or rout them (the standard conditions). Resign is always available.

### How it's made

- `tools/maps/the-slot.mjs` builds the scenario file. Every island, property and unit is written once, for the south and the centre, and stamped again turned round for the north, so the map can't drift out of symmetry. Rerun it after editing; `tools/maps/overview.mjs the-slot` redraws the picture.
- Tests (`tests/scenario.test.ts`, "The Slot"): the map, units and owners rotate onto each other exactly; the US is in the south and Japan in the north with the same build lists; each side has its HQ island ports, city, forward port and airstrip; the neutral airfield is on the centre square and the anchorages are the same distance from both HQs; the Slot has no reefs and ships can sail it from port to port; the starting fleets match; the Carriers start on the flanks with their aircraft; and nothing can strike an enemy on day 1.

### Known gaps

- Balance is a first guess, especially the size of the starting fleets against 5,000 funds and the value of the central airfield.
- Since 2026-11-13 the Greedy AI uses Landing Craft, Transport Aircraft and Carriers (09-ai §4b), so against the computer the islands do change hands. Since milestone 17 (09-ai §4c) it lands in waves with warship escorts and keeps a garrison at home; AI vs AI games on The Slot end by day 54.

## 3. Midway (`midway`)

![Overview](maps/midway.png)

Same key as above: army green properties are US, red Japanese.

### The history it follows

In June 1942 Japan sent four carriers (Akagi, Kaga, Sōryū and Hiryū, Admiral Nagumo's Kido Butai) to strike Midway ahead of an invasion, with Admiral Yamamoto's battleships far behind and the invasion transports coming from the south-west. US codebreakers had read the plan, and three US carriers (Enterprise, Hornet and Yorktown) waited north-east of the atoll at "Point Luck". On 4 June Japan struck Midway at dawn. Midway's own aircraft attacked the carriers and achieved nothing. While Nagumo's aircraft were landing and rearming, US dive bombers sank Akagi, Kaga and Sōryū in a few minutes; Hiryū struck back and crippled Yorktown before it was sunk in turn, and the submarine I-168 finished Yorktown off. Japan called off the invasion.

### Area and scale

- **40 × 28 squares** of open ocean, about **30 nautical miles a square**, north up. The scale is set by carrier aircraft: a Dive or Torpedo Bomber launched from a Carrier flies 6 and attacks the next square, so a strike reaches about 7 squares, roughly the real 200 miles.
- **Midway atoll** is drawn far larger than life (in truth it's about 6 miles across, under a square): a ring of Reef round a lagoon, open to the south by a channel between its two islands. **Sand Island** to the west has the Marine command post (a City) and the harbor and seaplane base (a Port); **Eastern Island** to the east has the airstrip (an Airfield). Both have Bunkers and beaches all round, so the invasion can come ashore anywhere. Ships cross the reef at double cost.
- **Kure Atoll**, a reef and sandbar two squares west-north-west of Midway, on the invasion's way in.
- **The Northwestern Hawaiian Islands**: a broken chain of reefs and sandy islets from Midway towards Pearl Harbor (Pearl and Hermes Reef, Lisianski, Laysan, Maro Reef, French Frigate Shoals), much compressed.
- **The bases**: Japan's in the south-west corner stands for the forward bases at Wake and Saipan, the US base in the south-east corner for Pearl Harbor. Both are far closer than the real ones; like Iwo Jima's anchorage they give each side an HQ, a Factory, a Port and a City.

### Places

| | US | Japan |
|---|---|---|
| HQ, Factory, Port, City | Pearl Harbor (south-east corner) | Wake and Saipan (south-west corner) |
| Midway | **The command post** (City, objective), the harbor (Port), **the airstrip** (Airfield, objective) | none |
| Airfields | Midway's only | **none**: Japan's carrier air groups were irreplaceable, and it can only build aircraft once it takes Midway's airstrip |

- **Income:** 500 per property (`incomePerProperty`, half the usual), so reinforcements are a trickle and the starting fleets do the fighting. The US starts with 7 properties, Japan with 4; both start with 2,000.

### Starting forces

Each Carrier's two aircraft stand for its whole air group (a real carrier held about 60).

- **Japan, the Kido Butai**, north-west of Midway: four Carriers, Akagi (Fighter, Torpedo Bomber), Kaga (Dive Bomber, Torpedo Bomber), Sōryū (Fighter, Dive Bomber) and Hiryū (Dive Bomber, Torpedo Bomber); two Battleships (Haruna, Kirishima) and three Destroyers (the cruisers Tone and Chikuma and the screen; the game has no Cruiser, as in The Slot). Every Carrier can strike Sand Island on its first turn without moving. Torpedo Bombers can't hit land, so they are the reserve kept for ships, as Nagumo's was.
- **Japan, the Main Body**: Yamamoto's battleships, two Battleships and a Destroyer, far to the north-west, two days behind.
- **Japan, the invasion force**, south-west of Midway, more than two days' sailing away: three Landing Craft carrying four Infantry and two Assault Infantry, a Battleship and two Destroyers. The submarine **I-168** waits between Pearl Harbor and Midway. One Infantry holds the home base.
- **Japan, the submarine cordon** (added 2026-11-20 with fog): two Submarines on the line between Pearl Harbor and Midway, south of Point Luck. The real cordon was meant to catch the US carriers sailing out from Pearl Harbor and reached its line on 3 June, after they had passed. Here it starts out of sight of the US carriers and can't find them on day 1, but it watches the route from Pearl Harbor and can go looking.
- **The US carriers** at Point Luck, north-east of Midway: Enterprise (two Dive Bombers: its dive bombers sank Akagi and Kaga), Hornet (Fighter, Torpedo Bomber: Torpedo 8 found the enemy first and was cut down) and Yorktown (Dive Bomber, Torpedo Bomber), with three Destroyers for their cruisers and destroyers.
- **Midway**: its own air group on Eastern Island, a Fighter, a Bomber (the B-17s), a Dive Bomber and a Torpedo Bomber (the new Avengers); the 6th Marine Defense Battalion, three Infantry in the bunkers and the command post, an Artillery (the coastal guns) and a Flak Gun; a Torpedo Boat (the PT boats) in the harbor. Two Submarines on picket: Nautilus north-east of the Japanese carriers, another on the invasion's way in. One Infantry holds Pearl Harbor.

### Fog of war (since 2026-11-20)

At the developer's request, **the map is always played in fog of war** (`settings.fogOfWar`, 19-fog-of-war §1, as on the Battle of Britain and Ten-Go), because the real battle was decided by who found whom first. Nothing else about fog is special here; the setup is arranged so the rules give the history:

- **At the start neither side sees a single enemy unit** (a test checks).
- **The US knows where to look.** Its codebreakers had read the plan, so the briefing says the Kido Butai comes from the north-west, and on day 1 the submarine Nautilus (and Midway's aircraft, standing for the PBY Catalinas that sighted the carriers at dawn) can reach sight of a Japanese Carrier (a test checks).
- **Japan doesn't know the US carriers are there.** No Japanese ship or aircraft can get a US Carrier into its sight on day 1, whatever it does (a test checks). It has to search, with Fighters (move 9, vision 2), Destroyers and its submarine cordon, as Nagumo's cruiser floatplanes did, late.
- **The dawn strike needs a spotter.** A unit can only attack an enemy it can see (19-fog-of-war §5), and from where they start Japan's ships can't see Midway's defenders. Bunkers are terrain and can be bombed blind, but to hit the guns and aircraft on the islands, fly a Fighter over first (or send a Destroyer in), then strike with the bombers.
- **The dilemma is Nagumo's.** Every aircraft Japan sends at Midway isn't searching for the US carriers or guarding its own, and a Carrier that launched can't move that turn (05-supply-transport §10). A US Carrier can close to striking range unseen and launch the next turn at a Carrier it found on day 1, which, if it launched, is still there.

### How the opening works

- **The US moves first**, as on every built-in map (the first player is army green, 08-art-pipeline §12; the engine always starts with the first player). Its day-1 turn stands for the night before the battle and the dawn searches: Midway's aircraft can scramble or head out, the carriers can close in or wait. Japan's first turn is the dawn strike on Midway.
- **Nothing can reach either side's Carriers from where the units start**, and Midway's aircraft and PT boats can't reach the Japanese ones. Each US Carrier is one move from striking range of a Japanese Carrier.
- **Whoever closes in first is exposed**, from the carrier rules (05-supply-transport §10) with no special rule: a Carrier either moves or launches in a turn, so a Carrier that sails into striking range can't launch until its next turn, and the other side's Carriers, if they still have aircraft aboard, strike first. An aircraft that has struck has to fly back and land, and can't launch again the turn it lands. So a Japanese Carrier that sent its aircraft at Midway is empty for two turns: the moment the US dive bombers caught Nagumo in, which the players can now recreate or avoid.

### Build lists

- Both sides: every unit except the Heavy Tank, which neither fielded (01-units §1). Japan has no airfield, so in practice it builds land units and ships until it takes Midway's airstrip. The Supply Ship is on both lists since 2026-11-16 (05-supply-transport §3a): it lets Japan's fleet, whose base is in the far corner, refuel at sea. AI vs AI results didn't change.

### Victory

- **Japan** wins by capturing **Sand Island's command post and Eastern Island's airfield** (`captureProperties`), or the US HQ.
- **The US** wins by still being in the game when **day 12** starts (`surviveDays`), or by capturing Japan's HQ. Sinking Japan's carriers ends any hope of the invasion, but there's no "sink these units" victory condition, so holding out stands in for it.
- Rout is on. Resign is always available.

### Weather

- Clear all game. Fog of war is always on (above). The real Kido Butai approached under a weather front on 2 and 3 June, before the game starts; the morning of 4 June was clear, so there's no rain.

### How it's made

- `tools/maps/midway.mjs` builds the scenario file; `node tools/maps/midway.mjs --reach` also lists every unit an enemy could attack on its first turn, for tuning. `tools/maps/overview.mjs midway` redraws the picture above. The overview now colors properties and units by side (Allies green, Axis red) instead of by player order.
- Tests (`tests/scenario.test.ts`, "Midway") check the nations and order, the objectives and their owner, the day-12 rule, the atoll's two islands inside the reef, Japan's four Carriers north-west of Midway each able to strike Sand Island, the three US Carriers north-east with two aircraft each, that nothing can attack an enemy Carrier from where it starts, that each US Carrier is one move from striking range, Midway's air group, the invasion force's distance, that Japan has no airfield, and the build lists. Since 2026-11-20 also: fog always on; no enemy unit in sight of either side at the start; no Japanese unit can find a US Carrier on day 1; Nautilus can find a Japanese Carrier on day 1; the submarine cordon south of Point Luck. The AI tests play it AI vs AI to a finish: every game ends by day 12.

### Known gaps

- **Both home Ports open onto the sea since 2026-12-25.** Until then a Beach square shut each one in, so no ship but a Landing Craft could leave or enter (02-terrain §3). AI vs AI (seeds 1 to 30, before → after): in Skirmish the US wins 9 → 27, because the computer's Japanese ships now sail home for fuel and repairs instead of pressing on (opening only the US Port changes almost nothing, 10); in the campaign, where Japan plays its map plan, the US wins 11 → 8.
- **Balance is a first guess**, especially the day-12 limit, half income, and the strength of Midway's air group. AI vs AI (2026-11-20, seeds 1 to 30): without fog the two sides were even (5 and 5 in seeds 1 to 10); with fog alone the US won 9 of 10, since it moves first and knows where to look while Japan searches blind, as in the real battle. With the submarine cordon the US wins 25 of 30 and Japan 5 (days 8 to 12). Playing Japan yourself is the real test: a human who scouts before striking does better than the Greedy AI.
- **No search aircraft.** The PBY Catalinas and the cruiser floatplanes that did most of the real searching have no unit; Fighters, Submarines and Destroyers search instead. Midway's radar, which saw the Japanese strike coming, isn't shown either: the Radar Station (01-units §2a) has only British art.
- **The Greedy AI doesn't hold objectives it must defend.** It garrisons only its HQ island (09-ai §4c), so as the US it ships Midway's Marines away in a Landing Craft and Japan walks in. Playing Japan against the computer is easy for now; playing the US against the computer, or hot-seat, is the better test.
- Carriers carry 2 aircraft, so each stands for a whole air group, and there's no combat air patrol: Fighters only shoot down aircraft that end their move nearby.

## 4. Guadalcanal (`guadalcanal`)

![Overview](maps/guadalcanal.png)

Same key as above: army green properties are US, red Japanese, grey neutral. Built 2026-11-16 at the developer's request, as the map for the new Supply Ship (05-supply-transport §3a).

### The history it follows

On 7 August 1942 the 1st Marine Division landed on Guadalcanal and took the airfield Japan was building at Lunga Point, which became Henderson Field. Two nights later, at Savo Island, Japanese cruisers sank four Allied cruisers, and the US transports sailed away half unloaded. For six months both sides fed the island from the sea: the US by day, under the cover of Henderson's aircraft (the "Cactus Air Force"), Japan by night, with destroyers running troops and supplies down the Slot from the Shortlands (the "Tokyo Express"). So many ships went down off Lunga Point that the water became Ironbottom Sound. In mid-October the battleships Kongō and Haruna shelled Henderson Field for an hour and a half, and on 24 and 25 October the Sendai Division, after cutting a trail through the jungle (the Maruyama Road), attacked the perimeter from the south at Edson's Ridge while another force attacked across the Matanikau. Both attacks failed. Japan evacuated the island in February 1943.

### Area and scale

- **42 × 24 squares**, about 5 km each, north up.
- **Guadalcanal**'s north coast is drawn about to scale, from Cape Esperance at the west tip to Koli Point: Tassafaronga's beaches, Kokumbona, Point Cruz, the Matanikau River, Lunga Point with Henderson Field, the Lunga River, Edson's Ridge south of the airfield (Ridge terrain, 02-terrain §4b), and the Tenaru. The coast track is a road, bridged over the Matanikau and the Lunga. Jungle (Forest) and mountains (Hills) fill the interior down to the south coast. **There is no port on Guadalcanal**, as there wasn't: ships unloaded off the beaches.
- **Ironbottom Sound** lies between Guadalcanal and the **Florida Islands**, with **Tulagi**'s anchorage and PT-boat base on their south shore. **Savo Island** sits at the sound's western mouth.
- **The Slot** is pulled in: it really runs north-west for about 500 km, and here it comes in from the west, between **Santa Isabel** (with Rekata Bay) along the top and the **New Georgia** islands at the bottom left, past the **Russell Islands**. **Malaita** is in the north-east corner.
- **The two bases** are far closer than the real ones, as on Midway: Japan's, at the far end of the Slot on the west edge, stands for the Shortlands, Buin and Rabaul; the US base in the south-east corner for Espiritu Santo and Nouméa. Lunga Point is more than three days' Destroyer sailing from Japan's port and more than two from the US base's.

### Places

| | US | Japan | Neutral |
|---|---|---|---|
| Base | HQ, Factory, Port, Airfield, City (south-east corner) | HQ, Factory, Port, Airfield, City (west edge) | |
| Guadalcanal | **Henderson Field** (Airfield, the objective), Lunga (City, the perimeter) | Kokumbona (City) | Koli Point (City) |
| Elsewhere | Tulagi (Port) | | Rekata Bay on Santa Isabel (Port), half way down the Slot |

- **Income:** 500 per property (`incomePerProperty`, half the usual), as on Midway, so the starting forces do most of the fighting and a Supply Ship (10,000) is a real choice. The US starts with 8 properties (4,000 a day), Japan with 6 (3,000).

### Why it's about supply

- **The US has no port on the island.** Its ships refuel at Tulagi, one at a time, two days from its base, or at its Supply Ship off Lunga Point.
- **Japan's ships are four or five days from home.** Its convoy's destroyers have already come down the Slot and start short of fuel (36 of 65), with their Supply Ship a day's sailing away. Rekata Bay is a neutral port half way down the Slot for whoever puts infantry ashore to take it.
- **Land units need it too.** A Supply Ship next to the shore refuels and rearms the troops on the beach. One US Marine battery starts on the beach at Lunga Point with 2 shells left, next to the US Supply Ship, whose Supply action can refill it on day 1 (since 2026-12-15 nothing refills it on its own at turn start, 05-supply-transport §3).

### Starting forces (mid-October 1942)

- **US** (3,000 funds), moving first:
  - **Henderson Field:** a Fighter on the airfield and a Dive Bomber beside it (Marine Wildcats and Dauntlesses).
  - **The perimeter:** four Infantry (two in bunkers on the Matanikau line, one at Lunga, one on Edson's Ridge), Assault Infantry, a Mortar, two Artillery short of shells (3 and 2), a Light Tank and a Flak Gun (the 90mm guns by the airfield).
  - **Off Lunga Point:** the Supply Ship (the cargo ships unloading), a Landing Craft with two Infantry (the Army's 164th Infantry, which landed on 13 October), and two Destroyers.
  - **Coming up the channel:** a Battleship (Washington) and a Destroyer.
  - **Tulagi:** two Torpedo Boats (PT boats) and an Infantry.
  - **The base:** a Bomber (B-17s) and an Infantry.
- **Japan** (3,000 funds):
  - **West of the Matanikau** (Kokumbona and Point Cruz): four Infantry, Assault Infantry, a Light Tank, a Mortar and two Artillery (the 150mm howitzers called "Pistol Pete"), the guns within range of the Matanikau bunkers.
  - **In the jungle south of the perimeter** (the Maruyama Road): three Infantry, Assault Infantry and a Mortar, two to four squares from Henderson Field.
  - **East, towards Koli Point:** two Infantry.
  - **The Tokyo Express**, off the Russells: two Destroyers short of fuel, two Landing Craft (Infantry and Artillery; Infantry and Assault Infantry) and a Supply Ship.
  - **The bombardment force**, north of Savo: two Battleships (Kongō and Haruna) and a Destroyer, out of gun range of Henderson Field but one day's sailing from it, so they close in on Japan's first turn and can fire on its second.
  - **A Submarine** on the US supply route between the base and Guadalcanal, as I-19 and I-26 were.
  - **The base:** a Fighter and a Bomber (Zeros and Bettys, a long flight from the island) and an Infantry.

### The Tokyo Express

Added 2026-12-05 at the developer's request: Japan stopped sending troops to the land fight after its first convoy. Its two starting craft were sunk off Lunga by day 4, and on 500 a property it couldn't afford another (12,000) until day 8 to 14, four or five days' sailing from the island (09-ai §4q). The real Tokyo Express ran destroyers down the Slot nearly every night, from bases beyond the map.

- **Every other day, days 3, 5, 7, 9 and 11,** a Landing Craft arrives for Japan at the start of its turn, off the Russells where its starting convoy is (an arrival, 23-survival §5a). It carries 2 units: Infantry and Infantry, except a Mortar on day 5 and an Artillery on day 9. That's 10 units over the game, against Japan's 16 on the island at the start.
- **The US sees it coming:** arriving units can't act that turn, so a convoy lands on Japan's next turn at the earliest. Every arrival square is a day's sailing from a Guadalcanal beach. The game names each one as it appears ("Tokyo Express: Japan Landing Craft arrived"); there's no forecast line, as there is for Survival waves.
- **It goes home:** once empty, the craft turns for home and leaves from the nearest map edge (23-survival §5c), as the destroyers ran back up the Slot before dawn. Leaving isn't a loss; being sunk on the way is.
- A Japanese player gets the convoys too, and decides where they land.
- **Measured** (AI vs AI, seeds 1 to 10, 15 days): Japan's craft unload 5 to 12 times a game (1 to 3 before), and Japan wins 5 of 10, on days 11 to 14 (1 of 10 before). The US Navy sinks many of the craft, on the beach or on the way.

### Aircraft range

- **Air range ×2.5** (`airRange`, 05-supply-transport §5a), set 2026-12-05 at the developer's request. Japan's airfield is 33 squares from Henderson Field; at ×1 no Japanese aircraft could get there and back, and in AI games they never came within 17 squares of it. At ×2.5 a Fighter (22 squares a day) or Bomber (17) flies from Japan's airfield to strike at Henderson Field in two days and gets home in two more, as Zeros and Bettys flew the long run from Rabaul. Dive and Torpedo Bombers (15 a day) can't strike the airfield and get home, as the Vals mostly couldn't. It applies to the US's aircraft too.

### Build lists

- Both sides: every unit except the Heavy Tank, which neither fielded here (01-units §1). Supply Ships included.

### Victory

- **Japan** wins by capturing **Henderson Field** (`captureProperties`), or the US HQ.
- **The US** wins by still being in the game when **day 15** starts (`surviveDays`), or by capturing Japan's HQ.
- Rout is on. Resign is always available.

### Weather

- Clear all game. The night actions are not shown: the game has no night or fog of war (12-weather).

### How it's made

- `tools/maps/guadalcanal.mjs` builds the scenario file; `tools/maps/overview.mjs guadalcanal` redraws the picture above.
- Tests (`tests/scenario.test.ts`, "Guadalcanal"): the nations and order; the objective and its owner; the day-15 rule; no port anywhere on Guadalcanal; Tulagi a day's sailing from Lunga Point; both home ports days away; a Supply Ship each, and both can build them; the US Supply Ship's Supply action refills the Marine battery on day 1; Japan's convoy destroyers short of fuel within a day of their Supply Ship; the Battleships one day from gun range of the airfield; Japan's attacks from the west and the south; Japan's Fighters and Bombers can reach Henderson Field and get home (air range ×2.5); the Tokyo Express: five convoys, every other day from day 3, each a Landing Craft with two units that leaves when empty, arriving at sea a day's sailing from the island's beaches; the AI keeps landing troops after day 5; Kokumbona Japanese, Rekata Bay and Koli Point neutral; half income; no Heavy Tanks. The AI tests play it AI vs AI to a finish.

### Known gaps

- **Balance is a first guess.** AI vs AI (seeds 1 to 10, 2026-11-16) the US holds Henderson Field to day 15 every time. With air range ×2.5 (seeds 1 to 5, 2026-12-05) Japan's aircraft reach the island and make 3 to 8 attacks a game, with no crashes, and the US still holds every time. Japan takes Lunga or Rekata Bay in some games and the US retakes Kokumbona in others, but the Greedy AI never pressed the final capture of the airfield. Since the Tokyo Express (2026-12-05, seeds 1 to 10) Japan takes it in 5 of 10 games. Playing either side against the computer, or hot-seat, is the better test.
- **No night.** The real campaign was day for the US and night for Japan; here both sides move in daylight.
- Cruisers: the game has none, so the cruiser actions in Ironbottom Sound are fought by Destroyers and Battleships (as on The Slot, above).

## 5. Known gaps (Iwo Jima)

- Carrier numbers are a first guess, to tune after playtests. Japan has no way to reach Carriers out of artillery range, as historically.
- Balance is a first guess: whether 17 days is enough for the US to bombard, land and take the objectives, and whether Japan's income is too high for a garrison that was cut off. AI vs AI (seeds 1 to 5 and 7, 2026-11-14, with the Marianas airfield): the US shells and bombs from day 1, lands 13 to 17 craft-loads and cuts Japan from 40 units to as few as 20 to 25, but Japan holds out to day 18 every time.
- Caves and tunnels (Japanese units reappearing behind the front) aren't a rule.
- The pre-landing bombardment is played out in the first days, not a special rule: Battleships and bombers soften the beach line before the Landing Craft go in. There's no beach-obstacle terrain yet (02-terrain §4), so nothing has to be cleared from the sand itself.
- The Greedy AI plays it (09-ai §4b): as the US it bombards, launches and lands, but doesn't yet hold back its Landing Craft until the beach line is broken, and it uses each Bomber for about one strike a game instead of flying it home to rearm.

## 6. Ten-Go (`ten-go`)

![Overview](maps/ten-go.png)

Same key as above: army green properties are US, red Japanese, grey neutral. Drafted and built 2026-11-19 at the developer's request.

### The history it follows

On 1 April 1945 the US landed on Okinawa's west coast at the Hagushi beaches and took the Yontan and Kadena airfields that day. Japan's 32nd Army held the south of the island around Shuri. On 6 April, alongside the first mass kamikaze attack from Kyushu, Japan sent the battleship Yamato, the light cruiser Yahagi and eight destroyers out of Tokuyama through the Bungo Strait. They had no air cover. Their orders were to reach Okinawa, beach Yamato as a fixed battery behind the US landing and fire on the beachhead in support of the 32nd Army. The fleet was ordered to carry only enough fuel for the trip out, though officers at Tokuyama quietly loaded more. Two US submarines saw it leave that evening. On the morning of 7 April carrier scout planes found it south-west of Kyushu, and Task Force 58 sent nearly 400 aircraft in waves. Yamato sank after about two hours, with roughly 3,000 of its crew, along with Yahagi and four destroyers. About 3,700 Japanese died; the US lost about 10 aircraft and a dozen airmen. The fleet never came within 200 km of Okinawa.

### Why a straight recreation doesn't work, and the fix

Historically the battle was hopelessly one-sided, and a Japan player who can only watch their fleet sink has nothing to play for. The map keeps the forces close to history but gives Japan a real goal and a real chance, **using only rules the game already has**:

- **Japan's goal is the Okinawa beachhead, not the fleet battle.** Japan wins by retaking the Yontan and Kadena airfields with the 32nd Army. Its troops on the island are too weak to do it alone. With Yamato's guns in range (2–6 squares) shelling the US defenders, they can. That is what the sortie was for.
- **The US wins by holding the airfields to a deadline**, which in practice means sinking or stopping Yamato before it gets within range.
- **Fog of war is always on** (`settings.fogOfWar`, as on the Battle of Britain), so the US has to find the fleet first. Japan can pick its route: east of Kyushu and the island chain, near Task Force 58, or west through the Osumi Strait and down the East China Sea.
- **Fuel for one way.** Japan's ships start with enough fuel to reach gun range of the beachhead with a little to spare, but not to come home. That reflects the orders without a special rule. (They can still turn back to their own port and refuel there, which the computer sometimes does.)

### Area and scale

- **22 × 32 squares, about 20 nautical miles a square**, north up. The Bungo Strait and Japan's base are in the top-right corner, with Shikoku east of the strait. Kyushu fills the top middle, with Kanoya on its southern tip. Below it are the Osumi Strait, Tanegashima and Yakushima, then the Tokara reefs and the Amami islands running south-west to Okinawa at the bottom left.
- The shortest sea route from Yamato's start to a square where its guns reach both airfields takes **at least 5 days** (Battleship move 5; a test checks). A carrier strike reaches about 7 squares, roughly 140 nautical miles (the real ones reached about 250).
- **Okinawa is drawn about four times life size**, as Midway's atoll is, so there's room for a land battle: the hills and forest of the north, Nago and the Motobu peninsula, the Ishikawa isthmus, the Hagushi beaches with **Yontan** and **Kadena** in the middle of the west coast, two rows of open ground, and then the 32nd Army's **row of four bunkers on the Shuri heights** at the south edge, with Shuri and Naha's harbor behind it.

### Places

| | US | Japan | Neutral |
|---|---|---|---|
| Base | HQ, Factory, Port, City (south-east corner, standing for Ulithi) | HQ, Factory, Port, City (top-right corner, standing for Tokuyama and Kure) | |
| Okinawa | **Yontan** and **Kadena** (Airfields, the objectives) | Shuri (City), Naha (Port) | Nago (City) in the north |
| Kyushu | | Kanoya (Airfield) | |

- **Income:** 500 per property (half, as on Midway), so the starting forces do the fighting. The US starts with 6 properties, Japan with 7; both start with 2,000.

### Starting forces (the evening of 6 April)

- **Japan, the Surface Special Attack Force**, leaving the Bungo Strait: Yamato (Battleship, 45 of 80 fuel) and four Destroyers (Yahagi and the eight destroyers, paired; the game has no Cruiser), 50 of 65 fuel each.
- **Japan, Kanoya:** two Fighters. Historically the fleet had almost no air cover; this is the main balance lever.
- **Japan, the 32nd Army** on the Shuri line: three Infantry and an Assault Infantry garrisoning the four bunkers (03-combat §4: the bunker has to be broken before the men inside can be hurt), with a Mortar, two Artillery and an Infantry behind. It is three squares from Kadena.
- **US, Task Force 58**, east of the Amami islands: three Carriers (Dive Bomber and Torpedo Bomber; Fighter and Torpedo Bomber; Fighter and Dive Bomber), a Battleship and three Destroyers.
- **US, off the Hagushi beaches:** one of Admiral Deyo's old Battleships (ready to meet Yamato if the aircraft failed), a Destroyer, a Landing Craft with an Infantry aboard, and a Supply Ship.
- **US ashore:** three Infantry (one on each airfield), two Medium Tanks, an Artillery and a Flak Gun.
- **US, on picket:** two Submarines (Threadfin and Hackleback) south of the Bungo Strait, just out of torpedo reach of the fleet but close enough to see it come out.
- **Nothing can attack either fleet on day 1** (a test checks).

### How the opening works

- **The US moves first**, as on every built-in map. Its day-1 turn is the evening of 6 April: the submarines take position, and the carriers wait.
- **Japan's first turn is the sortie.** The fleet can hunt the picket submarines or slip past them.
- After that, in the fog, the US has at least five days to find, track and sink a fleet that is trying to stay hidden, while the land battle at Shuri goes on.

### Build lists

- Both sides: every unit except the Heavy Tank (01-units §1). With half income, little gets built in time to matter.

### Victory

- **Japan** wins by capturing **Yontan and Kadena** (`captureProperties`), or the US HQ.
- **The US** wins by still being in the game when **day 12** starts (`surviveDays`), or by capturing Japan's HQ.
- Rout is on. Resign is always available.

### Weather

- Rain on day 4 only, standing for the low cloud of 7 April. With fog already on, rain's effect is that every unit sees 1 square less (12-weather §3a). That makes the fleet harder to find, but doesn't weaken air strikes.

### Presentation

- **No Rising Sun flag**, and no flags on the ships beyond the game's usual nation marker (CLAUDE.md: no political symbols).
- **Plain, factual text.** The mission was suicidal and is often romanticised. The description says what happened, without "honour" or "glorious last stand" wording.
- **Map select:** the dot is where Yamato sank, south-west of Kyushu. The preview shows US Avengers (Torpedo Bombers) over the sea, not the battleship or an explosion.

### How it's made

- `tools/maps/ten-go.mjs` builds the scenario file; `tools/maps/overview.mjs ten-go` redraws the picture above.
- Tests (`tests/scenario.test.ts`, "Ten-Go"): the nations and order; the objectives and their owner; the day-12 rule; fog always on; rain on day 4 only; the fleet of one Battleship and four Destroyers in the north-east; at least five days' sailing to gun range of both airfields; fuel enough to get there but less than twice that; nothing can attack either fleet on day 1; Task Force 58's three Carriers with two Torpedo Bombers between them; Japan's two Fighters and one airfield; Okinawa one island from Shuri to both airfields and Nago, Nago neutral; the 32nd Army south of the airfields and US troops on both; half income; no Heavy Tanks. The AI tests play it AI vs AI to a finish.

### Known gaps

- **The US Port opens onto the sea since 2026-12-25.** Until then Beach and land shut it in, so no ship but a Landing Craft could leave or enter (02-terrain §3). It hardly changes AI vs AI (seeds 1 to 30, before → after): the US wins 29 → 30 in Skirmish and 0 → 0 in the campaign.
- **Balance is a first guess.** AI vs AI (seeds 1 to 10, 2026-11-19): the US wins 9, by holding to day 12; Japan wins 1, on day 10. The land battle at Shuri is now close (the US is often down to one to three units on the island by day 8). With no bunkers, in a first try, the 32nd Army was wiped out by day 9 every game.
- **The computer as Japan rarely sails for Okinawa.** The Greedy AI has no pull toward a far-off target for ships (09-ai §4i is for land units), so Yamato mostly waits near the strait or fights the submarines. Playing Japan yourself, against the computer or hot-seat, is the real test.
- Without a Cruiser, Yahagi is a Destroyer.
- Possible later rules, each its own decision: a "unit reaches this square" victory condition, so beaching Yamato wins outright; a unique Yamato, tougher and longer-ranged than a regular Battleship (a scenario-only unit like the Radar Station, 01-units §2a, or a scenario modifier); low cloud weather that weakens air strikes (12-weather); a "sink these units" victory condition (also missing on Midway, §3); and the kamikaze unit, if it's ever added, for the attacks from Kyushu that day.

## 7. Leyte Gulf (`leyte-gulf`)

**Status:** designed (v0 sketch), 2026-11-24, as a discussion with the developer. **Not going to be built** (developer decision, 2026-11-24): it overlaps too much with **Ten-Go (§6), which already exists** (see "Decision: not built" below). Kept as a record of the design, in case a later idea makes it distinct. It would have needed one new rule, a "sink these units" victory condition. Forces and numbers are first guesses.

### Decision: not built (2026-11-24)

After discussing the pitch, the developer ruled it out: **Ten-Go already plays most of it.**

- **The overlap with Ten-Go:** the core loop is the same. A Japanese battleship fleet with little air cover sails for days at a US beachhead, in fog, while US carrier aircraft hunt it and Japan picks a route to stay hidden. That is all of Ten-Go, and it is what Leyte's Center Force and Southern Force would do. The units and their roles are the same (Japan: Battleships and Destroyers; the US: Carriers, picket Submarines, a few surface ships at the beachhead). And it needs the same missing AI piece: the computer steering ships at a far-off target (§6, "Known gaps").
- **What would have been new:** the decoy (Ozawa's nearly empty carriers, worth sinking but drawing US strength away from the beachhead); a two-strait pincer that the US must split its fleet to cover; and ship-against-ship fights at Surigao and off Samar instead of only aircraft against a fleet. But the new part would mostly be felt playing the US; playing Japan would feel like Ten-Go with more fleets.
- **What could make it distinct, if it's ever picked up:** cut the long approach (Center Force starts near San Bernardino Strait and Southern Force at the mouth of Surigao Strait), so there's no multi-day hunt across open sea and it becomes a fleet-on-fleet map about splitting the fleet and blocking two chokepoints; or the "Off Samar" shape below, with a smoke-screen rule.

### The history it follows

On 20 October 1944 the US landed on Leyte. Japan's plan (Shō-1) sent nearly its whole fleet at the transports in Leyte Gulf from three directions. **Center Force** (Admiral Kurita: Yamato, Musashi, Nagato, Kongō, Haruna, cruisers and destroyers) crossed the **Sibuyan Sea** for San Bernardino Strait; on 24 October US carrier aircraft sank Musashi there and Kurita briefly turned back. **Southern Force** (Admiral Nishimura: the old battleships Yamashiro and Fusō, with Shima's cruisers behind) came up **Surigao Strait** that night into Admiral Oldendorf's old battleships, destroyers and PT boats waiting at the strait's exit, and was destroyed. **Northern Force** (Admiral Ozawa: four carriers with barely a hundred aircraft between them, and the hybrid battleships Ise and Hyūga) was bait, sent to draw Admiral Halsey's Third Fleet away; Halsey took all of it north, leaving San Bernardino unguarded. On the morning of 25 October Kurita's battleships came out **off Samar** and found only **Taffy 3**: six escort carriers, three destroyers and four destroyer escorts. The destroyers made torpedo runs against battleships, the escort carriers' aircraft attacked with whatever they had, and Kurita, unsure what he faced, turned back with the transports almost in reach. The same day, **off Cape Engaño**, Halsey's carriers sank all four of Ozawa's. It was the largest naval battle of the war, and the Japanese fleet never fought as a fleet again.

### Shape A: the whole battle (the one pitched)

- **Area:** about **32 × 36 squares of 20 nautical miles**, north up, always in fog. Mindoro and the Sibuyan Sea in the west; Luzon in the north, with Ozawa off Cape Engaño beyond it (distances squeezed, as on Midway); Samar and Leyte in the middle, with San Bernardino Strait between Luzon and Samar; Surigao Strait and the north tip of Mindanao in the south. Leyte Gulf and the transports off Tacloban sit in the middle of the east side.
- **Japan:** Center Force, 5 Battleships and about 5 Destroyers (the cruisers, as Destroyers: the game has no Cruiser); Southern Force, 2 Battleships and 3 Destroyers; Ozawa, 4 Carriers with 0 or 1 aircraft each, Ise and Hyūga as 2 Battleships, and 2 Destroyers; a few land-based aircraft on Luzon (the strike that sank Princeton).
- **US:** Third Fleet, about 5 Carriers with two aircraft each, 4 Battleships and Destroyers, east of Luzon and Samar; Oldendorf at Surigao, 3 old Battleships, Destroyers and Torpedo Boats (the PT boats); the three Taffies off Samar and Leyte, 3 Carriers with one aircraft each (the escort carriers) and Destroyers; the transport fleet off Tacloban (Landing Craft and Supply Ships); two Submarines in the west (Darter and Dace, which sank two of Kurita's cruisers on 23 October).
- **Half income**, as on the other Pacific maps, so the starting fleets do the fighting. No land battle, or a small one on Leyte.
- **Victory, the idea that made it more than Ten-Go:** each side has a list of enemy ships to sink.
  - **Japan** wins by sinking, say, 4 of the 6 transports in Leyte Gulf.
  - **The US** wins by sinking all four of Ozawa's carriers, or by holding out to a set day.
  - So the US has an instant win waiting at the far north of the map, which is Halsey's temptation, while Japan's battleships need several days to reach the gulf. Two races at opposite ends of the map: the US player decides how much of Third Fleet to send north and what to leave on the straits; the Japan player times two attacks through two straits and keeps the bait alive long enough.
- **New rule it needs:** a `sinkUnits` victory condition (sink these marked units), with the marked units shown on the map. The engine has no such condition today (it has HQ capture, rout, capture, hold and survive, 04-economy §8). Midway (§3) and Ten-Go (§6) already list it as missing.
- **Possible smaller rule:** if the enemy can see what's aboard a Carrier, an empty decoy fools no one. The lure works through the victory condition anyway, so hiding enemy cargo in fog would be a nice-to-have, not a need.

### Shape B: Off Samar only

A small map of the morning of 25 October: Taffy 3 flees south from Kurita's battleships, with the transports behind it. A delaying fight, where the weak side trades its destroyers for time, which no built map has. But it needs a smoke-screen rule to be fun, it loses the decoy, and it is narrower than Shape A.

### Skirmish and Campaign (as pitched)

- **Skirmish:** balanced with three numbers: how many transports Japan must sink, the day limit, and how many aircraft Ozawa carries.
- **Campaign** (the player as the US, 22-campaign): the computer gets more aircraft aboard Ozawa's carriers (so the bait can bite back), Center Force starting past the Sibuyan Sea, and Isao Kuramochi as commander (ships +20% when they start the fight; Submarines and Torpedo Boats +1 move). It would have joined the chain between Market Garden (September 1944) and Bastogne (December 1944).
- **A map AI would be needed** (22-campaign §6), a "Shō plan": Center and Southern Forces drive on the gulf; Ozawa shows itself, then runs north. The standard AI doesn't sail at far-off targets (§6, "Known gaps"), so without this plan the Campaign version wouldn't be worth building.
