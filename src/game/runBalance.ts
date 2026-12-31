/**
 * The balance for this run: the game's numbers (Test mode's when it's on) + what your character can do (abilities.ts) + the difficulty (difficulty.ts) + the friend slots bought with skips + your subscriptions (economy.ts UPGRADES; the likes, skips and posts foreseen they add are the engine's).
 * Use this (not getBalance) for anything that depends on the run.
 */
import { abilityOf } from './abilities';
import { Balance, getBalance, withSteps } from './balance';
import { difficultyOf, withDifficulty } from './difficulty';
import type { SaveData, Upgrades } from './types';

const SUBS = ['cards', 'promo', 'wallet', 'saves', 'wifi', 'analytics'] as const;

function withSubs(b: Balance, up: Upgrades): Balance {
  const s = b.subs;
  return {
    ...b,
    suggest: { ...b.suggest, slots: b.suggest.slots + withSteps(s.cards, up.cards) },
    shop: { ...b.shop, ...(up.promo ? { off: withSteps(s.off, up.promo) } : {}) },
    clout: { ...b.clout, interestMax: Math.max(b.clout.interestMax, withSteps(s.interest, up.wallet)) },
    start: { ...b.start, saves: b.start.saves + withSteps(s.saves, up.saves) },
    friends: { ...b.friends, newSetBase: Math.max(0, b.friends.newSetBase - withSteps(s.refresh, up.wifi)) },
    hand: { ...b.hand, ...(up.analytics > 1 ? { mostRush: s.mostRush } : {}) },
  };
}

const cache = new Map<string, Balance>();
export function runBalance(save: Pick<SaveData, 'test' | 'character' | 'extraSlots' | 'difficulty'> & { upgrades?: Upgrades }): Balance {
  const ability = abilityOf(save.character)?.balance;
  const more = save.extraSlots ?? 0;
  const difficulty = difficultyOf(save);
  const up = save.upgrades;
  const subs = up && SUBS.some((id) => up[id]) ? SUBS.map((id) => up[id] ?? 0).join('') : '';
  if (!ability && !more && difficulty === 1 && !subs) return getBalance(save.test);
  const key = `${save.test ? 'test' : ''}:${ability ? save.character : ''}:${more}:${difficulty}:${subs}`;
  let b = cache.get(key);
  if (!b) {
    b = getBalance(save.test);
    if (difficulty > 1) b = withDifficulty(b, difficulty);
    if (ability) b = ability(b);
    // (friend slots bought with skips: slot.friend)
    if (more) b = { ...b, friends: { ...b.friends, slots: b.friends.slots + more }, sleep: { ...b.sleep, skips: b.sleep.skips - more * b.objects.slotSkips } };
    if (subs) b = withSubs(b, up!);
    cache.set(key, b);
  }
  return b;
}
