/**
 * Drag and drop across the screen (Balatro style): one thing in your hand at a time, and drop zones that
 * show up where it can go — over the friends / items bar to buy or take, up by your clout to sell, in the
 * middle of an open pack to use. A screen places its zones (<DropZone>) wherever they fit that screen;
 * nothing reserves space for them.
 *
 * Draggables call start / move / end with window coordinates (the gesture's moveX / moveY). Zones register
 * their rectangle in window coordinates when they show. `end()` drops the thing on the zone under the finger
 * if that zone takes it (its `can` gives no reason against), and says whether it was taken.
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

export function zoneAt(zones: Record<string, Zone>, d: DragPayload, x: number, y: number): string | null {
  // the last registered wins (zones drawn later sit on top)
  const ids = Object.keys(zones).filter((id) => zones[id].shows(d) && inside(zones[id].rect, x, y));
  return ids.length ? ids[ids.length - 1] : null;
}

export const useDrag = create<DragState>((set, get) => ({
  drag: null,
  at: null,
  hover: null,
  zones: {},
  start: (d, x, y) => set({ drag: d, at: { x, y }, hover: zoneAt(get().zones, d, x, y) }),
  move: (x, y) => {
    const d = get().drag;
    if (!d) return;
    const hover = zoneAt(get().zones, d, x, y);
    set(hover === get().hover ? { at: { x, y } } : { at: { x, y }, hover });
  },
  end: () => {
    const { drag, at, zones } = get();
    set({ drag: null, at: null, hover: null });
    if (!drag || !at) return false;
    const id = zoneAt(zones, drag, at.x, at.y);
    const z = id ? zones[id] : null;
    if (!z || z.why(drag)) return false;
    z.onDrop(drag);
    return true;
  },
  cancel: () => set({ drag: null, at: null, hover: null }),
  register: (id, z) => set((s) => ({ zones: { ...s.zones, [id]: { ...z, rect: s.zones[id]?.rect ?? null } } })),
  unregister: (id) =>
    set((s) => {
      const zones = { ...s.zones };
      delete zones[id];
      return { zones, hover: s.hover === id ? null : s.hover };
    }),
  setRect: (id, rect) => set((s) => (s.zones[id] ? { zones: { ...s.zones, [id]: { ...s.zones[id], rect } } } : {})),
}));
