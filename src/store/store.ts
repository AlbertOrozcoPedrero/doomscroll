/**
 * The phone's store (App Store, Google Play), for the one thing the game sells: Premium, bought once and for good.
 * The store keeps who paid, for the player's own account: there's nothing of it on our server.
 *
 * Expo Go and the web have no store, so there it's a pretend one (`PRETEND`), to try the game with: buying is free. A
 * real build never has it: without its store nothing can be bought.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import type { Purchase } from 'expo-iap';
import { Platform } from 'react-native';
import app from '../../app.json';
import { TRYING } from '../trying';
import { isSignedByPlay, PLAY_KEY } from './playSignature';

/** The product's id, the same in both stores (non-consumable). It can't be changed or used again once created */
export const PREMIUM = 'premium';

export interface StoreEvents {
  /** paid (also one that was waiting for a parent's OK, or bought in another session) */
  bought(): void;
  /** it's waiting: a parent's OK, a payment in cash */
  waiting(): void;
  /** `cancelled`: the player closed it */
  failed(cancelled: boolean): void;
}
export interface Store {
  /** once; before anything else. It throws if the store doesn't answer, as the others do */
  connect(on: StoreEvents): Promise<void>;
  owns(): Promise<boolean>;
  /** in the player's currency */
  price(): Promise<string | null>;
  /** opens the store's own window: how it went comes in the events */
  buy(): Promise<void>;
  /** asks the player's account again (it may ask for their password) */
  restore(): Promise<void>;
}

const native = Platform.OS !== 'web' && !!requireOptionalNativeModule('ExpoIap');
export const PRETEND = !native && TRYING;

/** Is it Premium, paid, for this game, and really from the store? */
async function isReal(p: Purchase, iap: typeof import('expo-iap')): Promise<boolean> {
  if (p.productId !== PREMIUM || p.purchaseState !== 'purchased') return false;
  if (Platform.OS === 'ios') return iap.isTransactionVerifiedIOS(PREMIUM);
  const { dataAndroid: data, signatureAndroid: signature } = p as { dataAndroid?: string | null; signatureAndroid?: string | null };
  if (!PLAY_KEY) return true;
  if (!data || !signature || !(await isSignedByPlay(data, signature))) return false;
  // (signed, but for what: another purchase's signature doesn't do)
  const says = JSON.parse(data) as { packageName?: string; productId?: string; productIds?: string[] };
  return says.packageName === app.expo.android.package && (says.productId === PREMIUM || !!says.productIds?.includes(PREMIUM));
}

function realStore(): Store {
  // (only here: without the native part, loading it fails)
  const iap = require('expo-iap') as typeof import('expo-iap');
  // Told that it arrived: Google gives the money back after 3 days if not
  const accept = (purchase: Purchase) => iap.finishTransaction({ purchase, isConsumable: false }).catch(() => {});
  const owns = async () => {
    for (const p of await iap.getAvailablePurchases()) {
      if (!(await isReal(p, iap))) continue;
      if (!(p as { isAcknowledgedAndroid?: boolean | null }).isAcknowledgedAndroid) await accept(p);
      return true;
    }
    return false;
  };
  return {
    async connect(on) {
      iap.purchaseUpdatedListener(async (p) => {
        if (p.productId !== PREMIUM) return;
        if (p.purchaseState === 'pending') return on.waiting();
        if (!(await isReal(p, iap).catch(() => false))) return on.failed(false);
        await accept(p);
        on.bought();
      });
      iap.purchaseErrorListener(async (e) => {
        if (e.code === iap.ErrorCode.DeferredPayment || e.code === iap.ErrorCode.Pending) return on.waiting();
        if (e.code === iap.ErrorCode.AlreadyOwned && (await owns().catch(() => false))) return on.bought();
        on.failed(e.code === iap.ErrorCode.UserCancelled);
      });
      if (!(await iap.initConnection())) throw new Error('no store');
    },
    owns,
    async price() {
      const found = await iap.fetchProducts({ skus: [PREMIUM], type: 'in-app' });
      return found?.find((p) => p.id === PREMIUM)?.displayPrice ?? null;
    },
    async buy() {
      await iap.requestPurchase({ request: { apple: { sku: PREMIUM }, google: { skus: [PREMIUM] } }, type: 'in-app' });
    },
    restore: () => iap.restorePurchases(),
  };
}

const PRETEND_KEY = 'doomscroll.pretend-premium';
function pretendStore(): Store {
  let events: StoreEvents;
  return {
    async connect(on) {
      events = on;
    },
    owns: async () => !!(await AsyncStorage.getItem(PRETEND_KEY)),
    price: async () => '$4.99',
    async buy() {
      await AsyncStorage.setItem(PRETEND_KEY, 'yes');
      events.bought();
    },
    restore: async () => {},
  };
}
/** Back to not having paid, in the pretend store */
export const forgetPretend = () => AsyncStorage.removeItem(PRETEND_KEY);

export const openStore = (): Store | null => (native ? realStore() : PRETEND ? pretendStore() : null);
