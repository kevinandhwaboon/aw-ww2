import { describe, expect, it } from "vitest";
import { TERRAIN } from "../src/engine/data/terrain";
import { UNITS } from "../src/engine/data/units";
import { SCENARIOS, SURVIVAL_SCENARIOS } from "../src/scenarios";
import {
  activePack,
  assignPlayerArt,
  BUILT_IN_PACK,
  drawnAs,
  findPropertyArt,
  findUnitArt,
  packColor,
  packColorNumber,
  parseArtPack,
  playerArt,
  setActivePack,
  setGameNations,
  terrainName,
  unitFrame,
  unitName,
} from "../src/game/artPack";
import defaultPack from "../public/assets/packs/default/pack.json";
import { FLAGS } from "../src/game/placeholderFlags";
import nightOps from "../public/assets/packs/night-ops/pack.json";

const sheet = (extra: object = {}) => ({
  nation: "us",
  team: "blue",
  path: "units.png",
  frames: 2,
  rows: ["infantry", null, "mediumTank"],
  ...extra,
});

describe("art pack files (08-art-pipeline §13)", () => {
  it("a pack only needs a name; everything else falls back to the built-in look", () => {
    expect(parseArtPack({ name: "Empty" })).toEqual({ ...BUILT_IN_PACK, name: "Empty" });
  });

  it("colors can be partly replaced, keeping the rest", () => {
    const pack = parseArtPack({ name: "x", colors: { rangeMove: "#112233" } });
    expect(pack.colors.rangeMove).toBe("#112233");
    expect(pack.colors.pathFill).toBe(BUILT_IN_PACK.colors.pathFill);
  });

  it("reads players, unit sheets, terrain and names", () => {
    const pack = parseArtPack({
      name: "Full",
      players: [{ team: "green", fill: "#00ff00", outline: "#003300" }],
      unitSheets: [sheet()],
      terrain: { path: "terrain.png", tiles: { plains: 0, sea: 3 } },
      unitNames: { mediumTank: "Sherman" },
      terrainNames: { bocage: "Hedgerows" },
    });
    expect(pack.players).toHaveLength(1);
    expect(pack.unitSheets[0]?.rows).toEqual(["infantry", null, "mediumTank"]);
    expect(pack.terrain?.tiles).toEqual({ plains: [0], sea: [3] });
    expect(pack.unitNames.mediumTank).toBe("Sherman");
    expect(pack.terrainNames.bocage).toBe("Hedgerows");
  });

  it("reads terrain variants, joined pieces, bridges, shore and animation frames (08-art-pipeline §13)", () => {
    const pack = parseArtPack({
      name: "x",
      terrain: {
        path: "t.png",
        frames: 2,
        tiles: { plains: [0, 1, 2], sea: 9 },
        connected: { road: 16, river: 32 },
        bridges: { horizontal: 48, vertical: 49 },
        shore: 50,
      },
    });
    expect(pack.terrain).toEqual({
      path: "t.png",
      frames: 2,
      tileWidth: 16,
      tileHeight: 16,
      tiles: { plains: [0, 1, 2], sea: [9] },
      connected: { road: 16, river: 32 },
      bridges: { horizontal: 48, vertical: 49 },
      shore: 50,
    });
  });

  it.each([
    ["a bad color", { colors: { cursor: "red" } }, /must look like/],
    ["an unknown color", { colors: { sparkle: "#ffffff" } }, /unknown color/],
    ["a player with no colors", { players: [{ team: "blue" }] }, /fill and outline/],
    ["no players", { players: [] }, /must be a list/],
    ["a nation color for an unknown nation", { nationColors: { atlantis: { team: "teal", fill: "#00ffff", outline: "#003333" } } }, /unknown nation/],
    ["a nation color with no colors", { nationColors: { germany: { team: "grey" } } }, /fill and outline/],
    ["an unknown nation", { unitSheets: [sheet({ nation: "atlantis" })] }, /unknown nation/],
    ["an unknown unit", { unitSheets: [sheet({ rows: ["dragon"] })] }, /unknown unit type/],
    ["zero frames", { unitSheets: [sheet({ frames: 0 })] }, /whole number/],
    ["a frame size other than 16 or 32", { unitSheets: [sheet({ frameSize: 24 })] }, /16 or 32/],
    ["paratrooper rows that aren't row numbers", { unitSheets: [sheet({ paratroopers: ["spade"] })] }, /row numbers/],
    ["views that don't start with the side view", { unitSheets: [sheet({ facings: ["down", "side"] })] }, /"side" first/],
    ["an unknown view", { unitSheets: [sheet({ facings: ["side", "diagonal"] })] }, /"side" first/],
    ["a view listed twice", { unitSheets: [sheet({ facings: ["side", "up", "up"] })] }, /once each/],
    ["an unknown terrain", { terrain: { path: "t.png", tiles: { lava: 0 } } }, /unknown terrain/],
    ["an empty variant list", { terrain: { path: "t.png", tiles: { plains: [] } } }, /list of them/],
    ["a connected terrain that can't join", { terrain: { path: "t.png", tiles: {}, connected: { forest: 0 } } }, /only road, river and railway/],
    ["a bridge without both directions", { terrain: { path: "t.png", tiles: {}, bridges: { horizontal: 1 } } }, /horizontal and vertical/],
    ["a Major Bridge without both directions", { terrain: { path: "t.png", tiles: {}, majorBridges: { vertical: 1 } } }, /"majorBridges" needs/],
    ["zero terrain frames", { terrain: { path: "t.png", tiles: {}, frames: 0 } }, /whole number/],
    ["a tile height that isn't 16 or 32", { terrain: { path: "t.png", tiles: {}, tileHeight: 24 } }, /16 or 32/],
    ["a tile width that isn't 16 or 32", { terrain: { path: "t.png", tiles: {}, tileWidth: 24 } }, /16 or 32/],
    ["a 32-wide tile only 48 tall", { terrain: { path: "t.png", tiles: {}, tileWidth: 32, tileHeight: 48 } }, /32 or 64/],
    ["an unknown unit name", { unitNames: { dragon: "Puff" } }, /unknown id/],
    ["an empty name", { unitNames: { infantry: "" } }, /must be text/],
    ["an unknown commander name", { commanderNames: { napoleon: "Nap" } }, /unknown id/],
    ["commander portraits that aren't a folder in the pack", { commanderPortraits: "https://example.com/art/" }, /folder in the pack/],
  ])("rejects %s", (_, change, message) => {
    expect(() => parseArtPack({ name: "x", ...change })).toThrow(message);
  });

  it.each([
    ["a web address", "https://example.com/units.png"],
    ["another scheme", "data:image/png;base64,AAAA"],
    ["an absolute path", "/etc/units.png"],
  ])("won't load art from %s", (_, path) => {
    expect(() => parseArtPack({ name: "x", unitSheets: [sheet({ path })] })).toThrow(/file in the pack/);
  });

  it("rejects things that aren't packs at all", () => {
    expect(() => parseArtPack({})).toThrow(/needs a "name"/);
    expect(() => parseArtPack(null)).toThrow(/must be an object/);
  });
});

