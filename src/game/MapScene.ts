import Phaser from "phaser";
import { suppliesLeft } from "../engine/citySupply";
import type { GameEvent } from "../engine/commands";
import { terrainAt, type Point } from "../engine/map";
import { displayHp, unitAt, type GameState, type PlayerId, type Unit, type UnitId } from "../engine/state";
import * as stats from "../engine/stats";
import { weatherOn } from "../engine/weather";
import type { Season } from "../engine/data/weather";
import type { BattlePlayer } from "./battle/BattleScene";
import type { UnitTypeId } from "../engine/data/units";
import {
  activePack, findPropertyArt, findUnitArt, packColor, packColorNumber, unitFrame, unitName,
  type ColorKey, type LandscapeSheet, type UnitArt, type UnitView,
} from "./artPack";
import { movingPose, type StepDirection } from "./facing";
import type { MapView, MenuItem, RangeKind, RangeLayer } from "./controller";
import { garrisonedBunkers } from "./garrison";
import { center, MapPlayback } from "./mapPlayback";
import { evacuationTiles, objectiveTiles } from "./objectives";
import { packFileUrl } from "./loadArtPack";
import { drawPixelText, GLYPH_HEIGHT, textWidth } from "./pixelFont";
import { drawPlaceholderTileset, tileIndex, TILE_SIZE } from "./placeholderTiles";
import { rainDrops, RAIN_STREAK } from "./mapRain";
import { FLURRY_FLAKES, FLURRY_SIZE, flurryFlakes, snowFlurries } from "./mapSnow";
import { portOpening, terrainLayers } from "./terrainTiles";
import { clampScroll, FOLLOW_MARGIN_SQUARES, inLeftHalf, revealScroll, type Scroll, type Size } from "./viewport";
import { drawAmmoCanBadge, drawCitySuppliesBadge, drawFuelCanBadge, drawHpBadge, drawSubmergedBadge, drawUnitMarker, drawVeterancyBadge, playerColors } from "./placeholderUnits";
import { supplyWarnings } from "./tileInfo";
import { sounds, soundKey } from "./sound/player";
import { SOUND_IDS, type SoundId } from "./sound/sounds";

/** How long one blink of the low-supply cans takes, on and off. */
const WARNING_BLINK_MS = 900;

/** What the scene reports to whoever handles input (the InputController, wired up in main.ts). */
export interface MapInputHandlers {
  onCursorMove(tile: Point): void;
  /** Where an arrow key takes the cursor from `from`. */
  nextCursor(from: Point, step: Point): Point;
  onConfirm(tile: Point): void;
  onCancel(): void;
  onMenuChoice(id: string): void;
  /** X or the right mouse button went down. */
  onPeekStart(tile: Point): void;
  /** X or the right mouse button was released. */
  onPeekEnd(): void;
}

export interface MapSceneOptions {
  readonly state: GameState;
  /** The place the map shows, for its own forest and hill tiles (08-art-pipeline §23). Art only. */
  readonly landscape?: string | undefined;
  /** Called when the cursor moves to a new tile (for the info panels). */
  readonly onCursorMove: (tile: Point) => void;
}

const RANGE_COLORS: Record<RangeKind, ColorKey> = { move: "rangeMove", inspect: "rangeInspect", attack: "rangeAttack", radar: "rangeRadar" };
/** A radar's sight covers a wide area, so it's laid on lighter to keep the map under it readable. */
const RANGE_ALPHA: Record<RangeKind, number> = { move: 0.5, inspect: 0.5, attack: 0.5, radar: 0.3 };
const MENU = { pad: 3, itemHeight: GLYPH_HEIGHT + 4 };
const IDLE_FRAMES_PER_SECOND = 3;
/** Moving units animate faster: soldiers step, treads and wheels roll, propellers spin (08-art-pipeline §22). */
const MOVE_FRAMES_PER_SECOND = 12;
/** How long the view takes to pan to the cursor. */
const CURSOR_PAN_MS = 90;
/** Unit shadows fall to the lower right, like the terrain's (08-art-pipeline §16). */
const UNIT_SHADOW_OFFSET = { x: 2, y: 1 };
const UNIT_SHADOW_ALPHA = 0.35;
/** How dark tiles out of sight are drawn in fog of war (19-fog-of-war §7). */
const FOG_ALPHA = 0.5;
const unitSheetKey = (sheet: number) => `pack-units-${sheet}`;

/** What a unit's sprite was drawn from, so it can be turned to face the way it moves. */
interface UnitLook {
  readonly type: UnitTypeId;
  /** Null for a placeholder marker, which never turns. */
  readonly art: UnitArt | null;
  /** Mirrored at rest: the map faces this player left (08-art-pipeline §12). */
  readonly restingFlip: boolean;
  readonly acted: boolean;
  readonly shadow: Phaser.GameObjects.Sprite | null;
}
const TERRAIN_SHEET_KEY = "pack-terrain";
const PROPERTY_SHEET_KEY = "pack-properties";
const LANDSCAPE_SHEET_KEY = "pack-landscape";
/** Winter and desert versions of the two sheets, same layouts (08-art-pipeline §21). */
const seasonKey = (key: string, season: Season) => `${key}-${season}`;
/** The snowed-in version of a sheet, for a winter map's snowy days (08-art-pipeline §21). */
const snowfallKey = (key: string) => `${key}-snowfall`;
/** How strongly the grey light of a snowy day lies over the ground. */
const SNOW_SKY_ALPHA = 0.17;
const flurryFrame = (picture: number) => `flurry-${picture}`;
/** How long each frame of moving water shows. */
const TERRAIN_FRAME_MS = 600;
const terrainFrameKey = (frame: number) => `terrain-frame-${frame}`;
/** Changes when any building changes hands or any bunker is garrisoned or left, so the map repaints. */
const ownerKey = (state: GameState) =>
  `${state.properties.map((p) => p.owner ?? "-").join(",")}|${[...garrisonedBunkers(state)].map(([tile, owner]) => `${tile}:${owner}`).join(",")}`;

/**
 * Draws the map, units, move ranges, the path arrow and the action menu, and plays engine events
 * as animations. Presentation only: it reports input and never decides outcomes.
 */
export class MapScene extends Phaser.Scene implements MapView {
  private state: GameState;
  private handlers?: MapInputHandlers;
  private cursorTile: Point = { x: 0, y: 0 };

