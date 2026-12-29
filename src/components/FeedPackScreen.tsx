/**
 * An open Feed pack (objectPack.ts), full screen: your bar on top, where it is in the shop, the packet with how many you can
 * still add and Skip (as every pack), then its new posts, each with the dopamine it gives. Tap one: what it is and what its
 * layers do. Add: it goes down into your feed. With none left to add, Done.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TYPE_MAP } from '../game/content';
import { runBalance } from '../game/locations';
import { applyOwnedWhy, applyPackWhy, packSize, picksLeft } from '../game/objectPack';
import { postValues } from '../game/shop';
import { DeckCard, SaveData } from '../game/types';
import { useFx } from '../state/fx';
import { FONT } from './AnimeText';
import { PostInfo } from './DeckCards';
import { ShopBar } from './FriendShop';
import { PACK_OPEN_MS } from './FxLayer';
import { Brain } from './Icons';
import { packPicsIn, PackHead } from './ObjectPackScreen';
import { Anchor, Popover, tapAnchor, ViewRef } from './Popover';
import { faceArt, PostFace } from './PostFace';
import { Backdrop, sticker, StickerButton } from './Sticker';

const ANIMATE = process.env.NODE_ENV !== 'test';
const PAD = 20;
const GAP = 14;
const COLS = 3;
/** the white border round a post */
const EDGE = 3;

interface Props {
  save: SaveData;
  onUse: (index: number, postIds: string[]) => void;
  /** one of your own objects that needs no post */
  onUseOwned?: (index: number, postIds: string[]) => void;
  onMoveFriend?: (from: number, to: number) => void;
  onMoveObject?: (from: number, to: number) => void;
  onSellFriend?: (index: number) => void;
  onSellObject?: (index: number) => void;
  onClose: () => void;
}

/** One of its posts: its look, what it gives, and Add. `gone`: added, it goes down into your feed (its place stays empty) */
function NewPost({ save, card, width, gone, off, onAdd, onTip }: { save: SaveData; card: DeckCard; width: number; gone: boolean; off: boolean; onAdd: () => void; onTip: (a: Anchor) => void }) {
  const ref = useRef<ViewRef>(null);
  const h = Math.round(width * 1.3);
  const down = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (gone) Animated.timing(down, { toValue: 1, duration: ANIMATE ? 480 : 0, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start();
  }, [gone, down]);
  const dopamine = postValues(save, card).seen[0];
  return (
    <Animated.View
      pointerEvents={gone ? 'none' : 'auto'}
      style={{ width, gap: 6, opacity: gone ? down.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }) : off ? 0.45 : 1, zIndex: gone ? 3 : 1, transform: [{ translateY: down.interpolate({ inputRange: [0, 1], outputRange: [0, 420] }) }, { rotate: down.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '14deg'] }) }] }}
      testID={`feed-pack-post-${card.id}`}
    >
      <Pressable ref={ref} collapsable={false} onPress={() => tapAnchor(ref, onTip)} style={[styles.post, { width, height: h }]} accessibilityRole="button" accessibilityLabel={`${TYPE_MAP[card.type].label} post, ${dopamine} dopamine`} testID={`feed-pack-tap-${card.id}`}>
        <PostFace card={card} width={width - EDGE * 2} height={h - EDGE * 2} radius={11} stroke={5} iconSize={20} testID={`feed-pack-face-${card.id}`} />
      </Pressable>
      <View style={styles.gives}>
        <Text style={styles.dopamine} testID={`feed-pack-dopamine-${card.id}`}>{dopamine}</Text>
        <Brain size={18} />
      </View>
      <StickerButton size="xs" label="Add" onPress={onAdd} disabled={off || gone} testID={`feed-pack-add-${card.id}`} />
    </Animated.View>
  );
}

export function FeedPackScreen({ save, onUse, onUseOwned = () => {}, onMoveFriend, onMoveObject, onSellFriend, onSellObject, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const pack = save.objectPack!;
  const cards = pack.cards ?? [];
  const left = picksLeft(save);
  const { picks } = packSize(pack.size, runBalance(save));
  const [tip, setTip] = useState<{ i: number; anchor: Anchor } | null>(null);
  const tipCard = tip && !pack.used.includes(tip.i) ? cards[tip.i] : null;
  const width = Math.floor((Math.min(W, 520) - PAD * 2 - GAP * (COLS - 1)) / COLS);

  // its posts slide in from the right, one after another, once the packet has burnt and their pictures are there
  const cardIn = useRef(cards.map(() => new Animated.Value(ANIMATE ? 0 : 1))).current;
  useEffect(() => {
    if (!ANIMATE) return;
    let here = true;
    const wait = useFx.getState().list.some((e) => e.kind === 'pack') ? PACK_OPEN_MS : 0;
    void packPicsIn(cards.map((c) => faceArt(c, save.feed)), wait).then(() => {
      if (here) Animated.stagger(90, cardIn.map((v) => Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(1.1)), useNativeDriver: true }))).start();
    });
    return () => void (here = false);
  }, [cardIn]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ flex: 1 }} testID="feed-pack">
      <Backdrop />
      <ShopBar
        where="pack"
        save={save}
        onSell={onSellFriend}
        onSellObject={onSellObject}
        onMoveFriend={onMoveFriend}
        onMoveObject={onMoveObject}
        objectWhy={(_id, i) => applyOwnedWhy(save, i, [])}
        onUseObject={(i) => (applyOwnedWhy(save, i, []) ? false : onUseOwned(i, []))}
        dragUse={false}
      />
      <View style={styles.head}>
        <PackHead save={save} gold={left > 0 && pack.used.length > 0} onClose={onClose}>
          {left <= 0 ? 'All added' : pack.used.length ? `${left} more to add` : `Add ${picks} of these posts`}
        </PackHead>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.cards} showsVerticalScrollIndicator={false}>
        {cards.map((c, i) => (
          <Animated.View key={c.id} style={{ zIndex: pack.used.includes(i) ? 3 : 1, transform: [{ translateX: cardIn[i].interpolate({ inputRange: [0, 1], outputRange: [W, 0] }) }] }}>
            <NewPost
              save={save}
              card={c}
              width={width}
              gone={pack.used.includes(i)}
              off={applyPackWhy(save, i, []) !== null}
              onAdd={() => {
                setTip(null);
                onUse(i, []);
              }}
              onTip={(anchor) => setTip((t) => (t?.i === i ? null : { i, anchor }))}
            />
          </Animated.View>
        ))}
      </ScrollView>
      {left <= 0 && <StickerButton label="Done" onPress={onClose} testID="pack-done" style={{ marginHorizontal: 18, marginBottom: insets.bottom + 14 }} />}

      <Popover anchor={tipCard ? tip!.anchor : null} onClose={() => setTip(null)} prefer="below" testID="feed-pack-tip">
        {tipCard && <PostInfo save={save} card={tipCard} />}
      </Popover>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingBottom: 14 },
  cards: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'flex-start', columnGap: GAP, rowGap: 22, paddingHorizontal: PAD, paddingTop: 4, paddingBottom: 12 },
  post: { ...sticker, borderWidth: EDGE, borderRadius: 14, overflow: 'hidden' },
  gives: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  dopamine: { color: '#fff', fontFamily: FONT.black, fontSize: 19, lineHeight: 24 },
});
