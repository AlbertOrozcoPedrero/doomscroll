/**
 * Monetization ads, behind one small interface so the provider can be swapped.
 *
 * Today: a MOCK provider that shows a placeholder ad screen (works in Expo Go and on web).
 * Later: AdMob (react-native-google-mobile-ads) or AppLovin. See docs/ADS.md.
 *
 * Placements used by the game (all opt-in rewarded ads):
 *  - 'stay_awake'   −sleepiness / +battery (balance monetization.reviveSleep / reviveBatteryPct) when you'd fail the night's target
 *  - 'install_app'  installing a promoted app from the feed puts it in your dock
 */

export type Placement = 'stay_awake' | 'install_app';

export interface AdProvider {
  /** Resolves true if the user earned the reward. */
  showRewarded(placement: Placement): Promise<boolean>;
  /** Resolves when the ad is closed (true if it was actually shown). */
  showInterstitial(placement: Placement): Promise<boolean>;
  isReady(placement: Placement): boolean;
}

// ---------- Mock provider: drives <AdHost /> ----------
type MockRequest = { kind: 'rewarded' | 'interstitial'; placement: Placement; resolve: (ok: boolean) => void };
type Listener = (req: MockRequest | null) => void;

let listener: Listener | null = null;
let pending: MockRequest | null = null;

export const mockAdBus = {
  subscribe(l: Listener) {
    listener = l;
    l(pending);
    return () => {
      if (listener === l) listener = null;
    };
  },
  finish(ok: boolean) {
    const p = pending;
    pending = null;
    listener?.(null);
    p?.resolve(ok);
  },
};

const mockProvider: AdProvider = {
  isReady: () => true,
  showRewarded: (placement) =>
    new Promise((resolve) => {
      pending = { kind: 'rewarded', placement, resolve };
      listener ? listener(pending) : mockAdBus.finish(true);
    }),
  showInterstitial: (placement) =>
    new Promise((resolve) => {
      pending = { kind: 'interstitial', placement, resolve };
      listener ? listener(pending) : mockAdBus.finish(true);
    }),
};

// ---------- Active provider ----------
export const ADS_CONFIG = {
  /** Turn every monetization ad off (e.g. for a paid "No Ads" purchase later). */
  enabled: true,
};

let provider: AdProvider = mockProvider;
export const setAdProvider = (p: AdProvider) => {
  provider = p;
};

export const ads = {
  isReady: (p: Placement) => ADS_CONFIG.enabled && provider.isReady(p),
  showRewarded: (p: Placement) => (ADS_CONFIG.enabled ? provider.showRewarded(p) : Promise.resolve(false)),
  showInterstitial: (p: Placement) => (ADS_CONFIG.enabled ? provider.showInterstitial(p) : Promise.resolve(false)),
};
