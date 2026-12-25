/**
 * The characters, in pairs: a girl and a boy (scripts/boys-prompt.md). Two things use them:
 *
 *   who you play   (`save.character`) picked on New run: 16 pairs, the girl or the boy of each: only a look, both play
 *                  the same. (An advantage and a handicap per pair: not decided yet.)
 *   who you see    (`save.feed`, in Settings) whose posts your feed shows: the girls', the boys' or both. Your deck always
 *                  keeps the girls' picture ids (postArt.ts); `feedPic` swaps one for the same picture number of her pair's
 *                  boy when it's shown, so changing the setting works at once and never changes a run. The boys have no
 *                  feed pictures yet: a picture that isn't in the game shows as its category's colours and icon.
 */
import { BAD_KINDS, BAD_POSTS } from './deck';
import { GIFT_GIRLS } from './giftShop';
import { hash } from './rng';
import type { SaveData, TypeId } from './types';

export type Feed = 'girls' | 'boys' | 'both';
export const FEEDS: Feed[] = ['girls', 'boys', 'both'];
export const isFeed = (x: unknown): x is Feed => FEEDS.includes(x as Feed);

export interface Character {
  id: string;
  name: string;
  /** their account (a bad post's: none) */
  handle?: string;
  category: TypeId;
  who: 'girl' | 'boy';
  /** the other one of the pair */
  pair: string;
  /** what they are instead of an account (a bad post's: "Your ex") */
  role?: string;
}

/** Each girl's boy: his id, name and account */
const BOYS: Record<string, [id: string, name: string, handle?: string]> = {
  freya: ['finn', 'Finn', 'finn.reps'],
  rin: ['ren', 'Ren', 'ren.dojo'],
  kaede: ['kenji', 'Kenji', 'kenji.scrum'],
  nia: ['niko', 'Niko', 'niko.itsfine'],
  hana: ['haru', 'Haru', 'haru.nightshift'],
  sol: ['silas', 'Silas', 'silas.and.tyson'],
  yara: ['yusuf', 'Yusuf', 'yusuf.tinkers'],
  pip: ['percy', 'Percy', 'percy.birding'],
  mei: ['ming', 'Ming', 'ming.grills'],
  bianca: ['bruno', 'Bruno', 'bruno.dough'],
  lulu: ['louis', 'Louis', 'louis.reviews'],
  ama: ['ato', 'Ato', 'ato.shakes'],
  lena: ['lars', 'Lars', 'lars.hut'],
  marisol: ['mateo', 'Mateo', 'mateo.waves'],
  juno: ['jude', 'Jude', 'jude.rooftops'],
  priya: ['pranav', 'Pranav', 'pranav.digs'],
  elle: ['eliot', 'Eliot'],
  tiffani: ['trent', 'Trent'],
  mimi: ['milo', 'Milo'],
  roxy: ['rex', 'Rex'],
};

const pairOf = (g: Omit<Character, 'who' | 'pair'>): Character[] => {
  const [id, name, handle] = BOYS[g.id];
  return [
    { ...g, who: 'girl', pair: id },
    { id, name, ...(handle ? { handle } : {}), category: g.category, ...(g.role ? { role: g.role } : {}), who: 'boy', pair: g.id },
  ];
};

/** The categories' order on New run */
const ORDER: TypeId[] = ['fitness', 'pets', 'food', 'travel'];
/** The 16 pairs you can play as, by category: girl, boy, girl, boy… */
export const PLAYABLE: Character[] = ORDER.flatMap((t) => GIFT_GIRLS.filter((g) => g.category === t).flatMap((g) => pairOf(g)));
/** …and the bad posts' */
export const BAD_CHARACTERS: Character[] = BAD_KINDS.flatMap((k) => {
  const id = BAD_POSTS[k].who;
  return pairOf({ id, name: id[0].toUpperCase() + id.slice(1), role: BAD_POSTS[k].name, category: 'ads' });
});
export const CHARACTERS: Character[] = [...PLAYABLE, ...BAD_CHARACTERS];
export const CHARACTER_MAP: Record<string, Character> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

export const DEFAULT_CHARACTER = 'freya';
export const isPlayable = (id: unknown): id is string => typeof id === 'string' && PLAYABLE.some((c) => c.id === id);
/** Who you play as (old saves: Freya) */
export const characterOf = (save: Pick<SaveData, 'character'>): Character => CHARACTER_MAP[isPlayable(save.character) ? save.character : DEFAULT_CHARACTER];

const PIC = /^([a-z]+)-(\d+)$/;
/** A picture's id in the deck: the girl's one of its pair */
export function girlPic(pic: string): string {
  const m = PIC.exec(pic);
  const c = m && CHARACTER_MAP[m[1]];
  return c && c.who === 'boy' ? `${c.pair}-${m[2]}` : pic;
}
/** The picture shown for a deck's picture with this setting. Both: half of them, always the same ones. */
export function feedPic(pic: string, feed: Feed | undefined): string {
  const g = girlPic(pic);
  if (!feed || feed === 'girls') return g;
  const m = PIC.exec(g);
  const c = m && CHARACTER_MAP[m[1]];
  if (!c) return g;
  return feed === 'boys' || hash('feed', g) % 2 ? `${c.pair}-${m[2]}` : g;
}

/** What a boy says when a hand of his posts scores (the girls': girlVoices.ts) */
export const BOY_LINES: Record<string, { win: string; jackpot: string }> = {
  finn: { win: 'new record! film that', jackpot: 'JACKPOT! did everyone see that?' },
  ren: { win: 'clean cut', jackpot: 'jackpot. as expected' },
  kenji: { win: 'THAT\'S MY TEAM!', jackpot: 'JACKPOT! i\'m not crying, you\'re crying!' },
  niko: { win: 'told you it was fine', jackpot: 'jackpot! ok, that one surprised me too' },
  haru: { win: 'it compiled…', jackpot: 'jackpot?! sorry, cats, i yelled' },
  silas: { win: 'good boy! …you, i mean', jackpot: 'jackpot! even Tyson looks impressed' },
  yusuf: { win: 'exactly as designed', jackpot: 'jackpot! write that down, Professor' },
  percy: { win: 'a rare sighting!', jackpot: 'JACKPOT! *perfect eagle screech*' },
  ming: { win: '7 out of 10', jackpot: 'jackpot. fine. 10 out of 10' },
  bruno: { win: 'bellissimo! a hug!', jackpot: 'JACKPOT! dough to the ceiling!' },
  louis: { win: 'acceptable. crisp, even', jackpot: 'jackpot… no, there\'s something in my eye' },
  ato: { win: 'and that\'s how it\'s poured', jackpot: 'jackpot! this round is on fire' },
  lars: { win: 'hm. good', jackpot: 'jackpot. i\'ll tell the goats' },
  mateo: { win: 'high five!', jackpot: 'jackpot! biggest wave of the year!' },
  jude: { win: 'nice view from up here', jackpot: 'jackpot. don\'t ask how i got in' },
  pranav: { win: 'a remarkable find!', jackpot: 'jackpot! this belongs in a museum!' },
};
