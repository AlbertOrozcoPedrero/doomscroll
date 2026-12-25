/**
 * Your bar, the same on every screen (the shop and the night): the friends you follow (round avatars) and your
 * objects (squares), in one line with a divider between them, then each group's empty slots, dashed.
 *
 *   tap      its tooltip (a Popover pointing at it): its picture, name and what it does (ItemTip). At night an
 *            object's tooltip also has "Use on this post" (or why it can't be used on this one). Tap it again, tap
 *            anywhere else, or wait, to close it; tapping another item opens that one's instead.
 *   drag     slide one sideways to move it within its group; the others make room; letting go saves the new order.
 *            Bar order is the order friends fire in (left to right).
 *   sell     where selling is allowed (the shop), drag one down off the bar: "Sell +N" shows, letting go sells it
 *   fires    when a friend fires in a hand's scoring, its avatar bounces and glows (state/friendPulse)
 */
import { FONT } from './AnimeText';
import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { BASE } from '../game/balance';
import { FRIEND_MAP, friendHandle, friendText } from '../game/friends';
import { needsNoPost, OBJECT_MAP, objectLabel, objectText } from '../game/objects';
import { useFriendPulse } from '../state/friendPulse';
import { RichText } from './Chips';
import { ItemPic } from './ItemPic';
import { Anchor, measureOrNull, Popover, ViewRef } from './Popover';

export const MAX_FRIENDS = BASE.friends.slots;
/** the biggest a slot gets (narrow screens get smaller ones, so the whole bar fits on one line) */
const MAX_SIZE = 40;
const GAP = 7;
/** finger movement under this is a tap */
const TAP_SLOP = 6;
/** dragged this far down: let go to sell */
const SELL_DY = 44;
const TIP_MS = 6000;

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

/** Is a drag that ended `dy` below where it started a sell? */
export const isSellDrop = (dy: number) => dy > SELL_DY;

/** The tooltip for a friend or an object, everywhere: its picture, its name, what it does (and any actions) */
export function ItemTip({ id, title, text, children, testID, bare }: { /** the friend's or object's alias: its picture */ id: string; title: string; text: string; children?: ReactNode; testID?: string; bare?: boolean }) {
  return (
    // (`bare`: inside a Popover, which draws its own box)
    <View style={[styles.tip, bare && styles.tipBare]} testID={testID}>
      <View style={styles.tipTop}>
        <ItemPic id={id} size={44} radius={FRIEND_MAP[id] ? 22 : 9} />
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={styles.tipName} numberOfLines={1}>{title}</Text>
          <RichText text={text} color="#fff" size={13} iconTypes />
        </View>
      </View>
      {children}
    </View>
  );
}

interface Props {
  /** your friends (friends.ts ids) and objects (objects.ts ids), in bar order */
  friends?: string[];
  /** how often each growing friend grew (save.grown) */
  grown?: Record<string, number>;
  objects?: string[];
  friendSlots?: number;
  objectSlots?: number;
  /** one was dragged from one slot to another (save the new order) */
  onMoveFriend?: (from: number, to: number) => void;
  onMoveObject?: (from: number, to: number) => void;
  /** at night: why this object can't be used on the post on screen (null = it can), and using it. In a pack: on
   * the posts picked (`useLabel`: what its button says) */
  objectWhy?: (id: string, index: number) => string | null;
  onUseObject?: (index: number) => void;
  useLabel?: string;
  /** in the shop: drag one down off the bar to sell it, for this much */
  onSellFriend?: (index: number) => void;
  onSellObject?: (index: number) => void;
  friendSellValue?: (id: string) => number;
  objectSellValue?: (id: string) => number;
}

type Open = { kind: 'friend' | 'object'; i: number; anchor: Anchor | null } | null;

