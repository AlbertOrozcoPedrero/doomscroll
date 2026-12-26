/**
 * An open Friend pack (objectPack.ts), full screen: your bar on top, where it is in the shop, the packet with how many
 * you can still follow and Skip (as every pack), then its friends on the shop's own cards. Tap one: what it does.
 * Follow: its face flies into your bar and its card burns. A full bar: sell a friend (drag it onto Sell) first.
 * With none left to follow, Done.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { friendLines, friendTextNow, morningFacts } from '../game/currently';
import { FRIEND_MAP, friendHandle } from '../game/friends';
import { runBalance } from '../game/locations';
import { applyOwnedWhy, applyPackWhy, packSize, picksLeft } from '../game/objectPack';
import { SaveData } from '../game/types';
import { playFx, Rect, setAway, useFx } from '../state/fx';
import { Burnt, CARD_H, FriendTicket, picSpot, ShopBar } from './FriendShop';
import { PACK_OPEN_MS } from './FxLayer';
import { PackHead } from './ObjectPackScreen';
import { Anchor, Popover } from './Popover';
import { Backdrop, StickerButton } from './Sticker';
import { ItemTip } from './Tip';

const ANIMATE = process.env.NODE_ENV !== 'test';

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

export function FriendPackScreen({ save, onUse, onUseOwned = () => {}, onMoveFriend, onMoveObject, onSellFriend, onSellObject, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const pack = save.objectPack!;
  const left = picksLeft(save);
  const { picks } = packSize(pack.size, runBalance(save));
  const [tip, setTip] = useState<{ i: number; anchor: Anchor } | null>(null);
  const tipFriend = tip && !pack.used.includes(tip.i) ? { ...FRIEND_MAP[pack.objects[tip.i]], buzz: pack.buzz?.[pack.objects[tip.i]] } : null;
  // the cards still burning (their friends are in your bar)
  const [burning, setBurning] = useState<number[]>([]);

  // the one you follow flies from its card into its place in your bar, once it's really yours
  const followed = useRef<{ at: Rect | null } | null>(null);
  const had = useRef(save);
  useLayoutEffect(() => {
    const was = had.current;
    had.current = save;
    const f = followed.current;
    followed.current = null;
    if (!f || was === save) return;
    const i = save.friends.length - 1;
    if (save.friends.length <= was.friends.length) return setAway('friend', was.friends.length, false);
    playFx({ kind: 'get', id: save.friends[i], from: picSpot(f.at), lift: true, to: { kind: 'friend', i } });
  }, [save]);
  const follow = (i: number, at: Rect | null) => {
    const now = had.current;
    if (followed.current || applyPackWhy(now, i, [])) return;
    followed.current = { at };
    setTip(null);
    if (ANIMATE && useFx.getState().on && at) setBurning((l) => [...l, i]);
    if (useFx.getState().on) setAway('friend', now.friends.length, true);
    onUse(i, []);
  };

  // its cards slide in from the right, one after another, once the packet has burnt
  const cardIn = useRef(pack.objects.map(() => new Animated.Value(ANIMATE ? 0 : 1))).current;
  useEffect(() => {
    if (!ANIMATE) return;
    const wait = useFx.getState().list.some((e) => e.kind === 'pack') ? PACK_OPEN_MS : 0;
    Animated.sequence([
      Animated.delay(wait),
      Animated.stagger(90, cardIn.map((v) => Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.back(1.1)), useNativeDriver: true }))),
    ]).start();
  }, [cardIn]);

  return (
    <View style={{ flex: 1 }} testID="friend-pack">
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
          {left <= 0 ? 'All followed' : pack.used.length ? `${left} more to follow` : `Follow ${picks} of these friends`}
        </PackHead>
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.cards} showsVerticalScrollIndicator={false}>
        {pack.objects.map((id, i) => {
          const gone = pack.used.includes(i);
          if (gone && !burning.includes(i)) return null;
          const card = (
            <FriendTicket
              friend={FRIEND_MAP[id]}
              buzz={pack.buzz?.[id]}
              why={gone ? null : applyPackWhy(save, i, [])}
              gone={gone}
              onAdd={(at) => follow(i, at)}
              onTip={(anchor) => setTip((t) => (t?.i === i ? null : { i, anchor }))}
            />
          );
          if (gone) return <Burnt key={`burnt-${id}`} onGone={() => setBurning((l) => l.filter((x) => x !== i))}>{card}</Burnt>;
          return (
            <Animated.View key={id} style={{ height: CARD_H, opacity: left <= 0 ? 0.45 : cardIn[i], transform: [{ translateX: cardIn[i].interpolate({ inputRange: [0, 1], outputRange: [W, 0] }) }] }}>
              {card}
            </Animated.View>
          );
        })}
      </ScrollView>
      {left <= 0 && <StickerButton label="Done" onPress={onClose} testID="pack-done" style={{ marginHorizontal: 18, marginBottom: insets.bottom + 14 }} />}

      <Popover anchor={tipFriend ? tip!.anchor : null} onClose={() => setTip(null)} prefer="below" testID="friend-tip">
        {tipFriend && <ItemTip id={tipFriend.id} title={friendHandle(tipFriend)} lines={friendLines(tipFriend, friendTextNow(tipFriend, morningFacts(save), { offer: true, last: save.lastObject }))} />}
      </Popover>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 16, paddingBottom: 10 },
  cards: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'flex-start', gap: 15, paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12 },
});
