/** Plays a recorded run again (game/record.ts), through the same night store and shop as the game. */
import { newSave, startAs } from '../game/economy';
import { applyResult } from '../game/engine';
import { moveFriend } from '../game/friends';
import { buyFriend, buyObject, newFriendSet, sellFriendAt, sellObjectAt } from '../game/friendShop';
import { applyOwned, applyPack, buyObjectPack, closeObjectPack } from '../game/objectPack';
import { moveObject } from '../game/objects';
import { RunRecord } from '../game/record';
import { buyVoucher, changeBoss, ensureShop } from '../game/shop';
import { NightResult, NightState, SaveData } from '../game/types';
import { createNightStore, NightStore, NightStoreState } from './nightStore';

export interface Replay {
  save: SaveData;
  /** the target it was on when the record stops */
  night: NightState | null;
  results: NightResult[];
  /** where it stopped being the same run (another version's numbers…): what follows isn't what they saw */
  differs?: string;
}

/** `see`: after each action, how things are */
export function replay(r: Pick<RunRecord, 'seed' | 'who' | 'test' | 'difficulty' | 'acts'>, see?: (act: string, save: SaveData, night: NightState | null) => void): Replay {
  let save = ensureShop({ ...startAs({ ...newSave(r.seed), ...(r.test ? { test: true } : {}), ...(r.difficulty ? { difficulty: r.difficulty } : {}) }, r.who), firstNightDone: true });
  let store = null as NightStore | null;
  const results: NightResult[] = [];
  const edit = (fn: (s: SaveData) => SaveData) => {
    save = fn(save);
    store?.getState().setSave(save);
  };
  const end = (differs?: string): Replay => ({ save, night: store?.getState().night ?? null, results, ...(differs ? { differs } : {}) });
  for (const [k, act] of r.acts.split(' ').filter(Boolean).entries()) {
    const [what, rest = ''] = [act.split(':')[0], act.slice(act.indexOf(':') + 1)];
    const [a, b] = rest.split(',').map(Number);
    const ids = rest.slice(rest.indexOf(';') + 1).split(',').filter(Boolean);
    const was = save;
    const n: NightStoreState | undefined = store?.getState();
    if (what === 'X') break;
    if (what === 'N') {
      store = createNightStore(save, { editSave: edit }, { phase: 'playing' });
      store.getState().begin();
    } else if (what === 'E') {
      if (!n) return end(`action ${k}: ${act} with no target on`);
      const result = n.finish();
      if (result.total !== Number(rest)) return end(`target ${save.day}: ${result.total} here, ${rest} in the run`);
      results.push(result);
      store = null;
      save = applyResult(save, result);
      if (!save.runOver && !save.runWon) save = ensureShop(save);
    } else {
      if (what === 'l' || what === 'tl') n?.like();
      else if (what === 's' || what === 'ts') n?.swipe();
      else if (what === 'v') n?.toggleSave();
      else if (what === 'p') n?.putBack(a);
      else if (what === 'o') n?.applyObject(a);
      else if (what === 'a') n?.ask(a);
      else if (what === 'g') (n?.play(), n?.endGame(!!a));
      else if (what === 'gp') n?.pickPrize(rest);
      else if (what === 'mf') edit((s) => moveFriend(s, a, b));
      else if (what === 'mo') edit((s) => moveObject(s, a, b));
      else if (what === 'bf') edit((s) => buyFriend(s, rest));
      else if (what === 'bo') edit((s) => buyObject(s, rest));
      else if (what === 'bp') edit((s) => buyObjectPack(s, rest));
      else if (what === 'bv') edit((s) => buyVoucher(s, rest));
      else if (what === 'sf') edit((s) => sellFriendAt(s, a));
      else if (what === 'so') edit((s) => sellObjectAt(s, a));
      else if (what === 'r') edit(newFriendSet);
      else if (what === 'bb') edit(changeBoss);
      else if (what === 'u') edit((s) => applyPack(s, parseInt(rest, 10), ids));
      else if (what === 'w') edit((s) => applyOwned(s, parseInt(rest, 10), ids));
      else if (what === 'c') edit(closeObjectPack);
      else if (what === 'gx') n?.closePrize();
      else return end(`action ${k}: ${act} is unknown`);
      // (only what changed something was written down)
      if (what !== 'gx' && save === was && store?.getState().night === n?.night) return end(`action ${k}: ${act} did nothing here`);
    }
    see?.(act, save, store?.getState().night ?? null);
  }
  return end();
}