export function LoadoutBar(props: Props) {
  const { friends = [], grown = {}, objects = [], friendSlots = MAX_FRIENDS, objectSlots = BASE.objects.slots, onMoveFriend, onMoveObject, objectWhy, onUseObject, useLabel = 'Use on this post' } = props;
  const { width: W } = useWindowDimensions();
  const myFriends = friends.filter((id) => FRIEND_MAP[id]).slice(0, friendSlots);
  const myObjects = objects.filter((id) => OBJECT_MAP[id]).slice(0, objectSlots);
  // every slot on one line: as big as fits (the divider takes one gap more)
  const n = friendSlots + objectSlots;
  const size = Math.max(28, Math.min(MAX_SIZE, Math.floor((W - 32 - GAP * n - 1) / n)));

  const [open, setOpen] = useState<Open>(null);
  // the tooltip closes on its own, and when its item leaves the bar
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setOpen(null), TIP_MS);
    return () => clearTimeout(t);
  }, [open]);
  const openId = open ? (open.kind === 'friend' ? myFriends[open.i] : myObjects[open.i]) : undefined;
  useEffect(() => {
    if (open && !openId) setOpen(null);
  }, [open, openId]);
  const toggle = (kind: 'friend' | 'object', i: number, anchor: Anchor | null) => setOpen((o) => (o?.kind === kind && o.i === i ? null : { kind, i, anchor }));
  // (not measured: under the middle of the bar)
  const fallback: Anchor = { x: W / 2 - size / 2, y: 60, w: size, h: size };

  const f = open?.kind === 'friend' && openId ? FRIEND_MAP[openId] : null;
  const o = open?.kind === 'object' && openId ? OBJECT_MAP[openId] : null;
  const blocked = o && open && objectWhy ? objectWhy(o.id, open.i) : null;

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.row} pointerEvents="box-none" testID="loadout-bar">
        <Group
          kind="friend"
          ids={myFriends}
          slots={friendSlots}
          size={size}
          openIndex={open?.kind === 'friend' ? open.i : null}
          onTap={(i, a) => toggle('friend', i, a)}
          onMove={onMoveFriend}
          onSell={props.onSellFriend}
          sellValue={props.friendSellValue}
        />
        <View style={[styles.divider, { height: size }]} />
        <Group
          kind="object"
          ids={myObjects}
          slots={objectSlots}
          size={size}
          openIndex={open?.kind === 'object' ? open.i : null}
          dim={objectWhy ? (id, i) => objectWhy(id, i) !== null : undefined}
          onTap={(i, a) => toggle('object', i, a)}
          onMove={onMoveObject}
          onSell={props.onSellObject}
          sellValue={props.objectSellValue}
        />
      </View>
      {/* its tooltip: points at it; a tap anywhere else closes it */}
      <Popover anchor={open && (f || o) ? open.anchor ?? fallback : null} onClose={() => setOpen(null)} prefer="below" testID="loadout-tip">
        {f && <ItemTip bare id={f.id} title={friendHandle(f)} text={friendText(f, grown)} testID={`friend-info-${f.id}`} />}
        {o && open && (
          <ItemTip bare id={o.id} title={objectLabel(o)} text={objectText(o)} testID={`object-info-${o.id}`}>
            {onUseObject &&
              (blocked ? (
                <Text style={styles.why} testID="object-why">{blocked}</Text>
              ) : (
                <Pressable
                  style={styles.use}
                  onPress={() => {
                    const i = open.i;
                    setOpen(null);
                    onUseObject(i);
                  }}
                  testID={`use-object-${open.i}`}
                >
                  <Text style={styles.useText}>{needsNoPost(o.gives) ? 'Use' : useLabel}</Text>
                </Pressable>
              ))}
          </ItemTip>
        )}
      </Popover>
    </View>
  );
}

