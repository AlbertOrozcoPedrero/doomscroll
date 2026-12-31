import { FRIEND_MAP, ownIds, friendOf } from './friends';
import { OBJECT_MAP } from './objects';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { newRun, newSave } from './economy';
import { isFeed, isPlayable } from './characters';
import { SaveData } from './types';
import { picFromIndex, pinDeckArt } from './postArt';
import { gameVersion, Going } from './record';
import { nightSeed } from './rng';

const KEY = 'doomscroll/save/v3';

type Stored = Partial<SaveData> & Partial<Going>;
export const loadSave = async (): Promise<SaveData> => (await loadRun()).save;
/** Your save, with the target you're on and the run's record */
export async function loadRun(): Promise<Going & { save: SaveData }> {
  let raw: string | null = null;
  const none = { tonight: null, record: null };
  try {
    raw = await AsyncStorage.getItem(KEY);
    if (!raw) return { save: newSave(), ...none };
    const { tonight, record, ...kept } = JSON.parse(raw) as Stored;
    const save = migrateSave(kept);
    if (kept.version !== SAVE_VERSION) return { save, ...none };
    // (its posts and numbers are the ones of its version: after an update, that target starts again)
    const on = tonight?.v === gameVersion() && tonight.night.seed === nightSeed(save.seed, save.day);
    return { save, tonight: on ? tonight! : null, record: record?.seed === save.seed ? record : null };
  } catch {
    // never lose a save silently: keep the unreadable one aside before starting fresh
    if (raw) await AsyncStorage.setItem(`${KEY}/broken`, raw).catch(() => {});
    return { save: newSave(), ...none };
  }
}

/** The save format this version writes (types.ts SaveData.version) */
export const SAVE_VERSION = 8;

/**
 * Brings a stored save up to date. One from this version gets defaults for any field it lacks, and loses any pack
 * the game doesn't have. Anything older starts a new run, keeping the meta stats (like
 * after a game over): v7 is from before the old friends and items were removed (15 Dec 2026), v6 from before their
 * roster was emptied (30 Nov 2026), older ones from before the cleanup of apps, shares, saves, the battery and the
 * old categories.
 */
export function migrateSave(raw: Partial<SaveData>): SaveData {
  const base = newSave();
  if ((raw as { version?: number }).version === SAVE_VERSION) {
    // (the other places, their events and skipping a target are gone: an old save's are left out. So are the old difficulties, which were words; Test was one)
    const { location: _place, practiceEvent: _practice, history: _history, nextNightBuffs: _buffs, difficulty, ...kept } = raw as Partial<Omit<SaveData, 'difficulty'>> & { location?: unknown; practiceEvent?: unknown; history?: unknown; nextNightBuffs?: unknown; difficulty?: unknown };
    const s: SaveData = { ...base, ...kept, ...(difficulty === 'test' ? { test: true } : {}), ...(Number.isInteger(difficulty) && (difficulty as number) > 1 ? { difficulty: difficulty as number } : {}), character: isPlayable(raw.character) ? raw.character : undefined, feed: isFeed(raw.feed) ? raw.feed : undefined, upgrades: { ...base.upgrades, ...raw.upgrades }, stats: { ...base.stats, ...raw.stats }, meta: { ...base.meta, ...raw.meta }, version: SAVE_VERSION };
    return withoutUnknownCards(s);
  }
  return newRun({
    ...base,
    meta: { ...base.meta, ...raw.meta },
  });
}

/**
 * Friends and objects renamed: with their hashtag (19 Dec 2026: #relatable and #motivation, were onrepeat /
 * sponsored), the ×2 friends that became +2 Mult (19 Dec 2026: `bw.seen.x2` → `bw.like.2`), and the friends whose
 * number went up (25 Dec 2026: `viral.seen.10` → `viral.seen.40`)
 */