describe("the packs that ship with the game", () => {
  it("both parse", () => {
    expect(parseArtPack(defaultPack).name).toBe("Default");
    expect(parseArtPack(nightOps).name).toBe("Night Ops");
  });

  it("the default pack's rows match the land sheet layout (08-art-pipeline §12)", () => {
    expect(parseArtPack(defaultPack).unitSheets[0]?.rows).toEqual([
      "infantry", "assaultInfantry", "mortar", "recon", "halftrack", "lightTank", "mediumTank",
      null, // the US has no Heavy Tank
      "tankDestroyer", "artillery", "rocketArtillery", "mobileAA", "flakGun",
    ]);
  });

  it("the shipped packs use the 32-pixel unit sheets, with paratroopers on the US and UK land ones (08-art-pipeline §17)", () => {
    for (const raw of [defaultPack, nightOps]) {
      for (const unitSheet of parseArtPack(raw).unitSheets) {
        expect(unitSheet.frameSize).toBe(32);
        expect(unitSheet.path).toContain("-32-");
        const usLand = unitSheet.nation === "us" && unitSheet.path.includes("-land-");
        const ukLand = unitSheet.nation === "uk" && unitSheet.path.includes("-land-");
        expect(unitSheet.paratroopers).toEqual(usLand ? [13, 14, 15, 16] : ukLand ? [13, 14] : []);
      }
    }
  });

  it("every shipped unit sheet has front and back views as well as side views (08-art-pipeline §22)", () => {
    for (const raw of [defaultPack, nightOps]) {
      for (const unitSheet of parseArtPack(raw).unitSheets) expect(unitSheet.facings, unitSheet.path).toEqual(["side", "down", "up"]);
    }
  });

  it("the default pack has art for every unit type each side fields, air and naval included (08-art-pipeline §17)", () => {
    const pack = parseArtPack(defaultPack);
    const drawn = (nation: string) => new Set(pack.unitSheets.filter((s) => s.nation === nation).flatMap((s) => s.rows));
    for (const type of ["fighter", "bomber", "transportAircraft", "destroyer", "submarine", "torpedoBoat"] as const) {
      expect(drawn("us").has(type)).toBe(true);
      expect(drawn("germany").has(type)).toBe(true);
    }
    expect(drawn("germany").has("battleship")).toBe(false);
  });

  it("Germany has a Landing Craft, the Sea Lion invasion barge, for the Battle of Britain (20-scenarios-battle-of-britain)", () => {
    const pack = parseArtPack(defaultPack);
    expect(pack.unitSheets.filter((s) => s.nation === "germany").some((s) => s.rows.includes("landingCraft"))).toBe(true);
  });

  it("Germany has a Dive Bomber, the Ju 87 Stuka, for the Battle of Britain, but no Torpedo Bomber (20-scenarios-battle-of-britain)", () => {
    const pack = parseArtPack(defaultPack);
    const sheets = pack.unitSheets.filter((s) => s.nation === "germany" && s.rows.includes("fighter"));
    expect(sheets.length).toBeGreaterThan(0);
    for (const sheet of sheets) {
      expect(sheet.rows, sheet.path).toContain("diveBomber");
      expect(sheet.rows, sheet.path).not.toContain("torpedoBomber");
    }
  });

  it("the US, the UK, Japan and Germany all have Supply Ship art; Germany's is a Dithmarschen-class Trossschiff (01-units §1, §4)", () => {
    const pack = parseArtPack(defaultPack);
    const drawn = (nation: string) => new Set(pack.unitSheets.filter((s) => s.nation === nation).flatMap((s) => s.rows));
    for (const nation of ["us", "uk", "japan", "germany"]) expect(drawn(nation).has("supplyShip"), nation).toBe(true);
  });

  it("the US and Japan have Carrier art and Germany has none (01-units §4)", () => {
    const pack = parseArtPack(defaultPack);
    const drawn = (nation: string) => new Set(pack.unitSheets.filter((s) => s.nation === nation).flatMap((s) => s.rows));
    expect(drawn("us").has("carrier")).toBe(true);
    expect(drawn("japan").has("carrier")).toBe(true);
    expect(drawn("germany").has("carrier")).toBe(false);
  });

  it("Japan has art for every land, air and naval unit it fielded, but no Heavy Tank (01-units §1)", () => {
    const pack = parseArtPack(defaultPack);
    const drawn = new Set(pack.unitSheets.filter((s) => s.nation === "japan").flatMap((s) => s.rows));
    for (const type of Object.keys(UNITS) as (keyof typeof UNITS)[]) expect(drawn.has(type), type).toBe(type !== "heavyTank" && type !== "radarStation" && type !== "railwayGun");
  });

  it("the Soviet Union has art for every land unit, Heavy Tank included, plus Fighter, Bomber, Transport Aircraft and the Volga armored boat as its Landing Craft (01-units §1)", () => {
    const pack = parseArtPack(defaultPack);
    const drawn = new Set(pack.unitSheets.filter((s) => s.nation === "ussr").flatMap((s) => s.rows));
    for (const type of Object.keys(UNITS) as (keyof typeof UNITS)[]) {
      const fielded = type === "landingCraft" || (UNITS[type].category !== "naval" && !["diveBomber", "torpedoBomber", "radarStation", "railwayGun"].includes(type));
      expect(drawn.has(type), type).toBe(fielded);
    }
  });

  it("the United Kingdom has art for every unit type but the Railway Gun, Heavy Tank, ships, carrier aircraft and the Radar Station included (01-units §1)", () => {
    const pack = parseArtPack(defaultPack);
    const drawn = new Set(pack.unitSheets.filter((s) => s.nation === "uk").flatMap((s) => s.rows));
    for (const type of Object.keys(UNITS) as (keyof typeof UNITS)[]) expect(drawn.has(type), type).toBe(type !== "railwayGun");
  });

  it("only Germany has art for the Railway Gun, in every German team color (01-units §2b)", () => {
    const pack = parseArtPack(defaultPack);
    const sheets = pack.unitSheets.filter((s) => s.rows.includes("railwayGun"));
    expect(new Set(sheets.map((s) => s.nation))).toEqual(new Set(["germany"]));
    expect(sheets.map((s) => s.team).sort()).toEqual(["blue", "grey", "olive", "red"]);
  });

  it("every nation with a Halftrack has a Supply Truck too, in each of its team colors (01-units §2)", () => {
    const pack = parseArtPack(defaultPack);
    const colors = (type: "halftrack" | "supplyTruck") =>
      pack.unitSheets.filter((s) => s.rows.includes(type)).map((s) => `${s.nation} ${s.team}`).sort();
    expect(colors("supplyTruck")).toEqual(colors("halftrack"));
  });

  it("the default pack draws railway track that joins up, and a rail bridge where a line crosses a river (02-terrain §4c)", () => {
    const pack = parseArtPack(defaultPack);
    expect(pack.terrain?.connected.railway).toBeTypeOf("number");
    expect(pack.terrain?.railBridges).toBeDefined();
  });

  it("the Soviet Union has no seagoing ships and no carrier aircraft, as it fielded no carriers; its only boat is the Landing Craft (01-units §1)", () => {
    const pack = parseArtPack(defaultPack);
    const drawn = new Set(pack.unitSheets.filter((s) => s.nation === "ussr").flatMap((s) => s.rows));
    for (const type of ["battleship", "destroyer", "submarine", "torpedoBoat", "carrier", "supplyShip", "diveBomber", "torpedoBomber"] as const) {
      expect(drawn.has(type), type).toBe(false);
    }
  });

  it("every nation's sheets come in each built-in player color, so any player can field any nation (08-art-pipeline §12)", () => {
    const pack = parseArtPack(defaultPack);
    for (const nation of ["us", "germany", "japan", "ussr", "uk"] as const) {
      for (const { team } of BUILT_IN_PACK.players.slice(0, 3)) {
        expect(findUnitArt(pack, nation, BUILT_IN_PACK.players.findIndex((p) => p.team === team), "infantry"), `${nation} ${team}`).not.toBeNull();
      }
    }
  });

  it("the first player, the US on every built-in map, is army green (08-art-pipeline §12)", () => {
    expect(BUILT_IN_PACK.players[0]?.team).toBe("olive");
  });
});

