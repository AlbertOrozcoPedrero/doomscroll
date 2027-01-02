/** A run is kept after every action (the target you're on too), written down as you play it, plays the same again from that, and is sent. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render } from '@testing-library/react-native';
import { createElement } from 'react';
import { makeSave } from '../../../test/fixtures';
import { BASE } from '../../game/balance';
import { packPosts } from '../../game/objectPack';
import { gameVersion } from '../../game/record';
import { mulberry32 } from '../../game/rng';
import { currentVoucher } from '../../game/shop';
import { SaveData } from '../../game/types';
import { LANGS } from '../../i18n';
import { loadRun, writeSave } from '../../game/storage';
import { NightScreen } from '../../screens/NightScreen';
import { createNightStore, NightStore } from '../nightStore';
import { usePremium } from '../premium';
import { replay } from '../replay';
import { sendRuns, watchRuns } from '../runs';
import { persistRun, useRunStore } from '../runStore';

jest.mock('../phone', () => ({ phoneId: async () => 'phone-a' }));
const run = () => useRunStore.getState();
const mult = BASE.target.mult;
const target = (m: number) => void ((BASE.target as { mult: number }).mult = m);
beforeEach(() => usePremium.setState({ owned: true }));
afterEach(() => target(mult));

/** The target's posts, wired as NightScreen does */
function night(): NightStore {
  const left = run().tonight;
  const store = createNightStore(run().save!, { editSave: (fn) => run().apply(fn), did: (a) => run().did(a) }, left ?? { phase: 'playing' });
  if (!left) run().did('N');
  const keep = () => run().keepNight({ v: gameVersion(), phase: store.getState().phase, night: store.getState().night });
  keep();
  store.subscribe((s, was) => (s.night !== was.night || s.phase !== was.phase) && keep());
  store.getState().begin();
  return store;
}
/** The game closes, and opens again */
async function reopen() {
  await writeSave(run().save!, { tonight: run().tonight, record: run().record });
  const { save, ...going } = await loadRun();
  run().hydrate(save, going);
}

it('any run plays the same again from its record, also closed and opened in the middle of its targets', async () => {
  target(0.012);
  let targets = 0;
  const words = new Set<string>();
  for (let k = 1; k <= 16; k++) {
    const rng = mulberry32(k);
    // (the same runs every time: their seeds come from here)
    jest.spyOn(Math, 'random').mockImplementation(mulberry32(1000 + k));
    const one = <T,>(xs: readonly T[]) => xs[Math.floor(rng() * xs.length)];
    useRunStore.setState({ save: makeSave(), kept: null, tonight: null, record: null });
    // (all open: a run on each difficulty)
    const beaten = { freya: 3, hana: 3, lulu: 3, sol: 3 };
    run().apply((s) => ({ ...s, meta: { ...s.meta, beaten } }));
    run().newRun(one(['freya', 'hana', 'lulu', 'sol']), 1 + (k % 4));
    expect(run().record!.difficulty ?? 1).toBe(1 + (k % 4));
    for (let d = 0; d < 24 && (d === 0 || run().canContinue()); d++) {
      let st = night();
      for (let g = 0; g < 200 && st.getState().phase === 'playing'; g++) {
        const r = rng();
        if (r < 0.03) (await reopen(), (st = night()));
        const sync = () => st.getState().setSave(run().save!);
        sync();
        if (r < 0.08) st.getState().toggleSave();
        else if (r < 0.13) st.getState().putBack(0);
        else if (r < 0.17) st.getState().applyObject(0);
        else if (r < 0.2) run().moveFriend(0, 1);
        else if (r < 0.22) run().moveObject(0, 1);
        else if (r < 0.26) st.getState().ask(Math.floor((r - 0.22) * 150));
        else if (r < 0.6) st.getState().like();
        else if (r < 0.65) st.getState().like(true);
        sync();
        st.getState().swipe(r > 0.9);
      }
      run().bankNight(st.getState().finish());
      targets++;
      for (let g = 0; g < 14 && run().canContinue(); g++) {
        const s = run().save!;
        const r = rng();
        if (s.objectPack) {
          run().applyPackObject(0, []);
          const posts = run().save!.objectPack ? packPosts(run().save!) : [];
          if (posts.length) run().applyPackObject(0, [one(posts).id]);
          run().closeObjectPack();
        } else if (r < 0.3) run().buyFriend((s.shop!.friends!.find((f) => f.friend.startsWith('ask.')) ?? one(s.shop!.friends!))?.id);
        else if (r < 0.45) run().buyObject(one(s.shop!.objects!)?.id);
        else if (r < 0.65) run().buyObjectPack(one(s.shop!.objectPacks!)?.id);
        else if (r < 0.72) run().buyVoucher(currentVoucher(s)?.id ?? '');
        else if (r < 0.75) run().changeBoss();
        else if (r < 0.78) run().newFriendSet();
        else if (r < 0.84) run().sellFriend(0);
        else if (r < 0.88) run().sellObject(0);
        else if (r < 0.92) run().applyOwnedObject(0, []);
        else await reopen();
      }
    }
    const { save, record } = run();
    // (what the server takes: server/src/index.ts readRun)
    expect(record!.acts).toMatch(/^[\w :;,.+-]+$/);
    record!.acts.split(' ').forEach((a) => words.add(a.split(':')[0]));
    const again = replay(record!);
    expect(again.differs).toBeUndefined();
    // (a loaded save says null where a new one says nothing; a replay doesn't know what you had won before)
    const plain = (s: SaveData) => ({ ...s, meta: 0, firstWin: 0, feed: 0, objectPack: s.objectPack ?? null });
    expect(plain(again.save)).toEqual(plain(save!));
  }
  jest.mocked(Math.random).mockRestore();
  expect(targets).toBeGreaterThan(60);
  expect(['N', 'E', 'l', 's', 'v', 'p', 'o', 'a', 'mf', 'mo', 'bf', 'bo', 'bp', 'bv', 'sf', 'so', 'r', 'u', 'c', 'ts', 'tl'].filter((w) => !words.has(w))).toEqual([]);
});

