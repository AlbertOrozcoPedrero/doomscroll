import { feedPic } from '../game/characters';
import { GIFT_GIRLS } from '../game/girls';
import { picOwner, shownPic } from '../game/postArt';
import { pick, rngFor } from '../game/rng';
import { SaveData } from '../game/types';
import { PICS } from './postArt.generated';

// (the ones there are: a retired picture leaves a gap in its girl's numbers)
const ALL = Object.keys(PICS).filter((id) => GIFT_GIRLS.some((g) => g.id === picOwner(id)?.girl));

/** What fills the screen behind what a batch paid and behind the round's targets: any of the girls' pictures (or the boys', as your feed setting says) */
export function randomPic(save: Pick<SaveData, 'seed' | 'day' | 'feed'>, where: 'payout' | 'round'): number {
  return PICS[shownPic(feedPic(pick(rngFor(save.seed, `pic-${where}`, save.day), ALL), save.feed))];
}
