// One game in progress: the current state, the Phaser map, the HTML panels, and the loop that sends
// commands to the engine and plays back what happened.

import Phaser from "phaser";
import { aiStep, type AiPlayer } from "./ai/player";
import { apply } from "./engine/apply";
import type { Command, GameEvent } from "./engine/commands";
import { inBounds, terrainAt, type Point } from "./engine/map";
import type { WeatherId } from "./engine/data/weather";
import { fogInGame } from "./engine/weather";
import { unitAt, type GameState, type PlayerId } from "./engine/state";
import { eventsSeenBy, revealsAnything, stateSeenBy, tileInSight, tilesInSight } from "./engine/visibility";
import { packColor, setGameNations } from "./game/artPack";
import { BattleScene } from "./game/battle/BattleScene";
import { InputController } from "./game/controller";
import { MapScene } from "./game/MapScene";
import { TILE_SIZE } from "./game/placeholderTiles";
import { turnServiceSteps, type TurnService } from "./game/turnService";
import { handheldViewSize, viewSize } from "./game/viewport";
import { mountPad, type PadInput } from "./ui/pad";
import { objectiveLines, waveLines } from "./game/objectives";
import { playerColors } from "./game/placeholderUnits";
import { createBuildMenu } from "./ui/buildMenu";
import { createDebugPanel } from "./ui/debugPanel";
import { createCommandersScreen } from "./ui/commanders";
import { createHud, type SoundControl } from "./ui/hud";
import { sounds } from "./game/sound/player";
import { nextSoundLevel } from "./game/sound/settings";
import { createBanner, createHandoff } from "./ui/overlays";
import { createResultsScreen } from "./ui/results";
import { createTileInfo } from "./ui/tileInfoPanel";
import { createUnitPanel } from "./ui/unitPanel";

export interface SessionOptions {
  readonly gameRoot: HTMLElement;
  readonly uiRoot: HTMLElement;
  /** The game to play: a new one, or one carried on from the autosave (11-tech-setup §3j). */
  readonly game: GameState;
  /** True when the game was carried on from the autosave rather than just started. */
  readonly resumed: boolean;
  /** The place the map shows, for its own forest and hill art (08-art-pipeline §23). */
  readonly landscape?: string | undefined;
  /** Called with the game as it now stands: at the start, after each order, and after an Undo. */
  readonly onChange: (state: GameState) => void;
  /** Hot-seat: stop between turns until the next player says they're ready. */
  readonly passDevice: boolean;
  /** Attacks play as split-screen battle scenes (08-art-pipeline §18) instead of on the map. */
  readonly battleScenes: boolean;
  /** Also shows the unit and debug panels (11-tech-setup §7). */
  readonly debug: boolean;
  /** The AI playing each player, by player id; null for a human (09-ai §5). */
  readonly ais: readonly (AiPlayer | null)[];
  /** Phone held upright: a handheld-style screen with an on-screen game pad under it. */
  readonly pad: boolean;
  readonly onNewGame: () => void;
  /**
   * Called once each accepted order has played out on screen, the computer's included: the tutorial's
   * coach (25-tutorial §2) reads the game here to move on to its next instruction.
   */
  readonly onOrderPlayed?: (state: GameState, command: Command, events: readonly GameEvent[]) => void;
  /** Called as the cursor moves, with whether it's in the top half of the view (the tutorial's coach sits away from it). */
  readonly onCursorHalf?: (inTopHalf: boolean) => void;
  /**
   * What the results screen offers after the game (22-campaign §7): the button's label in place of
   * New Game, and a line on what the game won, such as the next campaign mission. New Game without it.
   */
  readonly afterGame?: {
    readonly label: (state: GameState) => string;
    readonly note: (state: GameState) => string | null;
    /** The heading in place of "Victory: …", such as "Wake has fallen" (23-survival §7). */
    readonly heading?: (state: GameState) => string;
  };
}

/** A game in progress, as seen from outside. */
export interface Session {
  /**
   * Ends the game for good: stops the computer, removes the page listeners, the map canvas, the game
   * pad and everything in uiRoot, so another game can start on the same page.
   */
  end(): void;
}

/** "Wave 3 · The first landing", or "Reinforcements" for an arrival with neither (23-survival §5a). */
export function arrivalBanner(arrival: { readonly wave?: number; readonly name?: string }): string {
  const parts = [arrival.wave === undefined ? null : `Wave ${arrival.wave}`, arrival.name ?? null].filter((p) => p !== null);
  return parts.length > 0 ? parts.join(" · ") : "Reinforcements";
}

