# Topic Doc 12: Weather

**Status:** v0 decided. Snow and Rain follow the original game (default rule). Expect tuning after playtesting.
**Last updated:** 2026-11-17 (§3a Rain)
**Depends on:** 00-master-design.md §7 (modifier layer), 02-terrain.md. **Feeds:** scenarios (13-scenarios-ardennes), 08-art-pipeline §21 (winter art).

---

## 1. Principles

1. Weather covers the whole map and lasts a whole day. Everyone plays the same day under the same sky.
2. **The scenario sets the weather in advance as a forecast**, a list of "from day N, the weather is X". There's no random weather in v0, so a player can plan around what's coming, and history can be followed (snow, then clear skies over Bastogne on 23 December). The original's random weather is a possible later option.
3. A scenario with no forecast is Clear all game.
4. Weather works only through the modifier layer: it adds to terrain movement costs, it never changes data tables. A commander or doctrine modifier can later stack on top of it.
5. **Snow on the ground is art, not a rule.** A scenario can say its map is in winter, and the map and battle scenes are then drawn snowy even under clear skies (§4). Only the day's weather changes movement. A snowy day is drawn deeper in snow than a clear one, so the day's movement costs can be seen on the map (§5).

## 2. Weather types

| Weather | Effect |
|---|---|
| **Clear** | None. The terrain table in 02-terrain §3 applies as written. |
| **Snow** | Higher movement costs for most units (§3). Combat, vision, fuel and income are unchanged. |
| **Rain** | Fog of war for the day, every unit sees 1 square less, and mud slows wheels and tracks off the roads (§3a). Since 2026-11-17. |

## 3. Snow movement costs

Movement points to enter a tile in Snow. Only the cells that change from 02-terrain §3 are listed; everything else stays as in the clear-weather table, and impassable terrain stays impassable. Values follow the original game's snow table, mapped onto this game's movement types and new terrain.

| Terrain | foot | heavyFoot | wheels | tracks | air | sea | landingCraft |
|---|---|---|---|---|---|---|---|
| Plains | **2** | 1 | **3** | **2** | **2** | | |
| Forest | **2** | 1 | **4** | **3** | **2** | | |
| Hills | **4** | **2** | — | — | **2** | | |
| Bocage | **2** | 1 | — | **4** | **2** | | |
| Ridge | **2** | 1 | **4** | **3** | **2** | | |
| Rubble | **2** | 1 | **3** | **2** | **2** | | |
| Sea | | | | | **2** | **2** | **2** |
| Port | 1 | 1 | 1 | 1 | **2** | **2** | **2** |
| Beach | 1 | 1 | 1 | 1 | **2** | | **2** |
| Every other tile | unchanged | unchanged | unchanged | unchanged | **2** | unchanged | unchanged |

What it means in play:

- **Roads, bridges and towns cost the same as in clear weather**, so in snow armor has to stay on the roads. Crossroad towns matter more.
- Foot soldiers (Infantry) slow down off-road; heavy foot (Assault Infantry, Mortar Team) only in the hills, as Mech does in the original.
- **Every tile costs aircraft 2**, which halves how far they fly. They still burn the same fuel per day.
- Ships pay double on open water and in port.

## 3a. Rain (decided and built 2026-11-17)

At the developer's request, following the original game's rain:

- **Fog of war for the day** (19-fog-of-war), even in a game started without it. The next clear or snowy day the fog lifts again, unless the game has fog on anyway.
- **Every unit sees 1 square less** (a weather modifier on vision). A unit always sees its own square and the squares next to it (19-fog-of-war §2), so even a Halftrack or an Artillery isn't blind.
- **Mud:** wheels and tracks pay more off the roads, as in the original. Only the cells that change:

| Terrain | wheels | tracks |
|---|---|---|
| Plains | **3** | **2** |
| Forest | **4** | **3** |
| Ridge | **4** | **3** |
| Bocage | — | **4** |
| Rubble | **3** | **2** |

  Ridge moves like Forest and Rubble like Plains, as in snow; Bocage's tracks pay one more, as in snow. Foot soldiers, aircraft and ships aren't slowed, and roads, bridges and towns cost the same.
- Combat, fuel and income are unchanged.
- **Hot-seat:** a game with rain anywhere in its forecast always uses the pass-the-device screen between human players (19-fog-of-war §7), since some of its days have fog.
- **The computer** plays rainy days as fog days (09-ai §4g), and keeps a scout in a game with rain coming.

## 4. When the weather changes

- The weather for a day is the forecast's last entry whose start day is that day or earlier.
- It changes as a new day starts, before the first player's turn: a `weatherChanged` event is raised with the new weather, after the `dayStarted` event. Day 1 raises no event; the starting weather is simply shown.
- A unit's moves are worked out with the weather of the day it moves in. Nothing is recalculated for units that already moved.

## 5. Showing the weather

- The HUD shows the day's weather next to the day number.
- When the weather changes, a short banner names the new weather.
- Snow falls over the map and in battle scenes while it's snowing. **Rain** falls as short slanted streaks over the map and in battle scenes while it's raining (the art pack's `rainfall` color), and the battle sky is overcast. The HUD shows ☂ Rain, and the banner says "Rain is falling".
- With fog of war (on, or brought by rain) the tiles out of sight are drawn darker (19-fog-of-war §7).
- A winter scenario's map uses the art pack's winter terrain and buildings (08-art-pipeline §21), and its battle scenes use snowy ground and trees. **On a day it snows the map is snowed in** (since 2026-12-26, at the developer's request: snowy days looked like clear ones): drifts, buried roads with two wheel ruts, ice along the rivers, white trees and hills, under a grey light and a thick snowfall. It clears the day the snow stops. Under Snow the battle sky is overcast and snow falls; under Clear the sky is blue over the snow.

## 6. Scenario format

```json
"weather": {
  "season": "winter",
  "forecast": [{ "fromDay": 1, "weather": "snow" }, { "fromDay": 6, "weather": "clear" }]
}
```

- `season`: `"summer"` (default), `"winter"` or `"desert"` (since 2026-11-15, for El Alamein: 08-art-pipeline §21). Drawing only.
- `forecast`: optional; the first entry must start on day 1, and start days must rise. Each entry's weather is `"clear"`, `"snow"` or `"rain"`.
- For testing, `?weather=clear|snow|rain` in the URL replaces the forecast with that weather every day (the map keeps its season's art).

## 7. Open questions

- Random weather as a scenario or game option.
- Whether Snow should cost more fuel (some later games in the series did this) or slow supply.
