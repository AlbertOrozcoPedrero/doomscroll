/** The language you picked in Settings, on this device (none picked: the device's own) */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { Platform } from 'react-native';
import { deviceLang, Lang, LANGS } from '.';

const KEY = 'doomscroll.lang';

/** The one picked in Settings, if any */
export async function pickedLang(): Promise<Lang | undefined> {
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  return LANGS.find((l) => l === saved);
}
export const loadLang = async (): Promise<Lang> => (await pickedLang()) ?? deviceLang();

/** Keep it, for the next time the game opens */
export const keepLang = (l: Lang) => AsyncStorage.setItem(KEY, l);

/** Keep it and start the app again in it */
export async function changeLang(l: Lang): Promise<void> {
  await keepLang(l);
  if (Platform.OS === 'web') window.location.reload();
  else await reloadAppAsync();
}