/** What the banner says when the weather changes (12-weather §5). */
const WEATHER_BANNER: Record<WeatherId, string> = { clear: "The skies clear", snow: "Snow is falling", rain: "Rain is falling" };

/**
 * Turn-start repairs and resupplies, one unit at a time (04-economy §2): the cursor rests on the unit,
 * then each displayed HP repaired takes a tick.
 */
const SERVICE_MS = { cursor: 160, tick: 170 };

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Pause before each AI unit acts, so its moves can be followed (09-ai §5). */
const AI_PAUSE_MS = 250;

export function startSession({ gameRoot, uiRoot, game: initial, resumed, landscape, onChange, passDevice, battleScenes, debug, ais, pad, onNewGame, onOrderPlayed, onCursorHalf, afterGame }: SessionOptions): Session {
  /** Aborted by end(): removes every listener the session added to the page. */
  const listening = new AbortController();
  let ended = false;
  let state: GameState = initial;
  // Each army is drawn in its nation's colors (08-art-pipeline §12).
  setGameNations(state.players.map((p) => p.nation));
  let cursor: Point = { x: 0, y: 0 };
  /**
   * States before each action this turn, for Undo. A playtesting convenience: cleared at End Turn and
   * by any attack, because luck reveals information that a redo could exploit.
   */
  let history: GameState[] = [];
  /**
   * Whose eyes the screen shows the game through (05-supply-transport §9): the human whose turn it
   * is, or during the computer's turn the last human to play. Null when only computers play, and
   * once the game is over: then everything shows.
   */
  let viewer: PlayerId | null = state.players.findIndex((_, id) => ais[id] == null);
  if (viewer < 0) viewer = null;
  const updateViewer = () => {
    if (state.result) viewer = null;
    else if (ais[state.currentPlayer] == null) viewer = state.currentPlayer;
  };
  updateViewer();
  /** The game as the viewer sees it: what the map, the panels and the controls work from. */
  const seen = (s: GameState): GameState => (viewer === null ? s : stateSeenBy(s, viewer));
  /** While turn-start repairs play, the map and HUD show the game partway through them. */
  let servicing: GameState | null = null;
  const shownGame = (): GameState => servicing ?? seen(state);

  const width = state.map.width * TILE_SIZE;
  const height = state.map.height * TILE_SIZE;

  /** The HUD's sound button (16-sound §8); its listener goes when the game ends. */
  const soundListeners: (() => void)[] = [];
  const soundControl: SoundControl = {
    get level() {
      return sounds.level;
    },
    cycle: () => sounds.setLevel(nextSoundLevel(sounds.level)),
    onChange: (listener) => {
      const stop = sounds.onChange(listener);
      soundListeners.push(stop);
      return stop;
    },
  };
  const hud = createHud(uiRoot, soundControl, () => openCommanders());
  const tileInfoPanel = createTileInfo(uiRoot);
  const unitPanel = debug ? createUnitPanel(uiRoot) : null;
  const debugPanel = debug ? createDebugPanel(uiRoot) : null;
  const banner = createBanner(uiRoot);
  const handoff = createHandoff(uiRoot);
  const buildMenu = createBuildMenu(uiRoot, () => seen(state));
  const results = createResultsScreen(uiRoot);
  const commandersScreen = createCommandersScreen(uiRoot);
  /**
   * The Commanders screen, open on the commander of whoever is at the screen: the player whose turn
   * it is, or the last human to play while the computer moves (06-commanders §5).
   */
  function openCommanders(onClose?: () => void): void {
    if (ended || commandersScreen.isOpen) return;
    commandersScreen.open(state, viewer ?? state.currentPlayer, onClose);
  }

  const scene = new MapScene({
    state: seen(state),
    landscape,
    onCursorMove: (tile) => {
      cursor = tile;
      showCursorInfo();
    },
  });

  const battle = new BattleScene();
  scene.setBattlePlayer(battleScenes ? battle : null);

  const controller = new InputController({
    getState: () => seen(state),
    // The controller frees itself just after an order plays out; refresh the cursor info once it has.
    dispatch: async (command) => {
      const ok = await dispatch(command);
      setTimeout(showCursorInfo, 0);
      return ok;
    },
    view: scene,
    buildMenu,
    showCommanders: openCommanders,
  });
  /** During the computer's turn the map can be looked at, but no orders given (09-ai §5). */
  const aiTurn = () => state.result === null && ais[state.currentPlayer] != null;
  const humans = state.players.filter((_, id) => ais[id] == null).length;
  scene.setHandlers({
    onCursorMove: (tile) => controller.onCursorMove(tile),
    nextCursor: (from, step) => controller.nextCursor(from, step),
    onConfirm: (tile) => {
      if (!aiTurn()) {
        sounds.play("uiSelect");
        controller.onConfirm(tile);
      }
      showCursorInfo();
    },
    onCancel: () => {
      if (!aiTurn()) {
        sounds.play("uiCancel");
        controller.onCancel();
      }
      showCursorInfo();
    },
    onMenuChoice: (id) => {
      if (!aiTurn()) {
        sounds.play("uiSelect");
        controller.onMenuChoice(id);
      }
      showCursorInfo();
    },
    onPeekStart: (tile) => {
      controller.onPeekStart(tile);
      showCursorInfo();
    },
    onPeekEnd: () => {
      controller.onPeekEnd();
      showCursorInfo();
    },
  });

  function showCursorInfo(): void {
    if (!inBounds(state.map, cursor)) return;
    const onLeft = scene.tileInLeftHalf(cursor);
    hud.update(shownGame(), onLeft);
    onCursorHalf?.(scene.tileInTopHalf(cursor));
    // While an aircraft is out on its Carrier being launched, the panel describes it.
    tileInfoPanel.show(scene.shownState(), cursor, onLeft, viewer !== null && !tileInSight(state, cursor, viewer));
    unitPanel?.show(state, unitAt(seen(state), cursor));
    refreshCargoPeek();
  }

  /** A transport under the cursor shows who is aboard, while nothing is selected (05-supply-transport §4). */
  function refreshCargoPeek(): void {
    scene.showCargoPeek(controller.idle && inBounds(state.map, cursor) ? cursor : null);
  }

  /**
   * The only way the UI changes the game: send a command to the engine, animate its events while
   * input is locked, then show the new state.
   */
  async function dispatch(command: Command): Promise<boolean> {
    if (ended) return false;
    const result = apply(state, command);
    if (!result.ok) {
      console.warn(`Command rejected (${result.code}): ${result.message}`);
      return false;
    }
    const attacked = command.type === "move" && (command.action.type === "attack" || command.action.type === "attackFort");
    const watching = viewer;
    // A tile coming into sight or a hidden unit coming into view is news an Undo mustn't let anyone
    // take back (19-fog-of-war §7).
    const spotted = watching !== null && revealsAnything(state, result.state, watching);
    const revealsInformation = command.type === "endTurn" || attacked || spotted;
    history = revealsInformation || result.state.result ? [] : [...history, state];
    // Kept before the animation plays, so a reload partway through doesn't lose the move.
    onChange(result.state);
    // Only what the viewer could see plays out (19-fog-of-war §7, 05-supply-transport §9).
    const shown =
      watching === null ? { before: state, events: result.events, revealed: [] } : eventsSeenBy(state, result.state, result.events, watching);
    if (shown.revealed.length > 0) scene.setState(shown.before);
    try {
      await scene.playEvents(shown.events);
    } catch (error) {
      // The move has already happened in the engine; a broken animation must never freeze the game.
      console.error("Couldn't animate events:", error);
    }
    const previous = state;
    state = result.state;
    updateViewer();
    // Repairs and resupplies at turn start show after the Day banner, so until then they're undone.
    const service = turnServiceSteps(seen(previous), seen(state), shown.events);
    if (service.steps.length > 0) servicing = service.start;
    debugPanel?.logEvents(state, previous, result.events);
    render();
    for (const event of result.events) {
      if (event.type === "weatherChanged") {
        await banner.show(WEATHER_BANNER[event.weather], packColor("uiInk"));
        continue;
      }
      if (event.type !== "turnStarted") continue;
      const player = state.players[event.player];
      if (!player) continue;
      const income = result.events.find((e) => e.type === "incomeReceived");
      const earned = income ? ` +${income.amount.toLocaleString("en-US")}` : "";
      scene.setCursor(turnStartTile(state, player.id));
      const color = playerColors(player.id)[0];
      sounds.play("turnStart");
      // The pass-the-device screen only matters between two people (09-ai §5). In a game with fog of
      // war, or rain in the forecast, it's always used, so nobody sees the other's view (19-fog-of-war §7).
      if ((passDevice || fogInGame(state)) && humans > 1 && ais[player.id] == null) await handoff.show(`Day ${event.day} · ${player.name}`, earned ? `Income${earned}` : "", color);
      else await banner.show(`Day ${event.day} · ${player.name}${earned}`, color);
      await playService(service, turnStartTile(state, player.id));
      // Units arriving on this turn: a banner for each wave, over the first of them (23-survival §5a).
      for (const arrival of shown.events) {
        if (arrival.type !== "unitsArrived" || arrival.player !== player.id) continue;
        const first = arrival.units[0];
        if (first) scene.setCursor(first.pos);
        await banner.show(arrivalBanner(arrival), color);
      }
    }
    servicing = null;
    render();
    if (state.result) {
      sounds.play("gameOver");
      controller.finish();
      results.show(state, onNewGame, afterGame?.label(state), afterGame?.note(state) ?? null, afterGame?.heading?.(state) ?? null);
    }
    onOrderPlayed?.(state, command, result.events);
    if (aiTurn()) void runAi();
    return true;
  }

  /**
   * The cursor visits each unit repaired or resupplied at the start of the turn, one at a time: a
   * supply crate pops up over a unit refuelled and rearmed, and a repaired unit's HP counts up while
   * the funds count down (04-economy §2). Then the cursor goes back to the HQ.
   */
  async function playService(service: TurnService, home: Point): Promise<void> {
    if (service.steps.length === 0) return;
    for (const step of service.steps) {
      if (ended) return;
      scene.setCursor(step.pos);
      await pause(SERVICE_MS.cursor);
      sounds.play("supply");
      const pop = scene.playServicePop(step.pos, step.repairedHp, step.resupplied);
      for (const frame of step.frames) {
        servicing = frame;
        render();
        await pause(SERVICE_MS.tick);
      }
      await pop;
    }
    servicing = null;
    render();
    scene.setCursor(home);
  }

  let aiRunning = false;

  /**
   * Plays the computer's turns, one command at a time, each animated like a human's. A misbehaving
   * AI has its turn ended for it, and the problem is logged (09-ai §3).
   */
  async function runAi(): Promise<void> {
    if (aiRunning) return;
    aiRunning = true;
    controller.reset();
    try {
      let sent = 0;
      for (let ai = ais[state.currentPlayer]; ai && !state.result && !ended; ai = ais[state.currentPlayer]) {
        const step = await aiStep(state, ai, sent);
        const command = step.command;
        if (step.bug) {
          console.error(`AI bug: ${step.bug}`);
          debugPanel?.logNote(`AI bug: ${step.bug}`);
        }
        if (command.type === "move") {
          // The cursor follows the computer's units, except ones the viewer can't see.
          const unit = seen(state).units.find((u) => u.id === command.unitId);
          if (unit) scene.setCursor(unit.pos);
          await new Promise((resolve) => setTimeout(resolve, AI_PAUSE_MS));
        }
        sent = command.type === "endTurn" ? 0 : sent + 1;
        await dispatch(command);
      }
    } finally {
      aiRunning = false;
    }
  }

  function undo(): void {
    const previous = history[history.length - 1];
    if (!previous || controller.busy) return;
    controller.reset();
    history = history.slice(0, -1);
    state = previous;
    onChange(state);
    updateViewer();
    debugPanel?.logNote("Undo: last move taken back");
    render();
  }

  function render(): void {
    scene.setState(shownGame());
    scene.setFog(viewer === null ? null : tilesInSight(state, viewer));
    debugPanel?.update(state);
    showCursorInfo();
  }

  window.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "BUTTON"].includes(event.target.tagName)) return;
    if (event.key === "u" || event.key === "U" || ((event.metaKey || event.ctrlKey) && event.key === "z")) {
      event.preventDefault();
      if (!aiTurn()) undo();
    } else if (event.key === "e" || event.key === "E") {
      if (!aiTurn()) controller.endTurn();
    } else if (event.key === "c" || event.key === "C") {
      // Looking at the commanders is allowed on anyone's turn (06-commanders §5).
      openCommanders();
    } else if (event.key === "m" || event.key === "M") {
      // Sound off, or back on (16-sound §8).
      sounds.toggleMute();
    }
  }, { signal: listening.signal });

  /**
   * Whole-number zoom so pixels stay crisp (00-master-design §14), filling the window, but never so
   * small that squares are hard to read: past that the view scrolls (00-master-design §12).
   */
  // With the game pad the screen is a box above the pad, drawn in the phone's own pixels.
  // The status bar grows a line for each scenario objective, so they show on a phone too.
  const statusLines = objectiveLines(state).length + waveLines(state).length;
  const unmountPad = pad ? mountPad(uiRoot, padInput(scene, battle), statusLines) : null;
  const fitWindow = () =>
    pad
      ? handheldViewSize(gameRoot.getBoundingClientRect(), { width, height }, window.devicePixelRatio)
      : viewSize({ width: window.innerWidth, height: window.innerHeight }, { width, height });
  const canvasZoom = () => (pad ? 1 / window.devicePixelRatio : 1); // canvas pixels per CSS pixel

  // The canvas is as big as it shows on screen and the scene's camera does the enlarging, so art
  // finer than one pixel per map pixel (32-pixel units) keeps its detail (08-art-pipeline §17).
  let view = fitWindow();
  scene.setPixelScale(view.zoom);
  scene.setCursor(turnStartTile(state, state.currentPlayer));
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: gameRoot,
    width: view.width,
    height: view.height,
    pixelArt: true,
    backgroundColor: packColor("uiBg"),
    scale: { mode: Phaser.Scale.NONE, zoom: canvasZoom() },
    scene: [scene, battle],
  });

  render();
  onChange(state);
  // A hot-seat game carried on after a reload starts behind the pass-the-device screen, so whoever
  // reloaded doesn't see the player's view by accident (11-tech-setup §3j, 19-fog-of-war §7).
  const current = state.players[state.currentPlayer];
  if (resumed && current && (passDevice || fogInGame(state)) && humans > 1 && !aiTurn()) {
    void handoff.show(`Day ${state.day} · ${current.name}`, "Game resumed", playerColors(current.id)[0]);
  }
  // The computer's first turn waits for the map to be up, so its first moves and attacks animate.
  void scene.ready().then(() => {
    if (aiTurn()) void runAi();
  });
  window.addEventListener("resize", () => {
    const next = fitWindow();
    if (next.zoom === view.zoom && next.width === view.width && next.height === view.height) return;
    view = next;
    game.scale.resize(view.width, view.height);
    game.scale.setZoom(canvasZoom());
    scene.setPixelScale(view.zoom);
  }, { signal: listening.signal });

  return {
    end() {
      if (ended) return;
      ended = true;
      listening.abort();
      for (const stop of soundListeners) stop();
      unmountPad?.();
      game.destroy(true); // the scenes remove their own listeners as they're destroyed
      uiRoot.replaceChildren();
    },
  };
}

