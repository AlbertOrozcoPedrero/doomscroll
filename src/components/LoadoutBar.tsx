/**
 * Your bar, the same on every screen (the shop and the night): the friends you follow (round avatars) and your
 * objects (squares), in one line with a divider between them, then each group's empty slots, dashed.
 *
 *   tap      its tooltip (a Popover pointing at it): its picture, name and what it does (ItemTip). At night an
 *            object's tooltip also has "Use on this post" (or why it can't be used on this one). Tap it again, tap
 *            anywhere else, or wait, to close it; tapping another item opens that one's instead.
 *   drag     the one in your hand stays as big as it is in the bar; pulled down out of it, it grows into its picture in
 *            the store, and it shrinks back when it's in the bar again or let go. Slide one sideways to move it within its group; the others make room; letting go saves the new order.
 *            Bar order is the order friends fire in (left to right).
 *   drop     dragging one shows what you can do with it in drop zones under the bar, a little see-through until the
 *            item is over them: "Sell" and what it pays, and for an object where it can be used (at night, or in a pack with posts of
 *            your feed) "Use", each half of the line (it doesn't light up when it can't be used now)
 *            Sold, it bursts into its crowns; used, it flies to the centre first (state/fx.ts)
 *   grows    a growing friend that grew bounces with its new number
 *   fires    when a friend fires in a hand's scoring, its avatar bounces and glows (state/friendPulse)
 */
import { RichText } from './Chips';
import { FONT } from './AnimeText';
import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { haptic } from '../haptics';
import { sound } from '../sound';
import { BASE } from '../game/balance';
import { friendLines, friendTextNow, morningFacts, withObjectNow } from '../game/currently';
import { friendHandle, friendIn, friendText, grownAt, HandFacts, friendOf } from '../game/friends';
import { Buzz, SaveData } from '../game/types';
import { RarityIcon } from './PostLook';
import { objectTexts, packObjectText } from '../game/objectPack';
import { needsNoPost, OBJECT_MAP, objectLabel, objectText } from '../game/objects';
import { RARITY, SCORE_BLUE, SCORE_RED } from '../theme';
import { useFriendPulse } from '../state/friendPulse';
import { BarKind, playFx, rectOf, Spot, useBarPlace, useFx } from '../state/fx';
import { Clout } from './Icons';
import { useHeldPic } from './HeldPic';
import { ItemPic, STORE_PIC } from './ItemPic';
import { Anchor, Popover, tapAnchor, ViewRef } from './Popover';
import { GuideSpot } from './GuideSpot';
import { useGuideSpot } from '../state/guide';
import { sticker, StickerButton } from './Sticker';
import { ItemTip } from './Tip';
import { tr } from '../i18n';

export const MAX_FRIENDS = BASE.friends.slots;
/** the biggest a slot gets (narrow screens get smaller ones, so the whole bar fits on one line) */
const MAX_SIZE = 40;
const GAP = 7;
/** finger movement under this is a tap */
const TAP_SLOP = 6;
/** the drop zones, under the bar: how far below it, and how tall */
const ZONE_GAP = 12;
export const ZONE_H = 60;
/** an item is over them from this far down, to this far */
const ZONE_DY = 34;
const ZONE_END = ZONE_DY + ZONE_H + MAX_SIZE / 2;
/** one dragged down by this much of its size is out of the bar */
const OUT_OF_BAR = 0.6;

/** Where an item dragged `dx` from slot `from` lands, among `n` (one slot per `step`) */
export const dragTarget = (from: number, dx: number, n: number, step = MAX_SIZE + GAP) => Math.max(0, Math.min(n - 1, from + Math.round(dx / step)));

