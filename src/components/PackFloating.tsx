/**
 * Pack layout 2: the cards float in a ring (triangle for 3, square for 4, pentagon for 5) around the
 * "Pick N" chip. Each card: name, icon, what it does. Tap a card to select it (it grows and turns gold),
 * then Confirm to take the selected ones; Skip leaves the pack. Drag a card to move it: hovering another
 * card swaps the two (that card slides into the empty place). Moving cards is just for fun.
 *
 * Tarot mode (a shop pack with feed items, `onUseTarot`): the pack also shows posts of your feed under the
 * cards. Tap posts to select them, then drag a tarot card into the middle of the ring (or tap it, then tap
 * the middle): USE shows there only while you hold / pick a card, green when the posts fit it. Use it or
 * lose it: a tarot card from a pack never goes to the bag. Other cards are taken with Confirm, as usual.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { FRIEND_MAP, friendText } from '../game/friends';
import { Choice, describeChange, isTarot, OpenPack, packHand, packHasTarot, parseCategory, tarotBlock, tarotPicks, tarotText } from '../game/shop';
import { itemDeckChange, itemInfo } from '../game/items';
import { changes } from '../game/deck';
import { after, DeckCardTile } from './DeckCards';
import { SaveData } from '../game/types';
import { colors, RARITY as RARITY_SCALE, RarityName } from '../theme';
import { FriendAvatar, RarityBadge } from './Friends';
import { ItemTile } from './ItemTile';
import { Glyph, UpgradeGlyph } from './Icons';
import { arcOffsets, BagStandIn, bagSpotFallback, bagTarget } from './ItemFly';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RichText } from './Chips';

const ND = Platform.OS !== 'web';
const haptic = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};
const EDGE: Record<string, [string, string]> = {
  common: ['#3a3a4d', '#24242f'],
  uncommon: ['#9bf0bf', '#1f9d57'],
  rare: ['#9cc0ff', '#2f5fe0'],
  legend: ['#fff1a8', '#ffb300'],
};
const GOLD: [string, string] = ['#fff1a8', '#ffb300'];
/** a drag starts once the finger moves this far (less is a tap) */
const DRAG_START = 6;
/** a used tarot card: how long its posts shine before it's saved */
const APPLY_MS = 900;
/** how far floating cards bob up / down */
const FLOAT_BOB = 2;

/** Stop an animated value and read where it is (live, native driver included); 0.5 (the rest spot) if it doesn't answer quickly */
export function stopAndRead(v: Animated.Value): Promise<number> {
  return new Promise((res) => {
    const t = setTimeout(() => res(0.5), 60);
    v.stopAnimation((x) => {
      clearTimeout(t);
      res(x);
    });
  });
}
/** deal: how long the pile shows, then the gap between cards flying out */
const DEAL_PAUSE = 170;
const DEAL_STEP = 60;

type P = { x: number; y: number };

