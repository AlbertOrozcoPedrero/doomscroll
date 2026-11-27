/**
 * An open pack in the shop, in place of the grid (your profile and the friends / items bar stay on screen,
 * so you can sell to make room, or use a bag item). Rows, top to bottom:
 *   the pack (name, picks left, Skip) · its cards, floating · the middle (USE shows here) · posts of your feed
 *   (Edit / Hashtag packs: 6 posts to use their cards on).
 * Drag a card where it goes: a friend or an item onto your bar (the screen shows ADD FRIEND / TO YOUR BAG there),
 * a boost or a tarot card into the middle (USE). Tarot cards need posts: tap posts first. A feed item from your
 * bag can be dragged onto USE too (it doesn't take a pick). Tap a tarot card, then USE, works too.
 * Use it or lose it: tarot cards never go to the bag from a pack.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { bagItemBlock, Choice, isTarot, OpenPack, packHand, tarotBlock, tarotPicks, tarotText } from '../game/shop';
import { changes } from '../game/deck';
import { itemDeckChange, itemInfo } from '../game/items';
import { SaveData } from '../game/types';
import { colors } from '../theme';
import { DragPayload, useDrag } from '../state/drag';
import { DropZone, ZONE_COLORS, zoneStyle } from './DropZone';
import { CardFace, choiceEffect } from './PackFloating';
import { after, DeckCardTile } from './DeckCards';
import { RichText } from './Chips';

const ND = Platform.OS !== 'web';
const haptic = (f: () => Promise<void>) => {
  if (Platform.OS !== 'web') f().catch(() => {});
};
/** a drag starts once the finger moves this far (less is a tap) */
const DRAG_START = 6;
/** a used feed card: how long its posts shine before it's saved */
const APPLY_MS = 900;

/** Where a card of the pack goes: the bar (friends, items) or the middle (boosts, tarot cards) */
export const cardGoesToBar = (c: Pick<Choice, 'kind' | 'key'>) => c.kind === 'friends' || (c.kind === 'items' && !isTarot(c));

/** One card: dealt in, then floating (a slow bob). Drag it (state/drag.ts: a ghost follows the finger, it stays, dimmed). */
function PackCard({ c, w, index, effect, selected, held, onTap, onActivate }: { c: Choice; w: number; index: number; effect: React.ReactNode; selected: boolean; held: boolean; onTap: () => void; onActivate: () => void }) {
  const deal = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([Animated.delay(120 + index * 70), Animated.spring(deal, { toValue: 1, friction: 7, tension: 80, useNativeDriver: ND })]).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: 1, duration: 2000 + index * 240, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
        Animated.timing(bob, { toValue: 0, duration: 2000 + index * 240, easing: Easing.inOut(Easing.sin), useNativeDriver: ND }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [deal, bob, index]);
  const cb = useRef({ onTap });
  cb.current = { onTap };
  const pan = useMemo(() => {
    let dragging = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => !dragging,
      onPanResponderMove: (_, g) => {
        if (!dragging) {
          if (Math.abs(g.dx) < DRAG_START && Math.abs(g.dy) < DRAG_START) return;
          dragging = true;
          haptic(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
          useDrag.getState().start({ kind: 'card', key: c.key, choiceKind: c.kind }, g.moveX, g.moveY);
        }
        useDrag.getState().move(g.moveX, g.moveY);
      },
      onPanResponderRelease: () => {
        if (dragging) {
          dragging = false;
          useDrag.getState().end();
        } else cb.current.onTap();
      },
      onPanResponderTerminate: () => {
        if (dragging) useDrag.getState().cancel();
        dragging = false;
      },
    });
  }, [c.key, c.kind]);
  const ty = Animated.add(bob.interpolate({ inputRange: [0, 1], outputRange: [-3, 3] }), deal.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }));
  return (
    <Animated.View
      {...pan.panHandlers}
      style={{ width: w, height: w * 1.42, opacity: Animated.multiply(deal, held ? 0.3 : 1), transform: [{ translateY: ty }, { scale: selected ? 1.08 : 1 }] }}
      testID={`shop-card-${c.key}`}
      accessibilityRole="button"
      accessibilityLabel={c.title}
      accessibilityState={{ selected }}
      // screen readers (and tests): take it / pick it, without dragging
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onActivate()}
    >
      <CardFace c={c} effect={effect} selected={selected} w={w} />
    </Animated.View>
  );
}