  private terrainImage?: Phaser.GameObjects.Image;
  private terrainFrames = 1;
  /** Canvas pixels per map pixel for the painted terrain: 2 when a sheet is drawn for the 32-pixel grid. */
  private terrainResolution = 1;
  private terrainFrame = 0;
  private placeholderTiles?: HTMLCanvasElement;
  private drawnTerrain: GameState["map"]["terrain"] = [];
  private cursor?: Phaser.GameObjects.Graphics;
  private rangeLayer?: Phaser.GameObjects.Graphics;
  /** Darkens tiles out of sight in fog of war. */
  private fogLayer?: Phaser.GameObjects.Graphics;
  /** The tiles in sight, by index; null when every tile is (no fog, or nobody's view). */
  private inSight: ReadonlySet<number> | null = null;
  private stateLayer?: Phaser.GameObjects.Container;
  /** Who owned each property when the terrain was last painted, since buildings are painted with it. */
  private drawnOwners = "";
  private drawnSnowing = false;
  private pathLayer?: Phaser.GameObjects.Graphics;
  private unitSprites = new Map<UnitId, Phaser.GameObjects.Container>();
  /** Each unit's sprite inside its container, and the units drawn inside a garrisoned bunker. */
  private unitImages = new Map<UnitId, Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>();
  private unitLooks = new Map<UnitId, UnitLook>();
  private garrisoned = new Set<UnitId>();
  private previewed: UnitId | undefined;
  /** A state drawn in place of the game's, e.g. an aircraft out on its Carrier while it's launched. */
  private preview: GameState | undefined;
  private menu:
    | { container: Phaser.GameObjects.Container; items: readonly MenuItem[]; rect: Phaser.Geom.Rectangle; selected: number }
    | undefined;
  private forecastPanel: Phaser.GameObjects.Container | undefined;
  private pixelScale = 1;
  private created = false;
  /** Resolves once Phaser has created the scene, so there's something to animate on. */
  private readonly whenCreated: Promise<void>;
  private resolveCreated: () => void = () => undefined;
  /** A cargo peek asked for before the scene was created, shown as soon as it is. */
  private pendingPeek: Point | null = null;
  /** Plays attacks as split-screen battle scenes (08-art-pipeline §18); null plays them on the map. */
  private battle: BattlePlayer | null = null;
  private readonly playback = new MapPlayback({
    scene: this,
    state: () => this.state,
    battle: () => this.battle,
    unitSprites: this.unitSprites,
    unitImages: this.unitImages,
    addUnitSprite: (unit) => this.addUnitSprite(unit),
    setUnitMotion: (unitId, direction) => this.setUnitMotion(unitId, direction),
    unitType: (unitId) => this.unitLooks.get(unitId)?.type,
    revealTiles: (tiles, ms) => this.revealTiles(tiles, ms),
    textTexture: (text, color, outline) => this.textTexture(text, color, outline),
    texture: (key, draw) => this.texture(key, draw),
  });

  constructor(private readonly options: MapSceneOptions) {
    super("map");
    this.state = options.state;
    this.whenCreated = new Promise((resolve) => {
      this.resolveCreated = resolve;
    });
  }

  setBattlePlayer(player: BattlePlayer | null): void {
    this.battle = player;
  }

  /**
   * Screen pixels per map pixel. The scene is drawn at screen resolution rather than enlarged
   * afterwards, so 32-pixel unit art keeps its detail inside a 16-pixel square (08-art-pipeline §17).
   */
  setPixelScale(scale: number): void {
    this.pixelScale = scale;
    if (!this.created) return; // create() applies it
    this.cameras.main.setSize(this.scale.width, this.scale.height).setOrigin(0, 0).setZoom(scale);
    this.scrollTo(this.scroll);
    void this.revealTiles([this.cursorTile], 0);
  }

  // ---- The view: which part of a large map is on screen (00-master-design §12) ----

  private scroll: Scroll = { x: 0, y: 0 };
  private panTween: Phaser.Tweens.Tween | undefined;

  /** The visible part of the map, in map pixels. */
  private viewSize(): Size {
    return { width: this.scale.width / this.pixelScale, height: this.scale.height / this.pixelScale };
  }

  /**
   * The part of the map on screen, in map pixels. Not the camera's worldView: that assumes the camera
   * zooms about its middle, but this one zooms from its top-left corner.
   */
  private visibleArea(): Size & Scroll {
    const camera = this.cameras.main;
    return { x: camera.scrollX, y: camera.scrollY, ...this.viewSize() };
  }

  private mapSize(): Size {
    return { width: this.state.map.width * TILE_SIZE, height: this.state.map.height * TILE_SIZE };
  }

  /** The part of the map on screen, in map pixels: menus and panels stay inside it. */
  private visibleRect(): { left: number; top: number; right: number; bottom: number } {
    const view = this.viewSize();
    return { left: this.scroll.x, top: this.scroll.y, right: this.scroll.x + view.width, bottom: this.scroll.y + view.height };
  }

  /** Whether a tile is in the left half of what's on screen, so panels can sit on the other side. */
  tileInLeftHalf(tile: Point): boolean {
    if (!this.created) return tile.x < this.state.map.width / 2;
    return inLeftHalf(tile.x * TILE_SIZE + TILE_SIZE / 2, this.scroll.x, this.viewSize().width);
  }

  /** Whether the tile is in the top half of the view, so a panel over the map can sit away from it. */
  tileInTopHalf(tile: Point): boolean {
    if (!this.created) return tile.y < this.state.map.height / 2;
    return inLeftHalf(tile.y * TILE_SIZE + TILE_SIZE / 2, this.scroll.y, this.viewSize().height);
  }

  /** Moves the view at once, kept inside the map and on whole screen pixels. */
  private scrollTo(target: Scroll): void {
    const clamped = clampScroll(target, this.viewSize(), this.mapSize());
    const snap = (v: number) => Math.round(v * this.pixelScale) / this.pixelScale;
    this.scroll = { x: snap(clamped.x), y: snap(clamped.y) };
    this.cameras.main.setScroll(this.scroll.x, this.scroll.y);
  }