/** One group of the bar (friends or objects): its items, sortable, then its empty slots */
function Group({ kind, ids, slots, size, openIndex, dim, onTap, onMove, onSell, sellValue }: {
  kind: 'friend' | 'object';
  ids: string[];
  slots: number;
  size: number;
  openIndex: number | null;
  dim?: (id: string, i: number) => boolean;
  onTap: (i: number, anchor: Anchor | null) => void;
  onMove?: (from: number, to: number) => void;
  onSell?: (i: number) => void;
  sellValue?: (id: string) => number;
}) {
  const [drag, setDrag] = useState<{ from: number; dx: number; dy: number } | null>(null);
  const step = size + GAP;
  const selling = !!drag && !!onSell && isSellDrop(drag.dy);
  const target = drag && !selling ? dragTarget(drag.from, drag.dx, ids.length, step) : null;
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
            key={`${id}-${ids.slice(0, i).filter((x) => x === id).length}`}
            index={i}
            step={step}
            testID={round ? `friend-${id}` : `object-${i}`}
            glowID={round ? `friend-glow-${i}` : undefined}
            pulseId={round ? id : undefined}
            label={round ? friendHandle(FRIEND_MAP[id]) : objectLabel(OBJECT_MAP[id])}
            style={[styles.slot, slotStyle, styles.filled, openIndex === i && styles.open, dim?.(id, i) && styles.dim]}
            // (inside its border)
            pic={<ItemPic id={id} size={size - 4} radius={round ? (size - 4) / 2 : 7} />}
            // the dragged one stays under the finger while the others slide over to make room
            shift={dragging ? { x: drag!.dx, y: onSell ? Math.max(0, drag!.dy) : 0 } : { x: 0, y: 0 }}
            offset={dragging ? 0 : (order.indexOf(i) - i) * step}
            lifted={dragging}
            sellLabel={dragging && selling && sellValue ? `Sell +${sellValue(id)}` : null}
            onTap={(a) => onTap(i, a)}
            onDrag={(dx, dy) => (onMove || onSell ? setDrag({ from: i, dx, dy }) : undefined)}
            onDrop={(dx, dy) => {
              setDrag(null);
              if (onSell && isSellDrop(dy)) return onSell(i);
              const to = dragTarget(i, dx, ids.length, step);
              if (to !== i) onMove?.(i, to);
            }}
          />
        );
      })}
      {Array.from({ length: Math.max(0, slots - ids.length) }, (_, k) => (
        <View key={`empty-${k}`} style={[styles.slot, slotStyle]} testID={`${kind}-slot-${ids.length + k}`} />
      ))}
    </>
  );
}

