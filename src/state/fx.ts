/**
 * The animations that go across a screen (an object flying to the centre and burning, crowns flying to your clout, what you
 * bought flying into your bar…): any component asks for one with `playFx`, and FxLayer, over every screen, draws it.
 *
 * With no layer on screen (tests) nothing is drawn: `playFx` does what the animation was going to do, at once.
 */
import { RefObject, useEffect, useRef } from 'react';
import type { View } from 'react-native';
import { create } from 'zustand';
import type { ObjectPackKind, Post, SaveData } from '../game/types';

export type Rect = { x: number; y: number; w: number; h: number };
/** The middle of a picture and how big it is, on screen */
export type Spot = { x: number; y: number; size: number };
export type BarKind = 'friend' | 'object';
type Later<T> = T | null | Promise<T | null>;

export type FxEvent =
  /** An object used: it flies to the centre and shakes; on the shake it does its thing (`act`; false: it couldn't, and it goes back), then it burns.
   *  The screen takes no touches until then. `bar`: its place in your bar (empty meanwhile) */
  | { kind: 'use'; id: string; from: Later<Spot>; act: () => unknown; bar?: number }
  /** Sold: it bursts into `n` crowns, which fly to your clout */
  | { kind: 'sell'; id: string; from: Spot; n: number }
  /** New in your bar: its picture flies into its place there, which bounces (`lift`: it comes up off its card first) */
  | { kind: 'get'; id: string; from: Later<Spot>; lift?: boolean; to: { kind: BarKind; i: number } }
  /** A pack opened: the packet flies to the centre and burns, with what's in it behind */
  | { kind: 'pack'; pack: ObjectPackKind; count: string; from: Later<Rect> }
  /** A voucher bought: it snaps in two along its dashed line and both pieces burn, the next one under them */
  | { kind: 'voucher'; id: string; text: string; from: Later<Rect> }
  /** Clout a post or a friend pays: its box pops up where it is and flies to your clout (`landed`: it's there) */
  | { kind: 'clout'; n: number; from: Later<Spot>; landed: () => void }
  /** Clickbait: your saved posts shoot out of the save button into the feed button */
  | { kind: 'posts'; posts: Post[]; from: Spot; to: Spot }
  /** Hands levelled up at night: a row each, counting up */
  | { kind: 'levels'; before: SaveData; after: SaveData };
/** how long a bought one takes to come up off its card (the card starts burning then) */
export const LIFT_MS = 150;
/** how long a clout box takes to land */
export const PAID_MS = 760;
export type Playing = FxEvent & { key: number };

interface FxState {
  /** a layer is there to draw them */
  on: boolean;
  list: Playing[];
  /** an object is on its way to be used: no touches */
  using: boolean;
  /** places in your bar whose item the layer is drawing ('object-1') */
  away: Record<string, boolean>;
  /** how many times something landed in each place of your bar (it bounces) */
  landed: Record<string, number>;
  /** the stripes between two screens are on: what a screen opens with waits for them */
  wiping: boolean;
  /** crowns on their way to your clout: it counts them when they get there */
  crowns: number;
}
export const useFx = create<FxState>()(() => ({ on: false, list: [], using: false, away: {}, landed: {}, wiping: false, crowns: 0 }));

let nextKey = 1;
const placeKey = (kind: BarKind, i: number) => `${kind}-${i}`;

export function playFx(e: FxEvent) {
  const s = useFx.getState();
  if (!s.on) {
    if (e.kind === 'use') e.act();
    if (e.kind === 'clout') e.landed();
    return;
  }
  // (one at a time: a second tap before the first one flew)
  if (e.kind === 'use' && s.using) return;
  useFx.setState({
    list: [...s.list, { ...e, key: nextKey++ }],
    ...(e.kind === 'use' ? { using: true } : {}),
    ...(e.kind === 'sell' ? { crowns: s.crowns + 1 } : {}),
    ...(e.kind === 'get' ? { away: { ...s.away, [placeKey(e.to.kind, e.to.i)]: true } } : {}),
  });
}
/** When the object being used has burnt away (at once if there's none): what it changes shows then, not under it */
export const burntAway = () =>
  new Promise<void>((done) => {
    const gone = () => !useFx.getState().list.some((e) => e.kind === 'use');
    if (gone()) return done();
    const end = () => {
      clearTimeout(most);
      stop();
      done();
    };
    const most = setTimeout(end, 2500);
    const stop = useFx.subscribe(() => gone() && end());
  });
export const endFx = (key: number) => useFx.setState((s) => ({ list: s.list.filter((e) => e.key !== key) }));
export const setAway = (kind: BarKind, i: number, on: boolean) =>
  useFx.setState((s) => {
    const { [placeKey(kind, i)]: _, ...rest } = s.away;
    return { away: on ? { ...rest, [placeKey(kind, i)]: true } : rest };
  });
export const land = (kind: BarKind, i: number) => {
  setAway(kind, i, false);
  useFx.setState((s) => ({ landed: { ...s.landed, [placeKey(kind, i)]: (s.landed[placeKey(kind, i)] ?? 0) + 1 } }));
};
export const crownsIn = () => useFx.setState((s) => ({ crowns: Math.max(0, s.crowns - 1) }));

// ---- where things are ----
type ViewOf = React.ComponentRef<typeof View>;
/** the screen with the zooming phone in it (the night, the morning with its shop), while it's there: it never moves, unlike the phone */
let stage: RefObject<ViewOf | null> | null = null;
export function useStagePlace(ref: RefObject<ViewOf | null>) {
  useEffect(() => {
    stage = ref;
    return () => {
      if (stage === ref) stage = null;
    };
  }, [ref]);
}
/**
 * Where a view is on screen (null: no telling). At night and in the morning (its shop too): where it's laid out in that screen. A phone can measure
 * what's in the zooming phone where it was before it zoomed in (small, on the nightstand); the layout doesn't change with that.
 */
export const rectOf = (ref: RefObject<ViewOf | null>): Promise<Rect | null> =>
  new Promise((done) => {
    const t = setTimeout(() => done(null), 80);
    const view = ref.current;
    if (!view?.measureInWindow) return done(null);
    const answer = (x: number, y: number, w: number, h: number) => {
      clearTimeout(t);
      done(w > 0 && h > 0 ? { x, y, w, h } : null);
    };
    const measured = () => view.measureInWindow(answer);
    const root = stage?.current;
    if (!root || root === view) return measured();
    root.measureInWindow((rx: number, ry: number) =>
      // (not in that screen: measured)
      view.measureLayout(root, (x: number, y: number, w: number, h: number) => answer(rx + x, ry + y, w, h), measured),
    );
  });

let clout: RefObject<ViewOf | null> | null = null;
/** Your clout, on the screen that shows it (crowns fly to it) */
export function useCloutPlace() {
  const ref = useRef<ViewOf>(null);
  useEffect(() => {
    clout = ref;
    return () => {
      if (clout === ref) clout = null;
    };
  }, []);
  return ref;
}
export const cloutRect = () => (clout ? rectOf(clout) : Promise.resolve(null));

type BarSpot = (kind: BarKind, i: number) => Promise<Spot | null>;
let bar: BarSpot | null = null;
/** Your bar, on the screen that shows it: says where each of its places is */
export function useBarPlace(spot: BarSpot) {
  const now = useRef(spot);
  now.current = spot;
  useEffect(() => {
    const mine: BarSpot = (k, i) => now.current(k, i);
    bar = mine;
    return () => {
      if (bar === mine) bar = null;
    };
  }, []);
}
export const barSpot: BarSpot = (kind, i) => (bar ? bar(kind, i) : Promise.resolve(null));
