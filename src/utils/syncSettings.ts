import { hash, toText } from './syncMerge';
import { Listing, SETTINGS_ID, SyncStorage } from './syncStorage';

/** The settings of the user, each with when it was last changed. */
export type SettingValues = Record<string, { v: unknown; t: number }>;

const toTag = (values: SettingValues) => hash(toText(values));

const parse = (text: string): SettingValues => {
  const values = JSON.parse(text);
  if (
    typeof values !== 'object' ||
    !values ||
    Object.values<{ t?: unknown }>(values).some(({ t }) => !Number.isFinite(t))
  )
    throw new Error('Bad settings');
  return values;
};

/** Takes the later one of each. Every device has to agree, also about changes of the same moment. */
export const mergeSettings = (a: SettingValues, b: SettingValues) => {
  const merged = { ...a };
  Object.entries(b).forEach(([key, theirs]) => {
    const ours = merged[key];
    if (!ours || theirs.t > ours.t || (theirs.t === ours.t && toText(theirs.v) > toText(ours.v))) merged[key] = theirs;
  });
  return merged;
};

/** Brings the settings here and in the storage up to date with each other. Returns them if they are new here. */
export const syncSettings = async (storage: SyncStorage, { settings: found }: Listing, values: SettingValues) => {
  const before = toTag(values);
  if (found.length === 1 && found[0].tag === before) return undefined;

  let merged = values;
  for (const file of found) {
    const theirs = parse(await (await storage.read(file.name)).text());
    file.tag = toTag(theirs);
    storage.noteTag?.(file.name, file.tag);
    merged = mergeSettings(merged, theirs);
  }
  const tag = toTag(merged);
  const name = storage.getName(SETTINGS_ID, tag);
  if (Object.keys(merged).length && !found.some((file) => file.tag === tag)) {
    await storage.write(name, JSON.stringify(merged), tag);
  }
  for (const old of found) if (old.name !== name) await storage.remove(old.name);
  return tag === before ? undefined : merged;
};
