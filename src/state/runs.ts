/**
 * Every run you play, sent to our Worker (server/) to see how the game is really played: its seed and what you did
 * (game/record.ts), with the phone's scrambled id only for the limits of a day. It goes after each target, when the run
 * ends and when it's left for another; no connection: later, from here. Only from the real app (TRYING: nothing is sent,
 * unless EXPO_PUBLIC_SERVER_URL says where to).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RunRecord, wrote } from '../game/record';
import { post } from '../server';
import { TRYING } from '../trying';
import { phoneId } from './phone';
import { useRunStore } from './runStore';

const KEY = 'doomscroll/runs/v1';
/** waiting for a connection: the oldest go first */
const MAX_WAITING = 30;

let waiting: Record<string, RunRecord> = {};
const keep = () => AsyncStorage.setItem(KEY, JSON.stringify(waiting)).catch(() => {});

function add(r: RunRecord): void {
  const { [r.id]: _, ...rest } = waiting;
  waiting = Object.fromEntries([...Object.entries(rest), [r.id, r]].slice(-MAX_WAITING));
  void keep().then(sendRuns);
}

let sending = false;
export async function sendRuns(): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    for (;;) {
      const r = Object.values(waiting)[0];
      if (!r) return;
      const res = await post('/runs', { phone: await phoneId(), run: r });
      // (410: we don't collect them any more. 400: it will never take this one)
      if (res.status === 410) waiting = {};
      else if (!res.ok && res.status !== 400) return;
      // (it may have gone on meanwhile: then the newer one stays)
      if (waiting[r.id] === r) delete waiting[r.id];
      await keep();
    }
  } catch {
    // no connection: next time
  } finally {
    sending = false;
  }
}

/** Once the save is loaded. It returns how to stop */
export async function watchRuns(on = !TRYING || !!process.env.EXPO_PUBLIC_SERVER_URL): Promise<() => void> {
  if (!on) return () => {};
  try {
    waiting = { ...(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') as typeof waiting), ...waiting };
  } catch {}
  // (what was done since the last target, before the game was closed)
  const { record } = useRunStore.getState();
  if (record?.acts && !record.over) add(record);
  else void sendRuns();
  return useRunStore.subscribe(({ record: now }, { record: was }) => {
    if (now === was) return;
    if (was && now?.id !== was.id) {
      if (was.acts && !was.over) add(wrote(was, 'X'));
    } else if (now && was && now.ends !== was.ends) add(now);
  });
}