/** Card centres around (cx, cy): a triangle point-up, an upright square, a pentagon point-up… */
export function ringSlots(n: number, cx: number, cy: number, r: number): P[] {
  if (n <= 0) return [];
  if (n === 1) return [{ x: cx, y: cy + r * 0.55 }];
  if (n === 2) return [{ x: cx - r * 0.8, y: cy }, { x: cx + r * 0.8, y: cy }];
  const start = n === 4 ? -135 : -90;
  return Array.from({ length: n }, (_, i) => {
    const a = ((start + (360 / n) * i) * Math.PI) / 180;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
}

function MiniArt({ c, size }: { c: Choice; size: number }) {
  if (c.kind === 'friends') return <FriendAvatar id={c.key} size={size * 0.8} showName={false} />;
  if (c.kind === 'items') return <ItemTile itemKey={c.key} size={size * 0.85} />;
  return (
    <View>
      {c.kind === 'phone' || c.kind === 'category' ? <UpgradeGlyph emoji={c.icon} size={size * 0.7} /> : <Glyph emoji={c.icon} size={size * 0.7} />}
      {c.rarity && c.rarity in RARITY_SCALE && (
        <View style={{ position: 'absolute', left: -4, top: -4 }}>
          <RarityBadge rarity={c.rarity as RarityName} size={18} />
        </View>
      )}
    </View>
  );
}

/** "Reveal", not "Reveal · Lvl 2/5" (the effect line says what changes) */
const shortName = (c: Choice) => (c.kind === 'friends' ? FRIEND_MAP[c.key]?.title ?? c.title : c.title.split(' · ')[0]);

/** The card itself: rarity edge (gold when selected), name, icon, effect */
export function CardFace({ c, effect, selected, w }: { c: Choice; effect: React.ReactNode; selected?: boolean; w: number }) {
  return (
    <LinearGradient colors={selected ? GOLD : EDGE[c.rarity ?? 'common'] ?? EDGE.common} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.edge} testID={selected ? `float-selected-${c.key}` : undefined}>
      <View style={[styles.card, selected && styles.cardOn]}>
        <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
          {shortName(c)}
        </Text>
        <View style={styles.art}>
          <MiniArt c={c} size={w * 0.5} />
        </View>
        <View style={styles.effect}>{effect}</View>
      </View>
    </LinearGradient>
  );
}

function Floater({
  c, effect, slot, pile, w, h, index, count, selected, hidden, shrink, registerBob, onTap, onDragStart, onDragMove, onDrop,
}: {
  c: Choice; effect: React.ReactNode; slot: P; pile: P; w: number; h: number; index: number; count: number; selected: boolean; hidden?: boolean;
  /** held over a drop zone: smaller, so the zone's label shows around it */
  shrink?: boolean;
  /** lets the parent read where the float has this card right now (so the use animation starts there) */
  registerBob?: (read: () => Promise<number>) => void;
  onTap: () => void; onDragStart: () => void; onDragMove: (centre: P) => void; onDrop: () => void;
}) {
  // dealt from a pile in the middle (where the pack burst open) out to its place
  const pos = useRef(new Animated.ValueXY({ x: pile.x - w / 2, y: pile.y - h / 2 })).current;
  const deal = useRef(new Animated.Value(0)).current;
  const first = useRef(true);
  const bob = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const slotRef = useRef(slot);
  slotRef.current = slot;
  const dragging = useRef(false);
  const [isDragging, setDragging] = useState(false);

  // float in place: a slow, gentle bob, each card out of step with the others
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 2200 + index * 260, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
        Animated.timing(bob, { toValue: 0, duration: 2200 + index * 260, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      ]),
    );
    const t = setTimeout(() => loop.start(), index * 220);
    return () => {
      clearTimeout(t);
      loop.stop();
    };
  }, [bob, index]);

  // a new place (a swap, or the ring changed): glide there (not while it's in your hand).
  // The first time it's the deal: the pile shows for a beat, then the cards fly out one after another.
  useEffect(() => {
    if (dragging.current) return;
    const go = Animated.spring(pos, { toValue: { x: slot.x - w / 2, y: slot.y - h / 2 }, friction: 8, tension: 85, useNativeDriver: false });
    if (first.current) {
      first.current = false;
      const wait = DEAL_PAUSE + index * DEAL_STEP;
      Animated.parallel([
        Animated.timing(deal, { toValue: 0.25, duration: 120, useNativeDriver: false }),
        Animated.sequence([Animated.delay(wait), Animated.parallel([go, Animated.spring(deal, { toValue: 1, friction: 8, tension: 85, useNativeDriver: false })])]),
      ]).start();
    } else go.start();
  }, [slot.x, slot.y, w, h, pos, deal, index]);

  const cb = useRef({ onTap, onDragStart, onDragMove, onDrop });
  cb.current = { onTap, onDragStart, onDragMove, onDrop };

  const pan = useMemo(() => {
    let base: P = { x: 0, y: 0 };
    const end = (drop: boolean) => {
      if (dragging.current) {
        dragging.current = false;
        setDragging(false);
        Animated.spring(lift, { toValue: 0, friction: 6, useNativeDriver: false }).start();
        const s = slotRef.current;
        Animated.spring(pos, { toValue: { x: s.x - w / 2, y: s.y - h / 2 }, friction: 7, tension: 70, useNativeDriver: false }).start();
        cb.current.onDrop();
      } else if (drop) cb.current.onTap();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !dragging.current,
      onPanResponderGrant: () => {},
      onPanResponderMove: (_, g) => {
        // a tap selects; moving the finger picks the card up right away (no long press)
        if (!dragging.current) {
          if (Math.abs(g.dx) < DRAG_START && Math.abs(g.dy) < DRAG_START) return;
          dragging.current = true;
          setDragging(true);
          base = { x: slotRef.current.x - w / 2, y: slotRef.current.y - h / 2 };
          haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
          Animated.spring(lift, { toValue: 1, friction: 6, useNativeDriver: false }).start();
          cb.current.onDragStart();
        }
        pos.setValue({ x: base.x + g.dx, y: base.y + g.dy });
        cb.current.onDragMove({ x: base.x + g.dx + w / 2, y: base.y + g.dy + h / 2 });
      },
      onPanResponderRelease: () => end(true),
      onPanResponderTerminate: () => end(false),
    });
  }, [pos, lift, w, h]);

  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [-FLOAT_BOB, FLOAT_BOB] });
  useEffect(() => {
    registerBob?.(() => stopAndRead(bob).then((v) => -FLOAT_BOB + 2 * FLOAT_BOB * v));
  }, [registerBob, bob]);
  // selected: bigger (the size is a transform, so nothing inside re-wraps)
  const sel = useRef(new Animated.Value(selected ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(sel, { toValue: selected ? 1 : 0, friction: 6, tension: 80, useNativeDriver: false }).start();
  }, [selected, sel]);
  const small = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(small, { toValue: shrink ? 1 : 0, friction: 7, tension: 120, useNativeDriver: false }).start();
  }, [shrink, small]);
  const dealScale = deal.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.4, 0.78, 1] });
  const scale = Animated.multiply(
    Animated.multiply(dealScale, Animated.add(1, Animated.add(Animated.multiply(sel, 0.12), Animated.multiply(lift, 0.08)))),
    small.interpolate({ inputRange: [0, 1], outputRange: [1, 0.42] }),
  );
  // in the pile the cards are fanned a little; they straighten as they fly out
  const pileRot = `${(index - (count - 1) / 2) * 8}deg`;
  const rotate = deal.interpolate({ inputRange: [0, 0.25, 1], outputRange: [pileRot, pileRot, '0deg'] });
  const opacity = deal.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] });
  return (
    <Animated.View
      {...pan.panHandlers}
      style={{ position: 'absolute', width: w, height: h, left: pos.x, top: pos.y, opacity: hidden ? 0 : opacity, zIndex: isDragging ? 10 : selected ? 5 : count - index, transform: [{ scale }, { rotate }] }}
      testID={`float-${c.key}`}
      accessibilityRole="button"
      accessibilityLabel={c.title}
      accessibilityState={{ selected }}
      // screen readers (and tests) select with the default action
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onTap()}
    >
      <Animated.View style={[{ flex: 1, transform: [{ translateY: ty }] }, selected && styles.glow]}>
        <CardFace c={c} effect={effect} selected={selected} w={w} />
      </Animated.View>
    </Animated.View>
  );
}

