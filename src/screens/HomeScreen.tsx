import { useEffect, useState } from 'react';
import { ItemTile } from '../components/ItemTile';
import { runBalance } from '../game/locations';
import { Brain, Clout, Glyph, Icon, ICON_COLOR, IconLabel, IconName, IconText, UpgradeGlyph } from '../components/Icons';
import { ShopGrid } from '../components/ShopGrid';
import { totalNights } from '../game/run';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ActionChip, ChoiceDetail, ChoiceTitle, RichText, TypeChip } from '../components/Chips';
import { FriendAvatar } from '../components/Friends';
import { CARD_RATIO, CardRow, CardTooltip, EmptyCard, MiniCard } from '../components/OfferCard';
import { OfferDialog, PackDialog } from '../components/OfferDialog';
import { PackArt } from '../components/PackArt';
import { FriendsSection } from '../components/PhoneCollection';
import { OpenPack, PackModal } from '../components/PackModal';
import { getBalance } from '../game/balance';
import { CHANNEL_MAP, TYPE_MAP, TYPES } from '../game/content';
import { categoryLevel, levelLabel, offeredUpgrades, upgradeMaxLevel } from '../game/economy';
import { ctxFromSave, nightTarget } from '../game/engine';
import { itemInfo, itemStacks } from '../game/items';
import {
  applyChoice,
  buyOffer,
  describeChange,
  describeChoice,
  offerCost,
  openPack,
  parseCategory,
  PACK_MAP,
  packCost,
  reorderFriends,
  refreshesLeft,
  reroll,
  rerollCost,
  unfriend,
  unfriendValue,
  itemSellValue,
} from '../game/shop';
import { SaveData, ShopOffer } from '../game/types';
import { colors, short } from '../theme';
import { useRunStore } from '../state/runStore';
import { ItemFlyLayer } from '../components/ItemFly';
import { FriendNoticeLayer } from '../components/FriendNotice';
import { FriendsItemsBar } from '../components/FriendsItemsBar';
import { DropZone, ZONE_COLORS, zoneStyle } from '../components/DropZone';
import { AlgorithmSheet } from '../components/AlgorithmSheet';
import { DragGhost } from '../components/DragGhost';
import { DragPayload } from '../state/drag';
import { FRIEND_MAP } from '../game/friends';

// Settings (difficulty, stats, privacy, abandon run) moved to components/SettingsPanel for the future main screen.

interface Props {
  save: SaveData;
  onStart: () => void;
  /** false while the morning animation still plays (friend notices wait for it) */
  ready?: boolean;
}



