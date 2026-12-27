import type { NationId } from "../engine/data/nations";
import type { Point } from "../engine/map";
import type { GameState } from "../engine/state";
import { playerColors } from "../game/placeholderUnits";
import { tileInfo, type Passenger, type Supply } from "../game/tileInfo";
import { el, stars } from "./dom";
import { drawFlag } from "./flag";

/** The terrain under the cursor and its defense, and the unit there if any. Stays away from the cursor. */
/** `cursorOnLeft`: the cursor is in the left half of the screen, so the panel goes right. */
/** `inFog`: the tile is out of the viewer's sight (19-fog-of-war §7). */
export function createTileInfo(root: HTMLElement): { show: (state: GameState, tile: Point, cursorOnLeft: boolean, inFog: boolean) => void } {
  const panel = el("div", "panel tile-info");
  const title = el("div", "panel-title tile-title");
  const propertyFlag = el("span", "tile-flag");
  const name = el("span");
  title.append(propertyFlag, name);
  const defense = el("div", "tile-defense");
  const objectiveLine = el("div", "tile-objective", "★ Objective");
  const fogLine = el("div", "tile-fog", "Fog: out of sight");
  const captureLine = el("div", "tile-capture");
  const bridgeLine = el("div", "tile-capture");
  const citySupplyLine = el("div", "tile-capture");
  const cityLoadLine = el("div", "tile-supply");
  const unitLine = el("div", "tile-unit");
  const unitFlag = el("span", "tile-flag");
  const unitName = el("span");
  unitLine.append(unitFlag, unitName);
  // Each flag is only redrawn when the nation it shows changes.
  const showFlag = flagSetter(unitFlag);
  const showPropertyFlag = flagSetter(propertyFlag);
  const supplyLine = el("div", "tile-supply");
  const fuelText = el("span");
  const ammoText = el("span");
  supplyLine.append(fuelText, ammoText);
  const cargoLine = el("div", "tile-cargo");
  panel.append(title, defense, fogLine, objectiveLine, captureLine, citySupplyLine, bridgeLine, unitLine, supplyLine, cityLoadLine, cargoLine);
  root.append(panel);

  return {
    show(state, tile, cursorOnLeft, inFog) {
      const info = tileInfo(state, tile);
      fogLine.hidden = !inFog;
      name.textContent = info.terrain;
      // A property owned by a player shows that nation's flag, as a unit does.
      showPropertyFlag(info.propertyNation);
      defense.textContent = info.stars > 0 ? `Defense ${stars(info.stars)}` : "No defense";
      unitLine.hidden = !info.unit;
      unitName.textContent = info.unit?.name ?? "";
      showFlag(info.unit?.nation ?? null);
      unitLine.style.color = info.unit ? playerColors(info.unit.owner)[0] : "";
      objectiveLine.hidden = !info.objective;
      const unit = info.unit;
      supplyLine.hidden = !unit;
      // A unit with no fuel tank (a Radar Station) shows no fuel line.
      fuelText.textContent = unit && unit.fuel.max > 0 ? `Fuel ${unit.fuel.left}/${unit.fuel.max}` : "";
      fuelText.classList.toggle("tile-low", unit?.fuel.low === true);
      fuelText.classList.toggle("tile-empty", unit?.fuel.empty === true);
      ammoText.hidden = !unit?.ammo;
      ammoText.textContent = unit?.ammo ? `${unit.ammo.label} ${unit.ammo.left}/${unit.ammo.max}` : "";
      ammoText.classList.toggle("tile-low", unit?.ammo?.low === true);
      ammoText.classList.toggle("tile-empty", unit?.ammo?.empty === true);
      captureLine.hidden = !info.capture;
      captureLine.textContent = info.capture ? `Capture ${info.capture.left}/${info.capture.total}` : "";
      // Cities with limited supplies, and the trucks that fill them (05-supply-transport §3c).
      showCount(citySupplyLine, info.citySupplies);
      showCount(cityLoadLine, unit?.cityLoads ?? null);
      // Major Bridges (02-terrain §4a).
      const bridge = info.bridge;
      bridgeLine.hidden = !bridge;
      bridgeLine.textContent = !bridge
        ? ""
        : bridge.action === "blow"
          ? `Can be blown by ${bridge.by}`
          : `Can be rebuilt by ${bridge.by}: ${bridge.left}/${bridge.total}`;
      // A transport lists who is aboard, each with HP, fuel and ammo (05-supply-transport §4).
      const cargo = info.unit?.cargo;
      cargoLine.hidden = !cargo;
      cargoLine.replaceChildren(...(cargo ? cargoRows(cargo) : []));
      panel.classList.toggle("tile-info-right", cursorOnLeft);
    },
  };
}

/** One "Supplies 3/5" line, orange at the last one and red at none; hidden for null. */
function showCount(line: HTMLElement, count: Supply | null): void {
  line.hidden = !count;
  line.textContent = count ? `${count.label} ${count.left}/${count.max}` : "";
  line.classList.toggle("tile-low", count?.low === true);
  line.classList.toggle("tile-empty", count?.empty === true);
}

/** Shows a nation's flag in this slot, or hides it for null, redrawing only when the nation changes. */
function flagSetter(slot: HTMLElement): (nation: NationId | null) => void {
  let shown: NationId | null = null;
  slot.hidden = true;
  return (nation) => {
    slot.hidden = nation === null;
    if (nation === shown) return;
    slot.replaceChildren(...(nation ? [drawFlag(nation)] : []));
    shown = nation;
  };
}

/** "Carrying: nothing", or a heading and one row per passenger with its HP, fuel and ammo. */
function cargoRows(cargo: readonly Passenger[]): HTMLElement[] {
  if (cargo.length === 0) return [el("div", undefined, "Carrying: nothing")];
  return [
    el("div", undefined, "Carrying:"),
    ...cargo.map((p) => {
      const row = el("div", "tile-passenger");
      const fuel = el("span", supplyClass(p.fuel), `Fuel ${p.fuel.left}/${p.fuel.max}`);
      const parts: HTMLElement[] = [el("span", "tile-passenger-name", p.name), el("span", undefined, `HP ${p.hp}`), fuel];
      if (p.ammo) parts.push(el("span", supplyClass(p.ammo), `${p.ammo.label} ${p.ammo.left}/${p.ammo.max}`));
      row.append(...parts);
      return row;
    }),
  ];
}

/** The warning classes for a fuel or ammo line: orange when low, red when empty (05-supply-transport §11). */
function supplyClass(supply: Supply): string | undefined {
  return supply.empty ? "tile-low tile-empty" : supply.low ? "tile-low" : undefined;
}
