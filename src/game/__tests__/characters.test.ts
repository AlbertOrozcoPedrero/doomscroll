/** Characters: 16 pairs to play as, and whose posts the feed shows (girls, boys, both). */
import { existsSync } from 'fs';
import path from 'path';
import { makeSave } from '../../../test/fixtures';
import { ART_IDS, BAD_PIC_IDS, BOY_PIC_IDS } from '../artIds.generated';
import { BOY_CAPTIONS } from '../boyCaptions';
import { picPost, shownPic } from '../postArt';
import { BAD_CHARACTERS, CHARACTER_MAP, CHARACTERS, characterOf, feedPic, girlPic, PLAYABLE } from '../characters';
import { newRun } from '../economy';
import { startNight } from '../engine';
import { migrateSave } from '../storage';

const deckPics = [...Object.values(ART_IDS), ...Object.values(BAD_PIC_IDS)].flat() as string[];
const whoOf = (pic: string) => CHARACTER_MAP[pic.split('-')[0]].who;

describe('characters', () => {
  it('16 pairs to play as, 4 per category, and the 4 bad posts\'', () => {
    expect(PLAYABLE).toHaveLength(32);
    expect(BAD_CHARACTERS).toHaveLength(8);
    for (const c of CHARACTERS) {
      expect(CHARACTER_MAP[c.pair].pair).toBe(c.id);
      expect(CHARACTER_MAP[c.pair].who).not.toBe(c.who);
      expect(CHARACTER_MAP[c.pair].category).toBe(c.category);
    }
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(40);
  });

  it('every boy to play as has an account and a face', () => {
    for (const c of PLAYABLE.filter((x) => x.who === 'boy')) {
      expect(c.handle).toBeTruthy();
      expect(existsSync(path.join(__dirname, `../../../assets/characters/face/${c.id}.webp`))).toBe(true);
    }
  });

  it('a new run keeps who you play as and who you see; an unknown character is Freya', () => {
    const s = newRun(makeSave({ character: 'ming', feed: 'both' }));
    expect([s.character, s.feed]).toEqual(['ming', 'both']);
    expect(characterOf(migrateSave({ ...s, character: 'nobody', feed: 'cats' } as never)).id).toBe('freya');
    expect(migrateSave({ ...s, feed: 'cats' } as never).feed).toBeUndefined();
  });
});

describe('who is in your feed', () => {
  it('girls: the deck\'s own pictures; boys: the same picture of her pair; both: about half', () => {
    for (const p of deckPics) {
      expect(feedPic(p, undefined)).toBe(p);
      expect(whoOf(feedPic(p, 'boys'))).toBe('boy');
      expect(girlPic(feedPic(p, 'boys'))).toBe(p);
      expect(feedPic(feedPic(p, 'both'), 'both')).toBe(feedPic(p, 'both')); // shown again: the same
    }
    const boys = deckPics.filter((p) => whoOf(feedPic(p, 'both')) === 'boy').length;
    expect(boys / deckPics.length).toBeGreaterThan(0.4);
    expect(boys / deckPics.length).toBeLessThan(0.6);
  });

  it('tonight\'s posts are theirs, and worth the same', () => {
    const save = makeSave();
    const girls = startNight(save, 42).posts[0];
    const boys = startNight({ ...save, feed: 'boys' }, 42).posts[0];
    expect(CHARACTER_MAP[boys.girl!].pair).toBe(girls.girl);
    expect(boys.user).toBe(`@${CHARACTER_MAP[boys.girl!].handle}`);
    expect([boys.type, boys.viewReward, boys.likeReward]).toEqual([girls.type, girls.viewReward, girls.likeReward]);
  });
});

test("the boys' pictures: each is a boy's, with the caption he wrote for it; one not drawn yet shows one he has", () => {
  expect(BOY_PIC_IDS.length).toBeGreaterThan(0);
  for (const p of BOY_PIC_IDS) {
    const [who, n] = p.split('-');
    expect(CHARACTER_MAP[who].who).toBe('boy');
    expect(BOY_CAPTIONS[who][Number(n) - 1]).toBeTruthy();
    if (CHARACTER_MAP[who].handle) expect(picPost(p)!.caption).toBe(BOY_CAPTIONS[who][Number(n) - 1]);
  }
  for (const p of deckPics) {
    const his = feedPic(p, 'boys');
    const shown = shownPic(his);
    expect(BOY_PIC_IDS).toContain(shown);
    expect(shown.split('-')[0]).toBe(his.split('-')[0]);
    if (BOY_PIC_IDS.includes(his)) expect(shown).toBe(his);
    if (CHARACTER_MAP[his.split('-')[0]].handle) expect(picPost(his)!.caption).toBe(picPost(shown)!.caption);
  }
  expect(shownPic('freya-3')).toBe('freya-3');
});

test('a boy with as many pictures as his girl shows all of his, each once, also when their numbers are different', () => {
  const of = (ids: string[], who: string) => ids.filter((p) => p.split('-')[0] === who);
  const full = CHARACTERS.filter((c) => c.who === 'boy' && of(BOY_PIC_IDS, c.id).length >= of(deckPics, c.pair).length);
  expect(full.map((c) => c.id)).toEqual(expect.arrayContaining(['finn', 'ren']));
  for (const c of full) {
    const shown = of(deckPics, c.pair).map((p) => shownPic(feedPic(p, 'boys')));
    expect(new Set(shown).size).toBe(shown.length);
  }
});
