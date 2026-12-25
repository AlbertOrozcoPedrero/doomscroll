/**
 * The shop's stage 1: a social app's discover screen, in dark mode (later: the phone's light / dark setting).
 *
 *  - top: your bar (LoadoutBar, the same as at night): the friends you follow and your objects, in one line. Tap one:
 *    what it does. Drag one sideways to sort; drag it down off the bar to unfollow / sell it for half its price
 *  - "Suggested for you" (Balatro's two card slots): two cards, each a friend (a big face, its border its rarity colour,
 *    the @name, Follow) or an object (a light shop look: the picture, its name, Buy). Tap a card: what it does.
 *  - "Amazin' offer": the voucher (a gold ticket: an account upgrade; buy it and the week's second one takes its place)
 *    and two packs (foil packets: Open buys one and opens it at once, ObjectPackScreen). What you bought leaves its row.
 *  - footer: your clout and Refresh (two new suggestions; the voucher and the packs stay) in one row, then on to the night, full width (with balance
 *    `gift.on`: a new message from the girl of the day, on to the Gift, her chat, and from there to the night)
 *
 * `StageTabs` (① Friends · ② Gift · ③ Shop) sits on top of the old shop grid, to come back here.
 */
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runBalance } from '../game/locations';
import { FRIEND_MAP, friendHandle, friendSellValue, friendText } from '../game/friends';
import { buyFriendWhy, buyObjectWhy, friendCost, newSetCost, objectCost, suggestions } from '../game/friendShop';
import { UPGRADES } from '../game/economy';
import { currentVoucher, describeChoice, offerCost } from '../game/shop';
import { OBJECT_MAP, objectLabel, objectSellValue, objectText } from '../game/objects';
import { SaveData, ShopStage } from '../game/types';
import { RARITY, short } from '../theme';
import { FONT, INK, OutlinedText } from './AnimeText';
import { RichText } from './Chips';
import { Clout, UpgradeGlyph } from './Icons';
import { Backdrop, S, sticker, StickerButton } from './Sticker';
import { Anchor, measureOrNull, Popover, ViewRef } from './Popover';
import { Face } from './GirlFace';
import { ItemPic } from './ItemPic';
import { ItemTip, LoadoutBar } from './LoadoutBar';
import { giftGirl, giftUnread } from '../game/giftShop';
import { buyObjectPackWhy, objectPackCost, PACK_KINDS, packKind, packSize } from '../game/objectPack';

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

const CARD_W = 148;
const CARD_H = 232;
/** the face: as big as the card allows now that what it does is in the tooltip */
const AVATAR = 116;

/** The main button, with its own content (Night, Wake up) */
export function GradientButton({ children, onPress, style, disabled, testID, label }: { children: React.ReactNode; onPress: () => void; style?: object; disabled?: boolean; testID?: string; label?: string }) {
  return (
    <StickerButton onPress={onPress} testID={testID} accessibilityLabel={label} style={style} disabled={disabled}>
      {children}
    </StickerButton>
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
        <ItemPic id={f.id} size={AVATAR - 6} />
      </View>
      <Text style={styles.handle} numberOfLines={1}>{friendHandle(f)}</Text>
      <View style={{ flex: 1 }} />
      <StickerButton size="xs" onPress={() => onAdd(o.id)} disabled={!!why} style={styles.cardBtn} testID={`add-${o.friend}`} accessibilityLabel={`Follow ${friendHandle(f)}`}>
        <Text style={styles.cardBtnText}>{why === 'No room: sell a friend' ? 'Full' : 'Follow'}</Text>
        <Clout size={15} />
        <Text style={styles.cardBtnText}>{friendCost(save, o.friend)}</Text>
      </StickerButton>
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
        <ItemPic id={obj.id} size={AVATAR - 6} height={AVATAR - 22} radius={9} />
      </View>
      <Text style={styles.objName} numberOfLines={1}>{objectLabel(obj)}</Text>
      <View style={{ flex: 1 }} />
      <StickerButton kind="gold" size="xs" onPress={() => onBuy(o.id)} disabled={!!why} style={styles.cardBtn} testID={`buy-${o.object}`} accessibilityLabel={`Buy ${objectLabel(obj)}`}>
        <Text style={styles.objBtnText}>{why === 'No room: sell an object' ? 'Full' : 'Buy'}</Text>
        <Clout size={15} />
        <Text style={styles.objBtnText}>{cost}</Text>
      </StickerButton>
    </Pressable>
  );
}

