/** Where files were saved before the app stored pages in IndexedDB. */
export const LEGACY_FILES_KEY = 'files';
export const LAST_SPACE_KEY = 'lastSpace';
export const EXPANDED_PAGES_KEY = 'expandedPages';
export const PAGE_PANELS_KEY = 'pagePanels';
export const RECENT_PAGES_KEY = 'recentPages';
export const BACKUP_REMINDER_KEY = 'backupReminder';
export const NOTES_LAYOUT_KEY = 'notesLayout';
export const COLOR_MODE_KEY = 'colorMode';

/** Whether there is room for two pages beside each other. */
export const SPLIT_QUERY = '(min-width: 1100px)';

/** Changes are saved once typing pauses for SAVE_DELAY, and at least every MAX_SAVE_DELAY while it doesn't. */
export const SAVE_DELAY = 600;
export const MAX_SAVE_DELAY = 3000;
export const SAVE_RETRY_DELAY = 5000;

export const BACKUP_REMINDER_INTERVAL = 7 * 24 * 60 * 60 * 1000;
export const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000;

/** How long an image is kept after the last page that shows it. */
export const UNUSED_IMAGE_AGE = 24 * 60 * 60 * 1000;
