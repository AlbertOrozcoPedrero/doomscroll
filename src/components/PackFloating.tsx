/**
 * Pack layout 2: the cards float in a ring (triangle for 3, square for 4, pentagon for 5) around the
 * "Pick N" chip. Tap a card to select it, then Confirm to take the selected ones; Skip leaves the pack.
 * Long-press a card to drag it: hovering another card swaps the two (that card slides into the empty
 * place), dropping settles it. Moving cards is just for fun: it changes nothing.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { FRIEND_MAP } from '../game/friends';
import { Choice, describeChange, OpenPack, parseCategory } from '../game/shop';
import { categoryLevel } from '../game/economy';
import { SaveData } from '../game/types';
import { getBalance } from '../game/balance';
import { colors, RARITY as RARITY_SCALE, RarityName } from '../theme';
import { FriendAvatar, RarityBadge } from './Friends';
import { ItemTile } from './ItemTile';
import { Glyph, Icon, UpgradeGlyph } from './Icons';
import { ChoiceDetail, ChoiceTitle } from './Chips';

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
const LONG_PRESS_MS = 350;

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
      {c.kind === 'phone' ? <UpgradeGlyph emoji={c.icon} size={size * 0.7} /> : <Glyph emoji={c.icon} size={size * 0.7} />}
      {c.rarity && c.rarity in RARITY_SCALE && (
        <View style={{ position: 'absolute', left: -4, top: -4 }}>
          <RarityBadge rarity={c.rarity as RarityName} size={18} />
        </View>
      )}
    </View>
  );
}

function Floater({
  c, slot, w, h, index, selected, onTap, onDragStart, onDragMove, onDrop,
}: {
  c: Choice; slot: P; w: number; h: number; index: number; selected: boolean;
  onTap: () => void; onDragStart: () => void; onDragMove: (centre: P) => void; onDrop: () => void;
}) {
  const pos = useRef(new Animated.ValueXY({ x: slot.x - w / 2, y: slot.y - h / 2 })).current;
  const bob = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const slotRef = useRef(slot);
  slotRef.current = slot;
  const dragging = useRef(false);
  const [isDragging, setDragging] = useState(false);

  // float in place: a slow bob, each card out of step with the others
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 1400 + index * 170, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
        Animated.timing(bob, { toValue: 0, duration: 1400 + index * 170, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      ]),
    );
    const t = setTimeout(() => loop.start(), index * 220);
    return () => {
      clearTimeout(t);
      loop.stop();
    };
  }, [bob, index]);

  // a new place (a swap, or the ring changed): glide there (not while it's in your hand)
  useEffect(() => {
    if (dragging.current) return;
    Animated.spring(pos, { toValue: { x: slot.x - w / 2, y: slot.y - h / 2 }, friction: 7, tension: 60, useNativeDriver: false }).start();
  }, [slot.x, slot.y, w, h, pos]);

  const cb = useRef({ onTap, onDragStart, onDragMove, onDrop });
  cb.current = { onTap, onDragStart, onDragMove, onDrop };

  const pan = useMemo(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let moved = false;
    let base: P = { x: 0, y: 0 };
    const end = (drop: boolean) => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (dragging.current) {
        dragging.current = false;
        setDragging(false);
        Animated.spring(lift, { toValue: 0, friction: 6, useNativeDriver: false }).start();
        const s = slotRef.current;
        Animated.spring(pos, { toValue: { x: s.x - w / 2, y: s.y - h / 2 }, friction: 7, tension: 70, useNativeDriver: false }).start();
        cb.current.onDrop();
      } else if (drop && !moved) cb.current.onTap();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !dragging.current,
      onPanResponderGrant: () => {
        moved = false;
        timer = setTimeout(() => {
          timer = null;
          if (moved) return;
          dragging.current = true;
          setDragging(true);
          base = { x: slotRef.current.x - w / 2, y: slotRef.current.y - h / 2 };
          haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
          Animated.spring(lift, { toValue: 1, friction: 6, useNativeDriver: false }).start();
          cb.current.onDragStart();
        }, LONG_PRESS_MS);
      },
      onPanResponderMove: (_, g) => {
        if (!dragging.current) {
          if (Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8) moved = true;
          return;
        }
        pos.setValue({ x: base.x + g.dx, y: base.y + g.dy });
        cb.current.onDragMove({ x: base.x + g.dx + w / 2, y: base.y + g.dy + h / 2 });
      },
      onPanResponderRelease: () => end(true),
      onPanResponderTerminate: () => end(false),
    });
  }, [pos, lift, w, h]);

  const ty = bob.interpolate({ inputRange: [0, 1], outputRange: [-4, 4] });
  const rot = bob.interpolate({ inputRange: [0, 1], outputRange: [index % 2 ? '-2deg' : '2deg', index % 2 ? '2deg' : '-2deg'] });
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [selected ? 1.06 : 1, 1.14] });
  return (
    <Animated.View
      {...pan.panHandlers}
      style={{ position: 'absolute', width: w, height: h, left: pos.x, top: pos.y, zIndex: isDragging ? 10 : 1, transform: [{ scale }] }}
      testID={`float-${c.key}`}
      accessibilityRole="button"
      accessibilityLabel={c.title}
      accessibilityState={{ selected }}
      // screen readers (and tests) select with the default action
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onTap()}
    >
      <Animated.View style={{ flex: 1, transform: [{ translateY: ty }, { rotate: rot }] }}>
        <LinearGradient colors={EDGE[c.rarity ?? 'common'] ?? EDGE.common} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.edge, selected && styles.edgeOn]}>
          <View style={styles.card}>
            <View style={styles.art}>
              <MiniArt c={c} size={w * 0.62} />
            </View>
            <Text style={styles.name} numberOfLines={2}>
              {c.kind === 'friends' ? FRIEND_MAP[c.key]?.title ?? c.title : c.title}
            </Text>
          </View>
        </LinearGradient>
        {selected && (
          <View style={styles.check} testID={`float-selected-${c.key}`}>
            <Icon name="check" size={14} color="#fff" strokeWidth={3} shadow={false} />
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

export function PackFloating({
  open, save, installed, slots, onPick, onDone,
}: {
  open: OpenPack; save: SaveData; installed: string[]; slots: number;
  onPick: (choice: Choice, replaceIndex?: number) => void; onDone: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const b = getBalance();
  const choices = open.choices.filter((c) => !open.taken.includes(c.key));
  const n = choices.length;
  const done = open.picksLeft <= 0;
  const max = Math.max(0, Math.min(open.picksLeft, n));

  // order = which card sits in which place (long-press drag reorders it)
  const [order, setOrder] = useState(() => choices.map((c) => c.key));
  const keys = choices.map((c) => c.key);
  const shown = [...order.filter((k) => keys.includes(k)), ...keys.filter((k) => !order.includes(k))];
  if (shown.join('|') !== order.join('|')) setOrder(shown);

  const [selected, setSelected] = useState<string[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [queue, setQueue] = useState<Choice[]>([]); // friends waiting for a free slot (replace flow)
  const dragKey = useRef<string | null>(null);

  const w = Math.min(width * (n >= 4 ? 0.26 : 0.29), 120);
  const h = w * 1.32;
  const r = Math.min(width * (n >= 5 ? 0.33 : 0.3), height * 0.22);
  const areaH = r * 2 + h + 20;
  const places = ringSlots(shown.length, width / 2, areaH / 2, r);
  const placeOf = (k: string) => places[shown.indexOf(k)] ?? { x: width / 2, y: areaH / 2 };

  const toggle = (k: string) => {
    if (done) return;
    haptic(() => Haptics.selectionAsync());
    setFocus(k);
    setSelected((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k].slice(-max)));
  };

  const onDragMove = (centre: P) => {
    const k = dragKey.current;
    if (!k) return;
    const from = order.indexOf(k);
    let best = -1;
    let bestD = w * 0.6;
    places.forEach((p, i) => {
      const d = Math.hypot(p.x - centre.x, p.y - centre.y);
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
  const confirm = () => {
    if (!selected.length) return;
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    const list = selected.map((k) => choices.find((c) => c.key === k)).filter(Boolean) as Choice[];
    setSelected([]);
    setFocus(null);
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

  const focused = choices.find((c) => c.key === focus) ?? null;
  return (
    <View style={styles.wrap} testID="pack-floating">
      <Text style={styles.title}>{open.pack.name}</Text>
      <View style={{ width, height: areaH }}>
        {/* the pick count sits in the middle of the ring */}
        <View style={[styles.chip, { left: width / 2 - 50, top: areaH / 2 - 16 }, done && { backgroundColor: '#3ddc84' }]} testID="pack-pick-count" pointerEvents="none">
          <Text style={styles.chipText}>{done ? 'All picked' : `Pick ${max}${selected.length ? ` · ${selected.length}/${max}` : ''}`}</Text>
        </View>
        {/* rendered in a fixed order (only their places change): re-ordering the views mid-drag would cancel the touch */}
        {keys.map((k, i) => {
          const c = choices[i];
          return (
            <Floater
              key={k}
              c={c}
              slot={placeOf(k)}
              w={w}
              h={h}
              index={i}
              selected={selected.includes(k)}
              onTap={() => toggle(k)}
              onDragStart={() => (dragKey.current = k)}
              onDragMove={onDragMove}
              onDrop={() => (dragKey.current = null)}
            />
          );
        })}
      </View>
      {/* what the last tapped card does */}
      <View style={styles.detail} testID="float-detail">
        {focused ? (
          <>
            <ChoiceTitle kind={focused.kind} keyId={focused.key} fallback={focused.title} level={focused.kind === 'category' ? categoryLevel(save, parseCategory(focused.key).type, parseCategory(focused.key).action) + 1 : undefined} />
            <ChoiceDetail kind={focused.kind} keyId={focused.key} fallback={focused.description} stepPct={b.typeBias.stepPct} seeAmount={b.categoryPerk.seenPerLevel} likeAmount={b.categoryPerk.likePerLevel} change={focused.kind === 'friends' ? null : describeChange(save, focused.kind, focused.key)} />
          </>
        ) : (
          <Text style={styles.hint}>{done ? 'All picked.' : 'Tap cards to select them · long-press to move them'}</Text>
        )}
      </View>
      <View style={styles.footer}>
        {!done && (
          <Pressable onPress={confirm} disabled={!selected.length} style={[styles.confirm, !selected.length && { opacity: 0.4 }]} testID="pack-confirm">
            <Text style={styles.confirmText}>{selected.length ? `Confirm (${selected.length})` : 'Confirm'}</Text>
          </Pressable>
        )}
        <Pressable onPress={onDone} style={styles.skipBtn} testID="pack-skip">
          <Text style={styles.skipText}>{done ? 'Done' : open.taken.length ? 'Skip the rest' : 'Skip'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6 },
  title: { color: colors.text, fontWeight: '900', fontSize: 22, textAlign: 'center' },
  edge: { flex: 1, borderRadius: 16, padding: 2.5 },
  edgeOn: { padding: 4, shadowColor: '#ffd23f', shadowOpacity: 0.9, shadowRadius: 12, elevation: 8 },
  card: { flex: 1, backgroundColor: colors.surface, borderRadius: 13, padding: 6, alignItems: 'center', justifyContent: 'space-between' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: { color: colors.text, fontWeight: '800', fontSize: 11, textAlign: 'center' },
  check: { position: 'absolute', right: -6, top: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: '#2fbf71', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  chip: { position: 'absolute', width: 100, height: 32, borderRadius: 16, backgroundColor: '#ffd23f', alignItems: 'center', justifyContent: 'center' },
  chipText: { color: '#1a1a1a', fontWeight: '900', fontSize: 13 },
  detail: { minHeight: 64, alignSelf: 'stretch', marginHorizontal: 20, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 10, alignItems: 'center', justifyContent: 'center', gap: 4 },
  hint: { color: colors.textDim, fontSize: 13, textAlign: 'center' },
  footer: { alignSelf: 'stretch', paddingHorizontal: 24, gap: 10, marginTop: 8 },
  confirm: { backgroundColor: colors.accent, borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
  confirmText: { color: '#fff', fontWeight: '900', fontSize: 16 },
  skipBtn: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 16, paddingVertical: 13, alignItems: 'center', backgroundColor: '#1d1c29' },
  skipText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  replaceBox: { margin: 16, backgroundColor: colors.surface, borderRadius: 24, padding: 18, gap: 10 },
  replaceTitle: { color: colors.text, fontWeight: '800', fontSize: 16, textAlign: 'center' },
  replaceRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  skip: { color: colors.textDim, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
});
