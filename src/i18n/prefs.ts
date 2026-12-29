/** The language you picked in Settings, on this device (none picked: the device's own) */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { Platform } from 'react-native';
import { deviceLang, Lang, LANGS } from '.';

const KEY = 'doomscroll.lang';

export async function loadLang(): Promise<Lang> {
  const saved = await AsyncStorage.getItem(KEY).catch(() => null);
  return LANGS.find((l) => l === saved) ?? deviceLang();
}

/** Keep it and start the app again in it */
export async function changeLang(l: Lang): Promise<void> {
  await AsyncStorage.setItem(KEY, l);
  if (Platform.OS === 'web') window.location.reload();
  else await reloadAppAsync();
}
