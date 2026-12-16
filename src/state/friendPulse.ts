/**
 * Friend triggers for the UI: when a friend fires during the hand animation, the scoring layer calls
 * `fire(id)` and that friend's avatar in the bar bounces and glows (each fire bumps its counter).
 */
import { create } from 'zustand';

interface FriendPulse {
  /** id → how many times it has fired (an avatar animates when its number changes) */
  count: Record<string, number>;
  fire(id: string): void;
}

export const useFriendPulse = create<FriendPulse>((set) => ({
  count: {},
  fire: (id) => set((s) => ({ count: { ...s.count, [id]: (s.count[id] ?? 0) + 1 } })),
}));