type Rect = { x: number; y: number; w: number; h: number };

/**
 * A taken card being used: it comes to the middle, grows and pulses a gold ring (it's being used), then
 * items fly along a rising arc into the items icon (shrinking into it), friends fly up and vanish, and
 * upgrades (applied right away) disintegrate into flying pieces. All in window coordinates.
 */
export function UsedCard({ c, effect, from, mid, to, real, w, h, index, startScale = 1.12, onDone }: { c: Choice; effect: React.ReactNode; from: P; mid: P; to: Rect | null; real?: boolean; w: number; h: number; index: number; startScale?: number; onDone: () => void }) {
  const a = useRef(new Animated.Value(0)).current; // to the middle
  const pulse = useRef(new Animated.Value(0)).current; // used
  const fly = useRef(new Animated.Value(0)).current; // away (arc, or crumbling)
  const hit = useRef(new Animated.Value(0)).current; // the badge bounces as it lands
  const up = !to && c.kind === 'friends';
  const end = to ? { x: to.x + to.w / 2, y: to.y + to.h / 2 } : up ? { x: mid.x, y: -h } : mid;
  useEffect(() => {
    Animated.sequence([
      Animated.delay(index * 100),
      // a fixed-length move (a spring's long settle read as a pause before the blink)
      Animated.timing(a, { toValue: 1, duration: 300, easing: Easing.out(Easing.cubic), useNativeDriver: ND }),
      // a moment still in the middle before it's used
      Animated.delay(180),
      to || up
        ? Animated.sequence([
            Animated.timing(pulse, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
            Animated.timing(fly, { toValue: 1, duration: to ? 440 : 380, easing: to ? Easing.inOut(Easing.quad) : Easing.in(Easing.cubic), useNativeDriver: ND }),
          ])
        : // consumed: it crumbles right at the blink's peak
          Animated.parallel([
            Animated.timing(pulse, { toValue: 1, duration: 300, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
            Animated.sequence([Animated.delay(45), Animated.timing(fly, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: ND })]),
          ]),
      Animated.timing(hit, { toValue: 1, duration: 90, useNativeDriver: ND }),
      Animated.timing(hit, { toValue: 0, duration: 140, useNativeDriver: ND }),
    ]).start(() => onDone());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // items: a little up, then down into the bag (bottom right)
  const [arcX, arcY] = arcOffsets(fly, mid, end, 60);
  const tx = Animated.add(a.interpolate({ inputRange: [0, 1], outputRange: [from.x - w / 2, mid.x - w / 2] }), to ? arcX : 0);
  const ty = Animated.add(a.interpolate({ inputRange: [0, 1], outputRange: [from.y - h / 2, mid.y - h / 2] }), to ? arcY : up ? fly.interpolate({ inputRange: [0, 1], outputRange: [0, end.y - mid.y] }) : 0);
  const BIG = 1.4;
  const scale = Animated.multiply(
    Animated.multiply(a.interpolate({ inputRange: [0, 1], outputRange: [startScale, BIG] }), pulse.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.1, 1] })),
    fly.interpolate({ inputRange: [0, 1], outputRange: [1, to ? 0.16 : up ? 0.85 : 1.04] }),
  );
  // flying: stays solid until it lands; crumbling: gone in the first part of the burst
  const opacity = to ? fly.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 0.9, 0] }) : up ? fly.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.8, 0] }) : fly.interpolate({ inputRange: [0, 0.3, 1], outputRange: [1, 0, 0] });
  const ring = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.3] });
  const ringOp = pulse.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.75, 0] });
  // the pieces it crumbles into: a grid over the (enlarged) card, each flying off its own way
  const pieces = useMemo(() => {
    if (to || up) return [];
    const cols = 6;
    const rows = 8;
    const W = w * BIG;
    const H = h * BIG;
    const edge = EDGE[c.rarity ?? 'common'] ?? EDGE.common;
    return Array.from({ length: cols * rows }, (_, i) => {
      const cx = ((i % cols) + 0.5) * (W / cols) - W / 2;
      const cy = (Math.floor(i / cols) + 0.5) * (H / rows) - H / 2;
      const ang = Math.atan2(cy, cx) + (Math.random() - 0.5) * 1.2;
      const dist = 50 + Math.random() * 110;
      const colors = ['#ffcc33', '#fff1a8', edge[0], edge[1], '#2e2714'];
      return { cx, cy, dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist - 30, rot: `${(Math.random() - 0.5) * 540}deg`, size: Math.max(5, W / cols - 3), color: colors[i % colors.length], late: Math.random() * 0.25 };
    });
  }, [to, up, w, h, c.rarity]);
  return (
    <>
      {to && !real && <BagStandIn rect={to} opacity={fly.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] })} bump={hit} />}
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, opacity, transform: [{ translateX: tx }, { translateY: ty }, { scale }] }} testID={`used-${c.key}`}>
        <Animated.View style={[styles.ring, { opacity: ringOp, transform: [{ scale: ring }] }]} />
        <View style={[{ flex: 1 }, styles.glow]}>
          <CardFace c={c} effect={effect} selected w={w} />
        </View>
      </Animated.View>
      {pieces.map((p, i) => {
        const t = fly.interpolate({ inputRange: [0, p.late, 1], outputRange: [0, 0, 1], extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: mid.x + p.cx - p.size / 2,
              top: mid.y + p.cy - p.size / 2,
              width: p.size,
              height: p.size,
              borderRadius: 2,
              backgroundColor: p.color,
              opacity: fly.interpolate({ inputRange: [0, 0.02, 0.6, 1], outputRange: [0, 1, 0.8, 0] }),
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
                { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.rot] }) },
                { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) },
              ],
            }}
          />
        );
      })}
    </>
  );
}

