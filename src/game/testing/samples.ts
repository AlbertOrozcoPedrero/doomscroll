/**
 * The sample cards: the friends and items the game had before the Balatro rebuild (2026-11-30). The game ships with
 * none; tests (test/setup.js), the e2e flows (the web build with ?cards=sample) and the sim load them so the bar, the
 * shop and the packs have something to show until the real set is written.
 */
import { clearFriends, registerFriends } from '../friends';
import { clearItems, registerItems } from '../items';
import { SAMPLE_FRIENDS } from './sampleFriends';
import { SAMPLE_ITEMS } from './sampleItems';

/** Back to the game as it ships: no friends, no items */
export function unloadSampleCards() {
  clearItems();
  clearFriends();
}

export function loadSampleCards() {
  registerItems(SAMPLE_ITEMS);
  registerFriends(SAMPLE_FRIENDS);
}
