/**
 * This phone, for our server's limits, even if the game is installed again: one vote per phone and picture, and a few
 * messages a day. Scrambled before it leaves the phone (nobody can get the real one back from it) and used for nothing else.
 *   Android: its own id for this app. iPhone: a random one in the Keychain, which stays when the game is deleted.
 *   Web: a random one in the browser, gone with its data.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'doomscroll.phone';

/** It throws if the phone can't say now (what was going waits): a made-up one would count as another phone */
export async function phoneId(): Promise<string> {
  const id = (Platform.OS === 'android' && Application.getAndroidId()) || (await kept(Platform.OS === 'ios' ? KEYCHAIN : AsyncStorage));
  return (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `doomscroll ${id}`)).slice(0, 32);
}

const KEYCHAIN = { getItem: (key: string) => SecureStore.getItemAsync(key), setItem: (key: string, id: string) => SecureStore.setItemAsync(key, id) };
async function kept(where: { getItem(key: string): Promise<string | null>; setItem(key: string, id: string): Promise<void> }): Promise<string> {
  const had = await where.getItem(KEY);
  if (had) return had;
  const id = Crypto.randomUUID();
  await where.setItem(KEY, id);
  return id;
}