/** What a card does, short: "5 ❤️ per night → 6 ❤️ per night", a friend's effect, an item's text */
export function choiceEffect(save: SaveData, c: Choice): string {
  if (c.kind === 'friends') return FRIEND_MAP[c.key] ? friendText(FRIEND_MAP[c.key]) : c.description;
  const ch = describeChange(save, c.kind, c.key);
  if (!ch) return c.description;
  if (c.kind === 'category') return `${ch.from} → ${ch.to} 🧠 per ${parseCategory(c.key).action === 'see' ? 'view' : 'like'}`;
  return `${ch.from} → ${ch.to}`;
}

/** Card size for floating cards (shared by packs and the offer dialog) */
export const floatCardW = (width: number, n: number) => Math.min(width * (n >= 4 ? 0.27 : 0.3), 124);

export function PackFloating({
  open, save, installed, slots, onPick, onUseTarot, onDone,
}: {
  open: OpenPack; save: SaveData; installed: string[]; slots: number;
  onPick: (choice: Choice, replaceIndex?: number) => void;
  /** a shop pack: tarot cards are used on the posts the pack shows (tarot mode) */
  onUseTarot?: (choice: Choice, postIds: string[]) => void;
  onDone: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const choices = open.choices.filter((c) => !open.taken.includes(c.key));
  const n = choices.length;
  const keysCount = useRef(n);
  const done = open.picksLeft <= 0;
  const max = Math.max(0, Math.min(open.picksLeft, n));

  // order = which card sits in which place (long-press drag reorders it)
  const [order, setOrder] = useState(() => choices.map((c) => c.key));
  const keys = choices.map((c) => c.key);
  const shown = [...order.filter((k) => keys.includes(k)), ...keys.filter((k) => !order.includes(k))];
  if (shown.join('|') !== order.join('|')) setOrder(shown);

  const [selected, setSelected] = useState<string[]>([]);
  // tarot mode: the posts the pack shows, the ones you selected, the tarot card you hold / tapped
  const tarotMode = !!onUseTarot && packHasTarot(open);
  const hand = tarotMode ? packHand(save) : [];
  const [posts, setPosts] = useState<string[]>([]);
  const [tarot, setTarot] = useState<string | null>(null);
  const [holding, setHolding] = useState<string | null>(null);
  const [overUse, setOverUse] = useState(false);
  const overUseRef = useRef(false);
  /** a card just used: its posts show the change and shine for a moment, then it's saved */
  const [applied, setApplied] = useState<{ key: string; ids: string[] } | null>(null);
  const active = holding ?? (tarot && keysIncludes(open, tarot) ? tarot : null);
  const block = active ? tarotBlock(save, active, posts) : null;
  const maxPosts = Math.max(1, ...open.choices.filter(isTarot).map((c) => tarotPicks(save, c.key)));
  const [queue, setQueue] = useState<Choice[]>([]); // friends waiting for a free slot (replace flow)
  const dragKey = useRef<string | null>(null);
  // cards being used (the animation after Confirm): picked for real once it's over
  const [using, setUsing] = useState<{ list: Choice[]; from: Record<string, P>; to: Record<string, Rect | null>; real: Record<string, boolean>; origin: P; tarotOn?: string[] } | null>(null);
  const insets = useSafeAreaInsets();
  const usedLeft = useRef(0);
  const bobReaders = useRef<Record<string, () => Promise<number>>>({});
  const wrapRef = useRef<React.ComponentRef<typeof View>>(null);
  const areaRef = useRef<React.ComponentRef<typeof View>>(null);
  const win = useWindowDimensions();
  // the chip shows once the cards have left the pile (it sits where the pile was)
  const chipIn = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(DEAL_PAUSE + keysCount.current * DEAL_STEP + 150), Animated.timing(chipIn, { toValue: 1, duration: 220, useNativeDriver: ND })]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // sized so a pentagon's neighbours never overlap, even with a selected (bigger) card
  const w = Math.min(width * (n >= 4 ? 0.27 : 0.3), tarotMode ? 96 : 124);
  const h = w * 1.42;
  const r = Math.min(width * (n >= 5 ? 0.35 : 0.32), height * (tarotMode ? 0.2 : 0.24));
  const areaH = r * 2 + h + 20;
  const places = ringSlots(shown.length, width / 2, areaH / 2, r);
  const postW = Math.min(52, (width - 48 - 5 * 10) / 6);
  const placeOf = (k: string) => places[shown.indexOf(k)] ?? { x: width / 2, y: areaH / 2 };

  const toggle = (k: string) => {
    if (done) return;
    haptic(() => Haptics.selectionAsync());
    if (tarotMode && isTarot(choices.find((c) => c.key === k)!)) {
      setTarot((t) => (t === k ? null : k));
      return;
    }
    setSelected((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k].slice(-max)));
  };
  const togglePost = (id: string) => {
    if (done || applied) return;
    haptic(() => Haptics.selectionAsync());
    setPosts((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-maxPosts)));
  };
  // the middle of the ring: where a tarot card is dropped to be used
  const useR = Math.min(r * 0.62, 70);
  const centre = { x: width / 2, y: areaH / 2 };

  const onDragMove = (at: P) => {
    const k = dragKey.current;
    if (!k) return;
    if (holding === k) {
      const over = Math.hypot(at.x - centre.x, at.y - centre.y) < useR + w * 0.25;
      if (over !== overUseRef.current) {
        overUseRef.current = over;
        setOverUse(over);
        if (over) haptic(() => Haptics.selectionAsync());
      }
      if (over) return;
    }
    const from = order.indexOf(k);
    let best = -1;
    let bestD = w * 0.6;
    places.forEach((p, i) => {
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      if (i !== from && d < bestD) {
        best = i;
        bestD = d;
      }
    });
    if (best < 0) return;
    // swap: the hovered card slides into the dragged card's empty place
    const next = order.slice();
    [next[from], next[best]] = [next[best], next[from]];
    haptic(() => Haptics.selectionAsync());
    setOrder(next);
  };

  // a tarot card in a pack says what it does to posts, short (its bag text is about picking at night)
  const effectText = (c: Choice) => (tarotMode && isTarot(c) ? tarotText(save, c.key) : choiceEffect(save, c));

  const full = () => installed.length >= slots;
  const takeAll = (list: Choice[]) => {
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.kind === 'friends' && full() && !installed.includes(c.key)) {
        setQueue(list.slice(i));
        return;
      }
      onPick(c);
    }
    setQueue([]);
  };
  const measure = (r: React.RefObject<React.ComponentRef<typeof View> | null>) =>
    new Promise<P>((res) => {
      // (never wait on it: if it doesn't answer, the animation starts from the top-left)
      const t = setTimeout(() => res({ x: 0, y: 0 }), 80);
      if (!r.current) return res({ x: 0, y: 0 });
      r.current.measureInWindow((x: number, y: number) => {
        clearTimeout(t);
        res({ x, y });
      });
    });
  const clampRect = (t: Rect | null): Rect | null =>
    t && { ...t, x: Math.max(8, Math.min(win.width - t.w - 8, t.x)), y: Math.max(8, Math.min(win.height - t.h - 8, t.y)) };
  const confirm = async () => {
    if (!selected.length || using) return;
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    const list = selected.map((k) => choices.find((c) => c.key === k)).filter(Boolean) as Choice[];
    setSelected([]);
    const [area, origin] = await Promise.all([measure(areaRef), measure(wrapRef)]);
    const from: Record<string, P> = {};
    const to: Record<string, Rect | null> = {};
    const real: Record<string, boolean> = {};
    for (const c of list) {
      const p = placeOf(c.key);
      // start where the card really is (its float offset), not its rest spot: no jump
      const bobY = (await bobReaders.current[c.key]?.()) ?? 0;
      from[c.key] = { x: area.x + p.x, y: area.y + p.y + bobY };
      if (c.kind !== 'items') {
        to[c.key] = null;
        continue;
      }
      // the bag button (bottom right) where items are during a run; in the shop a bag icon shows there
      const bag = await bagTarget();
      to[c.key] = clampRect(bag.rect ?? bagSpotFallback(win.width, win.height, insets.bottom));
      real[c.key] = bag.real;
    }
    usedLeft.current = list.length;
    setUsing({ list, from, to, real, origin });
  };
  const useTarot = async (k: string) => {
    const c = choices.find((x) => x.key === k);
    if (!c || using || applied || tarotBlock(save, k, posts)) return;
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    const ids = posts.slice();
    setTarot(null);
    const [area, origin] = await Promise.all([measure(areaRef), measure(wrapRef)]);
    usedLeft.current = 1;
    setUsing({ list: [c], from: { [k]: { x: area.x + centre.x, y: area.y + centre.y } }, to: { [k]: null }, real: {}, origin, tarotOn: ids });
  };
  const usedOne = () => {
    usedLeft.current -= 1;
    if (usedLeft.current > 0 || !using) return;
    const { list, tarotOn } = using;
    setUsing(null);
    if (tarotOn) {
      // the posts change and shine first (so you see it even when this was the last pick and the pack closes)
      setPosts([]);
      setApplied({ key: list[0].key, ids: tarotOn });
      setTimeout(() => {
        setApplied(null);
        onUseTarot?.(list[0], tarotOn);
      }, APPLY_MS);
      return;
    }
    takeAll(list);
  };

  if (queue.length) {
    const c = queue[0];
    return (
      <View style={styles.replaceBox}>
        <Text style={styles.replaceTitle}>You already have {slots} friends. Who makes room for {FRIEND_MAP[c.key].title}?</Text>
        <View style={styles.replaceRow}>
          {installed.map((id, i) => (
            <Pressable key={id} onPress={() => { onPick(c, i); takeAll(queue.slice(1)); }} testID={`replace-${id}`}>
              <FriendAvatar id={id} size={46} />
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => takeAll(queue.slice(1))}>
          <Text style={styles.skip}>Skip this one</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.wrap} ref={wrapRef} collapsable={false} testID="pack-floating">
      <Text style={styles.title}>{open.pack.name}</Text>
      <View style={{ width, height: areaH }} ref={areaRef} collapsable={false}>
        {/* the pick count sits in the middle of the ring */}
        {active && !using ? (
          // USE: only while you hold (or picked) a tarot card; it takes the middle of the ring, no space of its own
          <Pressable
            onPress={() => void useTarot(active)}
            disabled={!!block || !!holding}
            style={[styles.useZone, { left: centre.x - useR, top: centre.y - useR, width: useR * 2, height: useR * 2, borderRadius: useR }, !block ? styles.useOk : styles.useNo, overUse && styles.useHover]}
            testID="pack-use"
            accessibilityRole="button"
            accessibilityState={{ disabled: !!block }}
          >
            <Text style={styles.useText}>USE</Text>
            <Text style={styles.useSub} numberOfLines={2} testID="pack-use-hint">
              {block ?? (holding ? 'Drop it here' : 'Tap to use')}
            </Text>
          </Pressable>
        ) : (
          <Animated.View style={[styles.chip, { left: width / 2 - 50, top: areaH / 2 - 16, opacity: chipIn }, done && { backgroundColor: '#3ddc84' }]} testID="pack-pick-count" pointerEvents="none">
            <Text style={styles.chipText}>{done ? 'All picked' : `Pick ${max}`}</Text>
          </Animated.View>
        )}
        {/* rendered in a fixed order (only their places change): re-ordering the views mid-drag would cancel the touch */}
        {keys.map((k, i) => {
          const c = choices[i];
          return (
            <Floater
              key={k}
              c={c}
              slot={placeOf(k)}
              pile={{ x: width / 2, y: areaH / 2 }}
              w={w}
              h={h}
              index={i}
              count={keys.length}
              hidden={!!using?.list.some((x) => x.key === k) || applied?.key === k}
              shrink={holding === k && overUse}
              registerBob={(read) => (bobReaders.current[k] = read)}
              selected={selected.includes(k) || (tarotMode && tarot === k)}
              effect={<RichText text={effectText(c)} size={10} color={colors.textDim} center iconTypes />}
              onTap={() => toggle(k)}
              onDragStart={() => {
                dragKey.current = k;
                if (tarotMode && isTarot(c) && !done) setHolding(k);
              }}
              onDragMove={onDragMove}
              onDrop={() => {
                dragKey.current = null;
                const use = holding === k && overUseRef.current && !tarotBlock(save, k, posts);
                overUseRef.current = false;
                setOverUse(false);
                setHolding(null);
                if (use) void useTarot(k);
              }}
            />
          );
        })}
      </View>
      {tarotMode && (
        <View style={styles.handWrap} testID="pack-hand">
          <Text style={styles.handHint} numberOfLines={1} testID="pack-hand-hint">
            {done
              ? 'Your feed'
              : active
                ? `${itemInfo(active).name}: ${tarotPicks(save, active) === 1 ? '1 post' : `up to ${tarotPicks(save, active)} posts`}`
                : 'Select posts, then drag a card into the middle'}
          </Text>
          <View style={styles.hand}>
            {hand.map((id) => {
              const saved = save.deck.find((d) => d.id === id);
              if (!saved) return null;
              const shine = !!applied?.ids.includes(id) && changes(saved, itemDeckChange(applied.key)!);
              const card = shine ? { ...saved, ...after(saved, itemDeckChange(applied!.key)!) } : saved;
              const on = posts.includes(id);
              const ch = active ? itemDeckChange(active) : null;
              const can = !ch || changes(card, ch);
              return (
                <Pressable key={id} onPress={() => togglePost(id)} disabled={done} style={[styles.post, shine && styles.postChanged]} testID={`pack-post-${id}`} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  {/* selected with a card in hand: shows what it would become */}
                  <DeckCardTile card={on && ch && can ? after(card, ch) : card} size={postW} selected={on} dim={!!ch && !can} />
                  {on && <View style={[styles.postRing, { width: postW + 8, height: postW * 1.3 + 8 }]} pointerEvents="none" testID={`pack-post-${id}-on`} />}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      <View style={[styles.footer, tarotMode && styles.footerRow]}>
        {!done && (!tarotMode || choices.some((c) => !isTarot(c))) && (
          <Pressable onPress={() => void confirm()} disabled={!selected.length} style={[styles.confirm, tarotMode && { flex: 1 }, !selected.length && { opacity: 0.4 }]} testID="pack-confirm">
            <Text style={styles.confirmText}>{selected.length ? `Confirm (${selected.length})` : 'Confirm'}</Text>
          </Pressable>
        )}
        <Pressable onPress={onDone} style={[styles.skipBtn, tarotMode && { flex: 1 }]} testID="pack-skip">
          <Text style={styles.skipText}>{done ? 'Done' : open.taken.length ? 'Skip the rest' : 'Skip'}</Text>
        </Pressable>
      </View>
      {using && (
        // over the whole screen (window coordinates), and it takes the taps while it plays
        <View style={{ position: 'absolute', left: -using.origin.x, top: -using.origin.y, width: win.width, height: win.height, zIndex: 50 }} testID="pack-using">
          {using.list.map((c, i) => (
            <UsedCard
              key={c.key}
              c={c}
              effect={<RichText text={effectText(c)} size={10} color={colors.textDim} center iconTypes />}
              from={using.from[c.key]}
              mid={{ x: win.width / 2 + (i - (using.list.length - 1) / 2) * w * 1.55, y: win.height * 0.42 }}
              to={using.to[c.key]}
              real={using.real[c.key]}
              w={w}
              h={h}
              index={i}
              onDone={usedOne}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 18 },
  title: { color: colors.text, fontWeight: '900', fontSize: 22, textAlign: 'center' },
  edge: { flex: 1, borderRadius: 16, padding: 2.5 },
  ring: { position: 'absolute', left: -6, top: -6, right: -6, bottom: -6, borderRadius: 20, borderWidth: 3, borderColor: '#ffcc33' },
  glow: { borderRadius: 16, shadowColor: '#ffcc33', shadowOpacity: 0.85, shadowRadius: 14, shadowOffset: { width: 0, height: 0 }, elevation: 10 },
  card: { flex: 1, backgroundColor: colors.surface, borderRadius: 13, paddingHorizontal: 6, paddingVertical: 7, alignItems: 'center', justifyContent: 'space-between', gap: 3 },
  cardOn: { backgroundColor: '#2e2714' },
  effect: { minHeight: 26, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontWeight: '800', fontSize: 11, textAlign: 'center' },
  chip: { position: 'absolute', width: 100, height: 32, borderRadius: 16, backgroundColor: '#ffd23f', alignItems: 'center', justifyContent: 'center' },
  chipText: { color: '#1a1a1a', fontWeight: '900', fontSize: 13 },
  footer: { alignSelf: 'stretch', paddingHorizontal: 24, gap: 10, marginTop: 8 },
  // tarot mode: side by side (the posts take the room)
  footerRow: { flexDirection: 'row', marginTop: 0 },
  confirm: { backgroundColor: colors.accent, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  confirmText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  skipBtn: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 16, paddingVertical: 13, alignItems: 'center', backgroundColor: '#1d1c29' },
  skipText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  // USE at the top, the hint at the bottom: a card held over it sits in between
  useZone: { position: 'absolute', alignItems: 'center', justifyContent: 'space-between', borderWidth: 3, paddingHorizontal: 10, paddingTop: 12, paddingBottom: 14, zIndex: 1 },
  useOk: { backgroundColor: 'rgba(61,220,132,0.22)', borderColor: '#3ddc84', borderStyle: 'dashed' },
  useNo: { backgroundColor: 'rgba(255,255,255,0.08)', borderColor: 'rgba(255,255,255,0.45)', borderStyle: 'dashed' },
  useHover: { borderStyle: 'solid', transform: [{ scale: 1.1 }] },
  useText: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 1.5 },
  useSub: { color: '#fff', fontWeight: '700', fontSize: 11, textAlign: 'center', opacity: 0.9 },
  handWrap: { alignSelf: 'stretch', paddingHorizontal: 24, gap: 10, alignItems: 'center' },
  handHint: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
  hand: { flexDirection: 'row', gap: 10, justifyContent: 'center', paddingTop: 8 },
  post: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  postRing: { position: 'absolute', top: -10, borderRadius: 10, borderWidth: 2.5, borderColor: '#ffd23f' },
  postChanged: { shadowColor: '#ffd23f', shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 12, backgroundColor: 'rgba(255,210,63,0.25)' },
  replaceBox: { margin: 16, backgroundColor: colors.surface, borderRadius: 24, padding: 18, gap: 10 },
  replaceTitle: { color: colors.text, fontWeight: '800', fontSize: 16, textAlign: 'center' },
  replaceRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  skip: { color: colors.textDim, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
});

/** is this card still in the pack (not used / taken)? */
const keysIncludes = (open: OpenPack, k: string) => open.choices.some((c) => c.key === k) && !open.taken.includes(k);
