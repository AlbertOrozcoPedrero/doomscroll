/**
 * Google signs every purchase with a key of our app's that only it has. Checking it here means a fake store on the
 * phone (there are apps that answer "bought" to everything) can't unlock anything. Apple's are checked by the iPhone.
 */
import * as Crypto from 'expo-crypto';

/** CHANGEME: Play Console → Monetise → Monetisation setup → Licensing: the app's public key. Without it nothing is checked */
export const PLAY_KEY = '';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function bytesOf(base64: string): number[] {
  const out: number[] = [];
  let bits = 0;
  let n = 0;
  for (const c of base64.replace(/[=\s]/g, '')) {
    const v = B64.indexOf(c);
    if (v < 0) throw new Error('not base64');
    bits = ((bits << 6) | v) & 0xffffff;
    n += 6;
    if (n >= 8) {
      n -= 8;
      out.push((bits >> n) & 255);
    }
  }
  return out;
}
const hexOf = (b: number[]) => b.map((x) => x.toString(16).padStart(2, '0')).join('');

/** The two numbers of an RSA public key (X.509 DER: the last two INTEGERs in it) */
function readKey(base64: string): { n: bigint; e: bigint; size: number } {
  const der = bytesOf(base64);
  const ints: number[][] = [];
  const walk = (from: number, to: number) => {
    for (let i = from; i < to; ) {
      const tag = der[i++];
      let len = der[i++];
      if (len & 0x80) {
        let k = len & 0x7f;
        for (len = 0; k > 0; k--) len = len * 256 + der[i++];
      }
      if (tag === 0x30) walk(i, i + len);
      // (a BIT STRING: a 0 first, then the key's own sequence)
      else if (tag === 0x03) walk(i + 1, i + len);
      else if (tag === 0x02) ints.push(der.slice(i, i + len));
      i += len;
    }
  };
  walk(0, der.length);
  const [n, e] = ints.map((b) => BigInt(`0x${hexOf(b)}`));
  return { n, e, size: n.toString(16).length };
}

/** SHA1withRSA (PKCS#1 v1.5), what Google Play signs with */
export async function isSignedByPlay(data: string, signature: string, key = PLAY_KEY): Promise<boolean> {
  try {
    const { n, e, size } = readKey(key);
    let base = BigInt(`0x${hexOf(bytesOf(signature))}`) % n;
    let out = 1n;
    for (let x = e; x > 0n; x >>= 1n) {
      if (x & 1n) out = (out * base) % n;
      base = (base * base) % n;
    }
    const hash = (await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA1, data)).toLowerCase();
    const tail = `003021300906052b0e03021a05000414${hash}`;
    return out.toString(16).padStart(size, '0') === `0001${'f'.repeat(size - 4 - tail.length)}${tail}`;
  } catch {
    return false;
  }
}
