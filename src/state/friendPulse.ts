/**
 * Friend triggers for the UI: when a friend fires during the hand animation, the scoring layer calls
 * `fire(id)` and that friend's avatar in the bar bounces and glows (each fire bumps its counter).
 * `at`: where each friend's avatar is in the bar (window coords), so the cash out puts its "+X" under it.
 */
import { create } from 'zustand';

export type Rect = { x: number; y: number; w: number; h: number };

interface FriendPulse {
  /** id → how many times it has fired (an avatar animates when its number changes) */
  count: Record<string, number>;
  at: Record<string, Rect>;
  /** goes up when the avatars should measure where they are again (`remeasure`: a hand starts; the bar may have moved since, as in the night's intro) */
  asked: number;
  fire(id: string): void;
  place(id: string, r: Rect): void;
  remeasure(): void;
}

export const useFriendPulse = create<FriendPulse>((set) => ({
  count: {},
  at: {},
  asked: 0,
  remeasure: () => set((s) => ({ asked: s.asked + 1 })),
  fire: (id) => set((s) => ({ count: { ...s.count, [id]: (s.count[id] ?? 0) + 1 } })),
  place: (id, r) =>
    set((s) => {
      const o = s.at[id];
      return o && o.x === r.x && o.y === r.y && o.w === r.w && o.h === r.h ? s : { at: { ...s.at, [id]: r } };
    }),
}));
