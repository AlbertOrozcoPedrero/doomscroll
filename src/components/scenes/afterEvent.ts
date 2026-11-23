/**
 * The aftermath of a location event in a scene: "did tonight's event end like this?" and, for a short one
 * (a spreadsheet on the screen for a few seconds), "is it still showing?". Works from the time the event
 * ended, so a scene that re-renders or remounts shows the same thing.
 */
import { useEffect, useState } from 'react';
import type { EventResult } from '../../state/nightStore';

/** true while `ms` haven't passed since `id` ended with `won` (re-renders by itself when it runs out) */
export function useAfterEvent(result: EventResult | null | undefined, id: string, won: boolean, ms: number): boolean {
  const match = !!result && result.id === id && result.won === won;
  const until = match ? result!.at + ms : 0;
  // only here to re-render when it runs out
  const [, setTick] = useState(0);
  useEffect(() => {
    const left = until - Date.now();
    if (!until || left <= 0) return;
    const t = setTimeout(() => setTick((n) => n + 1), left + 20);
    return () => clearTimeout(t);
  }, [until]);
  return !!until && Date.now() < until;
}

/** did tonight's `id` end with `won`? (stays true for the rest of the night) */
export const endedAs = (result: EventResult | null | undefined, id: string, won: boolean) => !!result && result.id === id && result.won === won;