describe("finding a unit's art", () => {
  const pack = parseArtPack({
    name: "x",
    players: [
      { team: "blue", fill: "#000000", outline: "#000000" },
      { team: "red", fill: "#000000", outline: "#000000" },
    ],
    unitSheets: [sheet(), sheet({ team: "red", path: "red.png" })],
  });

  it("picks the sheet for the unit's nation and its player's team", () => {
    expect(findUnitArt(pack, "us", 0, "mediumTank")).toEqual({ sheet: 0, row: 2, frames: 2, frameSize: 16, facings: ["side"] });
    expect(findUnitArt(pack, "us", 1, "infantry")).toEqual({ sheet: 1, row: 0, frames: 2, frameSize: 16, facings: ["side"] });
  });

  it("a sheet holds only side views unless it lists more (08-art-pipeline §22)", () => {
    expect(pack.unitSheets[0]?.facings).toEqual(["side"]);
  });

  it("each row runs the side, front and back views a sheet lists, each with its frames (08-art-pipeline §22)", () => {
    const moving = parseArtPack({ name: "x", unitSheets: [sheet({ team: "olive", facings: ["side", "down", "up"] })] });
    const tank = findUnitArt(moving, "us", 0, "mediumTank");
    if (!tank) throw new Error("no art");
    // Row 2, six frames a row: side 12–13, front 14–15, back 16–17.
    expect([unitFrame(tank, "side"), unitFrame(tank, "side", 1)]).toEqual([12, 13]);
    expect([unitFrame(tank, "down"), unitFrame(tank, "down", 1)]).toEqual([14, 15]);
    expect([unitFrame(tank, "up"), unitFrame(tank, "up", 1)]).toEqual([16, 17]);
  });

  it("a view a sheet doesn't have is drawn with the side view (08-art-pipeline §22)", () => {
    const tank = findUnitArt(pack, "us", 0, "mediumTank");
    if (!tank) throw new Error("no art");
    expect(unitFrame(tank, "down")).toBe(unitFrame(tank, "side"));
    expect(unitFrame(tank, "up", 1)).toBe(unitFrame(tank, "side", 1));
  });

  it("an air-dropped Infantry is drawn as a paratrooper, its suit picked by unit id (08-art-pipeline §17)", () => {
    const airborne = parseArtPack({ name: "x", unitSheets: [sheet({ team: "olive", paratroopers: [5, 6, 7, 8] })] });
    expect(findUnitArt(airborne, "us", 0, "infantry", { id: 9, airDropped: true })?.row).toBe(6);
    expect(findUnitArt(airborne, "us", 0, "infantry", { id: 12, airDropped: true })?.row).toBe(5);
  });

  it("Infantry that wasn't air-dropped, or a sheet without paratroopers, keeps the normal Infantry look", () => {
    const airborne = parseArtPack({ name: "x", unitSheets: [sheet({ team: "olive", paratroopers: [5, 6, 7, 8] })] });
    expect(findUnitArt(airborne, "us", 0, "infantry", { id: 9 })?.row).toBe(0);
    expect(findUnitArt(pack, "us", 0, "infantry", { id: 9, airDropped: true })?.row).toBe(0);
  });

  it("a different nation gets no art, so German units don't use American sprites", () => {
    expect(findUnitArt(pack, "germany", 0, "mediumTank")).toBeNull();
  });

  it("a unit with no row, or an empty row, gets no art", () => {
    expect(findUnitArt(pack, "us", 0, "fighter")).toBeNull();
    expect(findUnitArt(pack, "us", 0, "heavyTank")).toBeNull();
  });

  it("the built-in pack has no art for anything", () => {
    expect(findUnitArt(BUILT_IN_PACK, "us", 0, "infantry")).toBeNull();
  });
});

