import { feedPic } from '../game/characters';
import { GIFT_GIRLS } from '../game/girls';
import { shownPic } from '../game/postArt';
import { pick, rngFor } from '../game/rng';
import { SaveData } from '../game/types';
import { GIRL_ART, PICS } from './postArt.generated';

const ALL = GIFT_GIRLS.flatMap((g) => (GIRL_ART[g.id] ?? []).map((_, i) => `${g.id}-${i + 1}`));

/** What fills the screen behind what a batch paid and behind the round's targets: any of the girls' pictures (or the boys', as your feed setting says) */
export function randomPic(save: Pick<SaveData, 'seed' | 'day' | 'feed'>, where: 'payout' | 'round'): number {
  return PICS[shownPic(feedPic(pick(rngFor(save.seed, `pic-${where}`, save.day), ALL), save.feed))];
}
