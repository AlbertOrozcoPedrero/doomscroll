/**
 * Which of the game's mechanics each friend plays with. Only for us, to see which ones have few friends: the player never
 * sees it. `npx tsx scripts/friend-mechanics.ts` prints the table.
 *
 * It's worked out from what the friend works on (its target). Every kind of target is listed here, so a new one doesn't
 * compile until it's filed. A friend can be in several.
 */
import { Favour, FriendDef, FriendRule, FriendTarget, HandHas, NightCount } from './friends';

export const MECHANICS = {
  category: 'Categories',
  filter: 'Filters',
  rarity: 'Hyped, Trending, Viral',
  hashtag: 'Hashtags',
  layers: 'Any rarity, filter or hashtag',
  hits: 'Kinds of hit',
  levels: 'Hit levels',
  everyHit: 'Every hit, with a catch',
  order: 'Order: first or last hit, last post',
  likes: 'Likes: more of them, or how often a post was liked',
  skips: 'Skips',
  saves: 'Saves',
  foresee: 'Foresee',
  bad: 'Bad posts',
  character: "Who's in the post",
  favours: 'Favours: you ask them',
  feed: 'Size of your feed',
  objects: 'Objects',
  friends: 'Other friends',
  clout: 'Clout',
  bosses: 'Bosses',
} as const;
export type Mechanic = keyof typeof MECHANICS;

const POST: Record<Extract<FriendTarget, { kind: 'post' }>['id'], Mechanic[]> = {
  saved: ['saves'], any: ['rarity'], fifth: ['order'],
  likes: ['likes'], firstlike: ['likes'], liked5: ['likes'], skipped3: ['skips'],
};
const HIT: Record<HandHas, Mechanic[]> = {
  any: ['everyHit'], first: ['order'], last: ['order'], repeat: ['hits'],
  twoPair: ['hits'], triple: ['hits'], full: ['hits'], four: ['hits'], five: ['hits'], rainbow: ['hits', 'category'],
  noskips: ['skips'], layered: ['layers'], back3: ['saves'],
};
const COUNT: Record<NightCount, Mechanic[]> = {
  friends: ['friends'], uncommon: ['friends'], used: ['objects'], joined: ['feed'], thin: ['feed'], levels: ['levels'], level: ['levels'],
  made: ['hits'], grown: ['hits'], skips: ['skips'], bad: ['bad'], clout: ['clout'], clout5: ['clout'], layered: ['layers'], insaves: ['saves'], savesleft: ['saves'],
};
const RULE: Record<FriendRule, Mechanic[]> = {
  egg: ['clout'], pay: ['clout'], growpay: ['clout', 'bosses'], fullpay: ['hits', 'clout'], badpay: ['bad', 'clout'], thirdlike: ['likes', 'clout'],
  object: ['objects'], encore: ['objects'], levelup: ['levels'], noboss: ['bosses'], copy: ['friends'],
  // (hands takes your saves away: it doesn't play with them)
  saves: ['saves'], hands: ['likes'], skips: ['skips'], skipup: ['skips'], makeover: ['skips', 'layers'], clean: ['skips', 'feed'],
  again: ['order'], clone: ['order', 'feed'],
  savedup: ['saves', 'skips'], backobject: ['saves', 'objects'], backagain: ['saves'], backpay: ['saves', 'clout'], savedpay: ['saves', 'clout'], keepsaves: ['saves'], savelayer: ['saves', 'layers'],
};

const FAVOUR: Record<Favour, Mechanic[]> = {
  swap: ['favours', 'order'], remove: ['favours', 'bad'], unlike: ['favours', 'likes'], rush: ['favours', 'everyHit'], anycat: ['favours', 'category'],
  back: ['favours', 'skips'], snooze: ['favours', 'order'], drive: ['favours', 'skips'], copy: ['favours', 'feed'], layer: ['favours', 'layers'],
  score: ['favours', 'hits'], better: ['favours', 'hits'], coin: ['favours', 'everyHit'], martyr: ['favours', 'everyHit'], stash: ['favours', 'saves'],
  likes: ['favours', 'likes', 'skips'], trade: ['favours', 'objects'], calm: ['favours', 'bosses'], echo: ['favours', 'friends'],
};

export function mechanicsOf({ target: t }: Pick<FriendDef, 'target'>): Mechanic[] {
  switch (t.kind) {
    case 'type': return ['category'];
    case 'filter': return ['filter'];
    case 'rarity': return ['rarity'];
    case 'seal': return ['hashtag'];
    case 'post': return POST[t.id];
    case 'hand': return HIT[t.id];
    case 'night': return COUNT[t.id];
    case 'rule': return RULE[t.id];
    case 'favour': return FAVOUR[t.id];
  }
}
