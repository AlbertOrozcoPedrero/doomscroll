/**
 * The shop's stage 1: a social app's discover screen, in dark mode (later: the phone's light / dark setting).
 *
 *  - top: your clout and the Night button
 *  - your bar: the friends you follow (story rings: tap one to Unfollow, which sells it for half) and your
 *    objects (squares; objects aren't in the game yet: empty slots)
 *  - "Suggested for you": the friends on offer, cards you swipe sideways: a big face (its border is its rarity
 *    colour), the @name and Follow. Tap a card: what it does, in a tooltip (objects will work the same way).
 *    Follow pays its price and adds it to your bar.
 *  - "Amazin' offer": the objects row (coming soon)
 *  - footer: Refresh (a new set of faces) and a new message from the girl of the day (her face, an unread badge):
 *    on to the Gift, her chat
 *
 * `StageTabs` (① Friends · ② Gift · ③ Shop) sits on top of the old shop grid, to come back here.
 */
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runBalance } from '../game/locations';
import { FRIEND_MAP, friendHandle, friendSellValue, friendText } from '../game/friends';
import { buyFriendWhy, friendCost, newSetCost } from '../game/friendShop';
import { SaveData, ShopStage } from '../game/types';
import { RARITY, short } from '../theme';
import { RichText } from './Chips';
import { Clout } from './Icons';
import { Anchor, measureOrNull, Popover, ViewRef } from './Popover';
import { Face } from './GirlFace';
import { giftGirl, giftUnread } from '../game/giftShop';

export function StageTabs({ stage, onStage }: { stage: ShopStage; onStage: (s: ShopStage) => void }) {
  const tab = (id: ShopStage, label: string) => (
    <Pressable key={id} onPress={() => onStage(id)} style={[styles.tab, stage === id && styles.tabOn]} testID={`stage-${id}`} accessibilityState={{ selected: stage === id }}>
      <Text style={[styles.tabText, stage === id && styles.tabTextOn]}>{label}</Text>
    </Pressable>
  );
  return <View style={styles.tabs}>{[tab('friends', '① Friends'), tab('gift', '② Gift'), tab('shop', '③ Shop')]}</View>;
}

/** the app's dark palette (one place, for when the light theme comes) */
export const C = {
  bgTop: '#2a1650',
  bg: '#0f0b19',
  card: '#1c1828',
  text: '#ffffff',
  dim: '#a7a0bd',
  line: '#2c2740',
  empty: '#4a4363',
  gold: '#ffd23f',
};
export const GRADIENT = ['#ff3d7f', '#a855f7'] as const;
const RING_GRADIENT = ['#ffb36b', '#ff3d7f', '#a855f7'] as const;
/** objects aren't in the game yet: the bar shows their (empty) slots */
const OBJECT_SLOTS = 2;

const SLOT = 38;
const CARD_W = 148;
const CARD_H = 226;
/** the face: as big as the card allows now that what it does is in the tooltip */
const AVATAR = 116;

/** A gradient pill button (Follow, Night, Gift) */
export function GradientButton({ children, onPress, style, disabled, testID, label }: { children: React.ReactNode; onPress: () => void; style?: object; disabled?: boolean; testID?: string; label?: string }) {
  return (
    <Pressable onPress={() => !disabled && onPress()} testID={testID} accessibilityLabel={label} style={[style, disabled && { opacity: 0.45 }]}>
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.gradientFill}>
        {children}
      </LinearGradient>
    </Pressable>
  );
}

/** A suggestion: the face (its border is the rarity), the @name, Follow at the bottom. Tap it: what it does (a tooltip). */
function FriendCard({ save, offerId, onAdd, onTip }: { save: SaveData; offerId: string; onAdd: (id: string) => void; onTip: (a: Anchor) => void }) {
  const ref = useRef<ViewRef>(null);
  const o = save.shop!.friends!.find((x) => x.id === offerId)!;
  const f = FRIEND_MAP[o.friend];
  const why = buyFriendWhy(save, o.id);
  return (
    <Pressable
      ref={ref}
      style={styles.card}
      // (measure the card itself: a press's own position is relative to whatever it landed on, the face or
      // the name, so the tooltip would drift; the cards aren't moved by native animations, so measuring is right)
      onPress={() => measureOrNull(ref, (a) => onTip(a ?? { x: 16, y: 260, w: CARD_W, h: CARD_H }))}
      testID={`friend-offer-${o.friend}`}
      accessibilityLabel={`${friendHandle(f)}, ${RARITY[f.rarity].label}`}
      accessibilityHint="Shows what this friend does"
    >
      <View style={[styles.avatar, { borderColor: RARITY[f.rarity].color }]}>
        <Text style={{ fontSize: AVATAR * 0.46 }}>{f.emoji}</Text>
      </View>
      <Text style={styles.handle} numberOfLines={1}>{friendHandle(f)}</Text>
      <View style={{ flex: 1 }} />
      {o.sold ? (
        <View style={[styles.cardBtn, styles.followingBtn]}>
          <Text style={styles.cardBtnText}>Following ✓</Text>
        </View>
      ) : (
        <GradientButton onPress={() => onAdd(o.id)} disabled={!!why} style={styles.cardBtnWrap} testID={`add-${o.friend}`} label={`Follow ${friendHandle(f)}`}>
          <Text style={styles.cardBtnText}>{why === 'No room: sell a friend' ? 'Full' : 'Follow'} · </Text>
          <Clout size={14} />
          <Text style={styles.cardBtnText}>{friendCost(save, o.friend)}</Text>
        </GradientButton>
      )}
    </Pressable>
  );
}

