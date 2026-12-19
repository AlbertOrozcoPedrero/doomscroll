/**
 * The shop's stage 1: a social app's discover screen, in dark mode (later: the phone's light / dark setting).
 *
 *  - top: your clout and the Night button
 *  - your bar: the friends you follow (story rings: tap one to Unfollow, which sells it for half) and your
 *    objects (squares: tap one to Sell it for half)
 *  - "Suggested for you": the friends on offer, cards you swipe sideways: a big face (its border is its rarity
 *    colour), the @name and Follow. Tap a card: what it does, in a tooltip (objects will work the same way).
 *    Follow pays its price and adds it to your bar.
 *  - "Amazin' offer": first an object pack (a foil packet: Open buys it and opens it at once, ObjectPackScreen),
 *    then the objects row, in a light shop look: the picture (its border is its tier colour), its
 *    name and Buy (no deals: no crossed-out price or discount tag). Tap a card: what it does, in a tooltip.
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
import { buyFriendWhy, buyObjectWhy, friendCost, newSetCost, objectCost } from '../game/friendShop';
import { OBJECT_MAP, objectLabel, objectSellValue, objectText } from '../game/objects';
import { SaveData, ShopStage } from '../game/types';
import { RARITY, short } from '../theme';
import { RichText } from './Chips';
import { Clout } from './Icons';
import { Anchor, measureOrNull, Popover, ViewRef } from './Popover';
import { Face } from './GirlFace';
import { giftGirl, giftUnread } from '../game/giftShop';
import { buyObjectPackWhy, objectPackCost, packSize } from '../game/objectPack';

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

/** An object on offer, in a light shop look: the picture (border: its tier), its name and Buy. Tap it: what it does. */
function ObjectCard({ save, offerId, onBuy, onTip }: { save: SaveData; offerId: string; onBuy: (id: string) => void; onTip: (a: Anchor) => void }) {
  const ref = useRef<ViewRef>(null);
  const o = save.shop!.objects!.find((x) => x.id === offerId)!;
  const obj = OBJECT_MAP[o.object];
  const why = buyObjectWhy(save, o.id);
  const cost = objectCost(save, o.object);
  return (
    <Pressable
      ref={ref}
      style={[styles.card, styles.objCard]}
      onPress={() => measureOrNull(ref, (a) => onTip(a ?? { x: 16, y: 520, w: CARD_W, h: CARD_H }))}
      testID={`object-offer-${o.object}`}
      accessibilityLabel={`${objectLabel(obj)}, ${RARITY[obj.tier].label}`}
      accessibilityHint="Shows what this object does"
    >
      <View style={[styles.objPic, { borderColor: RARITY[obj.tier].color }]}>
        <Text style={{ fontSize: AVATAR * 0.5 }}>{obj.emoji}</Text>
      </View>
      <Text style={styles.objName} numberOfLines={1}>{objectLabel(obj)}</Text>
      <View style={{ flex: 1 }} />
      {o.sold ? (
        <View style={[styles.cardBtn, styles.boughtBtn]}>
          <Text style={styles.objBtnText}>Bought ✓</Text>
        </View>
      ) : (
        <Pressable onPress={() => !why && onBuy(o.id)} style={[styles.cardBtn, styles.buyBtn, !!why && { opacity: 0.45 }]} testID={`buy-${o.object}`} accessibilityLabel={`Buy ${objectLabel(obj)}`}>
          <Text style={styles.objBtnText}>{why === 'No room: sell an object' ? 'Full' : 'Buy'} · </Text>
          <Clout size={14} />
          <Text style={styles.objBtnText}>{cost}</Text>
        </Pressable>
      )}
    </Pressable>
  );
}

/** An object pack on offer: a foil packet (not an object: it never goes to your bar), "1/3" and Open */
function PackCard({ save, offerId, onOpen }: { save: SaveData; offerId: string; onOpen: (id: string) => void }) {
  const o = save.shop!.objectPacks!.find((x) => x.id === offerId)!;
  const s = packSize(o.size, runBalance(save));
  const why = buyObjectPackWhy(save, o.id);
  return (
    <LinearGradient colors={['#ffe08a', '#ff7eb3', '#9d7bff']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, styles.packCard]} testID={`object-pack-offer-${o.size}`}>
      <View style={styles.packTear} />
      <Text style={styles.packWord}>OBJECT PACK</Text>
      <Text style={styles.packCount}>{s.picks}/{s.objects}</Text>
      <Text style={styles.packLine}>Use {s.picks} of {s.objects} objects on posts from your feed</Text>
      <View style={{ flex: 1 }} />
      {o.sold ? (
        <View style={[styles.cardBtn, styles.packOpened]}>
          <Text style={styles.objBtnText}>Opened</Text>
        </View>
      ) : (
        <Pressable onPress={() => !why && onOpen(o.id)} style={[styles.cardBtn, styles.packBtn, !!why && { opacity: 0.45 }]} testID={`open-pack-${o.id}`} accessibilityLabel={`Open the object pack, ${s.picks} of ${s.objects}`}>
          <Text style={styles.packBtnText}>Open · </Text>
          <Clout size={14} />
          <Text style={styles.packBtnText}>{objectPackCost(save, o.size)}</Text>
        </Pressable>
      )}
    </LinearGradient>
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
  onBuyObject?: (offerId: string) => void;
  onSellObject?: (index: number) => void;
  onBuyPack?: (offerId: string) => void;
  onNext: () => void;
  onNight: () => void;
}