it("closed in the middle of a target: Continue is back on that post, a lost one stays lost, and another version's starts again", async () => {
  useRunStore.setState({ save: makeSave(), kept: null, tonight: null, record: null });
  run().newRun('freya');
  expect(run().canContinue()).toBe(false);
  const st = night();
  for (let i = 0; i < 4; i++) (st.getState().like(), st.getState().swipe());
  const at = st.getState().night;
  await reopen();
  expect(run().canContinue()).toBe(true);
  run().resume();
  expect(run().screen).toMatchObject({ name: 'night', intro: false });
  expect(night().getState().night).toEqual(at);

  // (missed: closing before Game over doesn't bring it back)
  run().keepNight({ ...run().tonight!, phase: 'outro-asleep', night: { ...at, ended: 'hands' } });
  await reopen();
  expect(run().tonight).toMatchObject({ phase: 'outro-asleep', night: { ended: 'hands' } });

  run().keepNight({ ...run().tonight!, v: '0.9.0-old' });
  await reopen();
  expect(run().tonight).toBeNull();
});

it('the screen itself keeps it, and opens where you were', async () => {
  useRunStore.setState({ save: makeSave(), kept: null, tonight: null, record: null });
  run().newRun('freya');
  const props = { onFinish: () => {}, onExit: () => {} };
  const first = await render(createElement(NightScreen, { save: run().save!, intro: false, ...props }));
  expect(run().record!.acts).toBe('N');
  expect(run().tonight!.night.index).toBe(0);
  await first.unmount();
  const { tonight } = run();
  await act(async () => run().keepNight({ ...tonight!, night: { ...tonight!.night, earned: 77 } }));
  await render(createElement(NightScreen, { save: run().save!, intro: false, ...props }));
  expect(run().tonight!.night.earned).toBe(77);
  expect(run().record!.acts).toBe('N');
});

describe('sending', () => {
  const sent: { phone: string; run: { id: string; acts: string; over?: true } }[] = [];
  let status = 204;
  let stop = () => {};
  const settle = async () => {
    for (let i = 0; i < 30; i++) await Promise.resolve();
    await sendRuns();
  };
  beforeEach(async () => {
    await AsyncStorage.clear();
    sent.length = 0;
    status = 204;
    global.fetch = jest.fn(async (_url, init) => {
      if (status === 204) sent.push(JSON.parse(init.body));
      return { ok: status === 204, status };
    }) as never;
    useRunStore.setState({ save: makeSave(), kept: null, tonight: null, record: null });
    stop = await watchRuns(true);
  });
  afterEach(() => stop());
  const play = () => {
    const st = night();
    for (let g = 0; g < 200 && st.getState().phase === 'playing'; g++) (st.getState().like(), st.getState().swipe());
    run().bankNight(st.getState().finish());
  };

  it('after each target, at its end, and when it is left for another', async () => {
    target(0.01);
    run().newRun('lulu');
    play();
    await settle();
    expect(sent.map((s) => s.phone)).toEqual(['phone-a']);
    expect(sent[0].run.acts).toMatch(/^N .* E:\d+$/);
    // (before it starts: a character's numbers are kept from then on)
    target(1000);
    run().newRun('marisol');
    await settle();
    expect(sent).toHaveLength(2);
    expect(sent[1].run).toMatchObject({ id: sent[0].run.id, acts: `${sent[0].run.acts} X` });
    play();
    await settle();
    expect(sent[2].run.over).toBe(true);
    // (that one had ended: starting another sends nothing more)
    run().newRun('hana');
    await settle();
    expect(sent).toHaveLength(3);
  });

  it('no connection: it goes later; the guided run never; and not at all once the server says to stop', async () => {
    target(0.01);
    status = 500;
    run().newRun('lulu');
    play();
    await settle();
    expect(sent).toHaveLength(0);
    status = 204;
    await settle();
    expect(sent).toHaveLength(1);
    const { record } = run();
    run().startGuided();
    run().did('l');
    run().keepNight(run().tonight!);
    run().endGuided();
    expect(run().record).toBe(record);
    status = 410;
    run().abandon();
    await settle();
    status = 204;
    await settle();
    expect(sent).toHaveLength(1);
  });
});

it('what one action changes is written together, and the newest goes last', async () => {
  const set = AsyncStorage.setItem as jest.Mock;
  const stop = persistRun((s, going) => void writeSave(s, going));
  useRunStore.setState({ save: makeSave(), kept: null, tonight: null, record: null });
  run().newRun('lulu');
  set.mockClear();
  run().keepNight({ v: gameVersion(), phase: 'playing', night: {} as never });
  run().did('N');
  await writeSave(run().save!, { tonight: null, record: run().record });
  expect(set).toHaveBeenCalledTimes(1);
  expect((await loadRun()).record!.acts).toBe('N');
  stop();
});

it("the game's version is the same in every language", () => {
  const versions = LANGS.map((lang) => {
    let v = '';
    jest.isolateModules(() => {
      require('../../i18n').setLang(lang);
      v = require('../../game/record').gameVersion();
    });
    return v;
  });
  expect(new Set(versions).size).toBe(1);
});