/** The voucher on offer: a ticket, gold with a notch on each side. Tap it: what it does. */
function VoucherCard({ save, width, onBuy, onTip }: { save: SaveData; width: number; onBuy: (id: string) => void; onTip: (a: Anchor) => void }) {
  const ref = useRef<ViewRef>(null);
  const o = currentVoucher(save);
  if (!o)
    return (
      <View style={[styles.card, styles.voucherNone, { width }]} testID="voucher-none">
        <Text style={styles.voucherNoneText}>New voucher next week</Text>
      </View>
    );
  const cost = offerCost(save, o);
  const u = UPGRADES.find((x) => x.id === o.key)!;
  return (
    <Pressable
      ref={ref}
      style={[styles.card, styles.voucher, { width }]}
      onPress={() => measureOrNull(ref, (a) => onTip(a ?? { x: 16, y: 520, w: width, h: CARD_H }))}
      testID={`voucher-offer-${o.key}`}
      accessibilityLabel={`Voucher: ${u.name}`}
      accessibilityHint="Shows what this voucher does"
    >
      <View style={[styles.notch, { left: -11 }]} />
      <View style={[styles.notch, { right: -11 }]} />
      <Text style={styles.packWord}>VOUCHER</Text>
      <View style={styles.voucherPic}>
        <UpgradeGlyph emoji={u.emoji} size={40} />
      </View>
      <Text style={styles.voucherName} numberOfLines={2}>{u.name}</Text>
      <View style={{ flex: 1 }} />
      <StickerButton kind="dark" size="xs" onPress={() => onBuy(o.id)} disabled={cost === null || save.clout < cost} style={styles.cardBtn} testID={`buy-voucher-${o.key}`} accessibilityLabel={`Buy ${u.name}`}>
        <Text style={styles.cardBtnText}>Buy</Text>
        <Clout size={15} />
        <Text style={styles.cardBtnText}>{cost ?? ''}</Text>
      </StickerButton>
    </Pressable>
  );
}

/** A pack on offer: a foil packet in its kind's colours (not an object: it never goes to your bar), "1/3" and Open */
function PackCard({ save, offerId, width, onOpen }: { save: SaveData; offerId: string; width: number; onOpen: (id: string) => void }) {
  const o = save.shop!.objectPacks!.find((x) => x.id === offerId)!;
  const s = packSize(o.size, runBalance(save));
  const why = buyObjectPackWhy(save, o.id);
  const kind = PACK_KINDS[packKind(o)];
  return (
    <LinearGradient colors={kind.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.card, styles.packCard, { width }]} testID={`object-pack-offer-${o.size}`}>
      <View style={styles.packTear} />
      <Text style={styles.packWord}>{kind.name.toUpperCase()}</Text>
      <Text style={styles.packCount}>{s.picks}/{s.objects}</Text>
      <Text style={styles.packLine}>{packKind(o) === 'hands' ? `Pick ${s.picks} of ${s.objects} kinds of hand to level up` : `Use ${s.picks} of ${s.objects} objects ${kind.on}`}</Text>
      <View style={{ flex: 1 }} />
      <StickerButton kind="dark" size="xs" onPress={() => onOpen(o.id)} disabled={!!why} style={styles.cardBtn} testID={`open-pack-${o.id}`} accessibilityLabel={`Open the ${kind.name}, ${s.picks} of ${s.objects}`}>
        <Text style={styles.cardBtnText}>Open</Text>
        <Clout size={15} />
        <Text style={styles.cardBtnText}>{objectPackCost(save, o.size)}</Text>
      </StickerButton>
    </LinearGradient>
  );
}

