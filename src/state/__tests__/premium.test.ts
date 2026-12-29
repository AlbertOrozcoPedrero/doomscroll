/** Premium: the store says who has it; its last yes is only for when it doesn't answer, and not for ever. */
import { makeSave } from '../../../test/fixtures';
import type { StoreEvents } from '../../store/store';
import { checkPremium, forgetStore, GRACE_DAYS, usePremium } from '../premium';
import { useRunStore } from '../runStore';

const mockVault = new Map<string, string>();
jest.mock('expo-secure-store', () => ({ getItemAsync: async (k: string) => mockVault.get(k) ?? null, setItemAsync: async (k: string, v: string) => void mockVault.set(k, v), deleteItemAsync: async (k: string) => void mockVault.delete(k) }));
let mockOwns: () => Promise<boolean>;
let mockOn: StoreEvents;
const mockBuy = jest.fn(async () => {});
jest.mock('../../store/store', () => ({ openStore: () => ({ connect: async (on: StoreEvents) => void (mockOn = on), owns: () => mockOwns(), price: async () => '4,99 €', buy: () => mockBuy(), restore: async () => {} }) }));

const yes = async () => true;
const no = async () => false;
const silent = async () => { throw new Error('offline'); };
const reopen = () => {
  forgetStore();
  usePremium.setState({ owned: false, price: null, at: 'idle' });
};
const DAY = 24 * 60 * 60 * 1000;
beforeEach(() => {
  mockVault.clear();
  reopen();
});
afterEach(() => jest.restoreAllMocks());
const at = (ms: number) => jest.spyOn(Date, 'now').mockReturnValue(ms);

it("asks the store: its yes, its price, and a refund's no locks again", async () => {
  mockOwns = yes;
  await checkPremium();
  expect(usePremium.getState()).toMatchObject({ owned: true, price: '4,99 €' });
  mockOwns = no;
  await checkPremium();
  expect(usePremium.getState().owned).toBe(false);
  // …and the yes from before is gone too
  reopen();
  mockOwns = silent;
  await checkPremium();
  expect(usePremium.getState().owned).toBe(false);
});

it('without the store, the last yes is good for a while', async () => {
  const start = Date.now();
  mockOwns = yes;
  await checkPremium();
  mockOwns = silent;
  for (const [days, owned] of [[1, true], [GRACE_DAYS + 1, false], [-5, false]] as const) {
    reopen();
    at(start + days * DAY);
    await checkPremium();
    expect(usePremium.getState().owned).toBe(owned);
  }
});

it('buying: closed, waiting for approval, then paid', async () => {
  mockOwns = no;
  await checkPremium();
  await usePremium.getState().buy();
  expect(usePremium.getState().at).toBe('busy');
  mockOn.failed(true);
  expect(usePremium.getState()).toMatchObject({ owned: false, at: 'idle' });
  mockOn.waiting();
  expect(usePremium.getState()).toMatchObject({ owned: false, at: 'waiting' });
  mockOn.bought();
  expect(usePremium.getState()).toMatchObject({ owned: true, at: 'idle' });
});

it('a run as a locked character never starts, however it is asked for; a changed save unlocks nothing', () => {
  const run = useRunStore.getState;
  const save = { ...makeSave(), character: 'sol', premium: true, owned: true };
  useRunStore.setState({ save, screen: { name: 'summary' } as never });
  run().newRun();
  expect(run().screen).toEqual({ name: 'menu' });
  run().newRun('kenji');
  expect(run().save).toBe(save);
  run().newRun('haru');
  expect(run().save!.character).toBe('haru');
  usePremium.setState({ owned: true });
  run().newRun('sol');
  expect(run().save!.character).toBe('sol');
});
