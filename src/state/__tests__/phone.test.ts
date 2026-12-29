/** The phone's id for the votes: the same every time, also after installing again, and never the real one. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { phoneId } from '../phone';

const mockKeychain = new Map<string, string>();
jest.mock('expo-secure-store', () => ({ getItemAsync: async (k: string) => mockKeychain.get(k) ?? null, setItemAsync: async (k: string, v: string) => void mockKeychain.set(k, v) }));
jest.mock('expo-application', () => ({ getAndroidId: () => 'dd96dec43fb81c97' }));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  randomUUID: () => require('crypto').randomUUID(),
  digestStringAsync: async (_: string, s: string) => require('crypto').createHash('sha256').update(s).digest('hex'),
}));
const on = (os: typeof Platform.OS) => jest.replaceProperty(Platform, 'OS', os);
afterEach(() => jest.restoreAllMocks());

it.each(['ios', 'android'] as const)('%s: the same after the game is installed again', async (os) => {
  on(os);
  const id = await phoneId();
  expect(id).toMatch(/^[0-9a-f]{32}$/);
  await AsyncStorage.clear();
  expect(await phoneId()).toBe(id);
});

it('the real id never leaves the phone', async () => {
  on('ios');
  const id = await phoneId();
  expect([...mockKeychain.values()].some((real) => real.includes(id))).toBe(false);
  on('android');
  expect(await phoneId()).not.toContain('dd96dec43fb81c97');
});