interface Props {
  save: SaveData;
  onAdd: (offerId: string) => void;
  onSell: (index: number) => void;
  onNewSet: () => void;
  onBuyObject?: (offerId: string) => void;
  onSellObject?: (index: number) => void;
  onMoveFriend?: (from: number, to: number) => void;
  onMoveObject?: (from: number, to: number) => void;
  onBuyPack?: (offerId: string) => void;
  onBuyVoucher?: (offerId: string) => void;
  onNext: () => void;
}

export function FriendShop({ save, onAdd, onSell, onNewSet, onBuyObject = () => {}, onSellObject = () => {}, onMoveFriend, onMoveObject, onBuyPack = () => {}, onBuyVoucher = () => {}, onNext }: Props) {
  const insets = useSafeAreaInsets();
  const b = runBalance(save);
  // the two suggestions, friends and objects mixed; what you bought leaves the row, as opened packs do
  const offers = suggestions(save.shop);
  const packOffers = (save.shop?.objectPacks ?? []).filter((o) => !o.sold);
  const myObjects = (save.objects ?? []).filter((id) => OBJECT_MAP[id]);
  // a ring (friend i) or a square (object i) you tapped in the bar: Unfollow / Sell
  const [objTip, setObjTip] = useState<{ id: string; anchor: Anchor } | null>(null);
  const tipObject = objTip ? OBJECT_MAP[save.shop?.objects?.find((o) => o.id === objTip.id && !o.sold)?.object ?? ''] : null;
  // a card you tapped: what that friend does, in a tooltip pointing at it
  const [tip, setTip] = useState<{ id: string; anchor: Anchor } | null>(null);
  const tipFriend = tip ? FRIEND_MAP[save.shop?.friends?.find((o) => o.id === tip.id && !o.sold)?.friend ?? ''] : null;
  const setCost = newSetCost(save);
  const canNewSet = save.clout >= setCost;
  // the bottom row is always whole on screen: the voucher and two packs
  const { width: W } = useWindowDimensions();
  const rowCard = Math.min(CARD_W, (W - 2 * 18 - 2 * 12) / 3);
  // the voucher you tapped
  const [voucherTip, setVoucherTip] = useState<Anchor | null>(null);
  const voucher = currentVoucher(save);
  const voucherText = voucher && describeChoice('phone', voucher.key, save);
  const following = save.friends.filter((id) => FRIEND_MAP[id]).length;
  const girl = giftGirl(save);
  const unread = giftUnread(save);

  return (
    <View style={{ flex: 1 }} testID="friend-shop">
      <Backdrop />
      {/* your bar, as on every screen (LoadoutBar), at the top: tap one for what it does, drag to sort, drag down to sell */}
      <View style={[styles.barWrap, { paddingTop: insets.top + 12 }]} testID="friend-shop-bar">
        <View style={styles.barLabels}>
          <Text style={styles.label}>Following {following}/{b.friends.slots}</Text>
          <Text style={styles.label}>Objects {myObjects.length}/{b.objects.slots}</Text>
        </View>
        <LoadoutBar
          friends={save.friends}
          grown={save.grown}
          objects={myObjects}
          friendSlots={b.friends.slots}
          objectSlots={b.objects.slots}
          onMoveFriend={onMoveFriend}
          onMoveObject={onMoveObject}
          onSellFriend={onSell}
          onSellObject={onSellObject}
          friendSellValue={(id) => friendSellValue(FRIEND_MAP[id], b)}
          objectSellValue={(id) => objectSellValue(OBJECT_MAP[id], b)}
        />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        {/* two cards, each a friend or an object */}
        <OutlinedText style={styles.sectionText} wrapStyle={styles.section}>Suggested for you</OutlinedText>
        {offers.length === 0 ? (
          // (an empty row keeps its cards' height: the screen doesn't jump)
          <View style={styles.empty} testID="friend-cards-empty">
            <Text style={styles.none}>Sold out.</Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, styles.centred]} testID="friend-cards">
            {offers.map((x) =>
              x.kind === 'friend' ? (
                <FriendCard key={x.o.id} save={save} offerId={x.o.id} onAdd={onAdd} onTip={(anchor) => setTip((t) => (t?.id === x.o.id ? null : { id: x.o.id, anchor }))} />
              ) : (
                <ObjectCard key={x.o.id} save={save} offerId={x.o.id} onBuy={onBuyObject} onTip={(anchor) => setObjTip((t) => (t?.id === x.o.id ? null : { id: x.o.id, anchor }))} />
              ),
            )}
          </ScrollView>
        )}
        {save.friends.length >= b.friends.slots && <Text style={styles.hint}>Following {b.friends.slots}: drag a face down off the bar to unfollow</Text>}
        {myObjects.length >= b.objects.slots && <Text style={styles.hint}>Objects full: drag a square down off the bar to sell</Text>}

        {/* the week's voucher and two packs */}
        <OutlinedText style={styles.sectionText} wrapStyle={styles.section}>Amazin' offer</OutlinedText>
        <View style={styles.offerRow} testID="offer-cards">
          <VoucherCard save={save} width={rowCard} onBuy={onBuyVoucher} onTip={(a) => setVoucherTip((t) => (t ? null : a))} />
          {packOffers.map((o) => (
            <PackCard key={o.id} save={save} offerId={o.id} width={rowCard} onOpen={onBuyPack} />
          ))}
        </View>
      </ScrollView>

      <Popover anchor={tipFriend ? tip!.anchor : null} onClose={() => setTip(null)} prefer="below" testID="friend-tip">
        {tipFriend && <ItemTip bare id={tipFriend.id} title={friendHandle(tipFriend)} text={friendText(tipFriend)} />}
      </Popover>

      <Popover anchor={tipObject ? objTip!.anchor : null} onClose={() => setObjTip(null)} prefer="below" testID="object-tip">
        {tipObject && <ItemTip bare id={tipObject.id} title={objectLabel(tipObject)} text={objectText(tipObject)} />}
      </Popover>

      <Popover anchor={voucherText ? voucherTip : null} onClose={() => setVoucherTip(null)} prefer="above" testID="voucher-tip">
        {voucherText && (
          <View style={styles.voucherTip}>
            <Text style={styles.voucherTipName}>{voucherText.title}</Text>
            <RichText text={voucherText.description} color="#fff" size={13} iconTypes />
          </View>
        )}
      </Popover>

      <View style={[styles.foot, { paddingBottom: insets.bottom + 14 }]}>
        {/* your clout, next to Refresh (what it spends) */}
        <View style={styles.footRow}>
          <View style={styles.clout}>
            <Clout size={18} />
            <Text style={styles.cloutText} testID="balance">{short(save.clout)}</Text>
          </View>
          <StickerButton kind="dark" size="s" onPress={onNewSet} disabled={!canNewSet} style={{ flex: 1 }} testID="new-set" accessibilityLabel="Refresh">
            <Text style={styles.footText}>↻ Refresh</Text>
            <Clout size={15} />
            <Text style={styles.footText}>{setCost === 0 ? 'free' : setCost}</Text>
          </StickerButton>
        </View>
        {b.gift.on ? (
          // on to the gift: a message from her (the girl of the day), unread until you answer
          <StickerButton onPress={onNext} testID="to-shop" accessibilityLabel={`New message from ${girl.name}`}>
            <View style={styles.msgFace}>
              <Face who={girl.id} size={30} />
              {unread > 0 && (
                <View style={styles.badge} testID="gift-badge">
                  <Text style={styles.badgeText}>{unread}</Text>
                </View>
              )}
            </View>
            <Text style={styles.footText} numberOfLines={1}>{unread > 0 ? 'New message' : girl.name} ›</Text>
          </StickerButton>
        ) : (
          <StickerButton label={`Night ${save.day} ›`} onPress={onNext} testID="to-shop" />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4 },
  tab: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 2, borderColor: 'transparent' },
  tabOn: { backgroundColor: '#ff3d7f', borderColor: '#fff' },
  tabText: { color: '#cfc6ef', fontFamily: FONT.black, fontSize: 13 },
  tabTextOn: { color: '#fff' },


  clout: { ...sticker, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: S.box, borderRadius: 15, paddingHorizontal: 14 },
  cloutText: { color: C.gold, fontFamily: FONT.heavy, fontSize: 18, fontVariant: ['tabular-nums'] },

  barWrap: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 22, zIndex: 10 },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  label: { color: C.dim, fontFamily: FONT.heavy, fontSize: 12 },

  section: { alignSelf: 'flex-start', paddingHorizontal: 18, paddingTop: 10, paddingBottom: 6 },
  sectionText: { color: C.text, fontSize: 19, lineHeight: 26 },
  empty: { height: CARD_H, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  none: { color: C.dim, fontSize: 14, textAlign: 'center' },
  // (room for the cards' ring and shadow, which a scroll view cuts off)
  row: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 9, gap: 15 },
  centred: { flexGrow: 1, justifyContent: 'center' },
  offerRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 4, paddingBottom: 9 },
  voucher: { backgroundColor: S.gold },
  notch: { position: 'absolute', top: CARD_H * 0.6, width: 20, height: 20, borderRadius: 10, backgroundColor: S.night[1], borderWidth: 2.5, borderColor: INK },
  voucherPic: { width: 74, height: 74, borderRadius: 37, backgroundColor: '#fff', borderWidth: 3, borderColor: INK, alignItems: 'center', justifyContent: 'center', marginTop: 8, marginBottom: 6 },
  voucherName: { color: '#2a1650', fontFamily: FONT.black, fontSize: 14, lineHeight: 18, textAlign: 'center' },
  voucherNone: { backgroundColor: 'transparent', borderStyle: 'dashed', justifyContent: 'center', boxShadow: undefined },
  voucherNoneText: { color: C.dim, fontFamily: FONT.heavy, fontSize: 13, textAlign: 'center' },
  voucherTip: { gap: 3, paddingHorizontal: 4 },
  voucherTipName: { color: '#fff', fontFamily: FONT.black, fontSize: 15 },
  card: { width: CARD_W, height: CARD_H, ...sticker, backgroundColor: S.dark, borderRadius: 19, alignItems: 'center', paddingHorizontal: 10, paddingTop: 14, paddingBottom: 10 },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2c2645', marginBottom: 8 },
  handle: { color: C.text, fontFamily: FONT.heavy, fontSize: 13, marginBottom: 2 },
  cardBtn: { alignSelf: 'stretch', marginBottom: 2 },
  cardBtnText: { color: '#fff', fontFamily: FONT.heavy, fontSize: 14 },
  hint: { color: C.gold, fontFamily: FONT.heavy, fontSize: 13, paddingHorizontal: 16, paddingTop: 10 },

  // the objects row: a light shop look (the game's colours, no stars or delivery)
  objCard: { backgroundColor: '#fff' },
  objPic: { width: AVATAR, height: AVATAR - 16, borderRadius: 12, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffffff', marginBottom: 8 },
  objName: { color: '#1c1828', fontFamily: FONT.heavy, fontSize: 13, marginBottom: 2 },
  objBtnText: { color: '#1c1828', fontFamily: FONT.black, fontSize: 14 },
  // an object pack: a foil packet, its own shape and colours
  packCard: { overflow: 'hidden' },
  packTear: { position: 'absolute', top: 6, left: 0, right: 0, height: 4, borderTopWidth: 4, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.8)' },
  packWord: { textAlign: 'center', color: '#2a1650', fontFamily: FONT.black, fontSize: 11, letterSpacing: 1.5, marginTop: 8 },
  packCount: { color: '#2a1650', fontFamily: FONT.black, fontSize: 36, lineHeight: 44 },
  packLine: { color: '#2a1650', fontFamily: FONT.heavy, fontSize: 11.5, textAlign: 'center', lineHeight: 15 },

  // your clout and Refresh, then on to the gift full width at the very bottom (as Week view's start button)
  foot: { gap: 15, paddingHorizontal: 18, paddingTop: 8 },
  footRow: { flexDirection: 'row', gap: 14 },
  footText: { color: '#fff', fontFamily: FONT.heavy, fontSize: 15 },
  msgFace: { marginRight: 8, borderRadius: 17, borderWidth: 2, borderColor: '#fff' },
  badge: { position: 'absolute', top: -6, right: -8, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#ff2d55', borderWidth: 2, borderColor: '#fff', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontFamily: FONT.black, fontSize: 10 },
});
