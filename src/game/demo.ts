/**
 * The guided demo: a mid-run save on a Saturday boss night with a scripted feed, so every system
 * can be tried in a few posts. Kept in memory only (never written over the real save).
 * The tour that walks through it lives in src/tour/.
 */
import { channelsOfType } from './content';
import { defaultTypeRecord, newSave } from './economy';
import { ctxFromSave, generatePost } from './engine';
import { DemoConfig, FollowedAccount, Post, PostSpec, SaveData, ShopState } from './types';

export const DEMO_DAY = 6; // Saturday of week 1

/**
 * Feed slots of the demo night. Slot 12 is never shown: showing the saved post on slot 10 pushes
 * the feed down by one, so the already generated slot 11 (the viral one) comes next and the feed
 * then continues at slot 13.
 */
export const DEMO_SCRIPT: PostSpec[] = [
  /* 0 */ { type: 'pets', rarity: 'common', combo: null, share: null, view: 3, like: 8 },
  /* 1 */ { type: 'memes', rarity: 'common', combo: { match: { kind: 'type', id: 'memes' }, mult: 2, window: 1 }, share: null, view: 4, like: 6 },
  /* 2 */ { type: 'memes', rarity: 'common', combo: null, share: null, view: 5, like: 6 },
  /* 3 */ { type: 'food', rarity: 'common', combo: null, share: 'dopamine', view: 2, like: 7 },
  /* 4 */ { type: 'news', combo: null, share: null, view: -4, like: 1 },
  /* 5 */ { type: 'travel', rarity: 'rare', combo: null, share: null, view: 2, like: 11 },
  /* 6 */ { type: 'ads', combo: null, share: null, view: -3, like: 0 },
  /* 7 */ { type: 'pets', rarity: 'common', followed: true, combo: null, share: null, view: 3, like: 8 },
  /* 8 */ { type: 'friends', rarity: 'common', combo: null, share: 'next', view: 3, like: 12 },
  /* 9 */ { appAd: 'raredar' },
  /* 10 */ { type: 'asmr', rarity: 'common', combo: null, share: null, view: 2, like: 4 },
  /* 11 */ { type: 'travel', rarity: 'viral', combo: null, share: null, view: 3, like: 12 },
  /* 12 */ { type: 'memes', combo: null, share: null },
  /* 13 */ { type: 'crypto', rarity: 'common', combo: null, share: null, view: 2, like: 12 },
];

/** The morning after the demo night: one of each kind worth showing. */
const demoShop = (day: number): ShopState => ({
  day,
  rerolls: 0,
  offers: [
    { id: 'demo-of-0', kind: 'phone', key: 'likes', sold: false },
    { id: 'demo-of-1', kind: 'category', key: 'food:like', sold: false },
    { id: 'demo-of-2', kind: 'items', key: 'charger', sold: false },
  ],
  packs: [
    { id: 'demo-pack-0', packId: 'friends', sold: false },
    { id: 'demo-pack-1', packId: 'items-trending', sold: false },
    { id: 'demo-pack-2', packId: 'feed-viral', sold: false },
  ],
});

/** The saved post you start with: a Memes post whose like starts a Mult ×2 combo. */
function demoSavedPost(base: SaveData): Post {
  const spec: PostSpec = { type: 'memes', rarity: 'common', combo: { match: { kind: 'type', id: 'memes' }, mult: 2, window: 2 }, share: null, view: 4, like: 7 };
  const ctx = { ...ctxFromSave(base), script: [spec] };
  const p = generatePost(ctx, { seed: 4242, reportWeights: defaultTypeRecord(1), followed: [], appAdSlots: [] }, 0);
  return { ...p, id: 'demo-saved-memes', saved: true, seen: true };
}

export function makeDemoSave(): SaveData {
  const s = newSave(777);
  const ch = channelsOfType('pets')[0];
  const followed: FollowedAccount = { id: 'demo-follow-pets', channelId: ch.id, user: ch.handle, avatar: ch.avatar, type: 'pets', tags: ch.signatureTags.slice(0, 1) };
  const demo: DemoConfig = {
    bosses: { [DEMO_DAY]: 'slump', [DEMO_DAY + 1]: 'fatigue' },
    targets: { [DEMO_DAY]: 60, [DEMO_DAY + 1]: 120 },
    extraShares: 2,
    scriptDay: DEMO_DAY,
    script: DEMO_SCRIPT,
    shop: demoShop(DEMO_DAY + 1),
  };
  const base: SaveData = {
    ...s,
    demo,
    day: DEMO_DAY,
    firstNightDone: true,
    history: ['played', 'played', 'played', 'played', 'played'],
    dopamine: 300,
    upgrades: { ...s.upgrades, likes: 3, reports: 1, saves: 2, follows: 2, battery: 1 },
    friends: ['mum', 'friends-like', 'food-like', 'outdoorsy-likex', 'wholesome-see'],
    friendLevels: { 'friends-like': 2 },
    apps: ['snappy', 'memedex', 'combocoach', 'doubletap'],
    followed: [followed],
    items: ['powerbank', 'spotlight:travel', 'hype:pets'],
    catSeen: { ...s.catSeen, pets: 1 },
    catLike: { ...s.catLike, travel: 1 },
    typeBias: { ...s.typeBias, food: 2 },
    sleepPct: 20,
    batteryPct: 100,
    weekSeen: { memes: 14, pets: 9, food: 6, travel: 4 },
    weekLiked: { memes: 4, pets: 3 },
    shop: null,
  };
  return { ...base, saved: [demoSavedPost(base)] };
}
