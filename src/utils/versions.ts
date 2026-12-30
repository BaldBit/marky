import { Page, PageVersion } from '@type/workspace.types';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/** A page that is being written gets a new version this often. */
const VERSION_INTERVAL = 10 * MINUTE;

/** Tells whether the stored page should be kept as a version before it is overwritten. */
export const isVersionDue = (page: Page, last: PageVersion | undefined, now: number) =>
  // The first text of a page is what was imported, pasted or filled in by a template.
  !!page.content.trim() && (page.revision === 1 || now - (last?.takenAt ?? page.createdAt) > VERSION_INTERVAL);

/**
 * Picks the versions to delete, given the time of each one. All versions of the last day stay, then the last one of
 * each day for a month, and after that the last one of each week.
 */
export const findExcessVersions = (times: number[], now: number) => {
  const kept = new Map<string, number>();

  [...times]
    .sort((a, b) => a - b)
    .forEach((time) => {
      const age = now - time;
      if (age < DAY) return;
      const [name, length] = age < 30 * DAY ? ['day', DAY] : ['week', 7 * DAY];
      kept.set(`${name} ${Math.floor(time / Number(length))}`, time);
    });
  const keptTimes = new Set(kept.values());

  return times.filter((time) => now - time >= DAY && !keptTimes.has(time));
};