export function FriendShop({ save, onAdd, onSell, onNewSet, onBuyObject = () => {}, onSellObject = () => {}, onBuyPack = () => {}, onNext, onNight }: Props) {
  const insets = useSafeAreaInsets();
  const b = runBalance(save);
  const offers = (save.shop?.friends ?? []).filter((o) => FRIEND_MAP[o.friend]);
  const objectOffers = (save.shop?.objects ?? []).filter((o) => OBJECT_MAP[o.object]);
  const packOffers = save.shop?.objectPacks ?? [];
  const myObjects = (save.objects ?? []).filter((id) => OBJECT_MAP[id]);
  // a ring (friend i) or a square (object i) you tapped in the bar: Unfollow / Sell
  const [picked, setPicked] = useState<number | null>(null);
  const [pickedObj, setPickedObj] = useState<number | null>(null);
  const [objTip, setObjTip] = useState<{ id: string; anchor: Anchor } | null>(null);
  const tipObject = objTip ? OBJECT_MAP[objectOffers.find((o) => o.id === objTip.id)?.object ?? ''] : null;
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
      <Pressable
        onPress={() => {
          setPicked(null);
          setPickedObj(null);
        }}
        style={styles.barWrap}
        testID="friend-shop-bar"
      >
        <View style={styles.barLabels}>
          <Text style={styles.label}>Following {following}/{b.friends.slots}</Text>
          <Text style={styles.label}>Objects {myObjects.length}/{b.objects.slots}</Text>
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
          {Array.from({ length: b.objects.slots }, (_, i) => {
            const id = myObjects[i];
            if (!id) return <View key={`obj-${i}`} style={styles.emptySquare} testID={`object-slot-${i}`} />;
            const obj = OBJECT_MAP[id];
            return (
              <View key={`obj-${i}`} style={styles.slot}>
                <Pressable onPress={() => setPickedObj(pickedObj === i ? null : i)} accessibilityLabel={objectLabel(obj)} testID={`my-object-${i}`} style={[styles.square, pickedObj === i && styles.ringPicked]}>
                  <Text style={{ fontSize: 18 }}>{obj.emoji}</Text>
                </Pressable>
                {pickedObj === i && (
                  <Pressable
                    style={styles.unfollow}
                    onPress={() => {
                      setPickedObj(null);
                      onSellObject(i);
                    }}
                    testID={`sell-object-${i}`}
                  >
                    <Text style={styles.unfollowText} numberOfLines={1}>Sell +{objectSellValue(obj, b)}</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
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

        {/* the objects on offer */}
        <Text style={styles.section}>Amazin' offer</Text>
        {objectOffers.length + packOffers.length === 0 ? (
          <Text style={styles.none}>Sold out.</Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} testID="object-cards">
            {packOffers.map((o) => (
              <PackCard key={o.id} save={save} offerId={o.id} onOpen={onBuyPack} />
            ))}
            {objectOffers.map((o) => (
              <ObjectCard key={o.id} save={save} offerId={o.id} onBuy={onBuyObject} onTip={(anchor) => setObjTip((t) => (t?.id === o.id ? null : { id: o.id, anchor }))} />
            ))}
          </ScrollView>
        )}
        {myObjects.length >= b.objects.slots && <Text style={styles.hint}>Objects full: tap a square up top to sell</Text>}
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

      <Popover anchor={tipObject ? objTip!.anchor : null} onClose={() => setObjTip(null)} prefer="above" testID="object-tip">
        {tipObject && (
          <View style={styles.tip}>
            <Text style={styles.tipTitle}>{objectLabel(tipObject)}</Text>
            <RichText text={objectText(tipObject)} color="#fff" size={14} iconTypes />
            <Text style={[styles.tipRarity, { color: RARITY[tipObject.tier].color }]}>{RARITY[tipObject.tier].label} · one use, at night</Text>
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

  square: { width: SLOT, height: SLOT, borderRadius: 11, borderWidth: 2, borderColor: '#fff', backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  // the objects row: a light shop look (the game's colours, no stars or delivery)
  objCard: { backgroundColor: '#f6f2fc' },
  objPic: { width: AVATAR, height: AVATAR - 16, borderRadius: 12, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', marginBottom: 8 },
  objName: { color: '#1c1828', fontWeight: '700', fontSize: 13, marginBottom: 2 },
  buyBtn: { flexDirection: 'row', gap: 2, backgroundColor: C.gold },
  boughtBtn: { backgroundColor: '#e3dcef' },
  objBtnText: { color: '#1c1828', fontWeight: '800', fontSize: 14 },
  // an object pack: a foil packet, its own shape and colours
  packCard: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.6)', overflow: 'hidden' },
  packTear: { position: 'absolute', top: 6, left: 0, right: 0, height: 4, borderTopWidth: 4, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.8)' },
  packWord: { color: '#2a1650', fontWeight: '800', fontSize: 11, letterSpacing: 1.5, marginTop: 8 },
  packCount: { color: '#2a1650', fontWeight: '900', fontSize: 44, marginTop: 4 },
  packLine: { color: '#2a1650', fontWeight: '700', fontSize: 12, textAlign: 'center', lineHeight: 16 },
  packBtn: { flexDirection: 'row', gap: 2, backgroundColor: '#2a1650' },
  packBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  packOpened: { backgroundColor: 'rgba(42,22,80,0.25)' },

  foot: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10 },
  footBtn: { flex: 1, height: 46, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  footBtnWrap: { flex: 1, height: 46, borderRadius: 12, overflow: 'hidden' },
  refresh: { backgroundColor: C.card },
  footText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  msgFace: { marginRight: 8, borderRadius: 17, borderWidth: 2, borderColor: '#fff' },
  badge: { position: 'absolute', top: -6, right: -8, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#ff2d55', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontWeight: '900', fontSize: 10 },
});
