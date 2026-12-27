// The build list's short guide to each unit. Written by hand, because the highest numbers in the
// damage chart don't always show what a unit is for. A test checks every entry against the chart.

import type { UnitTypeId } from "../engine/data/units";

export interface UnitGuide {
  readonly role: string;
  readonly strongVs: readonly UnitTypeId[];
  readonly weakVs: readonly UnitTypeId[];
}

export const UNIT_GUIDE: Readonly<Record<UnitTypeId, UnitGuide>> = {
  infantry: { role: "Cheap. Captures property", strongVs: ["mortar"], weakVs: ["recon", "mediumTank", "mobileAA"] },
  assaultInfantry: { role: "Captures. Breaks armor and fortifications", strongVs: ["lightTank", "mediumTank", "tankDestroyer"], weakVs: ["recon", "mortar", "mobileAA"] },
  mortar: { role: "Indirect fire at range 2. Crosses rough ground", strongVs: ["infantry", "assaultInfantry"], weakVs: ["recon", "lightTank", "mediumTank"] },
  recon: { role: "Fast scout", strongVs: ["infantry", "mortar"], weakVs: ["lightTank", "mediumTank", "tankDestroyer"] },
  halftrack: { role: "Unarmed. Carries one foot unit", strongVs: [], weakVs: ["assaultInfantry", "lightTank", "mediumTank"] },
  supplyTruck: { role: "Unarmed. Its Supply action refuels and rearms land units next to it; 5 supplies, refilled in a city or factory. Where cities run out, it fills them too, from an HQ or factory", strongVs: [], weakVs: ["assaultInfantry", "lightTank", "mediumTank"] },
  lightTank: { role: "Cheap, fast armor", strongVs: ["infantry", "recon"], weakVs: ["assaultInfantry", "mediumTank", "tankDestroyer"] },
  mediumTank: { role: "Main battle tank", strongVs: ["infantry", "recon", "lightTank"], weakVs: ["assaultInfantry", "heavyTank", "tankDestroyer"] },
  heavyTank: { role: "Breakthrough armor. Slow and thirsty", strongVs: ["lightTank", "mediumTank", "artillery"], weakVs: ["tankDestroyer", "bomber"] },
  tankDestroyer: { role: "Anti-armor. No machine gun", strongVs: ["lightTank", "mediumTank", "heavyTank"], weakVs: ["assaultInfantry", "artillery", "bomber"] },
  artillery: { role: "Indirect fire at range 2-3. Can't move and fire", strongVs: ["infantry", "mortar", "recon"], weakVs: ["lightTank", "mediumTank", "bomber"] },
  rocketArtillery: { role: "Indirect fire at range 3-5. Fragile", strongVs: ["infantry", "mortar", "recon"], weakVs: ["lightTank", "mediumTank", "bomber"] },
  mobileAA: { role: "Air defense that also shreds infantry", strongVs: ["fighter", "bomber", "infantry"], weakVs: ["mediumTank", "heavyTank", "tankDestroyer"] },
  flakGun: { role: "Long-range air defense. Air targets only", strongVs: ["fighter", "bomber", "transportAircraft"], weakVs: ["lightTank", "mediumTank", "artillery"] },
  radarStation: { role: "Sees enemy aircraft 10 squares away, other units only next to it. Can't move. Unarmed", strongVs: [], weakVs: ["bomber", "assaultInfantry", "heavyTank"] },
  railwayGun: { role: "Rides the rails only, 1 square a turn. One huge shot a turn at range 3-20 breaks any bunker. 3 shells; a Supply Truck next to it rearms it", strongVs: ["infantry", "heavyTank", "artillery"], weakVs: ["bomber", "assaultInfantry", "mediumTank"] },
  fighter: { role: "Hunts aircraft. 2 rounds of ammo; a Bomber takes both", strongVs: ["transportAircraft", "diveBomber", "torpedoBomber"], weakVs: ["mobileAA", "flakGun"] },
  bomber: { role: "Heavy strikes on land. Bombs from high up, so it rarely hits a ship. 2 bomb loads", strongVs: ["mediumTank", "heavyTank", "artillery"], weakVs: ["mobileAA", "flakGun"] },
  transportAircraft: { role: "Unarmed. Flies foot units in", strongVs: [], weakVs: ["fighter", "flakGun"] },
  diveBomber: { role: "Light strikes on land, heavy hits on ships. Flies from Carriers. 1 bomb", strongVs: ["carrier", "submarine", "landingCraft"], weakVs: ["fighter", "flakGun"] },
  torpedoBomber: { role: "Sinks ships. Flies from Carriers. 1 torpedo", strongVs: ["battleship", "carrier", "destroyer"], weakVs: ["fighter", "flakGun"] },
  battleship: { role: "Long-range naval guns. Light AA fires back at aircraft", strongVs: ["infantry", "destroyer"], weakVs: ["submarine", "torpedoBomber"] },
  destroyer: { role: "Escort. Hunts submarines", strongVs: ["submarine", "torpedoBoat"], weakVs: ["battleship", "diveBomber"] },
  submarine: { role: "Ambushes ships", strongVs: ["battleship", "landingCraft"], weakVs: ["destroyer", "diveBomber"] },
  landingCraft: { role: "Unarmed. Carries land units to the beach", strongVs: [], weakVs: ["submarine", "torpedoBoat", "diveBomber"] },
  torpedoBoat: { role: "Cheap ship killer", strongVs: ["landingCraft"], weakVs: ["destroyer", "diveBomber"] },
  carrier: { role: "Carries 2 Fighters, Dive or Torpedo Bombers, which take off and strike the same turn. Light AA only fires back", strongVs: [], weakVs: ["submarine", "torpedoBomber"] },
  supplyShip: { role: "Unarmed. Its Supply action refuels and rearms units next to it; repairs your ships 1 HP a day", strongVs: [], weakVs: ["submarine", "torpedoBoat", "diveBomber"] },
};
