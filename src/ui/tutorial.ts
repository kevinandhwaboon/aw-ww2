// The tutorial (25-tutorial): the lesson list, the coach that sits over the map during a lesson, and
// the screen when a lesson is complete.

import type { GameEvent } from "../engine/commands";
import { unitName } from "../game/artPack";
import { UNIT_GUIDE } from "../game/unitGuide";
import { LEARNER, type Lesson } from "../tutorial/lessons";
import type { TutorialProgress } from "../tutorial/progress";
import { el, screenTitle } from "./dom";
import { menuKeys } from "./menuKeys";

/**
 * The tutorial screen: the lessons in order, each marked Done once finished, and for the one picked
 * what it teaches and Start. Every lesson is open from the start.
 */
export function showTutorial(
  root: HTMLElement,
  lessons: readonly Lesson[],
  progress: TutorialProgress,
  onStart: (lesson: Lesson) => void,
  onBack: () => void,
  initial?: string,
): void {
  const node = el("div", "screen");
  root.append(node);
  const close = () => node.remove();
  const back = () => {
    close();
    onBack();
  };
  const panel = el("div", "panel screen-panel map-select tutorial");
  const list = el("div", "map-list");
  const left = el("div", "map-select-left");
  left.append(list, el("div", "campaign-saved", `${lessons.filter((l) => progress.includes(l.id)).length} of ${lessons.length} lessons done`));
  const brief = el("div", "map-brief");
  const body = el("div", "map-select-body");
  body.append(left, brief);
  panel.append(
    screenTitle("Tutorial", back),
    el("div", "screen-hint", "↑ ↓ lesson · Z choose · X back"),
    el("div", "title-sub", "Learn by playing: a coach tells you what to do, one step at a time"),
    body,
  );
  node.append(panel);

  const rows: HTMLButtonElement[] = [];
  let start: HTMLButtonElement | null = null;
  let shown = -1;

  function choose(index: number): void {
    const lesson = lessons[index];
    if (!lesson || index === shown) return;
    shown = index;
    rows.forEach((row, i) => row.classList.toggle("selected", i === index));
    const go = el("button", "btn btn-big", "Start lesson");
    go.addEventListener("click", () => {
      close();
      onStart(lesson);
    });
    start = go;
    brief.replaceChildren(
      el("div", "panel-title", `${index + 1}. ${lesson.name}`),
      el("div", "map-where", progress.includes(lesson.id) ? "Done · play it again any time" : `${lesson.steps.length} steps`),
      el("div", "map-description", lesson.summary),
      el("div", "map-description tutorial-controls", "Z or a click selects and confirms, X or a right click goes back. The enemy holds still, so take your time."),
      go,
    );
  }

  lessons.forEach((lesson, index) => {
    const row = el("button", `list-row campaign-row${progress.includes(lesson.id) ? " won" : ""}`);
    row.append(el("span", undefined, `${index + 1}. ${lesson.name}`), el("span", "campaign-mark", progress.includes(lesson.id) ? "Done" : ""));
    row.addEventListener("focus", () => choose(index));
    row.addEventListener("click", () => {
      if (row.classList.contains("selected")) start?.click();
      else choose(index);
    });
    list.append(row);
    rows.push(row);
  });

  menuKeys(list, rows, back);
  menuKeys(brief, () => (start ? [start] : []), () => rows.find((r) => r.classList.contains("selected"))?.focus());

  // Opens on the lesson asked for, else the first not yet done.
  const asked = lessons.findIndex((l) => l.id === initial);
  const firstToDo = lessons.findIndex((l) => !progress.includes(l.id));
  const first = asked >= 0 ? asked : Math.max(0, firstToDo);
  choose(first);
  rows[first]?.focus();
}

/**
 * What the coach says about an attack the learner just made (25-tutorial §2), read from the build
 * list's guide to what each unit is strong and weak against. Null for anything but an attack.
 */
export function attackNote(events: readonly GameEvent[]): string | null {
  const fight = events.find((e) => e.type === "combat" && e.attacker.owner === LEARNER);
  if (!fight || fight.type !== "combat") return null;
  const a = fight.attacker.type;
  const d = fight.defender.type;
  const verdict = UNIT_GUIDE[a].strongVs.includes(d)
    ? `Good matchup: ${unitName(a)} is strong against ${unitName(d)}.`
    : UNIT_GUIDE[d].strongVs.includes(a)
      ? `Risky: ${unitName(d)} is strong against ${unitName(a)}. Look for its counter.`
      : `${unitName(a)} isn't the best against ${unitName(d)}. Look for its counter.`;
  const noReply = !fight.defender.destroyed && fight.counter === null ? ` The ${unitName(d)} couldn't fire back.` : "";
  return verdict + noReply;
}

export interface Coach {
  /** Shows step `index` (or nothing more to do, past the last), with a note on the last order. */
  show(index: number, note: string | null): void;
  /** Moves the panel to the bottom of the screen when the cursor is in the top half, else to the top. */
  placeAwayFrom(cursorInTopHalf: boolean): void;
  /** The lesson-complete screen, with the next lesson if there is one. */
  complete(next: Lesson | null, onNext: () => void, onMenu: () => void): void;
}

/**
 * The coach: a panel over the map with the lesson's current instruction, the step count, a note on
 * the last attack, and Restart and Leave buttons, at the bottom or the top, away from the cursor. It
 * never takes the keyboard: the map keeps it until the lesson is complete.
 */
export function createCoach(root: HTMLElement, lesson: Lesson, number: number, onRestart: () => void, onLeave: () => void): Coach {
  const panel = el("div", "panel coach");
  const head = el("div", "coach-head");
  const title = el("span", "coach-title", `Lesson ${number} · ${lesson.name}`);
  const count = el("span", "coach-count");
  const restart = el("button", "btn coach-btn", "Restart");
  const leave = el("button", "btn coach-btn", "Leave");
  for (const button of [restart, leave]) button.tabIndex = -1; // the map keeps the keyboard
  restart.addEventListener("click", onRestart);
  leave.addEventListener("click", onLeave);
  head.append(title, count, restart, leave);
  const text = el("div", "coach-text");
  const note = el("div", "coach-note");
  panel.append(head, text, note);
  root.append(panel);

  return {
    show(index, lastNote) {
      const step = lesson.steps[index];
      count.textContent = `Step ${Math.min(index + 1, lesson.steps.length)} of ${lesson.steps.length}`;
      text.textContent = step?.text ?? "";
      note.textContent = lastNote ?? "";
      note.hidden = lastNote === null;
    },
    placeAwayFrom(cursorInTopHalf) {
      panel.classList.toggle("coach-top", !cursorInTopHalf);
    },
    complete(next, onNext, onMenu) {
      panel.hidden = true;
      const done = el("div", "panel results tutorial-done");
      const go = el("button", "btn", next ? `Next: ${next.name}` : "Tutorial");
      go.addEventListener("click", next ? onNext : onMenu);
      const menu = el("button", "btn", "Tutorial");
      menu.addEventListener("click", onMenu);
      const row = el("div", "results-buttons");
      row.append(go);
      if (next) row.append(menu);
      done.append(
        el("div", "results-title", "Lesson complete"),
        el("div", "results-reason", lesson.name),
        el("div", "tutorial-wrap", lesson.wrapUp),
        ...(next ? [] : [el("div", "results-reason", "That's every lesson. Try a Skirmish or the Campaign next.")]),
        row,
      );
      root.append(done);
      go.focus();
      menuKeys(done, next ? [go, menu] : [go], onMenu);
    },
  };
}
