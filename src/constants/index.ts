// cspell:ignore onedrive ONEDRIVE googleusercontent

/** Where files were saved before the app stored pages in IndexedDB. */
export const LEGACY_FILES_KEY = 'files';
export const LAST_SPACE_KEY = 'lastSpace';
export const EXPANDED_PAGES_KEY = 'expandedPages';
export const PAGE_PANELS_KEY = 'pagePanels';
export const RECENT_PAGES_KEY = 'recentPages';
export const BACKUP_REMINDER_KEY = 'backupReminder';
export const NOTES_LAYOUT_KEY = 'notesLayout';
export const COLOR_MODE_KEY = 'colorMode';
export const THEME_KEY = 'theme';
/** Whether text is written as Markdown or as it looks. */
export const EDITOR_MODE_KEY = 'editorMode';
/** Whether Markdown has its preview beside it, where there is room. */
export const PREVIEW_BESIDE_KEY = 'previewBeside';
/** The color that public/frame.js gives the window until the app has loaded. */
export const FRAME_COLOR_KEY = 'frameColor';
/** The settings that go along to other devices, with when they changed. */
export const SETTINGS_KEY = 'settings';

/** Whether there is room for two pages beside each other. */
export const SPLIT_QUERY = '(min-width: 1100px)';

/** Changes are saved once typing pauses for SAVE_DELAY, and at least every MAX_SAVE_DELAY while it doesn't. */
export const SAVE_DELAY = 600;
export const MAX_SAVE_DELAY = 3000;
export const SAVE_RETRY_DELAY = 5000;

/** An automatic backup is made at most this often, and only after a change. */
export const AUTO_BACKUP_INTERVAL = 10 * 60 * 1000;
/** How often changes go to and come from the folder, and how often it looks whether a backup is due. */
export const FOLDER_CHECK_INTERVAL = 20 * 1000;
/** How often it looks whether other devices changed something in the cloud. Changes from here go sooner. */
export const CLOUD_CHECK_INTERVAL = 60 * 1000;
/** How often it looks whether there is something to send. */
export const CLOUD_SEND_INTERVAL = 5 * 1000;
export const BACKUP_REMINDER_INTERVAL = 7 * 24 * 60 * 60 * 1000;
export const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000;

/** How long an image is kept after the last page that shows it. */
export const UNUSED_IMAGE_AGE = 24 * 60 * 60 * 1000;

/**
 * Names this app to Microsoft, and is not a secret. It only works at the addresses that are registered with it, so who
 * hosts Marky elsewhere needs another one, as docs/onedrive.md tells. When it is empty, OneDrive is not offered.
 */
export const ONEDRIVE_CLIENT_ID: string =
  import.meta.env.VITE_ONEDRIVE_CLIENT_ID ?? 'cda9b6c6-9563-40e0-8abc-2747a03b3eb9';

// cspell:ignore qcuvc tdol bmmk tvacca
/** The same for Google, which docs/google-drive.md is about. */
export const GOOGLE_CLIENT_ID: string =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '946600519706-qcuvc0tdol69u9nq80bmmk6es0tvacca.apps.googleusercontent.com';
