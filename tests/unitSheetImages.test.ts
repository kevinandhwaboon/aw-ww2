import { describe, expect, it } from "vitest";
import { parseArtPack } from "../src/game/artPack";
import defaultPack from "../public/assets/packs/default/pack.json";

// The sheet images themselves, read as data URLs through Vite (so this file is checked by tsconfig.json).
const images = import.meta.glob<string>("../public/assets/units/*.png", { query: "?inline", import: "default", eager: true });
const terrainImages = import.meta.glob<string>("../public/assets/terrain/landscape-*.png", { query: "?inline", import: "default", eager: true });

/** A PNG's width and height: the first two numbers of its header chunk. */
function pngSize(dataUrl: string): [number, number] {
  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  const header = new DataView(bytes.buffer);
  return [header.getUint32(16), header.getUint32(20)];
}

describe("the default pack's unit sheet images", () => {
  it("every one is as wide and tall as its views, frames and rows say (08-art-pipeline §22)", () => {
    for (const unitSheet of parseArtPack(defaultPack).unitSheets) {
      const image = images[unitSheet.path.replace("../../units/", "../public/assets/units/")];
      if (!image) throw new Error(`no image for ${unitSheet.path}`);
      const [width, height] = pngSize(image);
      expect(width, unitSheet.path).toBe(unitSheet.facings.length * unitSheet.frames * unitSheet.frameSize);
      expect(height, unitSheet.path).toBeGreaterThanOrEqual(unitSheet.rows.length * unitSheet.frameSize);
    }
  });
});

describe("the default pack's landscape sheet images (08-art-pipeline §23)", () => {
  it("each is one row of tiles the terrain sheet's size, with every tile its landscape lists", () => {
    const terrain = parseArtPack(defaultPack).terrain;
    if (!terrain?.landscapes) throw new Error("no landscapes");
    for (const [id, landscape] of Object.entries(terrain.landscapes)) {
      const image = terrainImages[landscape.path.replace("../../terrain/", "../public/assets/terrain/")];
      if (!image) throw new Error(`no image for ${id}`);
      const [width, height] = pngSize(image);
      expect(height, id).toBe(terrain.tileHeight);
      const last = Math.max(...Object.values(landscape.tiles).flat());
      expect(width, id).toBeGreaterThanOrEqual((last + 1) * terrain.tileWidth);
    }
  });
});
