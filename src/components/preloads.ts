/**
 * What to load ahead of time, and when: each screen asks for what the next one shows while you're busy with it (loadQueue.ts
 * says in which order), so nothing waits for a picture and the game needs no loading screen.
 *
 *   menu               its stickers, then what Continue opens, the roster's tiles, the portraits      (MenuScreen)
 *   character select   the portraits; the picked one's bedroom, hands and stickers                                   (NewRunScreen)
 *   pick-up            the bedroom and hands: it waits for them in the dark, for a moment at most      (BedroomStage)
 *   night              tonight's posts, the next few first; what falling asleep shows; the payout's    (NightScreen, FeedScreen)
 *   payout, shop       the shop's offers, the round's boss, the next night's posts                    (FeedScreen)
 *
 * The gallery, the Collection and the minigames load theirs when they're opened.
 */
import { CHARACTER_MAP, characterOf } from '../game/characters';
import { friendBase } from '../game/friends';
import { packKind } from '../game/objectPack';
import { bossFor, NIGHTS_PER_ROUND, roundOf } from '../game/run';
import type { SaveData } from '../game/types';
import { CHIBI, ChibiMood, FACES, PORTRAITS, TILES } from './characterArt.generated';
import { FRIEND_ART, OBJECT_ART } from './friendArt.generated';
import { BOSS_ART, PACK_ART, ROOM_ART, VOUCHER_ART } from './gameArt.generated';
import { PARCEL, PARCEL_FRONT, PARCEL_OPEN, PARCEL_TAPE } from './offerArt.generated';
import { offerPics, offerSeed } from './PackOffer';
import { preloadNextNight, preloadPics } from './Pic';
import { Hand, HANDS } from './PickupPanels';
import { randomPic } from './randomPic';
import { roomOf } from './scenes/RoomScene';

type Pics = (number | undefined)[];

const stickers = (id: string, moods: ChibiMood[]): Pics => moods.map((m) => CHIBI[id]?.[m]);
const itemPic = (id: string) => FRIEND_ART[friendBase(id)]?.on ?? OBJECT_ART[id];

/** Picking up the phone (BedroomStage): the room and the hands */
export function stagePics({ room, who }: { room: string; who: Hand }): Pics {
  const h = HANDS[who];
  return [ROOM_ART[room], h.grab, h.turn, h.hold];
}

/** What the shop shows: what's on offer, what you have, the round's boss */
export function shopPics(save: SaveData): Pics {
  const s = save.shop;
  return [
    ...(s?.friends ?? []).map((o) => itemPic(o.friend)),
    ...(s?.objects ?? []).map((o) => itemPic(o.object)),
    ...(s?.objectPacks ?? []).flatMap((o) => [PACK_ART[packKind(o)], ...(packKind(o) === 'objects' ? [PARCEL, PARCEL_OPEN, PARCEL_FRONT, PARCEL_TAPE] : packKind(o) === 'friends' || packKind(o) === 'posts' ? offerPics(packKind(o) as 'friends' | 'posts', offerSeed(save, o), 5) : [])]),
    ...Object.values(VOUCHER_ART),
    ...save.friends.map(itemPic),
    ...(save.objects ?? []).map(itemPic),
    BOSS_ART[bossFor(save, roundOf(save.day) * NIGHTS_PER_ROUND)!],
  ];
}

/** The menu: its stickers (`shown`) before anything else, then what Continue opens, then the character select, its portraits last (on a phone onto its disk: all of them decoded would fill its memory) */
export async function preloadFromMenu(save: SaveData, canContinue: boolean, shown: string[]): Promise<void> {
  await preloadPics(shown.map((id) => CHIBI[id]?.hello));
  if (canContinue) void preloadPics([...shopPics(save), randomPic(save, 'round')], { level: 'next' });
  void preloadPics([...Object.values(TILES), ...Object.values(FACES)], { level: 'next' });
  void preloadPics(Object.values(PORTRAITS), { level: 'later', disk: true });
}

/** In the character select: the portraits are what you see next */
export const preloadPortraits = () => preloadPics(Object.values(PORTRAITS), { level: 'next', disk: true });

/** The one picked in the character select: how their run starts, then their stickers in it */
export function preloadCharacter(id: string): void {
  void preloadPics(stagePics({ room: roomOf(id), who: CHARACTER_MAP[id].who }));
  void preloadPics(stickers(id, ['win']), { level: 'later' });
}

/** Tonight, once its posts are on their way: your friends' strip as a hand scores, falling asleep, the end of the run, what it pays */
export function preloadDuringNight(save: SaveData): void {
  const c = characterOf(save);
  const h = HANDS[c.who];
  void preloadPics([randomPic({ ...save, day: save.day + 1 }, 'payout')], { level: 'next' });
  void preloadPics(save.friends.flatMap((id) => [FRIEND_ART[friendBase(id)]?.on, FRIEND_ART[friendBase(id)]?.off]), { level: 'next' });
  void preloadPics([...stagePics({ room: roomOf(c.id), who: c.who }), h.slip, h.empty, ...stickers(c.id, ['win', 'bust', 'jackpot'])], { level: 'later' });
}

/** Between nights: the shop, the round's targets, then the next night's posts */
export function preloadBetweenNights(save: SaveData): void {
  void preloadPics([...shopPics(save), randomPic(save, 'round')]);
  void preloadNextNight(save);
}

/** The girls of these posts, as they peek out while their hand scores (HandScoreSpeaker) */
export const preloadSpeakers = (girls: (string | null | undefined)[]) => preloadPics([...new Set(girls)].flatMap((g) => (g ? stickers(g, ['hello', 'win', 'jackpot']) : [])), { level: 'next' });
