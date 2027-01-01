import {
  COLOR_MODE_KEY,
  EDITOR_MODE_KEY,
  LAST_SPACE_KEY,
  NOTES_LAYOUT_KEY,
  RECENT_PAGES_KEY,
  SETTINGS_KEY,
  THEME_KEY,
} from '@constants/index';

import type { SettingValues } from './syncSettings';
import { isThemeName } from './themes';

/** The settings that go along to other devices, and what each can be. The others depend on the screen. */
const SYNCED: Record<string, (value: unknown) => boolean> = {
  [COLOR_MODE_KEY]: (value) => ['light', 'system', 'dark'].includes(value as string),
  [THEME_KEY]: isThemeName,
  [EDITOR_MODE_KEY]: (value) => ['markdown', 'formatted'].includes(value as string),
  [NOTES_LAYOUT_KEY]: (value) => ['canvas', 'grid', 'list'].includes(value as string),
  [LAST_SPACE_KEY]: (value) => typeof value === 'string',
  [RECENT_PAGES_KEY]: (value) => Array.isArray(value) && value.every((id) => typeof id === 'string'),
};
/** Changing these at once would take someone away from what they are doing. They count the next time. */
const NEXT_TIME = [LAST_SPACE_KEY, EDITOR_MODE_KEY];
const EVENT = 'marky-setting';

const read = (key: string) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};

/** The settings with their times. Those from before they were synced count as older than any other. */
export const readSettings = (): SettingValues => {
  const values: SettingValues = read(SETTINGS_KEY) ?? {};
  Object.keys(SYNCED).forEach((key) => {
    const value = read(key);
    if (!values[key] && SYNCED[key](value)) values[key] = { v: value, t: 1 };
  });
  return values;
};

/** Remembers when the user changed a setting, if it is one that goes along to other devices. */
export const noteSetting = (key: string, value: unknown) => {
  if (!SYNCED[key]?.(value)) return;
  const values = readSettings();
  const t = Math.max(Date.now(), (values[key]?.t ?? 0) + 1);
  localStorage.setItem(SETTINGS_KEY, JSON.stringify({ ...values, [key]: { v: value, t } }));
};

/** Uses the settings that came from another device, except those that were changed here in the meantime. */
export const applySettings = (incoming: SettingValues) => {
  const values = readSettings();
  Object.entries(incoming).forEach(([key, setting]) => {
    if (values[key] && values[key].t > setting.t) return;
    values[key] = setting;
    if (!SYNCED[key]?.(setting.v)) return;
    localStorage.setItem(key, JSON.stringify(setting.v));
    if (!NEXT_TIME.includes(key)) window.dispatchEvent(new CustomEvent(EVENT, { detail: { key, value: setting.v } }));
  });
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(values));
};

/** Tells about a setting that came from another device. Returns a function that stops it. */
export const onSetting = (key: string, run: (value: unknown) => void) => {
  const handleEvent = (event: Event) => {
    const { detail } = event as CustomEvent<{ key: string; value: unknown }>;
    if (detail.key === key) run(detail.value);
  };
  window.addEventListener(EVENT, handleEvent);
  return () => window.removeEventListener(EVENT, handleEvent);
};