const RETUNED: Record<string, string> = {
  'bw.seen.10': 'bw.seen.20', 'bw.like.2': 'bw.like.6',
  'sparkle.seen.10': 'sparkle.seen.20', 'sparkle.like.2': 'sparkle.like.6',
  'motivation.seen.10': 'motivation.seen.20', 'motivation.like.2': 'motivation.like.6',
  'goldhour.seen.10': 'goldhour.seen.20', 'goldhour.like.2': 'goldhour.like.6',
  'hyped.seen.10': 'hyped.seen.20', 'hyped.seen.15': 'hyped.seen.20', 'hyped.like.2': 'hyped.like.6', 'hyped.like.3': 'hyped.like.6',
  'trending.seen.10': 'trending.seen.30', 'trending.seen.20': 'trending.seen.30', 'trending.like.2': 'trending.like.8', 'trending.like.4': 'trending.like.8',
  'viral.seen.10': 'viral.seen.40', 'viral.seen.30': 'viral.seen.40', 'viral.like.2': 'viral.like.12', 'viral.like.6': 'viral.like.12',
  'relatable.seen.10': 'relatable.seen.20', 'relatable.like.2': 'relatable.like.6',
  'duet.seen.10': 'duet.seen.20', 'duet.like.2': 'duet.like.6', 'duet.like.4': 'duet.like.6',
  // (later on 25 Dec 2026)
  'bw.like.3': 'bw.like.6', 'sparkle.like.3': 'sparkle.like.6', 'motivation.like.3': 'motivation.like.6',
  'goldhour.like.4': 'goldhour.like.6', 'hyped.like.4': 'hyped.like.6', 'relatable.like.5': 'relatable.like.6',
  'trending.like.6': 'trending.like.8', 'viral.like.8': 'viral.like.12',
  'twopair.like.2': 'doubledouble.like.3', 'full.like.3': 'tripledouble.like.4', 'rainbow.like.6': 'rainbow.like.5', 'rainbow.like.8': 'rainbow.like.5',
  'noskips.like.4': 'noskips.like.x2', 'triple.grow.1': 'triple.grow.2', 'twopair.grow.2': 'tripledouble.grow.like.1',
  'saved.seen.20': 'saved.seen.30', 'rule.saves.1': 'rule.saves.2', 'rarity.like.x2': 'rarity.like.x1.5',
  'clout.seen.2': 'clout.seen.3',
  // (26 Dec 2026)
  'five.like.x2': 'penta.like.x3', 'rule.skips.4': 'rule.skips.6', 'clout5.like.1': 'clout5.like.2', 'used.like.x0.1': 'used.like.x0.2',
  // (29 Dec 2026: hands are hits, and their kinds count posts; the friend that gives a hand more says its likes)
  'twopair.seen.15': 'doubledouble.seen.15', 'twopair.like.3': 'doubledouble.like.3', 'full.like.4': 'tripledouble.like.4',
  'four.like.x1.5': 'quad.like.x1.5', 'five.like.x3': 'penta.like.x3', 'full.grow.like.1': 'tripledouble.grow.like.1',
  'rule.fullpay.3': 'rule.tripledoublepay.3', 'rule.hands.1': 'rule.likes.5', 'level.none': 'level.plain',
  'level.twopair': 'level.doubledouble', 'level.full': 'level.tripledouble', 'level.four': 'level.quad',
  'level.five': 'level.penta',
  // (31 Dec 2026: every filter's and every hashtag's friends give the same)
  'bw.seen.15': 'bw.seen.20', 'bw.like.4': 'bw.like.6', 'sparkle.seen.15': 'sparkle.seen.20', 'sparkle.like.4': 'sparkle.like.6',
  'doodles.seen.15': 'doodles.seen.20', 'doodles.like.4': 'doodles.like.6', 'glitch.seen.15': 'glitch.seen.20', 'glitch.like.4': 'glitch.like.6',
  'instant.seen.15': 'instant.seen.20', 'instant.like.4': 'instant.like.6', 'relatable.seen.25': 'relatable.seen.20', 'motivation.seen.15': 'motivation.seen.20',
  'motivation.like.4': 'motivation.like.6', 'duet.seen.30': 'duet.seen.20', 'duet.like.9': 'duet.like.6',
};
const renamed = (old: string): string => {
  // (a second one of the same friend: its friend's name, and its number: friends.ts joinId)
  const [base, twin] = old.split('~');
  if (twin) return `${renamed(base)}~${twin}`;
  const id = old.replace(/^(make\.)?onrepeat\b/, '$1relatable').replace(/^(make\.)?sponsored\b/, '$1motivation').replace(/\.seen\.x2$/, '.like.2');
  return RETUNED[id] ?? id;
};

