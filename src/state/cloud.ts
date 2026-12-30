/**
 * What follows you to another phone: your stars (`meta.wins`) and settings (whose posts, language). Not the run.
 *
 *   iPhone   iCloud, with the player's own account: we never see it.
 *   Android  nothing to do here: Google's own backup brings the whole save back (allowBackup, on by default).
 *            Play Games' saves need an id from Play Console; its place is `openCloud`.
 *
 * Two phones never lose a star: of each character, the most wins either has. Settings: the last ones changed.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import { Feed, isFeed, isPlayable } from '../game/characters';
import { Lang, LANGS } from '../i18n';
import { keepLang, pickedLang } from '../i18n/prefs';
import { useRunStore } from './runStore';

/** in the cloud */
const CLOUD_KEY = 'doomscroll.v1';
/** here: the settings as they were last time, and when they changed (0: never) */
const KEY = 'doomscroll/cloud/v1';
const MAX_WINS = 100_000;

interface Settings { feed?: Feed; lang?: Lang; at: number }
export interface Kept { wins: Record<string, number>; settings: Settings }

export interface Cloud {
  read(): string | null;
  write(text: string): void;
  /** another phone changed it, or the first copy arrived */
  onChange(fn: () => void): () => void;
}
function openCloud(): Cloud | null {
  if (Platform.OS !== 'ios' || !requireOptionalNativeModule('ExpoCloudSettings')) return null;
  // (Its plugin is left out of app.json on purpose: it also asks for CloudKit, and Apple refuses the build. ios.entitlements has what this needs)
  const icloud = require('@nauverse/expo-cloud-settings') as typeof import('@nauverse/expo-cloud-settings');
  return {
    read: () => icloud.getString(CLOUD_KEY),
    write: (text) => icloud.setString(CLOUD_KEY, text),
    onChange: (fn) => {
      const sub = icloud.addChangeListener(fn);
      return () => sub.remove();
    },
  };
}

/** What's in the cloud, only what makes sense (null: nothing, or it can't be read) */
export function readKept(text: string | null): Kept | null {
  try {
    const { wins, settings } = JSON.parse(text ?? 'null') as { wins?: Record<string, unknown>; settings?: Partial<Record<keyof Settings, unknown>> };
    const at = Number(settings?.at);
    return {
      wins: Object.fromEntries(Object.entries(wins ?? {}).filter((w): w is [string, number] => isPlayable(w[0]) && Number.isInteger(w[1]) && (w[1] as number) > 0 && (w[1] as number) <= MAX_WINS)),
      settings: {
        ...(isFeed(settings?.feed) ? { feed: settings.feed } : {}),
        ...(LANGS.includes(settings?.lang as Lang) ? { lang: settings!.lang as Lang } : {}),
        // (a phone with its clock ahead would win for ever)
        at: at > 0 ? Math.min(at, Date.now()) : 0,
      },
    };
  } catch {
    return null;
  }
}

export function merge(a: Kept, b: Kept): Kept {
  const who = [...new Set([...Object.keys(a.wins), ...Object.keys(b.wins)])].sort();
  return {
    wins: Object.fromEntries(who.map((id) => [id, Math.max(a.wins[id] ?? 0, b.wins[id] ?? 0)])),
    settings: b.settings.at > a.settings.at ? b.settings : a.settings,
  };
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const sorted = (k: Kept) => merge(k, k);

/** This phone's settings now, and since when */
async function settingsHere(feed: Feed | undefined): Promise<Settings> {
  const lang = await pickedLang();
  const before = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{"at":0}') as Settings;
  const now = { ...(feed ? { feed } : {}), ...(lang ? { lang } : {}) };
  if (before.feed === now.feed && before.lang === now.lang) return before;
  const changed = { ...now, at: Date.now() };
  await AsyncStorage.setItem(KEY, JSON.stringify(changed));
  return changed;
}

let busy: Promise<void> = Promise.resolve();
/** Both ways: what the cloud has that this phone doesn't, and the other way round */
export function syncCloud(cloud: Cloud): Promise<void> {
  // (one at a time)
  busy = busy.then(() => sync(cloud)).catch(() => {});
  return busy;
}
async function sync(cloud: Cloud): Promise<void> {
  const { save, kept } = useRunStore.getState();
  // (the guided run's save isn't yours: when it ends)
  if (!save || kept) return;
  const here: Kept = { wins: save.meta.wins, settings: await settingsHere(save.feed) };
  const there = readKept(cloud.read());
  const all = there ? merge(here, there) : sorted(here);
  if (!same(all.settings, here.settings)) {
    await AsyncStorage.setItem(KEY, JSON.stringify(all.settings));
    // (the language, the next time the game opens: changing it starts the game again)
    if (all.settings.lang) await keepLang(all.settings.lang);
  }
  const { feed } = all.settings;
  useRunStore.getState().apply((s) => {
    // (as it is now: a run may have just been won)
    const { wins } = merge({ wins: s.meta.wins, settings: { at: 0 } }, { wins: all.wins, settings: { at: 0 } });
    const taken = !same(all.settings, here.settings) && s.feed !== feed;
    return same(wins, sorted({ wins: s.meta.wins, settings: { at: 0 } }).wins) && !taken ? s : { ...s, ...(taken ? { feed } : {}), meta: { ...s.meta, wins } };
  });
  const empty = !Object.keys(all.wins).length && !all.settings.at;
  if (!empty && !same(all, there && sorted(there))) cloud.write(JSON.stringify(all));
}

/** Once the save is loaded: now, when a star or a setting changes, and when another phone does. It returns how to stop */
export function watchCloud(cloud = openCloud()): () => void {
  if (!cloud) return () => {};
  // (listening first: that's what makes the iPhone bring the newest)
  const off = cloud.onChange(() => void syncCloud(cloud));
  const stop = useRunStore.subscribe((now, was) => {
    if (now.save && (now.save.meta.wins !== was.save?.meta.wins || now.save.feed !== was.save?.feed)) void syncCloud(cloud);
  });
  void syncCloud(cloud);
  return () => {
    off();
    stop();
  };
}
