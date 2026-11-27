/**
 * Drag and drop across the screen (Balatro style): one thing in your hand at a time, and drop zones that
 * show up where it can go — over the friends / items bar to buy or take, up by your clout to sell, in the
 * middle of an open pack to use. A screen places its zones (<DropZone>) wherever they fit that screen;
 * nothing reserves space for them.
 *
 * Draggables call start / move / end with window coordinates (the gesture's moveX / moveY). Zones register
 * their rectangle in window coordinates when they show. `end()` drops the thing on the zone under the finger
 * if that zone takes it (its `why` gives no reason against), and says whether it was taken.
 *
 * A zone only takes things once the finger has been outside it during this drag (`armed`): one that shows up
 * right under where you picked something up can't take it by accident when you let go there.
 */
import { create } from 'zustand';

export type DragPayload =
  /** a friend from the bar */
  | { kind: 'friend'; id: string }
  /** an item from your bag (the bar) */
  | { kind: 'item'; index: number; key: string }
  /** a shop offer (friend, item, voucher, upgrade) */
  | { kind: 'offer'; id: string; offerKind: string; key: string; voucher?: boolean }
  /** a pack on sale in the shop */
  | { kind: 'pack'; id: string }
  /** a card of the open pack */
  | { kind: 'card'; key: string; choiceKind: string };

export type Rect = { x: number; y: number; w: number; h: number };

export interface Zone {
  /** does it show for this drag? (a zone that doesn't take it at all stays hidden) */
  shows: (d: DragPayload) => boolean;
  /** why it can't take it right now ("Full", "Not enough clout"…), or null: it can */
  why: (d: DragPayload) => string | null;
  onDrop: (d: DragPayload) => void;
  rect: Rect | null;
}

interface DragState {
  drag: DragPayload | null;
  at: { x: number; y: number } | null;
  /** the zone under the finger (only zones that show for this drag) */
  hover: string | null;
  zones: Record<string, Zone>;
  /** zones the finger has been outside of during this drag (only those take it) */
  armed: string[];
  start: (d: DragPayload, x: number, y: number) => void;
  move: (x: number, y: number) => void;
  /** let go: dropped on the zone under the finger if it takes it. True: taken */
  end: () => boolean;
  cancel: () => void;
  register: (id: string, z: Omit<Zone, 'rect'>) => void;
  unregister: (id: string) => void;
  setRect: (id: string, rect: Rect) => void;
}

const inside = (r: Rect | null, x: number, y: number) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
/** `armed` plus every measured zone the finger is outside of */
function outside(zones: Record<string, Zone>, armed: string[], x: number, y: number): string[] {
  const add = Object.keys(zones).filter((id) => !armed.includes(id) && zones[id].rect && !inside(zones[id].rect, x, y));
  return add.length ? [...armed, ...add] : armed;
}

export function zoneAt(zones: Record<string, Zone>, d: DragPayload, x: number, y: number, armed?: string[]): string | null {
  // the last registered wins (zones drawn later sit on top)
  const ids = Object.keys(zones).filter((id) => (!armed || armed.includes(id)) && zones[id].shows(d) && inside(zones[id].rect, x, y));
  return ids.length ? ids[ids.length - 1] : null;
}

export const useDrag = create<DragState>((set, get) => ({
  drag: null,
  at: null,
  hover: null,
  zones: {},
  armed: [],
  start: (d, x, y) => {
    const armed = outside(get().zones, [], x, y);
    set({ drag: d, at: { x, y }, armed, hover: zoneAt(get().zones, d, x, y, armed) });
  },
  move: (x, y) => {
    const d = get().drag;
    if (!d) return;
    const armed = outside(get().zones, get().armed, x, y);
    const hover = zoneAt(get().zones, d, x, y, armed);
    set({ at: { x, y }, ...(armed.length !== get().armed.length ? { armed } : {}), ...(hover !== get().hover ? { hover } : {}) });
  },
  end: () => {
    const { drag, at, zones, armed } = get();
    set({ drag: null, at: null, hover: null, armed: [] });
    if (!drag || !at) return false;
    const id = zoneAt(zones, drag, at.x, at.y, armed);
    const z = id ? zones[id] : null;
    if (!z || z.why(drag)) return false;
    z.onDrop(drag);
    return true;
  },
  cancel: () => set({ drag: null, at: null, hover: null, armed: [] }),
  register: (id, z) => set((s) => ({ zones: { ...s.zones, [id]: { ...z, rect: s.zones[id]?.rect ?? null } } })),
  unregister: (id) =>
    set((s) => {
      const zones = { ...s.zones };
      delete zones[id];
      return { zones, hover: s.hover === id ? null : s.hover };
    }),
  setRect: (id, rect) => set((s) => (s.zones[id] ? { zones: { ...s.zones, [id]: { ...s.zones[id], rect } } } : {})),
}));
