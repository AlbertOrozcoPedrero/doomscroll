/**
 * Premium: the characters that aren't free (game/characters.ts canPlayAs), with one payment. The store says who has it
 * (store/store.ts), each time the game opens or comes back to the front: a refund locks them again, and a payment a
 * parent accepts later unlocks them. It's never in the save, so changing the save doesn't unlock anything.
 *
 * Only if the store doesn't answer at all, its last yes is good for GRACE_DAYS. That one is kept in the phone's
 * encrypted storage, not with the save.
 */
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';
import { create } from 'zustand';
import { openStore, Store } from '../store/store';

const KEY = 'doomscroll.premium';
const DAY = 24 * 60 * 60 * 1000;
export const GRACE_DAYS = 30;

interface PremiumState {
  owned: boolean;
  /** the store's, in the player's currency (null: not known yet) */
  price: string | null;
  at: 'idle' | 'busy' | 'waiting' | 'failed';
  buy(): Promise<void>;
  restore(): Promise<void>;
}

let store: Store | null = null;
let connected = false;
async function connect(): Promise<Store> {
  store ??= openStore();
  if (!store) throw new Error('no store');
  if (!connected) {
    await store.connect({
      bought: () => usePremium.setState({ owned: true, at: 'idle' }),
      waiting: () => usePremium.setState({ at: 'waiting' }),
      failed: (cancelled) => usePremium.setState({ at: cancelled ? 'idle' : 'failed' }),
    });
    connected = true;
  }
  return store;
}

export const usePremium = create<PremiumState>((put, get) => {
  const go = async (what: 'buy' | 'restore') => {
    if (get().at === 'busy') return;
    put({ at: 'busy' });
    try {
      const s = await connect();
      await s[what]();
      if (what === 'restore') {
        const owned = await s.owns();
        put({ owned, at: 'idle' });
      }
    } catch {
      // (the store's own error may have come first, and said the player closed it)
      if (get().at === 'busy') put({ at: 'failed' });
    }
  };
  return { owned: false, price: null, at: 'idle', buy: () => go('buy'), restore: () => go('restore') };
});

const vault = Platform.OS === 'web' ? null : SecureStore;
const lastYes = async () => Number((await vault?.getItemAsync(KEY).catch(() => null)) ?? 0);

/** Asks the store who has it */
export async function checkPremium(): Promise<void> {
  try {
    const s = await connect();
    const owned = await s.owns();
    usePremium.setState((x) => ({ owned, ...(owned ? { at: 'idle' as const } : {}), price: x.price }));
    if (!usePremium.getState().price) usePremium.setState({ price: await s.price().catch(() => null) });
  } catch {
    const ago = Date.now() - (await lastYes());
    // (a clock put back doesn't make it last longer)
    if (!usePremium.getState().owned && ago >= 0 && ago < GRACE_DAYS * DAY) usePremium.setState({ owned: true });
    return;
  }
  // the answer, for a day without the store
  await (usePremium.getState().owned ? vault?.setItemAsync(KEY, String(Date.now())) : vault?.deleteItemAsync(KEY))?.catch(() => {});
}

/** When the game opens; it returns how to stop */
export function watchPremium(): () => void {
  void checkPremium();
  // (not while its window is open: that also comes back to the front)
  const sub = AppState.addEventListener('change', (to) => to === 'active' && usePremium.getState().at !== 'busy' && void checkPremium());
  return () => sub.remove();
}
/** For tests: as if the game had just opened */
export const forgetStore = () => {
  store = null;
  connected = false;
};
