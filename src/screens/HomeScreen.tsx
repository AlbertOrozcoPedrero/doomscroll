import { useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { runBalance } from '../game/locations';
import { totalNights } from '../game/run';
import { nightTarget } from '../game/engine';
import { itemDeckChange, itemsFull } from '../game/items';
import { FRIEND_MAP } from '../game/friends';
import {
  Choice,
  friendsFull,
  itemSellValue,
  shopUseBlock,
  buyUseBlock,
  offerCost,
  packCost,
  PACK_MAP,
  refreshesLeft,
  rerollCost,
  unfriendValue,
  packHand,
} from '../game/shop';
import { SaveData } from '../game/types';
import { colors, short } from '../theme';
import { useRunStore } from '../state/runStore';
import { DragPayload, useDrag } from '../state/drag';
import { Brain, Clout, Icon, IconText } from '../components/Icons';
import { ShopGrid } from '../components/ShopGrid';
import { Anchor, Popover } from '../components/Popover';
import { ChoiceRow, DragHintLine, PackRow } from '../components/DetailRows';
import { ItemFlyLayer } from '../components/ItemFly';
import { FriendNoticeLayer } from '../components/FriendNotice';
import { FriendsItemsBar } from '../components/FriendsItemsBar';
import { DropZone, ZONE_COLORS, zoneSpan, zoneStyle, ZoneWords } from '../components/DropZone';
import { AlgorithmSheet } from '../components/AlgorithmSheet';
import { DragGhost } from '../components/DragGhost';
import { cardGoesToBar, packUse, ShopPack } from '../components/ShopPack';
import { PackReveal } from '../components/PackModal';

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
  // the open pack lives in the save (it survives closing the app)
  const pack = save.openPack ?? null;
  // a pack that shows no posts (boosts, account): its cards are used over your bar
  const noPosts = !!pack && packHand(save).length === 0;
  const [algoOpen, setAlgoOpen] = useState(false);
  // where the profile row and the bar are (drop zones go over them)
  const [profile, setProfile] = useState({ y: 0, h: 64 });
  const [bar, setBar] = useState({ y: 0, h: 56 });
  const setBarY = (y: number, h?: number) => setBar((b) => ({ y, h: h ?? b.h }));
  // a pack you tapped: its confirm screen
  // a tile you tapped: its details in a popover pointing at it
  const [detail, setDetail] = useState<{ kind: 'offer' | 'pack'; id: string; anchor: Anchor | null } | null>(null);
  const b = runBalance(save);
  const shop = save.shop;

  // an item used in the shop: a pack opens (its opening plays), or a note says what you got
  const [got, setGot] = useState<string | null>(null);
  const afterUse = (r: string[]) => {
    const op = useRunStore.getState().save?.openPack;
    if (op && op.id !== pack?.id) setOpening(op.id);
    else if (r.length) {
      setGot(`You got: ${r.join(' · ')}`);
      setTimeout(() => setGot(null), 2200);
    }
  };
  // a pack you just opened: its opening plays first, then its cards come in where the grid was
  const [opening, setOpening] = useState<string | null>(null);
  const buyPack = (offerId: string) => {
    run().openPack(offerId);
    if (useRunStore.getState().save?.openPack?.id === offerId) setOpening(offerId);
  };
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

  // drop zones: where they go depends on what's held
  const { width: W } = useWindowDimensions();
  const held = useDrag((s) => s.drag);
  const itemOffer = held?.kind === 'offer' && held.offerKind === 'items';
  /** a feed item from your bag while the open pack shows posts: it's used on them (USE only) */
  const feedInPack = (d: DragPayload) => d.kind === 'item' && !!itemDeckChange(d.key) && !!pack && packHand(save).length > 0;
  const overBar = { top: bar.y - 4, height: bar.h + 8 };
  const aboveBar = { top: profile.y, height: profile.h };

  return (
    // the shop's colour: a violet wall of white doodles (scripts/shop-bg.ts), repeated
    <ImageBackground source={SHOP_BG} resizeMode="repeat" style={styles.root} testID="shop-bg">
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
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
          />
        </View>
      </View>

      {pack && opening === pack.id ? (
        // (the opening plays over everything: the cards come in after it)
        <View style={{ flex: 1 }} />
      ) : pack ? (
        // an open pack: in place of the grid (your profile and bar stay: sell to make room, use a bag item)
        <ShopPack
          key={pack.id}
          open={pack}
          save={save}
          onPick={(c) => pick(c.key)}
          onUseTarot={(c, ids) => run().useFromPack(c.key, ids)}
          onUseBagItem={(i, ids) => run().useBagItemOnPack(i, ids)}
          onSkip={() => run().closePack()}
        />
      ) : shop && (
        // the shop: a virtualized, endless grid (only what's on screen is drawn)
        <ShopGrid
          save={save}
          shop={shop}
          bottomInset={insets.bottom}
          refreshLabel={refreshesLeft(save) <= 0 ? 'used' : rerollCost(save) === 0 ? 'free' : `👑 ${rerollCost(save)}`}
          canRefresh={save.clout >= rerollCost(save) && refreshesLeft(save) > 0}
          onOffer={(id, anchor) => setDetail((d) => (d?.kind === 'offer' && d.id === id ? null : { kind: 'offer', id, anchor }))}
          onPack={(id, anchor) => setDetail((d) => (d?.kind === 'pack' && d.id === id ? null : { kind: 'pack', id, anchor }))}
          onRefresh={() => run().reroll()}
        />
      )}

      {/* your algorithm (upgrades so far): a floating ••• (was the Algorithm tab) */}
      {!pack && <Pressable style={[styles.more, { bottom: insets.bottom + 18 }]} onPress={() => setAlgoOpen(true)} testID="algorithm-button" accessibilityLabel="Your algorithm">
        <Icon name="more" size={22} color="#fff" strokeWidth={2.4} shadow={false} />
      </Pressable>}
      <AlgorithmSheet visible={algoOpen} save={save} onClose={() => setAlgoOpen(false)} />

      {/* Zones for what comes from the shop or a pack: OVER your bar (that's where it goes).
          BUY / OPEN; item offers: BUY (2/3) and USE (1/3, buys it and uses it right away, never in the bag) */}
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
        style={[styles.zoneAt, overBar, zoneSpan(itemOffer ? 'wide' : 'full', W)]}
      >
        {({ hover, why, drag }) => (
          <View style={zoneStyle(hover, !!why, ZONE_COLORS.buy)}>
            <ZoneWords label={why ?? (drag.kind === 'pack' ? 'OPEN' : 'BUY')} value={why ? undefined : `👑 ${priceOf(drag)}`} />
          </View>
        )}
      </DropZone>
      <DropZone
        id="shop-buy-use"
        shows={(d) => d.kind === 'offer' && d.offerKind === 'items'}
        why={(d) => (d.kind === 'offer' ? buyUseBlock(save, d.id) : 'No')}
        onDrop={(d) => d.kind === 'offer' && afterUse(run().buyAndUseOffer(d.id))}
        style={[styles.zoneAt, overBar, zoneSpan('narrow', W)]}
      >
        {({ hover, why }) => (
          // (greyed out when it can't be used: it still just says USE; the price is on BUY beside it)
          <View style={zoneStyle(hover, !!why, ZONE_COLORS.use)}>
            <ZoneWords label="USE" />
          </View>
        )}
      </DropZone>

      {/* an open pack's card: ADD FRIEND / TO YOUR BAG, or USE (boosts, account upgrades, tarot cards: used up) */}
      <DropZone
        id="pack-take"
        shows={(d) => d.kind === 'card'}
        why={(d) => {
          if (d.kind !== 'card') return 'No';
          if (!cardGoesToBar({ kind: d.choiceKind as Choice['kind'], key: d.key })) return packUse.why(d);
          if (d.choiceKind === 'friends') return save.friends.includes(d.key) ? 'Already your friend' : friendsFull(save) ? 'No room: sell a friend' : null;
          return itemsFull(save) ? 'Bag full: sell an item' : null;
        }}
        onDrop={(d) => d.kind === 'card' && (cardGoesToBar({ kind: d.choiceKind as Choice['kind'], key: d.key }) ? pick(d.key) : packUse.drop(d))}
        style={[styles.zoneAt, overBar, zoneSpan('full', W)]}
      >
        {({ hover, why, drag }) => {
          const use = drag.kind === 'card' && !cardGoesToBar({ kind: drag.choiceKind as Choice['kind'], key: drag.key });
          return (
            <View style={zoneStyle(hover, !!why, use ? ZONE_COLORS.use : ZONE_COLORS.take)}>
              <ZoneWords label={why ?? (drag.kind !== 'card' ? '' : drag.choiceKind === 'friends' ? 'ADD FRIEND' : use ? 'USE' : 'TO YOUR BAG')} testID="pack-take-words" />
            </View>
          );
        }}
      </DropZone>

      {/* what an item used in the shop gave you */}
      {got && (
        <View style={[styles.got, { top: bar.y + bar.h + 10 }]} pointerEvents="none" testID="shop-got">
          <IconText style={styles.gotText}>{got}</IconText>
        </View>
      )}

      {/* Zones for what comes from your bar: ABOVE it (over your clout and the Night button).
          A friend: SELL. An item: USE (2/3) and SELL (1/3). A feed item while a pack shows posts: only USE
          (on the selected posts: use it or lose it, no selling) */}
      <DropZone
        id="shop-sell"
        shows={(d) => d.kind === 'friend' || (d.kind === 'item' && !feedInPack(d))}
        why={(d) => (d.kind === 'friend' && FRIEND_MAP[d.id]?.starter ? 'Can’t sell' : null)}
        onDrop={(d) => (d.kind === 'friend' ? run().unfriend(d.id) : d.kind === 'item' ? run().sellItem(d.index) : undefined)}
        style={[styles.zoneAt, aboveBar, zoneSpan(held?.kind === 'item' ? 'narrow' : 'full', W)]}
      >
        {({ hover, why, drag }) => (
          <View style={zoneStyle(hover, !!why, ZONE_COLORS.sell)}>
            <ZoneWords label={why ?? 'SELL'} compact={drag.kind === 'item'} value={why ? undefined : `+${drag.kind === 'friend' ? unfriendValue(save, drag.id) : drag.kind === 'item' && save.items[drag.index] ? itemSellValue(save, save.items[drag.index]) : 0} 👑`} />
          </View>
        )}
      </DropZone>
      <DropZone
        id="shop-use"
        shows={(d) => d.kind === 'item'}
        why={(d) => (d.kind !== 'item' ? 'No' : feedInPack(d) ? packUse.why(d) : shopUseBlock(save, d.key))}
        onDrop={(d) => d.kind === 'item' && (feedInPack(d) ? packUse.drop(d) : afterUse(run().useItemInShop(d.index)))}
        style={[styles.zoneAt, aboveBar, zoneSpan(held && feedInPack(held) ? 'full' : 'wide', W)]}
      >
        {({ hover, why }) => (
          // (greyed out when it can't be used here, e.g. a night item: it still just says USE)
          <View style={zoneStyle(hover, !!why, ZONE_COLORS.use)}>
            <ZoneWords label="USE" />
          </View>
        )}
      </DropZone>

      {/* a tile's details: a popover pointing at it (the shop buys by drag and drop: a hint says how) */}
      <Popover anchor={detail ? detail.anchor ?? { x: 160, y: 260, w: 70, h: 70 } : null} onClose={() => setDetail(null)} testID="shop-detail">
        {(() => {
          if (!detail) return null;
          if (detail.kind === 'pack') {
            const p = shop?.packs.find((x) => x.id === detail.id);
            if (!p) return null;
            return (
              <>
                <PackRow def={PACK_MAP[p.packId]} testID={`detail-pack-${p.id}`} />
                <DragHintLine text={p.sold ? 'Opened' : `Hold it, then drag it onto your bar to open it · 👑 ${packCost(save, p.packId)}`} />
              </>
            );
          }
          const o = allOffers().find((x) => x.id === detail.id);
          if (!o) return null;
          const cost = offerCost(save, o);
          return (
            <>
              <ChoiceRow kind={o.kind} keyId={o.key} save={save} testID={`detail-offer-${o.id}`} />
              <DragHintLine text={o.sold ? (o.kind === 'friends' ? 'Sent' : 'Sold') : `Hold it, then drag it onto your bar to buy${cost !== null ? ` · 👑 ${cost}` : ''}`} />
            </>
          );
        })()}
      </Popover>
      <PackReveal pack={pack && opening === pack.id ? pack.pack : null} onDone={() => setOpening(null)} />
      <FriendNoticeLayer paused={!!pack || !ready} />
      {/* what you drag, at your finger, over everything */}
      <DragGhost save={save} />
      <ItemFlyLayer />
    </ImageBackground>
  );
}

const SHOP_BG = require('../../assets/shop/bg.png');

const styles = StyleSheet.create({
  bar: { marginTop: 12, marginBottom: 10 },
  more: { position: 'absolute', right: 18, width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(28,26,40,0.92)', borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  got: { position: 'absolute', left: 24, right: 24, backgroundColor: 'rgba(16,72,44,0.96)', borderColor: '#3ddc84', borderWidth: 1.5, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12, zIndex: 40 },
  gotText: { color: '#fff', fontWeight: '800', fontSize: 14, textAlign: 'center' },
  zoneAt: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', zIndex: 30 },
  zoneText: { color: '#fff', fontWeight: '900', fontSize: 18, letterSpacing: 1.5 },
  zoneValue: { color: '#fff', fontWeight: '800', fontSize: 14 },
  // the words: on the side away from the finger, never under what you hold
  zoneWhy: { fontSize: 14, letterSpacing: 0.2, lineHeight: 17 },
  root: { flex: 1, backgroundColor: '#2b1857' },
  itemName: { color: colors.text, fontWeight: '800', fontSize: 15 },
  itemCount: { color: colors.dopamine, fontWeight: '900' },
  top: { paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(12,8,28,0.62)' },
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