/** One friend or object: tap for its tooltip, drag to move it (or down to sell it); a friend bounces when it fires */
function Item(p: {
  testID: string;
  glowID?: string;
  pulseId?: string;
  label: string;
  style: object;
  pic: ReactNode;
  shift: { x: number; y: number };
  /** making room for one being dragged: how far it slides (animated) */
  offset: number;
  /** its place in the group, and how far apart places are (a new place: it slides there from where it was) */
  index: number;
  step: number;
  lifted: boolean;
  sellLabel: string | null;
  /** where it is (for its tooltip to point at) */
  onTap: (anchor: Anchor | null) => void;
  onDrag: (dx: number, dy: number) => void;
  onDrop: (dx: number, dy: number) => void;
}) {
  // the latest callbacks (the responder is made once)
  const cb = useRef(p);
  cb.current = p;
  // where it's drawn = its place + slide + the finger's shift. Let go (or moved to a new place): it carries on from
  // where it was drawn and springs into its place, never jumps
  const slide = useRef(new Animated.ValueXY({ x: p.offset, y: 0 })).current;
  const was = useRef({ index: p.index, shift: p.shift, to: p.offset });
  useLayoutEffect(() => {
    const w = was.current;
    was.current = { index: p.index, shift: p.shift, to: p.offset };
    if (p.lifted) return; // (under the finger: the shift moves it)
    const moved = w.index !== p.index || w.shift.x !== p.shift.x || w.shift.y !== p.shift.y;
    if (moved) slide.setValue({ x: w.to + w.shift.x - (p.index - w.index) * p.step - p.shift.x, y: w.shift.y - p.shift.y });
    Animated.spring(slide, { toValue: { x: p.offset, y: 0 }, speed: 22, bounciness: 6, useNativeDriver: true }).start();
  }, [p.index, p.offset, p.shift.x, p.shift.y, p.lifted, p.step, slide]);
  const ref = useRef<ViewRef>(null);
  const tap = () => measureOrNull(ref, (a) => cb.current.onTap(a));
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
        moving.current = true;
        cb.current.onDrag(g.dx, g.dy);
      },
      onPanResponderRelease: (_e, g) => {
        if (moving.current) cb.current.onDrop(g.dx, g.dy);
        else tap();
        moving.current = false;
      },
      onPanResponderTerminate: () => {
        if (moving.current) cb.current.onDrop(0, 0);
        moving.current = false;
      },
    }),
  ).current;

  // a friend fires: a bounce and a glow ring (and the cash out's "+X" under it: where it is, kept up to date)
  const fired = useFriendPulse((s) => (p.pulseId ? s.count[p.pulseId] ?? 0 : 0));
  const placeMe = () => {
    const id = p.pulseId;
    if (id) ref.current?.measureInWindow?.((x: number, y: number, w: number, h: number) => w > 0 && useFriendPulse.getState().place(id, { x, y, w, h }));
  };
  const asked = useFriendPulse((s) => s.asked);
  useEffect(() => {
    if (asked) placeMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);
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
  }, [fired, pop]);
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
      accessibilityHint="Tap for what it does; drag to move it"
      testID={p.testID}
      onLayout={placeMe}
      style={[p.style, p.lifted && styles.lifted, { zIndex: p.lifted ? 2 : 1, transform: [{ translateX: slide.x }, { translateY: slide.y }, { translateX: p.shift.x }, { translateY: p.shift.y }, { scale: p.lifted ? 1.12 : scale }] }]}
    >
      {p.glowID && <Animated.View pointerEvents="none" style={[styles.glow, { opacity: ring }]} testID={p.glowID} />}
      {p.pic}
      {p.sellLabel && (
        <View style={styles.sell} pointerEvents="none">
          <Text style={styles.sellText} numberOfLines={1}>{p.sellLabel}</Text>
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 20 },
  row: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: GAP },
  slot: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)', borderStyle: 'dashed', backgroundColor: 'rgba(14,10,28,0.35)', alignItems: 'center', justifyContent: 'center' },
  filled: { borderStyle: 'solid', borderColor: '#ffffff', backgroundColor: 'rgba(40,28,80,0.9)' },
  open: { borderColor: '#ffcc33' },
  dim: { opacity: 0.55 },
  lifted: { shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  glow: { position: 'absolute', top: -7, left: -7, right: -7, bottom: -7, borderRadius: 999, borderWidth: 3, borderColor: '#ffe066', backgroundColor: 'rgba(255,224,102,0.18)' },
  divider: { width: 1, backgroundColor: 'rgba(255,255,255,0.25)' },
  sell: { position: 'absolute', top: '100%', marginTop: 4, width: 80, alignItems: 'center', backgroundColor: '#ff2d55', borderRadius: 9, paddingVertical: 2 },
  sellText: { color: '#fff', fontFamily: FONT.black, fontSize: 12 },

  tip: { gap: 8, padding: 10, borderRadius: 14, backgroundColor: 'rgba(20,14,40,0.97)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)' },
  tipBare: { padding: 0, borderWidth: 0, backgroundColor: 'transparent' },
  tipTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tipName: { color: '#fff', fontFamily: FONT.black, fontSize: 15 },
  use: { height: 34, borderRadius: 9, backgroundColor: '#ff3d7f', alignItems: 'center', justifyContent: 'center' },
  useText: { color: '#fff', fontFamily: FONT.black, fontSize: 14 },
  why: { color: '#c9c1e6', fontFamily: FONT.heavy, fontSize: 13, textAlign: 'center' },
});