/** The shop's top: your clout, and on to the night */
/** The shop's top bar: your clout, and on to the night (left out where you can't go yet) */
export function ShopTop({ save, onNight, nightTestID = 'start-night' }: { save: SaveData; onNight?: () => void; nightTestID?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
      <View style={styles.clout}>
        <Clout size={18} />
        <Text style={styles.cloutText} testID="balance">{short(save.clout)}</Text>
      </View>
      {onNight && (
        <GradientButton onPress={onNight} style={styles.night} testID={nightTestID} label={`Night ${save.day}`}>
          <Text style={styles.nightText}>Night {save.day} ›</Text>
        </GradientButton>
      )}
    </View>
  );
}

interface Props {
  save: SaveData;
  onAdd: (offerId: string) => void;
  onSell: (index: number) => void;
  onNewSet: () => void;
  onNext: () => void;
  onNight: () => void;
}

export function FriendShop({ save, onAdd, onSell, onNewSet, onNext, onNight }: Props) {
  const insets = useSafeAreaInsets();
  const b = runBalance(save);
  const offers = (save.shop?.friends ?? []).filter((o) => FRIEND_MAP[o.friend]);
  const [picked, setPicked] = useState<number | null>(null);
  // a card you tapped: what that friend does, in a tooltip pointing at it
  const [tip, setTip] = useState<{ id: string; anchor: Anchor } | null>(null);
  const tipFriend = tip ? FRIEND_MAP[offers.find((o) => o.id === tip.id)?.friend ?? ''] : null;
  const setCost = newSetCost(save);
  const canNewSet = save.clout >= setCost;
  const following = save.friends.filter((id) => FRIEND_MAP[id]).length;
  const girl = giftGirl(save);
  const unread = giftUnread(save);

  return (
    <LinearGradient colors={[C.bgTop, C.bg, C.bg]} locations={[0, 0.45, 1]} style={{ flex: 1 }} testID="friend-shop">
      <ShopTop save={save} onNight={onNight} />

      {/* your bar: friends (rings) and objects (squares) */}
      <Pressable onPress={() => setPicked(null)} style={styles.barWrap} testID="friend-shop-bar">
        <View style={styles.barLabels}>
          <Text style={styles.label}>Following {following}/{b.friends.slots}</Text>
          <Text style={styles.label}>Objects 0/{OBJECT_SLOTS}</Text>
        </View>
        <View style={styles.bar}>
          {Array.from({ length: b.friends.slots }, (_, i) => {
            const id = save.friends[i];
            if (!id || !FRIEND_MAP[id]) return <View key={`empty-${i}`} style={styles.emptyRing} testID={`shop-slot-${i}`} />;
            const f = FRIEND_MAP[id];
            return (
              <View key={id} style={styles.slot}>
                <Pressable onPress={() => setPicked(picked === i ? null : i)} accessibilityLabel={friendHandle(f)} testID={`my-friend-${id}`}>
                  <LinearGradient colors={RING_GRADIENT} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={[styles.ring, picked === i && styles.ringPicked]}>
                    <View style={styles.ringFace}>
                      <Text style={{ fontSize: 17 }}>{f.emoji}</Text>
                    </View>
                  </LinearGradient>
                </Pressable>
                {picked === i && (
                  <Pressable
                    style={styles.unfollow}
                    onPress={() => {
                      setPicked(null);
                      onSell(i);
                    }}
                    testID={`sell-${id}`}
                  >
                    <Text style={styles.unfollowText} numberOfLines={1}>Unfollow +{friendSellValue(f, b)}</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
          <View style={styles.divider} />
          {Array.from({ length: OBJECT_SLOTS }, (_, i) => <View key={`obj-${i}`} style={styles.emptySquare} testID={`object-slot-${i}`} />)}
        </View>
      </Pressable>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        {/* the friends on offer */}
        <Text style={styles.section}>Suggested for you</Text>
        {offers.length === 0 ? (
          <Text style={styles.none}>You know everyone already.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} testID="friend-cards">
            {offers.map((o) => (
              <FriendCard
                key={o.id}
                save={save}
                offerId={o.id}
                onAdd={onAdd}
                onTip={(anchor) => setTip((t) => (t?.id === o.id ? null : { id: o.id, anchor }))}
              />
            ))}
          </ScrollView>
        )}
        {save.friends.length >= b.friends.slots && <Text style={styles.hint}>Following 6: tap a ring up top to unfollow</Text>}

        {/* the objects row: not in the game yet */}
        <Text style={styles.section}>Amazin' offer</Text>
        <View style={styles.soon} testID="objects-soon">
          <Text style={styles.soonText}>New objects for your phone, coming soon</Text>
        </View>
      </ScrollView>

      <Popover anchor={tipFriend ? tip!.anchor : null} onClose={() => setTip(null)} prefer="below" testID="friend-tip">
        {tipFriend && (
          <View style={styles.tip}>
            <Text style={styles.tipTitle}>{friendHandle(tipFriend)}</Text>
            <RichText text={friendText(tipFriend)} color="#fff" size={14} iconTypes />
            <Text style={[styles.tipRarity, { color: RARITY[tipFriend.rarity].color }]}>{RARITY[tipFriend.rarity].label}</Text>
          </View>
        )}
      </Popover>

      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        <Pressable style={[styles.footBtn, styles.refresh, !canNewSet && { opacity: 0.45 }]} onPress={() => canNewSet && onNewSet()} testID="new-set" accessibilityLabel="Refresh">
          <Text style={styles.footText}>↻ Refresh · </Text>
          <Clout size={15} />
          <Text style={styles.footText}>{setCost === 0 ? 'free' : setCost}</Text>
        </Pressable>
        {/* on to the gift: a message from her (the girl of the day), unread until you answer */}
        <GradientButton onPress={onNext} style={styles.footBtnWrap} testID="to-shop" label={`New message from ${girl.name}`}>
          <View style={styles.msgFace}>
            <Face who={girl.id} size={30} />
            {unread > 0 && (
              <View style={styles.badge} testID="gift-badge">
                <Text style={styles.badgeText}>{unread}</Text>
              </View>
            )}
          </View>
          <Text style={styles.footText} numberOfLines={1}>{unread > 0 ? 'New message' : girl.name} ›</Text>
        </GradientButton>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  tab: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 2, borderColor: 'transparent' },
  tabOn: { backgroundColor: '#ff3d7f', borderColor: '#fff' },
  tabText: { color: '#cfc6ef', fontWeight: '800', fontSize: 13 },
  tabTextOn: { color: '#fff' },

  gradientFill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, flex: 1 },

  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
  clout: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  cloutText: { color: C.gold, fontWeight: '700', fontSize: 18, fontVariant: ['tabular-nums'] },
  night: { height: 34, borderRadius: 17, overflow: 'hidden' },
  nightText: { color: '#fff', fontWeight: '700', fontSize: 14, paddingHorizontal: 14 },

  barWrap: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 22 },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  label: { color: C.dim, fontWeight: '600', fontSize: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  slot: { alignItems: 'center' },
  ring: { width: SLOT, height: SLOT, borderRadius: SLOT / 2, padding: 2 },
  ringPicked: { transform: [{ scale: 1.1 }] },
  ringFace: { flex: 1, borderRadius: SLOT / 2, borderWidth: 2, borderColor: C.bgTop, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  emptyRing: { width: SLOT, height: SLOT, borderRadius: SLOT / 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.empty },
  emptySquare: { width: SLOT, height: SLOT, borderRadius: 11, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.empty },
  divider: { width: 1, height: SLOT, backgroundColor: C.line, marginHorizontal: 3 },
  unfollow: { position: 'absolute', bottom: -20, width: 84, alignItems: 'center', backgroundColor: C.card, borderRadius: 9, paddingVertical: 2, borderWidth: 1, borderColor: C.line },
  unfollowText: { color: '#ff6b9a', fontWeight: '700', fontSize: 11 },

  section: { color: C.text, fontWeight: '700', fontSize: 17, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  none: { color: C.dim, fontSize: 14, paddingHorizontal: 16 },
  row: { paddingHorizontal: 16, gap: 10 },
  card: { width: CARD_W, height: CARD_H, backgroundColor: C.card, borderRadius: 14, alignItems: 'center', paddingHorizontal: 10, paddingTop: 14, paddingBottom: 10 },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2c2645', marginBottom: 8 },
  handle: { color: C.text, fontWeight: '700', fontSize: 13, marginBottom: 2 },
  cardBtnWrap: { alignSelf: 'stretch', height: 34, borderRadius: 9, overflow: 'hidden' },
  cardBtn: { alignSelf: 'stretch', height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  followingBtn: { backgroundColor: '#2c2645' },
  cardBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  tip: { gap: 4, paddingVertical: 2 },
  tipTitle: { color: '#fff', fontWeight: '700', fontSize: 15 },
  tipRarity: { fontWeight: '700', fontSize: 12 },
  hint: { color: C.gold, fontWeight: '600', fontSize: 13, paddingHorizontal: 16, paddingTop: 10 },

  soon: { marginHorizontal: 16, height: 120, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.empty, alignItems: 'center', justifyContent: 'center' },
  soonText: { color: C.dim, fontWeight: '600', fontSize: 13 },

  foot: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10 },
  footBtn: { flex: 1, height: 46, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  footBtnWrap: { flex: 1, height: 46, borderRadius: 12, overflow: 'hidden' },
  refresh: { backgroundColor: C.card },
  footText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  msgFace: { marginRight: 8, borderRadius: 17, borderWidth: 2, borderColor: '#fff' },
  badge: { position: 'absolute', top: -6, right: -8, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#ff2d55', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontWeight: '900', fontSize: 10 },
});