/** The order while dragging: `from` moved to `to` */
export function moved<T>(list: T[], from: number, to: number): T[] {
  if (from === to) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

/** How big each place is and how far apart, `n` of them on one line of a screen `W` wide. The size never depends on how many
 *  there are (a bar that grows would jump): more places than a run starts with sit closer, even over each other. Exported for its test. */
export function barFit(W: number, n: number) {
  const usual = BASE.friends.slots + BASE.objects.slots;
  // (the divider: 1, and one gap more)
  const size = Math.max(28, Math.min(MAX_SIZE, Math.floor((W - 32 - GAP * usual - 1) / usual)));
  return { size, gap: Math.min(GAP, (W - 32 - 1 - n * size) / n) };
}

/** enlarged (a swipe down on the post at night): the biggest one gets, and the room between the two lines */
const BIG_SIZE = 76;
const LINE_GAP = 10;

/** The enlarged bar: only the friends and objects you have, friends on one line and objects on the next, as big as fits.
 *  `extra`: how much taller it is than the usual bar. Null: you have none. Exported for the night and its test. */
export function barBig(W: number, friends: number, objects: number, places: number) {
  const most = Math.max(friends, objects);
  if (!most) return null;
  const small = barFit(W, places).size;
  const size = Math.max(small, Math.min(BIG_SIZE, Math.floor((W - 36) / most) - GAP));
  const gap = Math.min(GAP, (W - 36) / most - size);
  const height = friends && objects ? size * 2 + LINE_GAP : size;
  return { size, gap, height, extra: height - small };
}

/** Your friends and objects the bar shows (unknown ids, and more than there are places, aren't) */
export const inBar = (friends: string[], objects: string[], friendSlots: number, objectSlots: number) => ({
  myFriends: friends.filter(friendOf).slice(0, friendSlots),
  myObjects: objects.filter((id) => OBJECT_MAP[id]).slice(0, objectSlots),
});

/** A friend's border is its rarity's colour */
const FRIEND_BORDER = 3;

/** Is an item dragged `dy` below its place over the drop zones? */
export const isZoneDrop = (dy: number) => dy > ZONE_DY && dy < ZONE_END;

interface Props {
  /** your friends (friends.ts ids) and objects (objects.ts ids), in bar order */
  friends?: string[];
  /** how often each growing friend grew (save.grown) */
  grown?: Record<string, number>;
  objects?: string[];
  /** your run, for what they're worth right now ("currently +6"); at night also `facts`, how the night is going */
  save?: SaveData;
  facts?: () => HandFacts;
  friendSlots?: number;
  objectSlots?: number;
  /** at night: this many friends, from the end, are off (a boss) */
  friendsOff?: number;
  /** one was dragged from one slot to another (save the new order) */
  onMoveFriend?: (from: number, to: number) => void;
  onMoveObject?: (from: number, to: number) => void;
  /** enlarged, and how far it is on its way there (0 the usual bar → 1 enlarged; moved from JS, not natively) */
  big?: boolean;
  grow?: Animated.Value;
  /** where you'd use its objects now, for what they say (missing: the shop, both) */
  where?: 'night' | 'pack';
  /** at night: why this object can't be used on the post on screen (null = it can), and using it. In a pack: on
   * the posts picked (`useLabel`: what its button says) */
  objectWhy?: (id: string, index: number) => string | null;
  /** (false: it couldn't be used after all) */
  onUseObject?: (index: number) => unknown;
  useLabel?: string;
  /** at night, a friend you can ask for something (favours.ts): how many times more (its red badge), why not now (null: you can), and asking it */
  asksLeft?: (id: string) => number;
  askWhy?: (id: string) => string | null;
  onAsk?: (index: number) => unknown;
  /** dragging an object shows "Use" only if it can be used now (default: always, where objects can be used) */
  dragUsable?: boolean;
  /** a place of the screen's own to use an object on (an open pack's posts): one dragged there (`at`: the finger, null: let go
   *  or gone), and let go there (true: it's used). `objectOff`: it can't be used on anything there (default: `objectWhy`) */
  onCarry?: (index: number, at: { x: number; y: number } | null) => void;
  onDropOn?: (index: number, at: { x: number; y: number }) => boolean;
  objectOff?: (index: number) => boolean;
  /** where you can sell: drag one onto "Sell", for this much */
  onSellFriend?: (index: number) => void;
  onSellObject?: (index: number) => void;
  friendSellValue?: (id: string) => number;
  objectSellValue?: (id: string) => number;
}

type Fade = number | Animated.Value | Animated.AnimatedInterpolation<number>;
type Grow = Record<'x' | 'y' | 'scale', Animated.AnimatedInterpolation<number>>;
type Zone = 'sell' | 'use';
type Held = { kind: 'friend' | 'object'; i: number; over: Zone | null } | null;
type Open = { kind: 'friend' | 'object'; i: number; anchor: Anchor } | null;

export function LoadoutBar(props: Props) {
  const { friends = [], grown = {}, objects = [], friendSlots = MAX_FRIENDS, objectSlots = BASE.objects.slots, onMoveFriend, onMoveObject, objectWhy, onUseObject, useLabel = tr('Use on this post') } = props;
  const { width: W } = useWindowDimensions();
  const { myFriends, myObjects } = inBar(friends, objects, friendSlots, objectSlots);
  const n = friendSlots + objectSlots;
  const usual = barFit(W, n);
  const large = barBig(W, myFriends.length, myObjects.length, n);
  const big = !!props.big && !!large;
  const { size, gap } = big ? large : usual;
  const barH = big ? large.height : size;

  const [open, setOpen] = useState<Open>(null);
  // the one being dragged, and the zone it's over
  const [held, setHeld] = useState<Held>(null);
  // the tooltip closes when the bar changes size, and when its item leaves the bar (and at a touch anywhere else: Popover)
  useEffect(() => setOpen(null), [big]);
  const openId = open ? (open.kind === 'friend' ? myFriends[open.i] : myObjects[open.i]) : undefined;
  useEffect(() => {
    if (open && !openId) setOpen(null);
  }, [open, openId]);
  const toggle = (kind: 'friend' | 'object', i: number, anchor: Anchor) => setOpen((o) => (o?.kind === kind && o.i === i ? null : { kind, i, anchor }));

  const f = open?.kind === 'friend' && openId ? friendIn(props.save ?? {}, openId) ?? null : null;
  const o = open?.kind === 'object' && openId ? OBJECT_MAP[openId] : null;
  const save = props.save;
  const facts = f ? (props.facts?.() ?? (save && morningFacts(save))) : undefined;
  const useWhy = (i: number) => (objectWhy ? objectWhy(myObjects[i], i) : null);
  // where its places are on screen (one dragged `d` from its place: where it is now, as big as it is in your hand)
  const row = useRef<ViewRef>(null);
  // (x: from the bar's middle, y: from its top, to the middle of the place)
  const usualPlace = (kind: BarKind, i: number) => {
    const step = usual.size + usual.gap;
    return { x: (kind === 'friend' ? i * step : (friendSlots + i) * step + usual.gap + 1) + usual.size / 2 - (n * step + 1) / 2, y: usual.size / 2 };
  };
  const largePlace = (kind: BarKind, i: number) => {
    const { size: s, gap: g } = large!;
    const count = kind === 'friend' ? myFriends.length : myObjects.length;
    return { x: (i - (count - 1) / 2) * (s + g), y: (kind === 'object' && myFriends.length ? s + LINE_GAP : 0) + s / 2 };
  };
  const placeAt = (kind: BarKind, i: number) => (big ? largePlace(kind, i) : usualPlace(kind, i));
  /** on its way between the usual bar and the enlarged one: laid out where it's going, drawn from where it was */
  const growOf = (kind: BarKind, i: number) => {
    const t = props.grow;
    if (!t || !large) return undefined;
    const a = usualPlace(kind, i);
    const b = largePlace(kind, i);
    const between = (usualV: number, largeV: number) => t.interpolate({ inputRange: [0, 1], outputRange: [usualV, largeV] });
    return big
      ? { x: between(a.x - b.x, 0), y: between(a.y - b.y, 0), scale: between(usual.size / large.size, 1) }
      : { x: between(0, b.x - a.x), y: between(0, b.y - a.y), scale: between(1, large.size / usual.size) };
  };
  // (its empty places don't travel: they fade)
  const settled = props.grow ? (big ? props.grow : props.grow.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })) : 1;
  const spotOf = async (kind: BarKind, i: number, d?: { dx: number; dy: number }): Promise<Spot | null> => {
    const r = await rectOf(row);
    if (!r) return null;
    const p = placeAt(kind, i);
    const at = { x: r.x + r.w / 2 + p.x, y: r.y + (r.h - barH) / 2 + p.y, size };
    return d ? { x: at.x + d.dx, y: at.y + d.dy, size: STORE_PIC } : at;
  };
  useBarPlace(spotOf);
  /** a tap on one: its tooltip. Enlarged, it points at where the bar puts it: a phone can still measure it in the usual bar, where it grew from */
  const tapped = async (kind: BarKind, i: number, measured: Anchor) => {
    const s = big ? await spotOf(kind, i) : null;
    toggle(kind, i, s ? { x: s.x - s.size / 2, y: s.y - s.size / 2, w: s.size, h: s.size } : measured);
  };
  const useIt = (i: number, d?: { dx: number; dy: number }) => playFx({ kind: 'use', id: myObjects[i], from: spotOf('object', i, d), act: () => onUseObject?.(i), bar: i });
  const sellIt = (kind: BarKind, i: number, d: { dx: number; dy: number }) => {
    const id = (kind === 'friend' ? myFriends : myObjects)[i];
    const pays = (kind === 'friend' ? props.friendSellValue : props.objectSellValue)?.(id) ?? 0;
    const sell = () => (kind === 'friend' ? props.onSellFriend?.(i) : props.onSellObject?.(i));
    if (!useFx.getState().on || !pays) return sell();
    void spotOf(kind, i, d).then((from) => {
      if (from) playFx({ kind: 'sell', id, from, n: pays });
      sell();
    });
  };
  /** what a dragged one can be dropped on, left to right */
  const zonesOf = (kind: 'friend' | 'object', i?: number): Zone[] =>
    kind === 'friend' ? (props.onSellFriend ? ['sell'] : []) : [...(props.onSellObject ? ['sell' as const] : []), ...(onUseObject && !(props.dragUsable && i !== undefined && useWhy(i)) ? ['use' as const] : [])];
  /** the zone under one dragged this far from its place (two zones: the half its middle is in) */
  const zoneAt = (kind: 'friend' | 'object', i: number, dx: number, dy: number): Zone | null => {
    const zones = zonesOf(kind, i);
    const at = placeAt(kind, i);
    // (enlarged, it has further to go: the lines under it, and its own size)
    const further = big ? barH - at.y - usual.size / 2 : 0;
    if (!zones.length || !isZoneDrop(dy - further)) return null;
    return zones[at.x + dx < 0 ? 0 : zones.length - 1];
  };
  /** what a group needs for dragging its items onto the zones */
  const drops = (kind: 'friend' | 'object') => ({
    droppable: zonesOf(kind).length > 0,
    zoneAt: (i: number, dx: number, dy: number) => zoneAt(kind, i, dx, dy),
    onZone: (i: number, z: Zone, d: { dx: number; dy: number }) => {
      if (z === 'use') return useWhy(i) ? sound('cant') : useIt(i, d);
      return sellIt(kind, i, d);
    },
    onHeld: (i: number | null, over: Zone | null) => {
      if (i !== null) setOpen(null);
      setHeld(i === null ? null : { kind, i, over });
    },
    onCarry: kind === 'object' ? props.onCarry : undefined,
    onDropOn: kind === 'object' && props.onDropOn ? (i: number, at: { x: number; y: number }, d: { dx: number; dy: number }) => props.onDropOn!(i, at) && (useIt(i, d), true) : undefined,
  });
  const friendDim = props.friendsOff ? (_id: string, i: number) => i >= myFriends.length - props.friendsOff! : undefined;
  const objectDim = props.objectOff ? (_id: string, i: number) => props.objectOff!(i) : objectWhy ? (id: string, i: number) => objectWhy(id, i) !== null : undefined;
  /** the empty slots under a group's items: seen while one is out of its place (dragged, or still flying in) */
  const under = (kind: BarKind, ids: string[], slots: number, dim?: (id: string, i: number) => boolean) =>
    Array.from({ length: big ? ids.length : slots }, (_, i) => {
      // (a dimmed item is see-through: its slot only shows while one of its group is dragged)
      const shows = i < ids.length && (held?.kind === kind || !dim?.(ids[i], i));
      return <View key={`${kind}-${i}`} style={[styles.slot, { width: size, height: size, marginHorizontal: gap / 2, borderRadius: kind === 'friend' ? size / 2 : 9 }, !shows && styles.hidden]} testID={shows ? `${kind}-under-${i}` : undefined} />;
    });
  // (enlarged: what sends the objects to a line of their own)
  const lineBreak = { width: '100%' as const, height: myFriends.length && myObjects.length ? LINE_GAP : 0 };
  const heldId = held && (held.kind === 'friend' ? myFriends : myObjects)[held.i];
  const asks = f?.target.kind === 'favour' && props.onAsk;
  const cantAsk = f && asks ? props.askWhy?.(f.id) ?? null : null;
  const blocked = o && open && objectWhy ? objectWhy(o.id, open.i) : null;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      {/* (before the bar: the item you drag goes over it) */}
      {held && heldId && (
        <View style={[styles.zones, { top: barH + ZONE_GAP }]} pointerEvents="none">
          {zonesOf(held.kind, held.i).map((z) =>
            z === 'sell' ? (
              <View key={z} style={[styles.half, zoneStyles.zone, zoneStyles.sell, held.over === z && zoneStyles.sellOver]} testID="sell-zone">
                <Text style={zoneStyles.zoneText}>{tr('Sell')}</Text>
                <Clout size={20} />
                <Text style={zoneStyles.zoneText}>{(held.kind === 'friend' ? props.friendSellValue : props.objectSellValue)?.(heldId)}</Text>
              </View>
            ) : (
              <View key={z} style={[styles.half, zoneStyles.zone, zoneStyles.use, held.over === z && !useWhy(held.i) && zoneStyles.useOver]} testID="use-zone">
                <Text style={zoneStyles.zoneText}>{tr('Use')}</Text>
              </View>
            ),
          )}
        </View>
      )}
      <View ref={row} collapsable={false} style={[styles.row, big && styles.lines]} pointerEvents="box-none" testID="loadout-bar">
        <Animated.View style={[StyleSheet.absoluteFill, styles.row, big && styles.lines, { opacity: settled }]} pointerEvents="none">
          {under('friend', myFriends, friendSlots, friendDim)}
          <View style={big ? lineBreak : { width: 1, marginHorizontal: gap / 2 }} />
          {under('object', myObjects, objectSlots, objectDim)}
        </Animated.View>
        <Group
          kind="friend"
          ids={myFriends}
          slots={big ? 0 : friendSlots}
          growOf={(i) => growOf('friend', i)}
          settled={settled}
          size={size}
          gap={gap}
          grown={grown}
          buzz={save?.buzz}
          asksLeft={props.asksLeft}
          openIndex={open?.kind === 'friend' ? open.i : null}
          dim={friendDim}
          onTap={(i, a) => void tapped('friend', i, a)}
          onMove={onMoveFriend}
          {...drops('friend')}
        />
        <Animated.View style={big ? lineBreak : [styles.divider, { height: size, marginHorizontal: gap / 2, opacity: settled }]} />
        <Group
          kind="object"
          ids={myObjects}
          slots={big ? 0 : objectSlots}
          growOf={(i) => growOf('object', i)}
          settled={settled}
          size={size}
          gap={gap}
          openIndex={open?.kind === 'object' ? open.i : null}
          dim={objectDim}
          onTap={(i, a) => void tapped('object', i, a)}
          onMove={onMoveObject}
          {...drops('object')}
        />
      </View>
      {/* its tooltip: points at it; a tap anywhere else closes it */}
      <Popover anchor={open && (f || o) ? open.anchor : null} onClose={() => setOpen(null)} prefer="below" testID="loadout-tip">
        {f && <ItemTip id={f.id} title={friendHandle(f)} lines={friendLines(f, facts ? friendTextNow(f, { ...facts, grown }, { night: !!props.facts, last: save?.lastObject }) : friendText(f, grown))} note={RARITY[f.rarity].label} noteColor={RARITY[f.rarity].color} testID={`friend-info-${f.id}`}>
          {asks && open && (cantAsk ? (
            <View style={styles.why} testID="ask-why"><RichText text={cantAsk} size={13} color="#c9c1e6" center /></View>
          ) : (
            <StickerButton
              size="s"
              label={tr('Ask')}
              onPress={() => {
                const i = open.i;
                setOpen(null);
                asks(i);
              }}
              testID={`ask-friend-${open.i}`}
            />
          ))}
        </ItemTip>}
        {o && open && (
          <GuideSpot id={onUseObject && !blocked ? 'use' : null}>
          <ItemTip id={o.id} title={objectLabel(o)} lines={(props.where === 'night' ? [{ text: objectText(o) }] : props.where === 'pack' ? [{ text: packObjectText(o, BASE) }] : objectTexts(o, BASE)).map((l) => (save ? { ...l, text: withObjectNow(o, save, l.text) } : l))} testID={`object-info-${o.id}`}>
            {onUseObject &&
              (blocked ? (
                <View style={styles.why} testID="object-why"><RichText text={blocked} size={13} color="#c9c1e6" center /></View>
              ) : (
                <StickerButton
                  size="s"
                  label={needsNoPost(o.gives) ? tr('Use') : useLabel}
                  onPress={() => {
                    const i = open.i;
                    setOpen(null);
                    useIt(i);
                  }}
                  testID={`use-object-${open.i}`}
                />
              ))}
          </ItemTip>
          </GuideSpot>
        )}
      </Popover>
    </View>
  );
}

