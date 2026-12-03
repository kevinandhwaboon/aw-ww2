// Draws Free France's own 32x32 map sprite (18-scenarios-north-africa §2, 08-art-pipeline §12): the
// UK's Daimler armoured car with the French tricolour roundel in place of the RAF's. Free France
// borrows every other sprite from the UK (ART_LOANS); this is the only one of the units it fields
// that carries a marking. One row per sheet, as for the Supply Truck: side, down, up, two frames
// each (§22).
//
// Run: node tools/art/freefrench32.mjs   (writes public/assets/units/ff-recon-32-*.png and docs/art/ff-recon-32.png)

import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cockade, fixedColors, teamRamps } from "./kit32.mjs";
import { daimler } from "./uk-units32.mjs";
import { freeFrenchReconViews } from "./facings32.mjs";
import { canvas, savePng, stamp } from "./png.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

// Free France wears army green (18-scenarios-north-africa §2); red and blue for when it can't.
const TEAMS = ["olive", "red", "blue"];

const views = freeFrenchReconViews();
const all = [daimler(0, cockade), daimler(1, cockade), ...views.down, ...views.up];
for (const f of all) if (f.length !== 32 || f.some((r) => r.length !== 32)) throw new Error("Free French recon is not 32x32");

for (const team of TEAMS) {
  const sheet = canvas(32 * 6, 32);
  all.forEach((f, col) => stamp(sheet, f, { ...fixedColors, ...teamRamps[team] }, col * 32, 0));
  savePng(sheet, join(root, "public", "assets", "units", `ff-recon-32-${team}.png`));
}

// Docs preview: side, down and up in army green, on sand at 3x.
const scale = 3, cell = 32 * scale;
const preview = canvas(6 * (cell + 2) - 2, cell);
preview.px.fill(255);
all.forEach((f, col) => {
  stamp(preview, Array(32).fill("G".repeat(32)), { G: "#d8c08a" }, col * (cell + 2), 0, scale);
  stamp(preview, f, { ...fixedColors, ...teamRamps.olive }, col * (cell + 2), 0, scale);
});
savePng(preview, join(root, "docs", "art", "ff-recon-32.png"));
console.log("Free French recon rendered");