  /**
   * Pans just far enough to show these tiles with a margin, or not at all if they're in view. Tiles
   * that don't fit the view together show the last one. Resolves when the pan finishes.
   */
  private revealTiles(tiles: readonly Point[], ms: number): Promise<void> {
    if (!this.created || tiles.length === 0) return Promise.resolve();
    const xs = tiles.map((t) => t.x * TILE_SIZE);
    const ys = tiles.map((t) => t.y * TILE_SIZE);
    const box = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs) + TILE_SIZE, height: Math.max(...ys) - Math.min(...ys) + TILE_SIZE };
    const view = this.viewSize();
    const last = tiles[tiles.length - 1];
    const fits = box.width <= view.width && box.height <= view.height;
    const target = fits || !last ? box : { x: last.x * TILE_SIZE, y: last.y * TILE_SIZE, width: TILE_SIZE, height: TILE_SIZE };
    const next = revealScroll(this.scroll, view, this.mapSize(), target, FOLLOW_MARGIN_SQUARES * TILE_SIZE);
    return this.panTo(next, ms);
  }

  private panTo(target: Scroll, ms: number): Promise<void> {
    const from = this.scroll;
    if (target.x === from.x && target.y === from.y) return Promise.resolve();
    this.panTween?.stop();
    this.panTween = undefined;
    if (ms <= 0) {
      this.scrollTo(target);
      this.viewMoved();
      return Promise.resolve();
    }
    const position = { ...from };
    return new Promise((resolve) => {
      this.panTween = this.tweens.add({
        targets: position,
        x: target.x,
        y: target.y,
        duration: ms,
        ease: "Sine.easeOut",
        onUpdate: () => this.scrollTo(position),
        onComplete: () => {
          this.viewMoved();
          resolve();
        },
        onStop: () => resolve(),
      });
    });
  }

  /** The panels pick their side from where the cursor is on screen, which a pan changes. */
  private viewMoved(): void {
    this.options.onCursorMove(this.cursorTile);
  }

  setHandlers(handlers: MapInputHandlers): void {
    this.handlers = handlers;
  }

  preload(): void {
    // A file that fails to load just isn't in the texture cache, so that art falls back to placeholders.
    this.load.on("loaderror", (file: { key: string }) => console.warn(`Art pack file failed to load: ${file.key}`));
    const pack = activePack();
    pack.unitSheets.forEach((sheet, i) => {
      this.load.spritesheet(unitSheetKey(i), packFileUrl(sheet.path), { frameWidth: sheet.frameSize, frameHeight: sheet.frameSize });
    });
    // The snowed-in sheets are only needed on a winter map that has snow coming.
    const { season, forecast } = this.state.weather;
    const snowy = season === "winter" && forecast.some((entry) => entry.weather === "snow");
    if (pack.terrain) {
      this.load.image(TERRAIN_SHEET_KEY, packFileUrl(pack.terrain.path));
      if (pack.terrain.winterPath) this.load.image(seasonKey(TERRAIN_SHEET_KEY, "winter"), packFileUrl(pack.terrain.winterPath));
      if (pack.terrain.desertPath) this.load.image(seasonKey(TERRAIN_SHEET_KEY, "desert"), packFileUrl(pack.terrain.desertPath));
      if (snowy && pack.terrain.snowfallPath) this.load.image(snowfallKey(TERRAIN_SHEET_KEY), packFileUrl(pack.terrain.snowfallPath));
      // Only this map's landscape: the others aren't needed.
      const landscape = this.landscape();
      if (landscape) this.load.image(LANDSCAPE_SHEET_KEY, packFileUrl(landscape.path));
      if (snowy && landscape?.snowfallPath) this.load.image(snowfallKey(LANDSCAPE_SHEET_KEY), packFileUrl(landscape.snowfallPath));
    }
    if (pack.properties) {
      this.load.image(PROPERTY_SHEET_KEY, packFileUrl(pack.properties.path));
      if (pack.properties.winterPath) this.load.image(seasonKey(PROPERTY_SHEET_KEY, "winter"), packFileUrl(pack.properties.winterPath));
      if (pack.properties.desertPath) this.load.image(seasonKey(PROPERTY_SHEET_KEY, "desert"), packFileUrl(pack.properties.desertPath));
      if (snowy && pack.properties.snowfallPath) this.load.image(snowfallKey(PROPERTY_SHEET_KEY), packFileUrl(pack.properties.snowfallPath));
    }
    // Sounds download with the art, before the map shows (16-sound §6).
    for (const id of SOUND_IDS) pack.sounds[id]?.forEach((path, i) => this.load.audio(soundKey(id, i), packFileUrl(path)));
  }

  /** Hands the loaded sounds to the sound player. A file that failed to load, and every one after it for that sound, is left out. */
  private attachSounds(): void {
    const loaded = new Map<SoundId, number>();
    for (const id of SOUND_IDS) {
      let count = 0;
      while (this.cache.audio.exists(soundKey(id, count))) count++;
      loaded.set(id, count);
    }
    sounds.attach(this.sound, loaded);
    this.events.once(Phaser.Scenes.Events.DESTROY, () => sounds.detach());
  }

  /** This map's landscape sheet in the pack (08-art-pipeline §23), if the map names one and the pack has it. */
  private landscape(): LandscapeSheet | null {
    const { landscape } = this.options;
    const all = activePack().terrain?.landscapes;
    return landscape !== undefined && all !== undefined && Object.hasOwn(all, landscape) ? (all[landscape] ?? null) : null;
  }

  private snowing(): boolean {
    return weatherOn(this.state) === "snow";
  }

  /**
   * The sheet to draw from: its winter or desert version on such a map, snowed in while it's snowing
   * on a winter one, if the pack has it (08-art-pipeline §21).
   */
  private seasonal(key: string): string {
    const { season } = this.state.weather;
    if (season === "winter" && this.snowing() && this.textures.exists(snowfallKey(key))) return snowfallKey(key);
    const version = seasonKey(key, season);
    return season !== "summer" && this.textures.exists(version) ? version : key;
  }

  private sheetImage(key: string): (CanvasImageSource & { width: number; height: number }) | null {
    return this.textures.exists(key) ? (this.textures.get(key).getSourceImage() as CanvasImageSource & { width: number; height: number }) : null;
  }

  /**
   * Paints the whole map's terrain and buildings into one canvas per animation frame: the pack's
   * tiles where it has them (08-art-pipeline §14–17), placeholders everywhere else. Rows go top to
   * bottom, so anything tall in front overlaps the row behind it. Art drawn for the 32-pixel grid is
   * painted at double resolution and the image scaled back into 16-pixel squares, keeping its detail.
   */
  private paintTerrain(): void {
    const { map } = this.state;
    const snowing = this.snowing();
    const placeholders = (this.placeholderTiles ??= drawPlaceholderTileset());
    const pack = activePack();
    const source = pack.terrain ? this.sheetImage(this.seasonal(TERRAIN_SHEET_KEY)) : null;
    const sheet = source ? pack.terrain : null;
    const frames = sheet?.frames ?? 1;
    const wide = sheet?.tileWidth ?? TILE_SIZE;
    const tall = sheet?.tileHeight ?? TILE_SIZE;
    const across = source ? Math.floor(source.width / wide) : 1;
    const tilesPerFrame = source ? across * Math.floor(source.height / tall / frames) : 0;
    const landscapeImage = sheet ? this.sheetImage(this.seasonal(LANDSCAPE_SHEET_KEY)) : null;
    const landscape = landscapeImage ? this.landscape() : null;
    const landscapeAcross = landscapeImage ? Math.floor(landscapeImage.width / wide) : 1;
    const buildings = pack.properties ? this.sheetImage(this.seasonal(PROPERTY_SHEET_KEY)) : null;
    const buildingWidth = pack.properties?.tileWidth ?? TILE_SIZE;
    const buildingHeight = pack.properties?.tileHeight ?? TILE_SIZE;
    const res = Math.max(source ? wide : TILE_SIZE, buildings ? buildingWidth : TILE_SIZE) / TILE_SIZE;
    const cell = TILE_SIZE * res;
    const owners = new Map<number, PlayerId | null>([
      ...this.state.properties.map((p) => [p.pos.y * map.width + p.pos.x, p.owner] as const),
      ...this.garrisonArt(),
    ]);
    for (let frame = 0; frame < frames; frame++) {
      const key = terrainFrameKey(frame);
      const texture = this.textures.exists(key)
        ? (this.textures.get(key) as Phaser.Textures.CanvasTexture)
        : this.textures.createCanvas(key, map.width * cell, map.height * cell);
      if (!texture) throw new Error("Failed to create the terrain canvas");
      const ctx = texture.getContext();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, map.width * cell, map.height * cell);
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          for (const layer of terrainLayers(map, x, y, sheet, landscape)) {
            if (layer.kind === "placeholder") {
              ctx.drawImage(placeholders, tileIndex(layer.terrain) * TILE_SIZE, 0, TILE_SIZE, TILE_SIZE, x * cell, y * cell, cell, cell);
            } else if (layer.kind === "landscape" && landscapeImage) {
              // The same in every frame: trees and hills don't move.
              const sx = (layer.tile % landscapeAcross) * wide, sy = Math.floor(layer.tile / landscapeAcross) * tall;
              const h = (tall * cell) / wide;
              ctx.drawImage(landscapeImage, sx, sy, wide, tall, x * cell, (y + 1) * cell - h, cell, h);
            } else if (source) {
              const n = layer.tile + frame * tilesPerFrame;
              const sx = (n % across) * wide, sy = Math.floor(n / across) * tall;
              const h = (tall * cell) / wide;
              ctx.drawImage(source, sx, sy, wide, tall, x * cell, (y + 1) * cell - h, cell, h);
            }
          }
          const owner = owners.get(y * map.width + x);
          const terrain = terrainAt(map, { x, y });
          const opens = terrain === "port" ? portOpening(map, x, y) : undefined;
          const building = buildings && owner !== undefined ? findPropertyArt(pack, terrain, owner, opens) : null;
          if (buildings && building !== null && pack.properties) {
            const sx = (building % pack.properties.columns.length) * buildingWidth;
            const sy = Math.floor(building / pack.properties.columns.length) * buildingHeight;
            const h = (buildingHeight * cell) / buildingWidth;
            ctx.drawImage(buildings, sx, sy, buildingWidth, buildingHeight, x * cell, (y + 1) * cell - h, cell, h);
          }
        }
      }
      if (snowing) {
        // A snowy day's grey light, painted in once: the units stand out against it, and so do the flakes.
        ctx.globalAlpha = SNOW_SKY_ALPHA;
        ctx.fillStyle = packColor("snowfallSky");
        ctx.fillRect(0, 0, map.width * cell, map.height * cell);
        ctx.globalAlpha = 1;
      }
      texture.refresh();
    }
    this.terrainFrames = frames;
    this.terrainResolution = res;
    this.drawnTerrain = map.terrain;
    this.drawnOwners = ownerKey(this.state);
    this.drawnSnowing = snowing;
  }

  create(): void {
    this.created = true;
    this.attachSounds();
    this.setPixelScale(this.pixelScale);
    this.paintTerrain();
    this.terrainImage = this.add.image(0, 0, terrainFrameKey(0)).setOrigin(0).setScale(1 / this.terrainResolution);
    if (this.terrainFrames > 1) {
      this.time.addEvent({
        delay: TERRAIN_FRAME_MS,
        loop: true,
        callback: () => {
          this.terrainFrame = (this.terrainFrame + 1) % this.terrainFrames;
          this.terrainImage?.setTexture(terrainFrameKey(this.terrainFrame));
        },
      });
    }

    // Draw order, bottom to top: terrain and buildings, fog, range, flags + units, path arrow, cursor, menu.
    this.fogLayer = this.add.graphics();
    this.drawFog();
    this.rangeLayer = this.add.graphics();
    this.stateLayer = this.add.container(0, 0);
    this.pathLayer = this.add.graphics();
    this.snowLayer = this.makeSnowLayer();
    this.rainLayer = this.makeRainLayer();
    this.cursor = this.add.graphics();
    this.renderState();
    this.drawCursor();
    this.options.onCursorMove(this.cursorTile);

    // A mouse wheel or two-finger trackpad swipe scrolls the view.
    this.input.on("wheel", (_pointer: Phaser.Input.Pointer, _over: unknown, dx: number, dy: number) => {
      this.scrollTo({ x: this.scroll.x + dx / this.pixelScale, y: this.scroll.y + dy / this.pixelScale });
      this.viewMoved();
    });
    this.input.mouse?.disableContextMenu();
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => this.onPointerMove(pointer));
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => this.onPointerDown(pointer));
    this.input.on("pointerup", () => this.handlers?.onPeekEnd());
    this.input.on("pointerupoutside", () => this.handlers?.onPeekEnd());
    this.game.events.on("blur", () => this.handlers?.onPeekEnd()); // a release we'd otherwise never see
    // Not Phaser's keyboard events: they replay earlier keys when several land in one frame.
    // They're removed when the game is destroyed, so an ended game doesn't hear the next one's keys.
    const keys = new AbortController();
    window.addEventListener("keydown", (event) => this.onKey(event), { signal: keys.signal });
    window.addEventListener("keyup", (event) => this.releaseKey(event.key), { signal: keys.signal });
    this.events.once(Phaser.Scenes.Events.DESTROY, () => keys.abort());
    this.resolveCreated();
    this.showCargoPeek(this.pendingPeek);
  }

  private snowLayer?: Phaser.GameObjects.Blitter;
  private rainLayer?: Phaser.GameObjects.Blitter;
  /** The panel listing a transport's passengers while the cursor is on it. */
  private cargoPeek: Phaser.GameObjects.Container | undefined;
  /** The cans in that panel, which blink with the map's. */
  private peekBadges: Phaser.GameObjects.Image[] = [];
  /** The flashing gas and ammo cans on the map, redrawn with the state. */
  private warningBadges: Phaser.GameObjects.Image[] = [];

  /** Blinks the low-supply cans and moves the day's snow or rain (12-weather §5). */
  override update(time: number): void {
    // Low-supply cans blink together: on for most of the beat, off briefly, so they catch the eye.
    const on = time % WARNING_BLINK_MS < WARNING_BLINK_MS * 0.65;
    for (const badge of this.warningBadges) badge.setVisible(on);
    for (const badge of this.peekBadges) badge.setVisible(on);
    const today = weatherOn(this.state);
    this.showSnow(today === "snow", time);
    this.showRain(today === "rain", time);
  }

  /** The snow's flurry pictures (12-weather §5), drawn together; hidden until it snows. Half a map pixel to a picture's pixel. */
  private makeSnowLayer(): Phaser.GameObjects.Blitter {
    const key = "snow-flurries";
    if (!this.textures.exists(key)) {
      const side = FLURRY_SIZE * 2;
      const texture = this.textures.createCanvas(key, side * FLURRY_FLAKES.length, side);
      if (!texture) throw new Error("Failed to create the snow canvas");
      const ctx = texture.getContext();
      FLURRY_FLAKES.forEach((size, picture) => {
        for (const { x, y } of flurryFlakes(picture)) {
          // A faint shadow below each flake, so it shows over snowy ground as well as over trees.
          ctx.globalAlpha = 0.4;
          ctx.fillStyle = packColor("snowfallShadow");
          ctx.fillRect(picture * side + x + 1, y + 1, size, size);
          ctx.globalAlpha = 1;
          ctx.fillStyle = packColor("snowfall");
          ctx.fillRect(picture * side + x, y, size, size);
        }
        texture.add(flurryFrame(picture), 0, picture * side, 0, side, side);
      });
      texture.refresh();
    }
    // A blitter ignores its own scale but not its container's.
    const layer = this.add.blitter(0, 0, key).setVisible(false);
    this.add.container(0, 0, layer).setScale(0.5);
    return layer;
  }

  /** A thick snowfall over the visible part of the map while it snows (12-weather §5). */
  private showSnow(snowing: boolean, time: number): void {
    const layer = this.snowLayer;
    if (!layer) return;
    layer.setVisible(snowing);
    if (!snowing) return;
    const flurries = snowFlurries(this.visibleArea(), time);
    const bobs = layer.children.list;
    // The view can grow when the window does: more flurries then. Each keeps its picture.
    for (let i = bobs.length; i < flurries.length; i++) layer.create(0, 0, flurryFrame(flurries[i]?.picture ?? 0));
    bobs.forEach((bob, i) => {
      const flurry = flurries[i];
      bob.visible = flurry !== undefined;
      if (flurry) bob.setPosition(flurry.x * 2, flurry.y * 2);
    });
  }

  /** The rain's streak pictures (12-weather §5), drawn together; hidden until it rains. */
  private makeRainLayer(): Phaser.GameObjects.Blitter {
    const key = "rain-streak";
    if (!this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, RAIN_STREAK.width, RAIN_STREAK.height);
      if (!texture) throw new Error("Failed to create the rain canvas");
      // Five map pixels long, the lower two a pixel to the right: a quarter pixel sideways per pixel down.
      const ctx = texture.getContext();
      ctx.fillStyle = packColor("rainfall");
      ctx.fillRect(0, 0, 1, 3);
      ctx.fillRect(1, 3, 1, 2);
      texture.refresh();
    }
    return this.add.blitter(0, 0, key).setAlpha(0.8).setVisible(false);
  }

  /**
   * Rain over the visible part of the map while it rains (12-weather §5): short slanted streaks,
   * falling fast, one small picture each.
   */
  private showRain(raining: boolean, time: number): void {
    const layer = this.rainLayer;
    if (!layer) return;
    layer.setVisible(raining);
    if (!raining) return;
    const drops = rainDrops(this.visibleArea(), time);
    const bobs = layer.children.list;
    // The view can grow when the window does: more drops then.
    for (let i = bobs.length; i < drops.length; i++) layer.create(0, 0);
    bobs.forEach((bob, i) => {
      const drop = drops[i];
      bob.visible = drop !== undefined;
      if (drop) bob.setPosition(drop.x, drop.y);
    });
  }

  /** Shows a new game state. Safe to call before the scene has been created. */
  setState(state: GameState): void {
    this.state = state;
    this.previewed = undefined;
    this.preview = undefined;
    this.renderState();
  }

  /** Which tiles are in sight (19-fog-of-war §7); the rest are drawn darker. Null shows every tile clear. */
  setFog(inSight: ReadonlySet<number> | null): void {
    this.inSight = inSight;
    this.drawFog();
  }

  private drawFog(): void {
    const g = this.fogLayer;
    if (!g) return;
    g.clear();
    const inSight = this.inSight;
    if (!inSight) return;
    const { width, height } = this.state.map;
    g.fillStyle(packColorNumber("fog"), FOG_ALPHA);
    // One rectangle per run of fogged tiles along a row.
    for (let y = 0; y < height; y++) {
      let run = -1;
      for (let x = 0; x <= width; x++) {
        const fogged = x < width && !inSight.has(y * width + x);
        if (fogged && run < 0) run = x;
        if (!fogged && run >= 0) {
          g.fillRect(run * TILE_SIZE, y * TILE_SIZE, (x - run) * TILE_SIZE, TILE_SIZE);
          run = -1;
        }
      }
    }
  }

  // ---- Input ----

  private tileAt(worldX: number, worldY: number): Point {
    const { map } = this.state;
    return {
      x: Phaser.Math.Clamp(Math.floor(worldX / TILE_SIZE), 0, map.width - 1),
      y: Phaser.Math.Clamp(Math.floor(worldY / TILE_SIZE), 0, map.height - 1),
    };
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (this.menu) {
      const index = this.menuIndexAt(pointer.worldX, pointer.worldY);
      if (index !== null) this.highlightMenuItem(index);
      return;
    }
    this.setCursor(this.tileAt(pointer.worldX, pointer.worldY), false);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (pointer.rightButtonDown()) {
      const tile = this.tileAt(pointer.worldX, pointer.worldY);
      if (!this.menu) this.setCursor(tile, false);
      this.handlers?.onPeekStart(tile);
      return;
    }
    if (this.menu) {
      const index = this.menuIndexAt(pointer.worldX, pointer.worldY);
      const item = index === null ? undefined : this.menu.items[index];
      if (item) this.handlers?.onMenuChoice(item.id);
      else this.handlers?.onCancel();
      return;
    }
    const tile = this.tileAt(pointer.worldX, pointer.worldY);
    this.setCursor(tile, false);
    this.handlers?.onConfirm(tile);
  }

  private onKey(event: KeyboardEvent): void {
    // While an HTML menu has focus, the keyboard belongs to it. Cmd/Ctrl+Z is Undo, not Z.
    if (document.activeElement instanceof HTMLButtonElement || event.metaKey || event.ctrlKey) return;
    if (this.pressKey(event.key, event.repeat)) event.preventDefault();
  }

  /** A key press from the keyboard or the on-screen pad. Returns whether the map used it. */
  pressKey(key: string, repeat: boolean): boolean {
    const arrows: Record<string, Point> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
    };
    const step = arrows[key];
    if (step) {
      if (this.menu) {
        if (step.y !== 0) this.highlightMenuItem((this.menu.selected + step.y + this.menu.items.length) % this.menu.items.length);
      } else if (this.handlers) {
        this.setCursor(this.handlers.nextCursor(this.cursorTile, step));
      }
      return true;
    }
    if (["z", "Z", "Enter", " "].includes(key)) {
      if (repeat) return true; // holding Z must not open a menu and then pick from it
      const item = this.menu?.items[this.menu.selected];
      if (item) this.handlers?.onMenuChoice(item.id);
      else this.handlers?.onConfirm(this.cursorTile);
      return true;
    }
    if (key === "x" || key === "X") {
      if (!repeat) this.handlers?.onPeekStart(this.cursorTile);
      return true;
    }
    if (key === "Escape" || key === "Backspace") {
      this.handlers?.onCancel();
      return true;
    }
    return false;
  }

  /** A key let go: letting go of X ends a peek at a unit's range. */
  releaseKey(key: string): void {
    if (key === "x" || key === "X") this.handlers?.onPeekEnd();
  }

  /** Moves the cursor. Unless it followed the mouse, the view pans to keep it on screen. */
  setCursor(tile: Point, follow = true): void {
    const { map } = this.state;
    const x = Phaser.Math.Clamp(tile.x, 0, map.width - 1);
    const y = Phaser.Math.Clamp(tile.y, 0, map.height - 1);
    if (follow) void this.revealTiles([{ x, y }], CURSOR_PAN_MS);
    if (x === this.cursorTile.x && y === this.cursorTile.y) return;
    this.cursorTile = { x, y };
    this.drawCursor();
    this.options.onCursorMove(this.cursorTile);
    this.handlers?.onCursorMove(this.cursorTile);
  }

  private drawCursor(): void {
    if (!this.cursor) return;
    const { x, y } = this.cursorTile;
    this.cursor.clear();
    this.cursor.lineStyle(1, packColorNumber("cursor"), 1);
    this.cursor.strokeRect(x * TILE_SIZE + 0.5, y * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
  }

  // ---- MapView: ranges, path arrow, preview, menu ----

  showRanges(layers: readonly RangeLayer[]): void {
    const g = this.rangeLayer;
    if (!g) return;
    g.clear();
    for (const { tiles, kind } of layers) {
      g.fillStyle(packColorNumber(RANGE_COLORS[kind]), RANGE_ALPHA[kind]);
      for (const t of tiles) g.fillRect(t.x * TILE_SIZE, t.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      // Thin grid lines inside the range keep individual tiles readable.
      g.lineStyle(1, packColorNumber("rangeGrid"), 0.35);
      for (const t of tiles) g.strokeRect(t.x * TILE_SIZE + 0.5, t.y * TILE_SIZE + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
    }
  }

  clearRange(): void {
    this.rangeLayer?.clear();
  }

  showPath(start: Point, path: readonly Point[]): void {
    const g = this.pathLayer;
    if (!g) return;
    g.clear();
    if (path.length === 0) return;
    const points = [start, ...path].map(center);
    // Outline pass, then fill pass, so the arrow reads on any terrain.
    for (const [color, thickness, headGrow] of [[packColorNumber("pathOutline"), 6, 1.5], [packColorNumber("pathFill"), 4, 0]] as const) {
      g.fillStyle(color, 1);
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        if (!a || !b) continue;
        const half = thickness / 2;
        g.fillRect(Math.min(a.x, b.x) - half, Math.min(a.y, b.y) - half, Math.abs(a.x - b.x) + thickness, Math.abs(a.y - b.y) + thickness);
      }
      const last = points[points.length - 1];
      const prev = points[points.length - 2];
      if (!last || !prev) continue;
      const dx = Math.sign(last.x - prev.x);
      const dy = Math.sign(last.y - prev.y);
      const tip = 6 + headGrow;
      const wing = 5 + headGrow;
      g.fillTriangle(
        last.x + dx * tip, last.y + dy * tip,
        last.x - dx * 1 - dy * wing, last.y - dy * 1 - dx * wing,
        last.x - dx * 1 + dy * wing, last.y - dy * 1 + dx * wing,
      );
    }
  }

  clearPath(): void {
    this.pathLayer?.clear();
  }

  async previewMove(unitId: UnitId, fullPath: readonly Point[]): Promise<void> {
    this.previewed = unitId;
    await this.playback.walk(unitId, fullPath);
  }

  /** The game as drawn: the preview while one is shown (an aircraft out on its Carrier), else the real one. */
  shownState(): GameState {
    return this.preview ?? this.state;
  }

  showPreviewState(state: GameState | null): void {
    if (state === null && this.preview === undefined) return;
    this.previewed = undefined;
    this.preview = state ?? undefined;
    this.renderState();
  }

  resetPreview(): void {
    if (this.previewed === undefined) return;
    const unit = (this.preview ?? this.state).units.find((u) => u.id === this.previewed);
    const sprite = this.unitSprites.get(this.previewed);
    if (unit && sprite) sprite.setPosition(unit.pos.x * TILE_SIZE, unit.pos.y * TILE_SIZE);
    // Back inside its bunker, a garrisoned soldier is hidden again.
    if (this.garrisoned.has(this.previewed)) this.unitImages.get(this.previewed)?.setVisible(false);
    this.previewed = undefined;
  }

  openMenu(at: Point, items: readonly MenuItem[], selected = 0): void {
    this.closeMenu();
    const width = Math.max(...items.map((i) => textWidth(i.label))) + MENU.pad * 2 + 5;
    const height = items.length * MENU.itemHeight + MENU.pad * 2 - 2;
    const view = this.visibleRect();
    let x = (at.x + 1) * TILE_SIZE + 2;
    if (x + width > view.right) x = at.x * TILE_SIZE - width - 2;
    const y = Phaser.Math.Clamp(at.y * TILE_SIZE, view.top, view.bottom - height);

    const container = this.add.container(x, y);
    this.menu = { container, items, rect: new Phaser.Geom.Rectangle(x, y, width, height), selected };
    this.drawMenu();
  }

  closeMenu(): void {
    this.menu?.container.destroy();
    this.menu = undefined;
  }

  showForecast(at: Point, lines: readonly string[]): void {
    this.clearForecast();
    const lineHeight = GLYPH_HEIGHT + 2;
    const width = Math.max(...lines.map(textWidth)) + 6;
    const height = lines.length * lineHeight + 4;
    const view = this.visibleRect();
    const x = Phaser.Math.Clamp(at.x * TILE_SIZE + (TILE_SIZE - width) / 2, view.left, view.right - width);
    const above = at.y * TILE_SIZE - height - 2;
    const y = above >= view.top ? above : (at.y + 1) * TILE_SIZE + 2;

    const panel = this.add.container(Math.round(x), y);
    const g = this.panelBox(width, height);
    panel.add(g);
    lines.forEach((line, i) => {
      panel.add(this.add.image(3, 3 + i * lineHeight, this.textTexture(line, packColor("menuInk"))).setOrigin(0));
    });
    this.forecastPanel = panel;
  }

  clearForecast(): void {
    this.forecastPanel?.destroy();
    this.forecastPanel = undefined;
  }

  /**
   * With the cursor on a transport that has units aboard (a Landing Craft, Carrier, Halftrack or
   * Transport Aircraft), a small panel beside it shows each passenger's sprite, name and HP, with
   * the flashing cans if it's short of fuel or ammo (05-supply-transport §4, §11). null hides it.
   */
  showCargoPeek(tile: Point | null): void {
    // A player with no HQ (the US on Market Garden) starts its turn on a loaded transport, which can
    // come before Phaser has created the scene.
    if (!this.created) {
      this.pendingPeek = tile;
      return;
    }
    this.cargoPeek?.destroy();
    this.cargoPeek = undefined;
    this.peekBadges = [];
    if (!tile) return;
    const state = this.preview ?? this.state;
    const host = unitAt(state, tile);
    if (!host || host.cargo.length === 0) return;
    const rowHeight = TILE_SIZE + 2;
    const labels = host.cargo.map((p) => ({ name: unitName(p.type).toUpperCase(), hp: `HP ${displayHp(p.hp)}` }));
    const textColumn = Math.max(...labels.map((l) => Math.max(textWidth(l.name), textWidth(l.hp))));
    const width = TILE_SIZE + textColumn + 9;
    const height = host.cargo.length * rowHeight + 4;
    const view = this.visibleRect();
    let x = (tile.x + 1) * TILE_SIZE + 2;
    if (x + width > view.right) x = tile.x * TILE_SIZE - width - 2;
    const y = Phaser.Math.Clamp(tile.y * TILE_SIZE - 2, view.top, view.bottom - height);

    const panel = this.add.container(Math.round(x), Math.round(y));
    const g = this.panelBox(width, height);
    panel.add(g);
    host.cargo.forEach((passenger, i) => {
      const top = 2 + i * rowHeight;
      const row = this.add.container(2, top);
      const shown = { ...passenger, hasActed: false };
      row.add(this.untintedUnitImage(shown, this.unitArt(shown)));
      const low = supplyWarnings(state, passenger);
      let bottom = TILE_SIZE;
      for (const [level, key, draw] of [[low.fuel, "fuel-can", drawFuelCanBadge], [low.ammo, "ammo-can", drawAmmoCanBadge]] as const) {
        if (level === "ok") continue;
        const can = this.add.image(0, bottom, this.texture(`${key}-${level}`, () => draw(level === "empty"))).setOrigin(0, 1);
        row.add(can);
        this.peekBadges.push(can);
        bottom -= can.height;
      }
      panel.add(row);
      const label = labels[i];
      if (!label) return;
      panel.add(this.add.image(TILE_SIZE + 5, top + 2, this.textTexture(label.name, packColor("menuInk"))).setOrigin(0));
      panel.add(this.add.image(TILE_SIZE + 5, top + GLYPH_HEIGHT + 4, this.textTexture(label.hp, packColor("menuInk"))).setOrigin(0));
    });
    this.cargoPeek = panel;
  }

  private menuIndexAt(worldX: number, worldY: number): number | null {
    const menu = this.menu;
    if (!menu || !menu.rect.contains(worldX, worldY)) return null;
    const index = Math.floor((worldY - menu.rect.y - MENU.pad + 1) / MENU.itemHeight);
    return index >= 0 && index < menu.items.length ? index : null;
  }

  private highlightMenuItem(index: number): void {
    if (!this.menu || this.menu.selected === index) return;
    this.menu.selected = index;
    this.drawMenu();
  }

  private drawMenu(): void {
    const menu = this.menu;
    if (!menu) return;
    const { container, items, rect, selected } = menu;
    container.removeAll(true);
    const g = this.panelBox(rect.width, rect.height);
    g.fillStyle(packColorNumber("menuHighlight"), 1);
    g.fillRect(1, MENU.pad - 1 + selected * MENU.itemHeight, rect.width - 2, MENU.itemHeight);
    // A small pointer next to the highlighted item.
    g.fillStyle(packColorNumber("menuBorder"), 1);
    const py = MENU.pad + 1 + selected * MENU.itemHeight;
    g.fillTriangle(2, py, 2, py + 4, 4, py + 2);
    container.add(g);
    items.forEach((item, i) => {
      container.add(this.add.image(MENU.pad + 4, MENU.pad + 1 + i * MENU.itemHeight, this.textTexture(item.label, packColor("menuInk"))).setOrigin(0));
    });
  }

  /** A menu-colored box with a 1-pixel border, for the action menu and the map's small panels. */
  private panelBox(width: number, height: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    g.fillStyle(packColorNumber("menuBorder"), 1);
    g.fillRect(0, 0, width, height);
    g.fillStyle(packColorNumber("menuBg"), 1);
    g.fillRect(1, 1, width - 2, height - 2);
    return g;
  }

  /** A texture of pixel text, optionally with a 1px outline so it reads on any terrain. */
  private textTexture(text: string, color: string, outline?: string): string {
    return this.texture(`text-${color}-${outline ?? ""}-${text}`, () => {
      const pad = outline ? 1 : 0;
      const c = document.createElement("canvas");
      c.width = textWidth(text) + pad * 2;
      c.height = GLYPH_HEIGHT + pad * 2;
      const ctx = c.getContext("2d");
      if (!ctx) throw new Error("2D canvas not available");
      if (outline) {
        ctx.fillStyle = outline;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) drawPixelText(ctx, text, pad + dx, pad + dy);
      }
      ctx.fillStyle = color;
      drawPixelText(ctx, text, pad, pad);
      return c;
    });
  }

  // ---- Event playback (mapPlayback.ts) ----

  /** Animates engine events. Call before setState(newState); resolves when the animations finish. */
  /**
   * Resolves once the scene is up and running. Phaser starts scenes a little after the game is
   * created, so anything that animates (the computer's first turn) waits for this.
   */
  ready(): Promise<void> {
    return this.whenCreated;
  }

  /** Animates engine events, once the scene is up. */
  async playEvents(events: readonly GameEvent[]): Promise<void> {
    await this.whenCreated;
    return this.playback.playEvents(events);
  }

  /** A unit being repaired and/or resupplied at the start of its turn (see turnService.ts). */
  async playServicePop(tile: Point, repairedHp: number, resupplied: boolean): Promise<void> {
    await this.whenCreated;
    return this.playback.servicePop(tile, repairedHp, resupplied);
  }

  // ---- Rendering game state ----

  /** Draws the game state, or the preview state while one is shown. */
  private renderState(): void {
    const real = this.state;
    this.state = this.preview ?? real;
    try {
      this.drawState();
    } finally {
      this.state = real;
    }
  }

  private drawState(): void {
    const layer = this.stateLayer;
    if (!layer) return;
    layer.removeAll(true);
    this.unitSprites.clear();
    this.unitImages.clear();
    this.unitLooks.clear();
    this.warningBadges = [];
    this.redrawChangedTerrain();
    const garrisons = this.garrisonArt();
    this.garrisoned = new Set(this.state.units.filter((u) => garrisons.has(u.pos.y * this.state.map.width + u.pos.x)).map((u) => u.id));

    // Buildings are painted with the terrain in their owner's colors. Any property without building
    // art shows its owner with a small team-colored flag in the tile's top-left corner.
    const hasSheet = this.textures.exists(PROPERTY_SHEET_KEY);
    const flags = this.add.graphics();
    for (const prop of this.state.properties) {
      if (prop.owner === null) continue;
      if (hasSheet && findPropertyArt(activePack(), terrainAt(this.state.map, prop.pos), prop.owner) !== null) continue;
      const [fill, outline] = playerColors(prop.owner);
      const x = prop.pos.x * TILE_SIZE;
      const y = prop.pos.y * TILE_SIZE;
      flags.fillStyle(Phaser.Display.Color.HexStringToColor(outline).color, 1);
      flags.fillRect(x + 1, y + 1, 1, 7);
      flags.fillRect(x + 2, y + 1, 5, 4);
      flags.fillStyle(Phaser.Display.Color.HexStringToColor(fill).color, 1);
      flags.fillRect(x + 2, y + 2, 4, 2);
    }
    layer.add(flags);

    // Properties a scenario objective names get gold corner marks (04-economy §8): corners rather
    // than a full box, so they never read as the cursor or a selection.
    const objectives = this.add.graphics().fillStyle(packColorNumber("objective"), 1);
    const arm = 4;
    for (const { x, y } of objectiveTiles(this.state)) {
      const left = x * TILE_SIZE;
      const top = y * TILE_SIZE;
      const right = left + TILE_SIZE;
      const bottom = top + TILE_SIZE;
      for (const [cx, dx] of [[left, 1], [right, -1]] as const) {
        for (const [cy, dy] of [[top, 1], [bottom, -1]] as const) {
          objectives.fillRect(dx > 0 ? cx : cx - arm, dy > 0 ? cy : cy - 1, arm, 1);
          objectives.fillRect(dx > 0 ? cx : cx - 1, dy > 0 ? cy : cy - arm, 1, arm);
        }
      }
    }
    layer.add(objectives);

    // An evacuation zone (21-scenarios-dunkirk §1) is lightly shaded in the objective gold, with a
    // line round its outside edge, so it reads as one area however many squares it has.
    const zone = evacuationTiles(this.state);
    if (zone.length > 0) {
      const inZone = new Set(zone.map((p) => p.y * this.state.map.width + p.x));
      const has = (x: number, y: number) => x >= 0 && y >= 0 && x < this.state.map.width && inZone.has(y * this.state.map.width + x);
      const shade = this.add.graphics();
      shade.fillStyle(packColorNumber("objective"), 0.14);
      for (const { x, y } of zone) shade.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      shade.fillStyle(packColorNumber("objective"), 0.8);
      for (const { x, y } of zone) {
        const left = x * TILE_SIZE;
        const top = y * TILE_SIZE;
        if (!has(x, y - 1)) shade.fillRect(left, top, TILE_SIZE, 1);
        if (!has(x, y + 1)) shade.fillRect(left, top + TILE_SIZE - 1, TILE_SIZE, 1);
        if (!has(x - 1, y)) shade.fillRect(left, top, 1, TILE_SIZE);
        if (!has(x + 1, y)) shade.fillRect(left + TILE_SIZE - 1, top, 1, TILE_SIZE);
      }
      layer.add(shade);
    }

    // Damaged fortifications show their HP like units do, in the tile's bottom-left corner.
    for (const fort of this.state.fortifications) {
      const hp = displayHp(fort.hp);
      if (hp >= 10) continue;
      const badge = this.texture(`hp-${hp}`, () => drawHpBadge(hp));
      layer.add(this.add.image(fort.pos.x * TILE_SIZE, (fort.pos.y + 1) * TILE_SIZE, badge).setOrigin(0, 1));
    }

    for (const unit of this.state.units) this.addUnitSprite(unit);

    // Where cities run out of supplies (05-supply-transport §3c), each shows what it has left in its
    // top-left corner, over any unit in it.
    for (const property of this.state.properties) {
      const left = suppliesLeft(this.state, property);
      if (left === null) continue;
      const badge = this.texture(`city-supplies-${left}`, () => drawCitySuppliesBadge(left));
      layer.add(this.add.image(property.pos.x * TILE_SIZE, property.pos.y * TILE_SIZE, badge).setOrigin(0));
    }
  }

  /** A unit's sprite with its badges, added to the state layer. */
  private addUnitSprite(unit: Unit): void {
    const layer = this.stateLayer;
    if (!layer) return;
    const sprite = this.add.container(unit.pos.x * TILE_SIZE, unit.pos.y * TILE_SIZE);
    // A soldier in a garrisoned bunker is drawn as the bunker itself; only its badges show.
    const inside = this.garrisoned.has(unit.id);
    const art = this.unitArt(unit);
    const shadow = inside ? null : this.unitShadow(unit, art);
    if (shadow) sprite.add(shadow);
    const image = this.unitImage(unit, art).setVisible(!inside);
    sprite.add(image);
    this.unitImages.set(unit.id, image);
    const restingFlip = this.state.players[unit.owner]?.facing === "left";
    this.unitLooks.set(unit.id, { type: unit.type, art, restingFlip, acted: this.shownActed(unit), shadow });

    const hp = displayHp(unit.hp);
    if (hp < 10) sprite.add(this.add.image(TILE_SIZE, TILE_SIZE, this.texture(`hp-${hp}`, () => drawHpBadge(hp))).setOrigin(1));
    // The left edge stacks up from the bottom: the capture C, then flashing gas and ammo cans for a
    // unit short of fuel or ammo (05-supply-transport §11).
    let bottom = TILE_SIZE;
    if (this.state.properties.some((p) => p.capturingUnit === unit.id)) {
      const c = this.add.image(0, bottom, this.textTexture("C", packColor("labelText"), packColor("labelOutline"))).setOrigin(0, 1);
      sprite.add(c);
      bottom -= c.height;
    }
    const low = supplyWarnings(this.state, unit);
    for (const [level, key, draw] of [[low.fuel, "fuel-can", drawFuelCanBadge], [low.ammo, "ammo-can", drawAmmoCanBadge]] as const) {
      if (level === "ok") continue;
      const can = this.add.image(0, bottom, this.texture(`${key}-${level}`, () => draw(level === "empty"))).setOrigin(0, 1);
      sprite.add(can);
      this.warningBadges.push(can);
      bottom -= can.height;
    }
    // A transport carrying units shows a small marker.
    if (unit.cargo.length > 0) sprite.add(this.add.image(0, 0, this.textTexture("+", packColor("labelText"), packColor("labelOutline"))).setOrigin(0));
    // So does a submerged submarine, in the same corner, which a submarine never otherwise uses.
    if (unit.submerged === true) sprite.add(this.add.image(0, 0, this.texture("submerged", drawSubmergedBadge)).setOrigin(0));
    const { level } = stats.veterancy(this.state, unit);
    if (level !== "rookie") {
      sprite.add(this.add.image(TILE_SIZE, 0, this.texture(`vet-${level}`, () => drawVeterancyBadge(level))).setOrigin(1, 0));
    }
    layer.add(sprite);
    this.unitSprites.set(unit.id, sprite);
  }

  /** The unit's art in the pack, or null when its sheet isn't loaded and it keeps its placeholder. */
  private unitArt(unit: Unit): UnitArt | null {
    const player = this.state.players[unit.owner];
    const art = player ? findUnitArt(activePack(), player.nation, unit.owner, unit.type, unit) : null;
    return art && this.textures.exists(unitSheetKey(art.sheet)) ? art : null;
  }

  /**
   * The unit's sprite from the art pack, animated until it has acted, or its placeholder marker.
   * Sprites are mirrored for a player the map faces left. Markers aren't: their letters would read backwards.
   * A submerged submarine is tinted, as if seen through the water.
   */
  private unitImage(unit: Unit, art: UnitArt | null): Phaser.GameObjects.Image | Phaser.GameObjects.Sprite {
    const image = this.untintedUnitImage(unit, art);
    return unit.submerged === true ? image.setTint(packColorNumber("submerged")) : image;
  }

  /**
   * Whether the unit is drawn as spent (dimmed, at rest): only the moving player's units that have
   * acted. Other players' units always look ready, so they stay easy to see (08-art-pipeline §4).
   */
  private shownActed(unit: Unit): boolean {
    return unit.hasActed && unit.owner === this.state.currentPlayer;
  }

  private untintedUnitImage(unit: Unit, art: UnitArt | null): Phaser.GameObjects.Image | Phaser.GameObjects.Sprite {
    if (!art) {
      const marker = this.add.image(0, 0, this.texture(`unit-${unit.type}-${unit.owner}`, () => drawUnitMarker(unit.type, unit.owner)));
      return marker.setOrigin(0).setAlpha(this.shownActed(unit) ? 0.5 : 1);
    }
    const key = unitSheetKey(art.sheet);
    const sprite = this.add.sprite(0, 0, key, unitFrame(art, "side"))
      .setOrigin(0)
      .setScale(TILE_SIZE / art.frameSize)
      .setFlipX(this.state.players[unit.owner]?.facing === "left");
    if (this.shownActed(unit)) return sprite.setAlpha(0.5);
    return sprite.play(this.unitAnimation(art, "side", false));
  }

  /**
   * A dark copy of the unit's sprite, offset to the lower right. Drawn in the game rather than in the
   * sheet so it still falls to the right when the sprite is mirrored. Placeholder markers and
   * submerged submarines have none.
   */
  private unitShadow(unit: Unit, art: UnitArt | null): Phaser.GameObjects.Sprite | null {
    if (unit.submerged === true || !art) return null;
    const shadow = this.add.sprite(UNIT_SHADOW_OFFSET.x, UNIT_SHADOW_OFFSET.y, unitSheetKey(art.sheet), unitFrame(art, "side"))
      .setOrigin(0)
      .setScale(TILE_SIZE / art.frameSize)
      .setFlipX(this.state.players[unit.owner]?.facing === "left")
      .setTint(packColorNumber("unitShadow"))
      .setTintMode(Phaser.TintModes.FILL)
      .setAlpha(this.shownActed(unit) ? UNIT_SHADOW_ALPHA / 2 : UNIT_SHADOW_ALPHA);
    return this.shownActed(unit) ? shadow : shadow.play(this.unitAnimation(art, "side", false));
  }

  /** The looping animation of one view of a unit: slow while idle, fast while it moves. */
  private unitAnimation(art: UnitArt, view: UnitView, moving: boolean): string {
    const key = unitSheetKey(art.sheet);
    const animation = `${key}-row-${art.row}-${view}-${moving ? "move" : "idle"}`;
    if (!this.anims.exists(animation)) {
      const first = unitFrame(art, view);
      const frames = this.anims.generateFrameNumbers(key, { start: first, end: first + art.frames - 1 });
      this.anims.create({ key: animation, frames, frameRate: moving ? MOVE_FRAMES_PER_SECOND : IDLE_FRAMES_PER_SECOND, repeat: -1 });
    }
    return animation;
  }

  /**
   * Turns a unit's sprite and shadow to show it moving this way (08-art-pipeline §22): its side
   * mirrored to face left or right, its front coming down the map, its back going up, all animating
   * fast. Null puts it back at rest, side on and facing the player's way. Placeholder markers don't turn.
   */
  private setUnitMotion(unitId: UnitId, direction: StepDirection | null): void {
    const look = this.unitLooks.get(unitId);
    const image = this.unitImages.get(unitId);
    if (!look?.art || !(image instanceof Phaser.GameObjects.Sprite)) return;
    const { art } = look;
    const pose = direction === null ? { view: "side" as const, flipX: look.restingFlip } : movingPose(direction, art.facings, look.restingFlip);
    for (const sprite of look.shadow ? [image, look.shadow] : [image]) {
      sprite.setFlipX(pose.flipX);
      if (direction === null && look.acted) sprite.stop().setFrame(unitFrame(art, "side"));
      else sprite.play(this.unitAnimation(art, pose.view, direction !== null), true);
    }
  }

  /**
   * Bunkers with soldiers inside that the art pack can draw garrisoned (08-art-pipeline §15), by tile.
   * Without that art the bunker stays plain and the soldier is drawn on top as usual.
   */
  private garrisonArt(): Map<number, PlayerId> {
    const pack = activePack();
    if (!pack.properties || !this.textures.exists(PROPERTY_SHEET_KEY)) return new Map();
    return new Map([...garrisonedBunkers(this.state)].filter(([, owner]) => findPropertyArt(pack, "bunker", owner) !== null));
  }

  /** Terrain can change in play: a destroyed bunker becomes rubble (02-terrain §4), and snow covers it or stops falling. */
  private redrawChangedTerrain(): void {
    // A change can alter its neighbors' joins too, so repaint the lot: it's one pass over the map.
    const { terrain } = this.state.map;
    const changed = terrain.some((id, i) => id !== this.drawnTerrain[i]) || ownerKey(this.state) !== this.drawnOwners || this.snowing() !== this.drawnSnowing;
    if (changed) this.paintTerrain();
  }

  /** Returns a texture key, generating the texture the first time it's needed. */
  private texture(key: string, draw: () => HTMLCanvasElement): string {
    if (!this.textures.exists(key)) this.textures.addCanvas(key, draw());
    return key;
  }
}
