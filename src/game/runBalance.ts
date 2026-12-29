/**
 * The balance for this run: the game's numbers (Test mode's when it's on) + what your character can do (abilities.ts) + the friend slots bought with skips.
 * Use this (not getBalance) for anything that depends on the run.
 */
import { abilityOf } from './abilities';
import { Balance, getBalance } from './balance';
import type { SaveData } from './types';

const cache = new Map<string, Balance>();
export function runBalance(save: Pick<SaveData, 'test' | 'character' | 'extraSlots'>): Balance {
  const ability = abilityOf(save.character)?.balance;
  const more = save.extraSlots ?? 0;
  if (!ability && !more) return getBalance(save.test);
  const key = `${save.test ? 'test' : ''}:${ability ? save.character : ''}:${more}`;
  let b = cache.get(key);
  if (!b) {
    b = getBalance(save.test);
    if (ability) b = ability(b);
    // (friend slots bought with skips: slot.friend)
    if (more) b = { ...b, friends: { ...b.friends, slots: b.friends.slots + more }, sleep: { ...b.sleep, skips: b.sleep.skips - more * b.objects.slotSkips } };
    cache.set(key, b);
  }
  return b;
}