/** One group of the bar (friends or objects): its items, sortable, then its empty slots */
function Group({ kind, ids, slots, growOf, settled, size, gap, grown, buzz, asksLeft, openIndex, dim, onTap, onMove, droppable, zoneAt, onZone, onHeld, onCarry, onDropOn }: {
  kind: 'friend' | 'object';
  ids: string[];
  slots: number;
  /** on its way to the enlarged bar, or back: how each one is drawn, and the empty slots' opacity */
  growOf: (i: number) => Grow | undefined;
  settled: Fade;
  size: number;
  gap: number;
  grown?: Record<string, number>;
  /** the friends that are Hyped, Trending or Viral */
  buzz?: Record<string, Buzz>;
  /** how many favours each can still be asked for */
  asksLeft?: (id: string) => number;
  openIndex: number | null;
  dim?: (id: string, i: number) => boolean;
  onTap: (i: number, anchor: Anchor) => void;
  onMove?: (from: number, to: number) => void;
  /** it can be dropped on something (sell, use): which one is under it, what that does, and the one being held */
  droppable: boolean;
  zoneAt: (i: number, dx: number, dy: number) => Zone | null;
  onZone: (i: number, zone: Zone, d: { dx: number; dy: number }) => void;
  onHeld: (i: number | null, over: Zone | null) => void;
  onCarry?: (i: number, at: { x: number; y: number } | null) => void;
  onDropOn?: (i: number, at: { x: number; y: number }, d: { dx: number; dy: number }) => boolean;
}) {
  const keys = ids.map((id, i) => `${id}-${ids.slice(0, i).filter((x) => x === id).length}`);
  const [held, setHeld] = useState<{ key: string; dx: number; dy: number } | null>(null);
  const from = held ? keys.indexOf(held.key) : -1;
  const drag = held && from >= 0 ? { from, dx: held.dx, dy: held.dy } : null;
  // the one in your hand left the bar (nobody lets go of it then): nothing is held any more
  const gone = !!held && from < 0;
  useEffect(() => {
    if (!gone) return;
    setHeld(null);
    onHeld(null, null);
  }, [gone]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = size + gap;
  const over = drag && zoneAt(drag.from, drag.dx, drag.dy);
  const target = drag && !over ? dragTarget(drag.from, drag.dx, ids.length, step) : null;
  // (it vibrates at each new place, and as it goes over a zone)
  const spot = drag ? (over ?? target) : null;
  const spotWas = useRef(spot);
  useEffect(() => {
    if (spot !== null && spotWas.current !== null && spot !== spotWas.current) haptic('over');
    spotWas.current = spot;
  }, [spot]);
  // where each one goes while one is dragged (they stay in their order on screen and slide there)
  const order = drag && target !== null ? moved(ids.map((_, i) => i), drag.from, target) : ids.map((_, i) => i);
  const round = kind === 'friend';
  const slotStyle = { width: size, height: size, borderRadius: round ? size / 2 : 9 };
  return (
    <>
      {ids.map((id, i) => {
        const dragging = drag?.from === i;
        return (
          <Item
            key={keys[i]}
            index={i}
            step={step}
            grow={growOf(i)}
            testID={round ? `friend-${id}` : `object-${i}`}
            glowID={round ? `friend-glow-${i}` : undefined}
            pulseId={round ? id : undefined}
            buzz={round ? buzz?.[id] : undefined}
            asks={round ? asksLeft?.(id) : undefined}
            place={`${kind}-${i}`}
            grew={round && friendOf(id).grows && !friendOf(id).every ? grownAt(friendOf(id), grown?.[id] ?? 0) : undefined}
            grewColor={round && friendOf(id).side === 'like' ? SCORE_RED : SCORE_BLUE}
            label={round ? friendHandle(friendOf(id)) : objectLabel(OBJECT_MAP[id])}
            style={[styles.slot, slotStyle, styles.filled, round && { borderWidth: FRIEND_BORDER, borderColor: RARITY[friendOf(id).rarity].color }, openIndex === i && (round ? styles.openFriend : styles.open), dim?.(id, i) && styles.dim]}
            // (inside its border)
            id={id}
            size={size}
            pic={<ItemPic id={id} size={size - (round ? FRIEND_BORDER : 2) * 2} radius={round ? size / 2 - FRIEND_BORDER : 7} />}
            // the dragged one stays under the finger while the others slide over to make room
            shift={dragging ? { x: drag!.dx, y: droppable ? Math.max(0, drag!.dy) : 0 } : { x: 0, y: 0 }}
            offset={dragging ? 0 : (order.indexOf(i) - i) * step}
            lifted={dragging}
            movable={!!onMove || droppable}
            onTap={(a) => onTap(i, a)}
            onDrag={(dx, dy, at) => {
              if (!onMove && !droppable) return;
              setHeld({ key: keys[i], dx, dy });
              const over = zoneAt(i, dx, dy);
              onHeld(i, over);
              onCarry?.(i, over ? null : at);
            }}
            onDrop={(dx, dy, at) => {
              setHeld(null);
              onHeld(null, null);
              const zone = zoneAt(i, dx, dy);
              if (zone) return (onZone(i, zone, { dx, dy: Math.max(0, dy) }), true);
              const used = !!at && onDropOn?.(i, at, { dx, dy });
              onCarry?.(i, null);
              if (used) return true;
              const to = dragTarget(i, dx, ids.length, step);
              if (to !== i) onMove?.(i, to);
            }}
          />
        );
      })}
      {Array.from({ length: Math.max(0, slots - ids.length) }, (_, k) => (
        <Animated.View key={`empty-${k}`} style={[styles.slot, slotStyle, { marginHorizontal: gap / 2, opacity: settled }]} testID={`${kind}-slot-${ids.length + k}`} />
      ))}
    </>
  );
}

/** One friend or object: tap for its tooltip, drag to move it (or down to sell it); a friend bounces when it fires */
function Item(p: {
  testID: string;
  glowID?: string;
  pulseId?: string;
  buzz?: Buzz;
  /** favours you can still ask it for: a red badge, as a phone's notifications (none left: no badge) */
  asks?: number;
  /** its place in the bar (state/fx.ts: something flying into it, or out of it) */
  place: string;
  /** a growing friend: what it's at */
  grew?: number;
  grewColor?: string;
  label: string;
  style: object;
  pic: ReactNode;
  id: string;
  /** how big it is in the bar */
  size: number;
  shift: { x: number; y: number };
  /** making room for one being dragged: how far it slides (animated) */
  offset: number;
  /** its place in the group, and how far apart places are (a new place: it slides there from where it was) */
  index: number;
  step: number;
  lifted: boolean;
  /** dragging it does something */
  movable: boolean;
  /** on its way to the enlarged bar, or back */
  grow?: Grow;
  /** where it is (for its tooltip to point at) */
  onTap: (anchor: Anchor) => void;
  /** (`at`: the finger on screen; null: it was taken away) */
  onDrag: (dx: number, dy: number, at: { x: number; y: number }) => void;
  onDrop: (dx: number, dy: number, at: { x: number; y: number } | null) => boolean | void;
}) {
  // the latest callbacks (the responder is made once)
  const cb = useRef(p);
  cb.current = p;
  // where it's drawn, from its place: under the finger, or on its way to its place (making room for another, let go,
  // or moved to a new place: it carries on from where it was drawn, never jumps). One value, moved from JS only: with
  // the finger's part outside it, a phone could keep drawing it where it was let go
  const at = useRef(new Animated.ValueXY({ x: p.offset, y: 0 })).current;
  const index = useRef(p.index);
  useLayoutEffect(() => {
    const places = p.index - index.current;
    index.current = p.index;
    if (p.lifted) return at.setValue(p.shift);
    if (places) at.stopAnimation((v) => at.setValue({ x: v.x - places * p.step, y: v.y }));
    Animated.spring(at, { toValue: { x: p.offset, y: 0 }, speed: 22, bounciness: 6, useNativeDriver: false }).start();
  }, [p.index, p.offset, p.shift.x, p.shift.y, p.lifted, p.step, at]); // eslint-disable-line react-hooks/exhaustive-deps
  const held = useHeldPic({ id: p.id, lifted: p.lifted && p.shift.y > p.size * OUT_OF_BAR, size: p.size, box: { width: p.size, height: p.size } });
  const ref = useRef<ViewRef>(null);
  const tap = () => {
    haptic('tap');
    tapAnchor(ref, (a) => cb.current.onTap(a));
  };
  useGuideSpot(p.place === 'object-0' ? 'object' : null, ref);
  const moving = useRef(false);
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > TAP_SLOP || Math.abs(g.dy) > TAP_SLOP,
      // once it's moving, nothing else gets to steal the finger
      onPanResponderTerminationRequest: () => !moving.current,
      onPanResponderGrant: () => {
        moving.current = false;
      },
      onPanResponderMove: (_e, g) => {
        if (!moving.current && Math.abs(g.dx) <= TAP_SLOP && Math.abs(g.dy) <= TAP_SLOP) return;
        if (!moving.current && cb.current.movable) haptic('lift');
        moving.current = true;
        cb.current.onDrag(g.dx, g.dy, { x: g.moveX, y: g.moveY });
      },
      onPanResponderRelease: (_e, g) => {
        if (moving.current) {
          const gone = cb.current.onDrop(g.dx, g.dy, { x: g.moveX, y: g.moveY });
          if (cb.current.movable) haptic('drop', gone ? null : 'drop');
        } else tap();
        moving.current = false;
      },
      onPanResponderTerminate: () => {
        if (moving.current) cb.current.onDrop(0, 0, null);
        moving.current = false;
      },
    }),
  ).current;

  // a friend fires: a bounce and a glow ring (and the cash out's "+X" under it: where it is, kept up to date)
  const fired = useFriendPulse((s) => (p.pulseId ? s.count[p.pulseId] ?? 0 : 0));
  const placeMe = () => {
    const id = p.pulseId;
    if (id) void rectOf(ref).then((r) => r && useFriendPulse.getState().place(id, r));
  };
  const asked = useFriendPulse((s) => s.asked);
  useEffect(() => {
    if (asked) placeMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);
  // (being used, or still on its way here: the fx layer draws it)
  const away = useFx((s) => !!s.away[p.place]);
  // (something landed in its place: not the count of a place it moves to)
  const landings = useFx((s) => s.landed[p.place] ?? 0);
  const [landed, setLanded] = useState(0);
  const at0 = useRef({ place: p.place, n: landings });
  useEffect(() => {
    const was = at0.current;
    at0.current = { place: p.place, n: landings };
    if (was.place === p.place && landings > was.n) setLanded((n) => n + 1);
  }, [landings, p.place]);
  const pop = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    placeMe();
    pop.setValue(0);
    Animated.timing(pop, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [fired, landed, pop]);
  // it grew: its new number pops out of it
  const grow = useRef(new Animated.Value(0)).current;
  const grewWas = useRef(p.grew);
  useEffect(() => {
    const was = grewWas.current;
    grewWas.current = p.grew;
    if (p.grew === undefined || was === undefined || p.grew <= was) return;
    pop.setValue(0);
    Animated.timing(pop, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 1300, useNativeDriver: true }).start();
  }, [p.grew, pop, grow]);
  const scale = pop.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.35, 1] });
  const ring = pop.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] });

  return (
    <Animated.View
      {...pan.panHandlers}
      ref={ref}
      collapsable={false}
      onAccessibilityTap={tap}
      accessible
      accessibilityRole="button"
      accessibilityLabel={p.label}
      accessibilityHint={tr('Tap for what it does; drag to move it')}
      testID={p.testID}
      onLayout={placeMe}
      // (half the gap each side, as a margin: it can be less than 0)
      style={{ marginHorizontal: (p.step - p.size) / 2, zIndex: p.lifted || held.out ? 2 : 1, opacity: away ? 0 : 1, transform: [...(p.grow ? [{ translateX: p.grow.x }, { translateY: p.grow.y }] : []), { translateX: at.x }, { translateY: at.y }, ...(p.grow ? [{ scale: p.grow.scale }] : [])] }}
    >
      {/* (its bounce runs natively: on a view of its own) */}
      <Animated.View pointerEvents="none" style={[p.style, held.out && styles.hidden, { transform: [{ scale }] }]}>
        {p.glowID && <Animated.View pointerEvents="none" style={[styles.glow, { opacity: ring }]} testID={p.glowID} />}
        {p.pic}
        {p.buzz && <RarityIcon rarity={p.buzz} size={17} style={styles.buzz} testID={`buzz-${p.id}`} />}
        {!!p.asks && <View style={styles.asks} testID={`asks-${p.id}`}><Text style={styles.asksText}>{p.asks}</Text></View>}
      </Animated.View>
      {held.pic}
      {p.grew !== undefined && (
        <Animated.View pointerEvents="none" style={[styles.grew, { top: p.size - 4, opacity: grow.interpolate({ inputRange: [0, 0.08, 0.8, 1], outputRange: [0, 1, 1, 0] }), transform: [{ scale: grow.interpolate({ inputRange: [0, 0.12, 0.22, 1], outputRange: [0.3, 1.3, 1, 1] }) }] }]}>
          <View style={[styles.grewPill, { backgroundColor: p.grewColor }]}>
            <Text style={styles.grewText} numberOfLines={1} testID={`grew-${p.id}`}>+{p.grew}</Text>
          </View>
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** a drop zone: a little see-through until something is over it */
export const zoneStyles = StyleSheet.create({
  zone: { ...sticker, borderRadius: 17, borderStyle: 'dashed', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, opacity: 0.8 },
  sell: { backgroundColor: '#5a1238' },
  sellOver: { opacity: 1, borderStyle: 'solid', backgroundColor: '#ff2d55', transform: [{ scale: 1.03 }] },
  use: { backgroundColor: '#12385a' },
  useOver: { opacity: 1, borderStyle: 'solid', backgroundColor: SCORE_BLUE, transform: [{ scale: 1.03 }] },
  zoneText: { color: '#fff', fontFamily: FONT.black, fontSize: 19 },
});

const styles = StyleSheet.create({
  wrap: { zIndex: 20 },
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  lines: { flexWrap: 'wrap' },
  slot: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', borderStyle: 'dashed', backgroundColor: 'rgba(14,10,28,0.35)', alignItems: 'center', justifyContent: 'center' },
  filled: { borderStyle: 'solid', borderColor: '#ffffff', backgroundColor: 'rgba(40,28,80,0.9)' },
  open: { borderColor: '#ffcc33' },
  // (gold is a Legend's border)
  openFriend: { borderColor: '#ffffff' },
  dim: { opacity: 0.55 },
  hidden: { opacity: 0 },
  // (wider than the friend: a long number stays on one line)
  grew: { position: 'absolute', left: -40, right: -40, alignItems: 'center' },
  grewPill: { borderRadius: 9, borderWidth: 2, borderColor: '#fff', paddingHorizontal: 6 },
  grewText: { color: '#fff', fontFamily: FONT.black, fontSize: 14, lineHeight: 19 },
  glow: { position: 'absolute', top: -7, left: -7, right: -7, bottom: -7, borderRadius: 999, borderWidth: 3, borderColor: '#ffe066', backgroundColor: 'rgba(255,224,102,0.18)' },
  // (over its border: the corner of the round picture)
  buzz: { position: 'absolute', right: -FRIEND_BORDER - 2, bottom: -FRIEND_BORDER - 2 },
  // (the other corner)
  asks: { position: 'absolute', right: -FRIEND_BORDER - 3, top: -FRIEND_BORDER - 3, minWidth: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: '#ffffff', backgroundColor: '#ff2d3f', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  asksText: { color: '#ffffff', fontFamily: FONT.black, fontSize: 11, lineHeight: 14 },
  divider: { width: 1, backgroundColor: 'rgba(255,255,255,0.25)' },
  zones: { position: 'absolute', left: 0, right: 0, height: ZONE_H, flexDirection: 'row', gap: 12 },

  half: { flex: 1 },
  why: { alignItems: 'center' },
});