export function HomeScreen({ save, onStart, ready = true }: Props) {
  const run = useRunStore.getState;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // the open pack lives in the save (it survives closing the app)
  const pack = save.openPack ?? null;
  const [algoOpen, setAlgoOpen] = useState(false);
  // where the profile row and the bar are (drop zones go over them)
  const [profile, setProfile] = useState({ y: 0, h: 64 });
  const [bar, setBar] = useState({ y: 0, h: 56 });
  const setBarY = (y: number, h?: number) => setBar((b) => ({ y, h: h ?? b.h }));
  // a pack you tapped: its confirm screen
  const [packOpen, setPackOpen] = useState<string | null>(null);
  const [offerOpen, setOfferOpen] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const [headerH, setHeaderH] = useState(140);
  const cardW = (width - 32 - 4 * 8) / 5; // one card slot (rows are sized for 5)
  const b = runBalance(save);
  const shop = save.shop;

  const buyPack = (offerId: string) => run().openPack(offerId);
  const allOffers = () => [...(shop?.offers ?? []), ...(save.vouchers?.offers ?? [])];
  const priceOf = (d: DragPayload) => {
    if (d.kind === 'pack') {
      const p = shop?.packs.find((x) => x.id === d.id);
      return p ? packCost(save, p.packId) : 0;
    }
    const o = d.kind === 'offer' ? allOffers().find((x) => x.id === d.id) : null;
    return o ? offerCost(save, o) ?? 0 : 0;
  };
  /** why BUY can't take it (null: it can) */
  const buyWhy = (d: DragPayload): string | null => {
    if (d.kind === 'pack') {
      const p = shop?.packs.find((x) => x.id === d.id);
      if (!p || p.sold) return 'Opened';
      if (save.openPack) return 'Finish the open pack';
      return save.clout < packCost(save, p.packId) ? 'Not enough clout' : null;
    }
    if (d.kind !== 'offer') return 'No';
    const o = allOffers().find((x) => x.id === d.id);
    if (!o || o.sold) return 'Sold';
    const cost = offerCost(save, o);
    if (cost === null) {
      if (o.kind === 'friends') return save.friends.includes(o.key) ? 'Already your friend' : 'No room: sell a friend';
      if (o.kind === 'items') return 'Bag full: sell an item';
      return 'Maxed out';
    }
    return save.clout < cost ? 'Not enough clout' : null;
  };
  const pick = (choiceKey: string, replaceIndex?: number) => run().pickFromPack(choiceKey, replaceIndex);

  const Offer = ({ o }: { o: ShopOffer }) => {
    const c = describeChoice(o.kind, o.key, save);
    const cost = offerCost(save, o);
    const can = !o.sold && cost !== null && save.clout >= cost;
    return (
      <View style={[styles.row, o.sold && { opacity: 0.45 }]}>
        {o.kind === 'friends' ? (
          <FriendAvatar id={o.key} size={40} showName={false} />
        ) : o.kind === 'phone' ? (
          <UpgradeGlyph emoji={c.icon} size={30} />
        ) : o.kind === 'items' ? (
          <ItemTile itemKey={o.key} size={34} />
        ) : null}
        <View style={{ flex: 1 }}>
          <ChoiceTitle kind={o.kind} keyId={o.key} fallback={c.title} level={o.kind === 'category' ? categoryLevel(save, parseCategory(o.key).type, parseCategory(o.key).action) + 1 : undefined} />
          <ChoiceDetail
            kind={o.kind}
            keyId={o.key}
            fallback={c.description}
            seeAmount={b.categoryPerk.seenPerLevel}
            likeAmount={b.categoryPerk.likePerLevel}
            change={o.sold ? null : describeChange(save, o.kind, o.key)}
          />
        </View>
        <Pressable disabled={!can} onPress={() => run().buyOffer(o.id)} style={[styles.buyBtn, !can && styles.buyBtnDisabled]} testID={`offer-${o.id}`}>
          <IconText style={styles.buyText}>{o.sold ? (o.kind === 'friends' ? 'SENT' : 'SOLD') : cost === null ? 'Full' : cost === 0 ? 'free' : `👑 ${cost}`}</IconText>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.top, { paddingTop: insets.top + 10 }]} onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
        {/* a profile: your handle, the brain as the profile picture, your clout (the shop's money) */}
        <Text style={styles.handle}>@dopamine.dealer</Text>
        <View style={styles.profileRow} onLayout={(e) => setProfile({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Brain size={30} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Clout size={26} />
              <Text style={styles.balance} testID="balance">
                {short(save.clout)}
              </Text>
            </View>
            <Text style={styles.balanceLabel}>clout</Text>
          </View>
          {/* on to the next night: always here, next to your brains */}
          <Pressable style={styles.goBtn} onPress={() => {
            onStart();
          }} testID="start-night">
            <Text style={styles.goText}>Night {save.day} ›</Text>
            <View style={styles.goSub}>
              <Text style={styles.goSubText}>target</Text>
              <Brain size={12} />
              <Text style={styles.goSubText}>{short(nightTarget(save, save.day))} · {save.day}/{totalNights(save)}</Text>
            </View>
          </Pressable>
        </View>
        {/* your friends and items: the same bar as at night (drag to reorder; drag onto SELL to sell) */}
        <View style={styles.bar} onLayout={(e) => setBarY(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}>
          <FriendsItemsBar
            friends={save.friends}
            slots={b.friends.slots}
            onReorder={(o) => run().reorderFriends(o)}
            items={save.items}
            itemSlots={b.items.slots}
            onUseItem={() => {}}
            onSellItem={(i) => run().sellItem(i)}
            onSellFriend={(id) => run().unfriend(id)}
            itemValue={(k) => itemSellValue(save, k)}
            friendValue={(id) => unfriendValue(save, id)}
            zones="outside"
          />
        </View>
      </View>

      {shop && (
        // the shop: a virtualized, endless grid (only what's on screen is drawn)
        <ShopGrid
          save={save}
          shop={shop}
          bottomInset={insets.bottom}
          refreshLabel={refreshesLeft(save) <= 0 ? 'used' : rerollCost(save) === 0 ? 'free' : `👑 ${rerollCost(save)}`}
          canRefresh={save.clout >= rerollCost(save) && refreshesLeft(save) > 0}
          onOffer={(id) => {
            setOfferOpen(id);
          }}
          onPeek={setPeek}
          onPack={setPackOpen}
          onRefresh={() => run().reroll()}
        />
      )}

      {/* your algorithm (upgrades so far): a floating ••• (was the Algorithm tab) */}
      <Pressable style={[styles.more, { bottom: insets.bottom + 18 }]} onPress={() => setAlgoOpen(true)} testID="algorithm-button" accessibilityLabel="Your algorithm">
        <Icon name="more" size={22} color="#fff" strokeWidth={2.4} shadow={false} />
      </Pressable>
      <AlgorithmSheet visible={algoOpen} save={save} onClose={() => setAlgoOpen(false)} />

      {/* BUY: over your friends / items bar while you drag an offer or a pack out of the grid (that's where it goes) */}
      <DropZone
        id="shop-buy"
        shows={(d) => d.kind === 'offer' || d.kind === 'pack'}
        why={buyWhy}
        onDrop={(d) => {
          if (d.kind === 'pack') buyPack(d.id);
          else if (d.kind === 'offer') {
            if (d.voucher) run().buyVoucher(d.id);
            else run().buyOffer(d.id);
          }
        }}
        style={[styles.zoneAt, { top: bar.y - 4, height: bar.h + 8 }]}
      >
        {({ hover, why, drag }) => (
          <View style={zoneStyle(hover, !!why, ZONE_COLORS.buy)}>
            <Text style={styles.zoneText}>{why ?? (drag.kind === 'pack' ? 'OPEN' : 'BUY')}</Text>
            {!why && <IconText style={styles.zoneValue}>👑 {priceOf(drag)}</IconText>}
          </View>
        )}
      </DropZone>

      {/* SELL: over your clout and the Night button while you drag a friend or an item (that's where the clout goes) */}
      <DropZone
        id="shop-sell"
        shows={(d) => d.kind === 'friend' || d.kind === 'item'}
        why={(d) => (d.kind === 'friend' && FRIEND_MAP[d.id]?.starter ? 'Can’t sell' : null)}
        onDrop={(d) => (d.kind === 'friend' ? run().unfriend(d.id) : d.kind === 'item' ? run().sellItem(d.index) : undefined)}
        style={[styles.zoneAt, { top: profile.y, height: profile.h }]}
      >
        {({ hover, why, drag }) => (
          <View style={zoneStyle(hover, !!why, ZONE_COLORS.sell)}>
            <Text style={styles.zoneText}>{why ?? 'SELL'}</Text>
            {!why && (
              <IconText style={styles.zoneValue}>
                +{drag.kind === 'friend' ? unfriendValue(save, drag.id) : drag.kind === 'item' && save.items[drag.index] ? itemSellValue(save, save.items[drag.index]) : 0} 👑
              </IconText>
            )}
          </View>
        )}
      </DropZone>

      {shop && (
        <OfferDialog
          offer={[...shop.offers, ...(save.vouchers?.offers ?? [])].find((o) => o.id === offerOpen) ?? null}
          save={save}
          cost={(() => {
            const o = [...shop.offers, ...(save.vouchers?.offers ?? [])].find((x) => x.id === offerOpen);
            return o ? offerCost(save, o) : null;
          })()}
          // details only: the shop buys by drag and drop (BUY over your bar)
          onClose={() => {
            setOfferOpen(null);
          }}
        />
      )}

      {shop && (
        <PackDialog
          pack={shop.packs.find((p) => p.id === packOpen) ?? null}
          save={save}
          cost={(() => {
            const p = shop.packs.find((x) => x.id === packOpen);
            return p ? packCost(save, p.packId) : 0;
          })()}
          onClose={() => setPackOpen(null)}
        />
      )}
      <PackModal
        open={pack}
        save={save}
        installed={save.friends}
        slots={b.friends.slots}
        onPick={(c, replaceIndex) => pick(c.key, replaceIndex)}
        onUseTarot={(c, ids) => run().useFromPack(c.key, ids)}
        onDone={() => run().closePack()}
      />
      <FriendNoticeLayer paused={!!pack || !ready} />
      {/* what you drag, at your finger, over everything */}
      <DragGhost save={save} />
      <ItemFlyLayer />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginTop: 12, marginBottom: 10 },
  more: { position: 'absolute', right: 18, width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(28,26,40,0.92)', borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  zoneAt: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', zIndex: 30 },
  zoneText: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 1.5 },
  zoneValue: { color: '#fff', fontWeight: '800', fontSize: 14 },
  root: { flex: 1, backgroundColor: colors.bg },
  itemName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  itemCount: { color: colors.dopamine, fontWeight: '900' },
  top: { paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  morning: { color: colors.textDim, fontWeight: '700' },
  balance: { color: colors.dopamine, fontSize: 30, fontWeight: '900', fontVariant: ['tabular-nums'] },
  balanceLabel: { color: colors.textDim, fontWeight: '800', fontSize: 12, marginTop: -2 },
  handle: { color: colors.text, fontWeight: '900', fontSize: 16 },
  goBtn: { backgroundColor: colors.accent, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center' },
  goText: { color: '#fff', fontWeight: '900', fontSize: 17 },
  goSub: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  goSubText: { color: 'rgba(255,255,255,0.85)', fontWeight: '800', fontSize: 11 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8 },
  avatarRing: { width: 62, height: 62, borderRadius: 31, borderWidth: 2.5, borderColor: '#ff4d9a', alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  targetLabel: { color: colors.textDim, fontSize: 12, fontWeight: '700' },
  target: { color: colors.text, fontSize: 22, fontWeight: '900', marginBottom: 4 },
  tabs: { flexDirection: 'row', gap: 6, marginTop: 12, marginBottom: 10 },
  tab: { alignItems: 'center', width: 66, gap: 4 },
  tabRing: { width: 54, height: 54, borderRadius: 27, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  tabRingOn: { borderWidth: 2.5, borderColor: '#ff4d9a' },
  tabCircle: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  tabCircleOn: { backgroundColor: colors.accent2 },
  tabText: { color: colors.textDim, fontWeight: '800', fontSize: 11 },
  tabTextActive: { color: '#fff' },
  content: { padding: 16, gap: 10 },
  label: { color: colors.textDim, fontWeight: '800', fontSize: 12, marginTop: 4 },
  help: { color: colors.textDim, fontSize: 13, lineHeight: 18 },
  section: { color: colors.text, fontWeight: '900', fontSize: 18, marginTop: 10 },
  peek: { position: 'absolute', left: 16, right: 16, zIndex: 50 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  sectionCount: { color: colors.textDim, fontSize: 15, fontWeight: '700' },
  subSection: { color: colors.textDim, fontWeight: '800', fontSize: 13, marginTop: 6 },
  offersHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  reroll: { backgroundColor: colors.accent2, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  packs: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  bag: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 14, padding: 10 },
  bagTitle: { color: colors.text, fontWeight: '900' },
  bagItem: { color: colors.text, backgroundColor: colors.surface2, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, fontWeight: '700', fontSize: 12 },
  pack: { flex: 1, backgroundColor: colors.surface, borderRadius: 16, padding: 10, alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: colors.border },
  packIcon: { fontSize: 32 },
  packName: { color: colors.text, fontWeight: '900', fontSize: 13, textAlign: 'center' },
  packDesc: { color: colors.textDim, fontSize: 11 },
  packPrice: { backgroundColor: colors.accent, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 16, padding: 12, gap: 10 },
  rowSelected: { borderWidth: 2, borderColor: colors.accent2 },
  rowEmoji: { fontSize: 26, width: 32, textAlign: 'center' },
  rowName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  rowDesc: { color: colors.text, fontSize: 13, marginTop: 2 },
  buyBtn: { backgroundColor: colors.accent2, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, minWidth: 70, alignItems: 'center' },
  buyBtnDisabled: { backgroundColor: colors.surface2 },
  buyText: { color: '#fff', fontWeight: '800', fontVariant: ['tabular-nums'], fontSize: 13 },
  box: { backgroundColor: colors.surface, borderRadius: 16, padding: 14, gap: 6 },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  owned: { color: colors.text, fontSize: 13 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: colors.textDim, textDecorationLine: 'underline' },
  shopHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  refreshBtn: { backgroundColor: colors.accent2, borderRadius: 28, paddingHorizontal: 16, justifyContent: 'center', alignItems: 'center' },
  refreshText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  startWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: 'rgba(11,11,18,0.96)', flexDirection: 'row', gap: 10 },
  startBtn: { flex: 1, backgroundColor: colors.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center' },
  startText: { color: '#fff', fontWeight: '900', fontSize: 18 },
});
