// Tutorial progress (25-tutorial §4): which lessons have been finished, kept on the device. Pure:
// storage is passed in, so the rules can be tested without a browser.

import type { LessonId } from "./lessons";

/** Anything that stores text by name, like localStorage. */
export interface ProgressStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const TUTORIAL_KEY = "ww2-tactics.tutorial";
const PROGRESS_VERSION = 1;

/** The lessons finished, in the order they were first finished. */
export type TutorialProgress = readonly string[];

/** Progress with this lesson finished. */
export function withLesson(progress: TutorialProgress, lesson: LessonId): TutorialProgress {
  return progress.includes(lesson) ? progress : [...progress, lesson];
}

/** The progress kept on this device; none when there's nothing kept, or it can't be read. */
export function readTutorial(store: ProgressStore | null): TutorialProgress {
  try {
    const text = store?.getItem(TUTORIAL_KEY) ?? null;
    if (text === null) return [];
    const saved: unknown = JSON.parse(text);
    if (typeof saved !== "object" || saved === null) return [];
    const { version, done } = saved as { version?: unknown; done?: unknown };
    if (version !== PROGRESS_VERSION || !Array.isArray(done) || !done.every((m) => typeof m === "string")) return [];
    return done;
  } catch {
    return [];
  }
}

/** Keeps the progress; false when storage is missing, blocked or full. */
export function writeTutorial(store: ProgressStore | null, progress: TutorialProgress): boolean {
  if (!store) return false;
  try {
    store.setItem(TUTORIAL_KEY, JSON.stringify({ version: PROGRESS_VERSION, done: progress }));
    return true;
  } catch {
    return false;
  }
}