export function ShopPack({
  open, save, onPick, onUseTarot, onUseBagItem, onSkip,
}: {
  open: OpenPack;
  save: SaveData;
  /** take a friend / item / boost card */
  onPick: (c: Choice) => void;
  onUseTarot: (c: Choice, postIds: string[]) => void;
  onUseBagItem: (index: number, postIds: string[]) => void;
  onSkip: () => void;
}) {
  const { width } = useWindowDimensions();
  const choices = open.choices.filter((c) => !open.taken.includes(c.key));
  const hand = packHand(save);
  const [posts, setPosts] = useState<string[]>([]);
  const [tapped, setTapped] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [applied, setApplied] = useState<{ key: string; ids: string[] } | null>(null);
  const drag = useDrag((s) => s.drag);
  const heldKey = drag?.kind === 'card' ? drag.key : null;
  // the feed card in hand (dragged or tapped), for the posts' preview
  const active = heldKey && isTarot({ kind: 'items', key: heldKey }) ? heldKey : drag?.kind === 'item' && itemDeckChange(drag.key) ? drag.key : tapped;
  const maxPosts = Math.max(1, ...choices.filter(isTarot).map((c) => tarotPicks(save, c.key)), ...save.items.filter((k) => itemDeckChange(k)).map((k) => tarotPicks(save, k)));

  const n = choices.length;
  const w = Math.min(n <= 3 ? 104 : 88, (width - 32 - (n - 1) * 10) / Math.max(n, 3));
  const postW = Math.min(50, (width - 48 - 5 * 10) / 6);

  const togglePost = (id: string) => {
    if (applied) return;
    haptic(() => Haptics.selectionAsync());
    setPosts((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-maxPosts)));
  };
  /** a feed card / bag item used on the selected posts: they shine, then it's saved */
  const shine = (key: string, save: () => void) => {
    const ids = posts.slice();
    setPosts([]);
    setTapped(null);
    setApplied({ key, ids });
    haptic(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    setTimeout(() => {
      setApplied(null);
      save();
    }, APPLY_MS);
  };
  const useCard = (c: Choice) => {
    if (isTarot(c)) {
      if (tarotBlock(save, c.key, posts)) return;
      const ids = posts.slice();
      shine(c.key, () => onUseTarot(c, ids));
    } else onPick(c);
  };
  const tapCard = (c: Choice) => {
    haptic(() => Haptics.selectionAsync());
    if (isTarot(c)) {
      setTapped((t) => (t === c.key ? null : c.key));
      setHint(null);
    } else setHint(`${c.title}: ${cardGoesToBar(c) ? 'drag it onto your bar' : 'drag it into the middle'}`);
  };

  // the middle: USE for boosts, tarot cards and feed items from your bag
  const usesMiddle = (d: DragPayload) =>
    (d.kind === 'card' && !cardGoesToBar({ kind: d.choiceKind as Choice['kind'], key: d.key })) || (d.kind === 'item' && !!itemDeckChange(d.key) && hand.length > 0);
  const middleWhy = (d: DragPayload): string | null => {
    if (applied) return 'Wait…';
    if (d.kind === 'item') return bagItemBlock(save, d.index, posts);
    if (d.kind === 'card' && isTarot({ kind: 'items', key: d.key })) return tarotBlock(save, d.key, posts);
    return null;
  };
  const dropMiddle = (d: DragPayload) => {
    if (d.kind === 'item') {
      const ids = posts.slice();
      const key = d.key;
      shine(key, () => onUseBagItem(d.index, ids));
      return;
    }
    const c = d.kind === 'card' ? choices.find((x) => x.key === d.key) : null;
    if (c) useCard(c);
  };
  const tappedWhy = tapped ? tarotBlock(save, tapped, posts) : null;
  const effectOf = (c: Choice) => (isTarot(c) ? tarotText(save, c.key) : choiceEffect(save, c));

  return (
    <View style={styles.wrap} testID="shop-pack">
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>{open.pack.name}</Text>
          <Text style={styles.sub} testID="shop-pack-picks">{open.picksLeft === 1 ? 'Pick 1' : `Pick ${open.picksLeft}`}</Text>
        </View>
        <Pressable onPress={onSkip} style={styles.skip} testID="pack-skip">
          <Text style={styles.skipText}>{open.taken.length ? 'Done' : 'Skip'}</Text>
        </Pressable>
      </View>

      <View style={styles.cards}>
        {choices.map((c, i) => (
          <PackCard
            key={c.key}
            c={c}
            w={w}
            index={i}
            effect={<RichText text={effectOf(c)} size={9.5} color={colors.textDim} center iconTypes />}
            selected={tapped === c.key}
            held={heldKey === c.key || applied?.key === c.key}
            onTap={() => tapCard(c)}
            onActivate={() => (isTarot(c) ? tapCard(c) : onPick(c))}
          />
        ))}
      </View>

      {/* the middle: a hint, or USE while you hold (or tapped) something that's used here */}
      <View style={styles.middle}>
        {tapped && !drag ? (
          <Pressable onPress={() => { const c = choices.find((x) => x.key === tapped); if (c) useCard(c); }} disabled={!!tappedWhy} style={[styles.useBtn, zoneStyle(false, !!tappedWhy, ZONE_COLORS.use)]} testID="pack-use">
            <Text style={styles.useText}>USE</Text>
            <Text style={styles.useSub} testID="pack-use-hint">{tappedWhy ?? 'Tap to use'}</Text>
          </Pressable>
        ) : (
          !drag && (
            <Text style={styles.hint} numberOfLines={2} testID="shop-pack-hint">
              {applied ? 'Done!' : hint ?? (hand.length ? 'Select posts below, then drag a card into the middle' : 'Drag a card where it goes: friends and items onto your bar')}
            </Text>
          )
        )}
        <DropZone id="pack-use" shows={usesMiddle} why={middleWhy} onDrop={dropMiddle} style={StyleSheet.absoluteFill}>
          {({ hover, why }) => (
            // (a row: what you hold is drawn in the middle of it, the words go to the sides)
            <View style={[zoneStyle(hover, !!why, ZONE_COLORS.use), styles.useRow]}>
              <Text style={styles.useText}>USE</Text>
              <Text style={[styles.useSub, styles.useSide]} numberOfLines={2} testID="pack-use-hint">{why ?? 'Drop it here'}</Text>
            </View>
          )}
        </DropZone>
      </View>

      {hand.length > 0 && (
        <View style={styles.handWrap} testID="pack-hand">
          <Text style={styles.handHint} numberOfLines={1} testID="pack-hand-hint">
            {active ? `${itemInfo(active).name}: ${tarotPicks(save, active) === 1 ? '1 post' : `up to ${tarotPicks(save, active)} posts`}` : 'Your feed: tap posts to select them'}
          </Text>
          <View style={styles.hand}>
            {hand.map((id) => {
              const saved = save.deck.find((d) => d.id === id);
              if (!saved) return null;
              const ach = applied ? itemDeckChange(applied.key) : null;
              const lit = !!ach && applied!.ids.includes(id) && changes(saved, ach);
              const card = lit ? { ...saved, ...after(saved, ach!) } : saved;
              const on = posts.includes(id);
              const ch = active ? itemDeckChange(active) : null;
              const can = !ch || changes(saved, ch);
              return (
                <Pressable key={id} onPress={() => togglePost(id)} style={[styles.post, lit && styles.postLit]} testID={`pack-post-${id}`} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <DeckCardTile card={on && ch && can ? after(card, ch) : card} size={postW} selected={on} dim={!!ch && !can} />
                  {on && <View style={[styles.postRing, { width: postW + 8, height: postW * 1.3 + 8 }]} pointerEvents="none" testID={`pack-post-${id}-on`} />}
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, paddingTop: 10, gap: 10, backgroundColor: colors.bg },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
  title: { color: colors.text, fontWeight: '900', fontSize: 20 },
  sub: { color: '#ffd23f', fontWeight: '900', fontSize: 13 },
  skip: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 18, backgroundColor: '#1d1c29' },
  skipText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  cards: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 6 },
  middle: { marginHorizontal: 16, height: 84, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  hint: { color: colors.textDim, fontWeight: '700', fontSize: 13, textAlign: 'center', paddingHorizontal: 20 },
  useBtn: { flex: 1, alignSelf: 'stretch' },
  useText: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 1.5 },
  useSub: { color: '#fff', fontWeight: '700', fontSize: 12, opacity: 0.9 },
  useRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 },
  useSide: { maxWidth: '34%', textAlign: 'right' },
  handWrap: { paddingHorizontal: 16, gap: 8, alignItems: 'center' },
  handHint: { color: colors.textDim, fontWeight: '800', fontSize: 13 },
  hand: { flexDirection: 'row', gap: 10, justifyContent: 'center', paddingTop: 8 },
  post: { alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  postRing: { position: 'absolute', top: -10, borderRadius: 10, borderWidth: 2.5, borderColor: '#ffd23f' },
  postLit: { shadowColor: '#ffd23f', shadowOpacity: 1, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 12, backgroundColor: 'rgba(255,210,63,0.25)' },
});