describe("the active pack", () => {
  const withPack = (raw: object, check: () => void) => {
    const before = activePack();
    setActivePack(parseArtPack(raw));
    try {
      check();
    } finally {
      setActivePack(before);
    }
  };

  it("pack names replace unit and terrain names, and the rest keep the rules' names", () => {
    withPack({ name: "x", unitNames: { mediumTank: "Sherman" }, terrainNames: { bocage: "Hedgerows" } }, () => {
      expect(unitName("mediumTank")).toBe("Sherman");
      expect(unitName("infantry")).toBe(UNITS.infantry.name);
      expect(terrainName("bocage")).toBe("Hedgerows");
      expect(terrainName("plains")).toBe(TERRAIN.plains.name);
    });
  });

  it("pack names change only what's shown, never the rules", () => {
    withPack({ name: "x", unitNames: { mediumTank: "Sherman" } }, () => {
      expect(UNITS.mediumTank.name).toBe("Medium Tank");
    });
  });

  it("colors are available as text and as numbers", () => {
    withPack({ name: "x", colors: { blast: "#112233" } }, () => {
      expect(packColor("blast")).toBe("#112233");
      expect(packColorNumber("blast")).toBe(0x112233);
    });
  });
});

describe("art packs: buildings (08-art-pipeline §15)", () => {
  const properties = { path: "b.png", columns: ["neutral", "blue", "red"], rows: ["city", "factory", "hq"] };
  const pack = parseArtPack({
    name: "x",
    players: [
      { team: "blue", fill: "#3a6fd8", outline: "#1a3270" },
      { team: "red", fill: "#c8463a", outline: "#5e1a14" },
      { team: "purple", fill: "#8040c0", outline: "#301050" },
    ],
    properties,
  });

  it("tiles are 16 tall unless a sheet says 32, for art that rises into the tile behind (08-art-pipeline §16)", () => {
    expect(pack.properties?.tileHeight).toBe(16);
    expect(parseArtPack({ name: "x", properties: { ...properties, tileHeight: 32 } }).properties?.tileHeight).toBe(32);
  });

  it("sheets drawn for the 32-pixel grid are 32 wide and up to 64 tall, scaled into a square (08-art-pipeline §17)", () => {
    const big = parseArtPack({ name: "x", properties: { ...properties, tileWidth: 32, tileHeight: 64 } }).properties;
    expect([big?.tileWidth, big?.tileHeight]).toEqual([32, 64]);
    expect(parseArtPack({ name: "x", properties: { ...properties, tileWidth: 32 } }).properties?.tileHeight).toBe(32);
  });

  it("an unowned property uses the neutral column", () => {
    expect(findPropertyArt(pack, "factory", null)).toBe(3 + 0);
  });

  it("an owned property uses its owner's team column", () => {
    expect(findPropertyArt(pack, "hq", 1)).toBe(6 + 2);
  });

  it("an owner whose team has no column keeps the placeholder and flag", () => {
    expect(findPropertyArt(pack, "city", 2)).toBeNull();
  });

  it("a property the sheet doesn't draw keeps the placeholder", () => {
    expect(findPropertyArt(pack, "airfield", 0)).toBeNull();
  });

  it("a pack with no buildings keeps every placeholder", () => {
    expect(findPropertyArt(parseArtPack({ name: "x" }), "city", 0)).toBeNull();
  });

  it("a port picks the row drawn with its harbor opening the right way, or the plain port row", () => {
    const ports = parseArtPack({ name: "x", properties: { ...properties, rows: ["port", "port:E"] } });
    expect(findPropertyArt(ports, "port", null, "E")).toBe(3);
    expect(findPropertyArt(ports, "port", null, "W")).toBe(0);
    expect(findPropertyArt(ports, "port", null)).toBe(0);
  });

  it("the default pack has a port opening each way (08-art-pipeline §15)", () => {
    expect(parseArtPack(defaultPack).properties?.rows).toEqual(expect.arrayContaining(["port", "port:N", "port:E", "port:W"]));
  });

  it.each([
    ["a row that isn't a property", { ...properties, rows: ["forest"] }, /isn't a property/],
    ["a row opening a way that isn't a side", { ...properties, rows: ["port:X"] }, /isn't a property/],
    ["no columns", { ...properties, columns: [] }, /owner names/],
  ])("rejects %s", (_, change, message) => {
    expect(() => parseArtPack({ name: "x", properties: change })).toThrow(message);
  });
});

describe("art packs: winter sheets (08-art-pipeline §21)", () => {
  it("terrain and building sheets can name a winter version with the same layout", () => {
    const pack = parseArtPack({
      name: "x",
      terrain: { path: "t.png", winterPath: "t-winter.png", tiles: { plains: 0 } },
      properties: { path: "b.png", winterPath: "b-winter.png", columns: ["neutral"], rows: ["city"] },
    });
    expect(pack.terrain?.winterPath).toBe("t-winter.png");
    expect(pack.properties?.winterPath).toBe("b-winter.png");
  });

  it("a pack without winter sheets has none, so winter maps fall back to its summer art", () => {
    const pack = parseArtPack({ name: "x", terrain: { path: "t.png", tiles: { plains: 0 } } });
    expect(pack.terrain?.winterPath).toBeUndefined();
  });

  it("rejects a winter sheet outside the pack", () => {
    expect(() => parseArtPack({ name: "x", terrain: { path: "t.png", winterPath: "https://example.com/t.png", tiles: {} } })).toThrow(/winterPath/);
  });

  it("the default pack ships winter terrain and buildings", () => {
    const pack = parseArtPack(defaultPack);
    expect(pack.terrain?.winterPath).toMatch(/terrain-32-winter\.png$/);
    expect(pack.properties?.winterPath).toMatch(/buildings-32-winter\.png$/);
  });
});

describe("art packs: snowed-in sheets for snowy days (08-art-pipeline §21)", () => {
  it("terrain, building and landscape sheets can each name a snowed-in version with the same layout", () => {
    const pack = parseArtPack({
      name: "x",
      terrain: {
        path: "t.png", snowfallPath: "t-snowfall.png", tiles: { plains: 0 },
        landscapes: { ardennes: { path: "l.png", snowfallPath: "l-snowfall.png", tiles: { forest: [0] } } },
      },
      properties: { path: "b.png", snowfallPath: "b-snowfall.png", columns: ["neutral"], rows: ["city"] },
    });
    expect(pack.terrain?.snowfallPath).toBe("t-snowfall.png");
    expect(pack.terrain?.landscapes?.ardennes?.snowfallPath).toBe("l-snowfall.png");
    expect(pack.properties?.snowfallPath).toBe("b-snowfall.png");
  });

  it("a pack without snowed-in sheets has none, so snowy days fall back to its winter art", () => {
    const pack = parseArtPack({ name: "x", terrain: { path: "t.png", winterPath: "t-winter.png", tiles: { plains: 0 } } });
    expect(pack.terrain?.snowfallPath).toBeUndefined();
  });

  it("rejects a snowed-in sheet outside the pack", () => {
    const outside = "https://example.com/t.png";
    expect(() => parseArtPack({ name: "x", terrain: { path: "t.png", snowfallPath: outside, tiles: {} } })).toThrow(/snowfallPath/);
    expect(() => parseArtPack({ name: "x", properties: { path: "b.png", snowfallPath: outside, columns: ["neutral"], rows: [] } })).toThrow(/snowfallPath/);
    expect(() => parseArtPack({ name: "x", terrain: { path: "t.png", tiles: {}, landscapes: { ardennes: { path: "l.png", snowfallPath: outside, tiles: {} } } } })).toThrow(/snowfallPath/);
  });

  it("the default pack ships snowed-in art for every winter sheet, and for the landscape of every map where it snows", () => {
    const pack = parseArtPack(defaultPack);
    expect(pack.terrain?.snowfallPath).toMatch(/terrain-32-snowfall\.png$/);
    expect(pack.properties?.snowfallPath).toMatch(/buildings-32-snowfall\.png$/);
    const snowy = SCENARIOS.filter((s) => s.setup.weather?.season === "winter" && s.setup.weather.forecast.some((f) => f.weather === "snow"));
    expect(snowy.map((s) => s.id)).toEqual(expect.arrayContaining(["bastogne", "stalingrad"]));
    for (const { landscape } of snowy) expect(pack.terrain?.landscapes?.[landscape ?? ""]?.snowfallPath).toMatch(/-snowfall\.png$/);
  });
});

describe("art packs: desert sheets (08-art-pipeline §21)", () => {
  it("terrain and building sheets can name a desert version with the same layout", () => {
    const pack = parseArtPack({
      name: "x",
      terrain: { path: "t.png", desertPath: "t-desert.png", tiles: { plains: 0 } },
      properties: { path: "b.png", desertPath: "b-desert.png", columns: ["neutral"], rows: ["city"] },
    });
    expect(pack.terrain?.desertPath).toBe("t-desert.png");
    expect(pack.properties?.desertPath).toBe("b-desert.png");
  });

  it("rejects a desert sheet outside the pack", () => {
    expect(() => parseArtPack({ name: "x", terrain: { path: "t.png", desertPath: "https://example.com/t.png", tiles: {} } })).toThrow(/desertPath/);
  });

  it("the default pack ships desert terrain and buildings", () => {
    const pack = parseArtPack(defaultPack);
    expect(pack.terrain?.desertPath).toMatch(/terrain-32-desert\.png$/);
    expect(pack.properties?.desertPath).toMatch(/buildings-32-desert\.png$/);
  });

  it("the default pack has its own tiles for minefields, ridges and the salt marsh (02-terrain §4b)", () => {
    const tiles = parseArtPack(defaultPack).terrain?.tiles;
    for (const terrain of ["minefield", "ridge", "saltMarsh"] as const) expect(tiles?.[terrain]?.length, terrain).toBeGreaterThan(0);
  });
});

describe("art packs: landscapes (08-art-pipeline §23)", () => {
  const terrain = (landscapes: unknown) => ({ name: "x", terrain: { path: "t.png", tiles: { plains: 0 }, landscapes } });

  it("a terrain sheet can name a sheet for each landscape, with its own tiles for forests and hills", () => {
    const pack = parseArtPack(terrain({ steppe: { path: "steppe.png", tiles: { forest: [0, 1], hills: 2 } } }));
    expect(pack.terrain?.landscapes?.steppe).toEqual({ path: "steppe.png", tiles: { forest: [0, 1], hills: [2] } });
  });

  it("a pack without landscapes has none, so every map draws the terrain sheet's forests and hills", () => {
    expect(parseArtPack({ name: "x", terrain: { path: "t.png", tiles: {} } }).terrain?.landscapes).toBeUndefined();
  });

  it("rejects a landscape sheet outside the pack", () => {
    expect(() => parseArtPack(terrain({ steppe: { path: "https://example.com/s.png", tiles: {} } }))).toThrow(/steppe.*path/);
  });

  it("rejects a landscape that redraws terrain which joins its neighbors: roads, rivers, railways, bridges, the sea and beaches", () => {
    for (const joined of ["road", "river", "railway", "bridge", "sea", "reef", "beach"]) {
      expect(() => parseArtPack(terrain({ steppe: { path: "s.png", tiles: { [joined]: 0 } } })), joined).toThrow(/joins its neighbors/);
    }
  });

  it("rejects unknown terrain in a landscape", () => {
    expect(() => parseArtPack(terrain({ steppe: { path: "s.png", tiles: { jungle: 0 } } }))).toThrow(/unknown terrain/);
  });

  it("every built-in map names a landscape, and the default pack draws forests and hills for each", () => {
    const landscapes = parseArtPack(defaultPack).terrain?.landscapes ?? {};
    for (const scenario of [...SCENARIOS, ...SURVIVAL_SCENARIOS]) {
      const own = scenario.landscape === undefined ? undefined : landscapes[scenario.landscape];
      expect(own?.tiles.forest?.length, scenario.id).toBeGreaterThan(0);
      expect(own?.tiles.hills?.length, scenario.id).toBeGreaterThan(0);
    }
  });

  it("each map's landscape is the place it shows: maps of one place share it, and different places don't (08-art-pipeline §23)", () => {
    const of = (id: string) => [...SCENARIOS, ...SURVIVAL_SCENARIOS].find((s) => s.id === id)?.landscape;
    expect(of("el-alamein")).toBe(of("gazala")); // both in the Libyan desert
    expect(of("guadalcanal")).toBe(of("the-slot")); // both in the Solomons
    expect(of("midway")).toBe(of("wake-island")); // both coral atolls
    expect(of("sedan")).toBe(of("dunkirk")); // both in Flanders and the north of France
    const places = ["normandy", "dunkirk", "market-garden", "battle-of-britain", "bastogne", "stalingrad", "sevastopol", "kursk", "el-alamein", "guadalcanal", "midway", "iwo-jima", "ten-go", "crete"];
    expect(new Set(places.map(of)).size).toBe(places.length);
  });
});

describe("each nation's colors (08-art-pipeline §12)", () => {
  const teams = (nations: Parameters<typeof assignPlayerArt>[1], pack = BUILT_IN_PACK) => assignPlayerArt(pack, nations).map((p) => p.team);

  it("each army wears what it wore in the war: US olive drab, German field grey, Japanese khaki, Soviet 4BO green", () => {
    expect(teams(["us", "germany"])).toEqual(["olive", "grey"]);
    expect(teams(["us", "japan"])).toEqual(["olive", "khaki"]);
    expect(teams(["ussr", "germany"])).toEqual(["green4bo", "grey"]);
  });

  it("a nation keeps its color whichever player slot it's in", () => {
    expect(teams(["germany", "us"])).toEqual(["grey", "olive"]);
  });

  it("on every built-in map, each side wears its own nation's color and no one wears red", () => {
    for (const scenario of SCENARIOS) {
      const nations = scenario.setup.players.map((p) => p.nation);
      expect(teams(nations), scenario.name).toEqual(nations.map((n) => BUILT_IN_PACK.nationColors[n]?.team));
      expect(teams(nations), scenario.name).not.toContain("red");
    }
  });

  it("two players of the same nation can still be told apart: the second takes the next free player color", () => {
    expect(teams(["us", "us"])).toEqual(["olive", "red"]);
    expect(teams(["germany", "germany"])).toEqual(["olive", "red"]);
  });

  it("a nation with no color of its own takes a player color nobody else is wearing", () => {
    const pack = parseArtPack({ name: "x", nationColors: { us: { team: "olive", fill: "#64783a", outline: "#2a3818" } } });
    expect(teams(["uk", "us"], pack)).toEqual(["red", "olive"]);
  });

  it("the UK wears British brown, so a US and a UK player on the same map never match (08-art-pipeline §12)", () => {
    expect(teams(["us", "uk", "germany"])).toEqual(["olive", "brown", "grey"]);
  });

  it("Canada borrows the UK's color and the UK's unit art (00-master-design §6)", () => {
    expect(teams(["canada", "germany"])).toEqual(["brown", "grey"]);
    const pack = parseArtPack(defaultPack);
    try {
      setGameNations(["canada", "germany"]);
      const tank = findUnitArt(pack, "canada", 0, "heavyTank");
      expect(tank && pack.unitSheets[tank.sheet]?.nation).toBe("uk");
    } finally {
      setGameNations([]);
    }
  });

  it("Italy has its own unit art, in blue, its azzurro, so Germany keeps field grey on a map with both (18-scenarios-north-africa §1)", () => {
    expect(teams(["uk", "germany", "italy"])).toEqual(["brown", "grey", "blue"]);
    const pack = parseArtPack(defaultPack);
    try {
      setGameNations(["uk", "germany", "italy"]);
      for (const type of ["infantry", "assaultInfantry", "recon", "halftrack", "lightTank", "mediumTank", "tankDestroyer", "artillery", "mobileAA", "flakGun", "fighter", "bomber", "transportAircraft"] as const) {
        const art = findUnitArt(pack, "italy", 2, type);
        expect(art && pack.unitSheets[art.sheet]?.nation, type).toBe("italy");
        expect(art && pack.unitSheets[art.sheet]?.team, type).toBe("blue");
      }
    } finally {
      setGameNations([]);
    }
  });

  it("Italy fielded no heavy tank, rocket artillery or ships of its own here, so it has no art for them (01-units §1)", () => {
    const pack = parseArtPack(defaultPack);
    const rows = pack.unitSheets.filter((s) => s.nation === "italy").flatMap((s) => s.rows);
    for (const type of ["heavyTank", "rocketArtillery", "battleship", "diveBomber"] as const) expect(rows).not.toContain(type);
  });

  it("Free France borrows the UK's unit art but wears army green, so the UK keeps its brown on Gazala (18-scenarios-north-africa §2)", () => {
    expect(teams(["uk", "freeFrance", "germany", "italy"])).toEqual(["brown", "olive", "grey", "blue"]);
    const pack = parseArtPack(defaultPack);
    try {
      setGameNations(["uk", "freeFrance", "germany", "italy"]);
      const soldier = findUnitArt(pack, "freeFrance", 1, "infantry");
      expect(soldier && pack.unitSheets[soldier.sheet]?.nation).toBe("uk");
      expect(soldier && pack.unitSheets[soldier.sheet]?.team).toBe("olive");
    } finally {
      setGameNations([]);
    }
  });

  it("Free France's Recon is its own sprite, the UK's Daimler with the tricolour roundel, in every player color; the rest is borrowed (08-art-pipeline §12)", () => {
    const pack = parseArtPack(defaultPack);
    const own = pack.unitSheets.filter((sheet) => sheet.nation === "freeFrance");
    expect(new Set(own.flatMap((sheet) => sheet.rows))).toEqual(new Set(["recon"]));
    expect(own.map((sheet) => sheet.team).sort()).toEqual(["blue", "olive", "red"]);
    try {
      setGameNations(["uk", "freeFrance", "germany", "italy"]);
      const recon = findUnitArt(pack, "freeFrance", 1, "recon");
      expect(recon && pack.unitSheets[recon.sheet]?.nation).toBe("freeFrance");
      const ukRecon = findUnitArt(pack, "uk", 0, "recon");
      expect(ukRecon && pack.unitSheets[ukRecon.sheet]?.nation).toBe("uk");
    } finally {
      setGameNations([]);
    }
  });

  it("France has its own unit art, in blue, for everything it can build on Sedan, and borrows the UK's for the rest (26-scenarios-sedan §1)", () => {
    expect(teams(["france", "uk", "germany"])).toEqual(["blue", "brown", "grey"]);
    const sedan = SCENARIOS.find((s) => s.id === "sedan");
    const france = sedan?.setup.players[0];
    const pack = parseArtPack(defaultPack);
    try {
      setGameNations(["france", "uk", "germany"]);
      expect(france?.buildable?.length).toBeGreaterThan(0);
      for (const type of france?.buildable ?? []) {
        const art = findUnitArt(pack, "france", 0, type);
        expect(art && pack.unitSheets[art.sheet]?.nation, type).toBe("france");
        expect(art && pack.unitSheets[art.sheet]?.team, type).toBe("blue");
      }
      const borrowed = findUnitArt(pack, "france", 0, "transportAircraft");
      if (borrowed) expect(pack.unitSheets[borrowed.sheet]?.nation).toBe("uk");
    } finally {
      setGameNations([]);
    }
  });

  it("France's flag is the plain tricolour, and battle scenes draw its own soldiers and machines (08-art-pipeline §12)", () => {
    for (const row of FLAGS.france) expect(row).toBe("BBBBBWWWWWWRRRRR");
    expect(drawnAs("france")).toBe("france");
  });

  it("battle scenes draw each nation's own equipment; Canada and Free France borrow the UK's", () => {
    expect(drawnAs("italy")).toBe("italy");
    expect(drawnAs("freeFrance")).toBe("uk");
    expect(FLAGS.freeFrance).not.toEqual(FLAGS.uk);
    expect(drawnAs("canada")).toBe("uk");
    expect(drawnAs("germany")).toBe("germany");
    expect(FLAGS.italy).not.toEqual(FLAGS.germany);
  });

  it("a pack can give nations its own colors, or none so every player keeps their slot's color", () => {
    const own = parseArtPack({ name: "x", nationColors: { germany: { team: "blue", fill: "#3a6fd8", outline: "#1a3270" } } });
    expect(teams(["us", "germany"], own)).toEqual(["olive", "blue"]);
    const none = parseArtPack({ name: "x", nationColors: {} });
    expect(teams(["us", "germany"], none)).toEqual(["olive", "red"]);
  });

  it("a pack that doesn't mention nation colors uses the built-in ones", () => {
    expect(parseArtPack({ name: "x" }).nationColors).toEqual(BUILT_IN_PACK.nationColors);
  });

  it("once a game starts, units, buildings and panel colors all follow the players' nations", () => {
    const pack = parseArtPack(defaultPack);
    try {
      setGameNations(["us", "germany"]);
      expect(playerArt(pack, 1).team).toBe("grey");
      const tank = findUnitArt(pack, "germany", 1, "mediumTank");
      expect(tank && pack.unitSheets[tank.sheet]?.team).toBe("grey");
      expect(findPropertyArt(pack, "city", 1)).toBe(pack.properties?.columns.indexOf("grey"));
    } finally {
      setGameNations([]);
    }
  });

  it("the default pack has unit sheets in every nation's own color, and a buildings column for each", () => {
    const pack = parseArtPack(defaultPack);
    for (const [nation, art] of Object.entries(pack.nationColors)) {
      const own = pack.unitSheets.filter((s) => s.nation === nation && s.team === art.team);
      const any = pack.unitSheets.filter((s) => s.nation === nation && s.team === "red");
      expect(own.flatMap((s) => s.rows), nation).toEqual(any.flatMap((s) => s.rows));
      expect(pack.properties?.columns, nation).toContain(art.team);
    }
  });
});