/** Where a player's turn starts the cursor: on their HQ, or their first unit if they have none. */
function turnStartTile(state: GameState, player: number): Point {
  const hq = state.properties.find((p) => p.owner === player && terrainAt(state.map, p.pos) === "hq");
  return hq?.pos ?? state.units.find((u) => u.owner === player)?.pos ?? { x: 0, y: 0 };
}

/**
 * Where an on-screen pad button goes: to a playing battle scene, which Z and X skip as on the
 * keyboard; else to the menu that has the focus, as the key it stands for; otherwise straight to the
 * map. A button left focused on a screen that's now hidden doesn't count.
 */
function padInput(scene: MapScene, battle: BattleScene): PadInput {
  const focusedMenu = (): HTMLElement | null => {
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement) || focused === document.body) return null;
    if (focused.getClientRects().length > 0) return focused;
    focused.blur();
    return null;
  };
  const send = (target: HTMLElement, type: "keydown" | "keyup", key: string, repeat: boolean) =>
    target.dispatchEvent(new KeyboardEvent(type, { key, repeat, bubbles: true, cancelable: true }));
  return {
    press(key, repeat) {
      if (battle.pressKey(key)) return;
      const menu = focusedMenu();
      if (menu) send(menu, "keydown", key, repeat);
      else scene.pressKey(key, repeat);
    },
    release(key) {
      const menu = focusedMenu();
      if (menu) send(menu, "keyup", key, false);
      else scene.releaseKey(key);
    },
  };
}
