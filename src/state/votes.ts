/**
 * Your likes and dislikes of the gallery's pictures. They stay on the phone, apart from the save, and what changed is
 * sent to the counter (server/, a Cloudflare Worker): "hana-7: +1 like", with nothing about you or your phone. No
 * connection: it goes with your next vote, or when the game opens.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { post, randomId } from '../server';

const KEY = 'doomscroll/votes/v1';
/** a few taps in a row go together */
const WAIT_MS = 1500;
/** the most the counter takes at once */
const MAX = 100;

/** 1: like, -1: dislike */
export type Vote = 1 | -1;
type Votes = Record<string, Vote>;
interface Batch { id: string; votes: { pic: string; from: Vote | 0; to: Vote | 0 }[] }
interface VotesState {
  mine: Votes;
  /** what the counter has from you */
  counted: Votes;
  /** on its way: sent again as it is until the counter answers, so it's never counted twice */
  batch: Batch | null;
  /** like or dislike a picture (what it has already: takes it back) */
  vote(pic: string, v: Vote): void;
}

const set = (votes: Votes, pic: string, v: Vote | 0): Votes => {
  const { [pic]: _, ...rest } = votes;
  return v ? { ...rest, [pic]: v } : rest;
};
const save = ({ mine, counted, batch }: VotesState) => AsyncStorage.setItem(KEY, JSON.stringify({ mine, counted, batch })).catch(() => {});

let timer: ReturnType<typeof setTimeout> | undefined;
export const useVotes = create<VotesState>((put, get) => ({
  mine: {},
  counted: {},
  batch: null,
  vote(pic, v) {
    put({ mine: set(get().mine, pic, get().mine[pic] === v ? 0 : v) });
    void save(get());
    clearTimeout(timer);
    timer = setTimeout(() => void sendVotes(), WAIT_MS);
  },
}));

/** Once, when the game opens */
export async function loadVotes(): Promise<void> {
  try {
    const kept = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') as Partial<VotesState>;
    useVotes.setState((s) => ({ mine: { ...kept.mine, ...s.mine }, counted: kept.counted ?? {}, batch: kept.batch ?? null }));
  } catch {}
  await sendVotes();
}

function nextBatch({ mine, counted }: VotesState): Batch | null {
  const votes = [...new Set([...Object.keys(mine), ...Object.keys(counted)])]
    .map((pic) => ({ pic, from: counted[pic] ?? 0, to: mine[pic] ?? 0 }) as Batch['votes'][number])
    .filter((v) => v.from !== v.to)
    .slice(0, MAX);
  return votes.length ? { id: randomId(), votes } : null;
}

let sending = false;
/** Sends what the counter doesn't have yet */
export async function sendVotes(): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    for (;;) {
      const batch = useVotes.getState().batch ?? nextBatch(useVotes.getState());
      if (!batch) return;
      useVotes.setState({ batch });
      await save(useVotes.getState());
      const res = await post('/votes', batch);
      // (400: it will never take this one, so it isn't sent for ever)
      if (!res.ok && res.status !== 400) return;
      useVotes.setState((s) => ({ batch: null, counted: batch.votes.reduce((c, v) => set(c, v.pic, v.to), s.counted) }));
      await save(useVotes.getState());
    }
  } catch {
    // no connection: next time
  } finally {
    sending = false;
  }
}
