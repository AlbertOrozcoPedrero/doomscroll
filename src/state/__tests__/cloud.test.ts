/** Stars and settings in the cloud: two phones never lose a star, and the last setting changed wins. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeSave } from '../../../test/fixtures';
import { Cloud, readKept, syncCloud, watchCloud } from '../cloud';
import { useRunStore } from '../runStore';

let kept: string | null;
let tell = () => {};
const cloud: Cloud = { read: () => kept, write: jest.fn((t: string) => void (kept = t)), onChange: (f) => ((tell = f), () => {}) };
const inCloud = () => JSON.parse(kept!);
/** a phone with these stars and settings (and nothing else on it) */
async function phone(wins: Record<string, number> = {}, feed?: 'girls' | 'boys' | 'both') {
  await AsyncStorage.clear();
  const s = makeSave();
  useRunStore.setState({ save: { ...s, ...(feed ? { feed } : {}), meta: { ...s.meta, wins } } });
}
const here = () => useRunStore.getState().save!;
beforeEach(() => {
  kept = null;
  (cloud.write as jest.Mock).mockClear();
});

it('a new phone gets the stars and settings, and nothing is written for nothing', async () => {
  await phone({ freya: 2 }, 'boys');
  await AsyncStorage.setItem('doomscroll.lang', 'es');
  await syncCloud(cloud);
  await syncCloud(cloud);
  expect(cloud.write).toHaveBeenCalledTimes(1);
  await phone();
  await syncCloud(cloud);
  expect(here().meta.wins).toEqual({ freya: 2 });
  expect(here().feed).toBe('boys');
  expect(await AsyncStorage.getItem('doomscroll.lang')).toBe('es');
  expect(cloud.write).toHaveBeenCalledTimes(1);
});

it('a new phone with an empty cloud writes nothing (the first copy may be on its way)', async () => {
  await phone();
  await syncCloud(cloud);
  expect(cloud.write).not.toHaveBeenCalled();
});

it('both phones won something: every star stays, on both', async () => {
  await phone({ freya: 1, hana: 5 });
  await syncCloud(cloud);
  await phone({ freya: 3, mei: 1 });
  await syncCloud(cloud);
  expect(here().meta.wins).toEqual({ freya: 3, hana: 5, mei: 1 });
  expect(inCloud().wins).toEqual({ freya: 3, hana: 5, mei: 1 });
});

it('settings: the last changed wins, also over an older cloud', async () => {
  const now = jest.spyOn(Date, 'now');
  now.mockReturnValue(1000);
  await phone({}, 'boys');
  await syncCloud(cloud);
  now.mockReturnValue(2000);
  useRunStore.getState().apply((s) => ({ ...s, feed: 'both' }));
  await syncCloud(cloud);
  expect(inCloud().settings).toEqual({ feed: 'both', at: 2000 });
  now.mockReturnValue(9000);
  kept = JSON.stringify({ wins: {}, settings: { feed: 'girls', at: 3000 } });
  await syncCloud(cloud);
  expect(here().feed).toBe('girls');
  now.mockRestore();
});

it('a star won now, or on another phone, goes across by itself; the run in progress stays', async () => {
  await phone({ freya: 1 });
  const before = here();
  const stop = watchCloud(cloud);
  await syncCloud(cloud);
  useRunStore.getState().apply((s) => ({ ...s, meta: { ...s.meta, wins: { ...s.meta.wins, haru: 1 } } }));
  await syncCloud(cloud);
  expect(inCloud().wins).toEqual({ freya: 1, haru: 1 });
  kept = JSON.stringify({ wins: { mei: 1 }, settings: { at: 0 } });
  tell();
  await syncCloud(cloud);
  expect(here().meta.wins).toEqual({ freya: 1, haru: 1, mei: 1 });
  expect(here().deck).toBe(before.deck);
  stop();
});

it('nonsense in the cloud is left out', () => {
  expect(readKept('{{')).toBeNull();
  expect(readKept(null)).toBeNull();
  expect(readKept(JSON.stringify({ wins: { freya: 1, nobody: 3, hana: -1, mei: 'x', haru: 1e9 }, settings: { feed: 'cats', lang: 'xx', at: Date.now() * 2 } }))).toEqual({ wins: { freya: 1 }, settings: { at: expect.any(Number) } });
  expect(readKept(JSON.stringify({ settings: { at: Date.now() * 2 } }))!.settings.at).toBeLessThanOrEqual(Date.now());
});
