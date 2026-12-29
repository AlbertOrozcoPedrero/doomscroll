/** The real store: only a paid, verified Premium of this game counts, and Google is told it arrived. */
import { Platform } from 'react-native';
import { openStore, PREMIUM, PRETEND } from '../store';

let mockOwned: object[] = [];
let mockVerified = true;
const mockHeard: { bought?: (p: object) => Promise<void>; error?: (e: object) => Promise<void> } = {};
const mockFinish = jest.fn(async (_: object) => {});
jest.mock('expo', () => ({ ...jest.requireActual('expo'), requireOptionalNativeModule: () => ({}) }));
jest.mock('expo-iap', () => ({
  ErrorCode: { DeferredPayment: 'deferred-payment', Pending: 'pending', AlreadyOwned: 'already-owned', UserCancelled: 'user-cancelled' },
  initConnection: async () => true,
  getAvailablePurchases: async () => mockOwned,
  isTransactionVerifiedIOS: async () => mockVerified,
  finishTransaction: (x: object) => mockFinish(x),
  purchaseUpdatedListener: (f: never) => void (mockHeard.bought = f),
  purchaseErrorListener: (f: never) => void (mockHeard.error = f),
}), { virtual: true });
jest.mock('../playSignature', () => ({ PLAY_KEY: 'a key', isSignedByPlay: async (_: string, s: string) => s === 'good' }));

const on = (os: typeof Platform.OS) => jest.replaceProperty(Platform, 'OS', os);
const data = (x: object = {}) => JSON.stringify({ packageName: 'com.sillytoast.doomscroll', productId: PREMIUM, ...x });
const android = (x: object = {}) => ({ productId: PREMIUM, purchaseState: 'purchased', dataAndroid: data(), signatureAndroid: 'good', isAcknowledgedAndroid: true, ...x });
beforeEach(() => {
  mockOwned = [];
  mockVerified = true;
  mockFinish.mockClear();
});
afterEach(() => jest.restoreAllMocks());

it('a build with a store never has the pretend one', () => expect(PRETEND).toBe(false));

it.each([
  ['paid', android(), true],
  ['nothing', null, false],
  ['waiting for a parent', android({ purchaseState: 'pending' }), false],
  ['a fake store: no signature', android({ signatureAndroid: null }), false],
  ['a fake store: a made-up signature', android({ signatureAndroid: 'bad' }), false],
  ["another game's purchase, really signed", android({ dataAndroid: data({ packageName: 'com.other' }) }), false],
  ['another product, really signed', android({ dataAndroid: data({ productId: 'cheap' }) }), false],
])('Android, %s: %#', async (_, p, owned) => {
  on('android');
  mockOwned = p ? [p] : [];
  expect(await openStore()!.owns()).toBe(owned);
});

it("iPhone: only what the iPhone itself verified", async () => {
  on('ios');
  mockOwned = [{ productId: PREMIUM, purchaseState: 'purchased' }];
  expect(await openStore()!.owns()).toBe(true);
  mockVerified = false;
  expect(await openStore()!.owns()).toBe(false);
});

it('tells Google it arrived, or it gives the money back; once', async () => {
  on('android');
  mockOwned = [android({ isAcknowledgedAndroid: false })];
  await openStore()!.owns();
  expect(mockFinish).toHaveBeenCalledTimes(1);
  mockOwned = [android()];
  await openStore()!.owns();
  expect(mockFinish).toHaveBeenCalledTimes(1);
});

it('says how buying went', async () => {
  on('android');
  const said: string[] = [];
  await openStore()!.connect({ bought: () => said.push('bought'), waiting: () => said.push('waiting'), failed: (c) => said.push(c ? 'closed' : 'failed') });
  await mockHeard.bought!(android());
  await mockHeard.bought!(android({ purchaseState: 'pending' }));
  await mockHeard.bought!(android({ signatureAndroid: 'bad' }));
  await mockHeard.error!({ code: 'user-cancelled' });
  await mockHeard.error!({ code: 'network-error' });
  mockOwned = [android()];
  await mockHeard.error!({ code: 'already-owned' });
  expect(said).toEqual(['bought', 'waiting', 'failed', 'closed', 'failed', 'bought']);
});
