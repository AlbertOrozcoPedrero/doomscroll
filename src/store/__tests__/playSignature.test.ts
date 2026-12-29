/** Google's signature on a purchase, checked against the real thing (Node's own RSA). */
import { createSign, generateKeyPairSync } from 'crypto';
import { isSignedByPlay } from '../playSignature';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA1: 'SHA-1' },
  digestStringAsync: async (_: string, s: string) => require('crypto').createHash('sha1').update(s).digest('hex'),
}));
const pair = () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return { key: publicKey.export({ type: 'spki', format: 'der' }).toString('base64'), sign: (s: string) => createSign('RSA-SHA1').update(s).sign(privateKey).toString('base64') };
};
const google = pair();
const bought = '{"productId":"premium","packageName":"com.sillytoast.doomscroll","note":"ñ 🧠"}';

it('takes what Google signed, and nothing else', async () => {
  const signature = google.sign(bought);
  expect(await isSignedByPlay(bought, signature, google.key)).toBe(true);
  expect(await isSignedByPlay(bought.replace('premium', 'other'), signature, google.key)).toBe(false);
  expect(await isSignedByPlay(bought, pair().sign(bought), google.key)).toBe(false);
  for (const bad of ['', 'AAAA', '!!', signature.slice(4)]) expect(await isSignedByPlay(bought, bad, google.key)).toBe(false);
  expect(await isSignedByPlay(bought, signature, 'not a key')).toBe(false);
});
