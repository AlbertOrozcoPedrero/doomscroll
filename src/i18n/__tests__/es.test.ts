import path from 'path';
import { trKeys } from '../../../scripts/lib/tr-keys';
import { ES } from '../es';
import { BOY_CAPTIONS_ES } from '../es/boyCaptions';
import { TYPES_ES } from '../es/content';
import { GIRL_CAPTIONS_ES } from '../es/girlCaptions';
import { BOY_CAPTIONS } from '../../game/boyCaptions';
import { TYPES } from '../../game/content';
import { GIRL_CAPTIONS } from '../../game/girlCaptions';

const keys = trKeys(path.join(__dirname, '../../..'));
const values = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
const sizes = (r: Record<string, string[]>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.length]));

it('every text has its Spanish (if not: add it to src/i18n/es/index.ts)', () => {
  expect([...keys].filter(([k]) => ES[k] === undefined)).toEqual([]);
});

it('no Spanish is left over from a text that changed', () => {
  const byId = ['common', 'rare', 'trending', 'viral'];
  expect(Object.keys(ES).filter((k) => !keys.has(k) && !byId.includes(k))).toEqual([]);
});

it('a translation has the same values and chips as its text', () => {
  // (a post's button carries its word, translated: [like:Likes])
  const marks = (s: string) => [...values(s), ...(s.replace(/\[(like|skip|save|foresee):[^\]]*\]/g, '[$1:]').match(/\[[^\]]*\]|🧠|👑/g) ?? [])].sort();
  expect(Object.entries(ES).filter(([en, es]) => marks(en).join() !== marks(es).join())).toEqual([]);
});

it('every picture has its Spanish caption', () => {
  expect(sizes(GIRL_CAPTIONS_ES)).toEqual(sizes(GIRL_CAPTIONS));
  expect(sizes(BOY_CAPTIONS_ES)).toEqual(sizes(BOY_CAPTIONS));
});

it('the posts without a picture have the same lists in Spanish', () => {
  for (const t of TYPES) {
    const es = TYPES_ES[t.id];
    expect(es.captions.length).toBe(t.captions.length);
    expect(es.templates.map(values)).toEqual(t.templates.map(values));
    expect(sizes(es.words)).toEqual(sizes(t.words));
  }
});