/** What growing friends grew, under their new names (the Full one started as a Two pair one that grew otherwise: from 0) */
const grownNow = (g: SaveData['grown']) => g && Object.fromEntries(Object.entries(g).filter(([id]) => id !== 'twopair.grow.2').map(([id, n]) => [renamed(id), n]));

/** The last payout's friends and objects, under their new names (it may still be on screen) */
const payoutNow = (p: NonNullable<SaveData['lastPayout']>): SaveData['lastPayout'] => ({
  ...p,
  ...(p.found ? { found: { ...p.found, friend: renamed(p.found.friend) } } : {}),
  ...(p.news ? { news: p.news.map((n) => ({ ...n, friend: renamed(n.friend), ...(n.object ? { object: renamed(n.object) } : {}) })) } : {}),
});

/** Drops packs, friends and objects the game doesn't have; a kept picture by its old index becomes its id */
function withoutUnknownCards(raw: SaveData): SaveData {
  // (a shop from when it had the gift chat: its boxes go)
  const { gift: _gift, ...rawShop } = (raw.shop ?? {}) as NonNullable<SaveData['shop']> & { gift?: unknown };
  const shop = raw.shop && {
    ...rawShop,
    friends: raw.shop.friends?.map((o) => ({ ...o, friend: renamed(o.friend) })),
    objects: raw.shop.objects?.map((o) => ({ ...o, object: renamed(o.object) })),
  };
  const s: SaveData = {
    ...raw,
    friends: (raw.friends ?? []).map(renamed),
    objects: (raw.objects ?? []).map(renamed),
    ...(raw.lastObject ? { lastObject: renamed(raw.lastObject) } : {}),
    ...(raw.lastPayout ? { lastPayout: payoutNow(raw.lastPayout) } : {}),
    ...(raw.grown ? { grown: grownNow(raw.grown) } : {}),
    ...(raw.buzz ? { buzz: Object.fromEntries(Object.entries(raw.buzz).map(([id, x]) => [renamed(id), x])) } : {}),
    objectPack: raw.objectPack && { ...raw.objectPack, objects: raw.objectPack.kind === 'posts' ? raw.objectPack.objects : raw.objectPack.objects.map(renamed), ...(raw.objectPack.buzz ? { buzz: Object.fromEntries(Object.entries(raw.objectPack.buzz).map(([id, x]) => [renamed(id), x])) } : {}) },
    shop,
  };
  return {
    ...s,
    // (a run from before every post had a picture: they get theirs now)
    deck: pinDeckArt(
      (s.deck ?? []).map(({ pic, ...c }) => {
        const id = pic === undefined ? undefined : picFromIndex(c.type, pic);
        return id ? { ...c, pic: id } : c;
      }),
      s.seed ?? 0,
    ),
    friends: ownIds((s.friends ?? []).filter(friendOf)),
    objects: (s.objects ?? []).filter((id) => OBJECT_MAP[id]),
    objectPack: s.objectPack && (s.objectPack.kind === 'posts' ? !!s.objectPack.cards?.length : s.objectPack.objects.every((id) => (s.objectPack!.kind === 'friends' ? FRIEND_MAP[id] : OBJECT_MAP[id]))) ? s.objectPack : null,
  };
}

let next: Stored | null = null;
let writing: Promise<void> | null = null;
/** All of it at once, so a game closed at any moment never finds half of an action. What one action changes goes in one write, and the newest always goes last */
export function writeSave(save: SaveData, going: Going = { tonight: null, record: null }): Promise<void> {
  next = { ...save, ...going };
  return (writing ??= (async () => {
    await null;
    while (next) {
      const now = next;
      next = null;
      // (storage unavailable: keep playing in memory)
      await AsyncStorage.setItem(KEY, JSON.stringify(now)).catch(() => {});
    }
    writing = null;
  })());
}

