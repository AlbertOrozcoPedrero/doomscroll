/**
 * Your likes and dislikes of the gallery's pictures. They stay on the phone, apart from the save, and what changed is
 * sent to the counter (server/, a Cloudflare Worker): "hana-7: like", with the phone's scrambled id (phone.ts), so each
 * phone has one vote per picture. No connection: it goes with your next vote, or when the game opens. The gallery also shows everyone's totals.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { post, SERVER_URL } from '../server';
import { phoneId } from './phone';

const KEY = 'doomscroll/votes/v1';
/** a few taps in a row go together */
const WAIT_MS = 1500;
/** the most the counter takes at once */
const MAX = 100;

/** 1: like, -1: dislike */
export type Vote = 1 | -1;
type Votes = Record<string, Vote>;
export interface Tally { likes: number; dislikes: number }
interface VotesState {
  mine: Votes;
  /** what the counter has from you */
  counted: Votes;
  /** the id they were sent with (null: none sent yet). It stays with them, also in a copy on a new phone */
  phone: string | null;
  /** everyone's, as they were when the gallery opened (null: not known, no connection), and which of them were yours */
  totals: { all: Record<string, Tally>; mine: Votes } | null;
  /** like or dislike a picture (what it has already: takes it back) */
  vote(pic: string, v: Vote): void;
}

const set = (votes: Votes, pic: string, v: Vote | 0): Votes => {
  const { [pic]: _, ...rest } = votes;
  return v ? { ...rest, [pic]: v } : rest;
};
const save = ({ mine, counted, phone }: VotesState) => AsyncStorage.setItem(KEY, JSON.stringify({ mine, counted, phone })).catch(() => {});

let timer: ReturnType<typeof setTimeout> | undefined;
export const useVotes = create<VotesState>((put, get) => ({
  mine: {},
  counted: {},
  phone: null,
  totals: null,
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
    useVotes.setState((s) => ({
      mine: { ...kept.mine, ...s.mine },
      // (sent before they had an id: they go again, with it)
      counted: (kept.phone && kept.counted) || {},
      phone: kept.phone ?? null,
    }));
  } catch {}
  await sendVotes();
}

/** What the counter doesn't have yet, as it is now (0: taken back) */
function toSend({ mine, counted }: VotesState): { pic: string; vote: Vote | 0 }[] {
  return [...new Set([...Object.keys(mine), ...Object.keys(counted)])]
    .filter((pic) => mine[pic] !== counted[pic])
    .slice(0, MAX)
    .map((pic) => ({ pic, vote: mine[pic] ?? 0 }));
}

/** Everyone's totals, now (the gallery opens) */
export async function loadTotals(): Promise<void> {
  // (yours first, so they're in)
  await sendVotes();
  const mine = useVotes.getState().counted;
  try {
    const res = await fetch(`${SERVER_URL}/votes`);
    if (res.ok) useVotes.setState({ totals: { all: await res.json(), mine } });
  } catch {
    // no connection: the last ones known stay
  }
}

/** A picture's likes and dislikes, with your vote as it is now (null: not known) */
export function tallyOf({ totals, mine }: Pick<VotesState, 'totals' | 'mine'>, pic: string): Tally | null {
  if (!totals) return null;
  const { likes, dislikes } = totals.all[pic] ?? { likes: 0, dislikes: 0 };
  const change = (v: Vote) => +(mine[pic] === v) - +(totals.mine[pic] === v);
  return { likes: Math.max(0, likes + change(1)), dislikes: Math.max(0, dislikes + change(-1)) };
}

let sending = false;
/** Sends what the counter doesn't have yet */
export async function sendVotes(): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    for (;;) {
      const votes = toSend(useVotes.getState());
      if (!votes.length) return;
      const phone = useVotes.getState().phone ?? (await phoneId());
      useVotes.setState({ phone });
      await save(useVotes.getState());
      const res = await post('/votes', { phone, votes });
      // (400: it will never take these, so they aren't sent for ever)
      if (!res.ok && res.status !== 400) return;
      useVotes.setState((s) => ({ counted: votes.reduce((c, v) => set(c, v.pic, v.vote), s.counted) }));
      await save(useVotes.getState());
    }
  } catch {
    // no connection: next time
  } finally {
    sending = false;
  }
}
