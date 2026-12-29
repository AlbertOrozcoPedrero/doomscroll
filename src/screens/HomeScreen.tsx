import { FONT } from '../components/AnimeText';
import { useState } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { totalNights } from '../game/run';
import { runBalance } from '../game/locations';
import { nightTarget } from '../game/engine';
import { offerCost, packCost, PACK_MAP, refreshesLeft, rerollCost } from '../game/shop';
import { SaveData } from '../game/types';
import { colors, short } from '../theme';
import { useRunStore } from '../state/runStore';
import { DragPayload } from '../state/drag';
import { Brain, Clout, Icon } from '../components/Icons';
import { ShopGrid } from '../components/ShopGrid';
import { Anchor, Popover } from '../components/Popover';
import { ChoiceRow, DragHintLine, PackRow } from '../components/DetailRows';
import { DropZone, ZONE_COLORS, zoneSpan, zoneStyle, ZoneWords } from '../components/DropZone';
import { AlgorithmSheet } from '../components/AlgorithmSheet';
import { DragGhost } from '../components/DragGhost';
import { packUse, ShopPack } from '../components/ShopPack';
import { PackReveal } from '../components/PackModal';
import { GiftShop } from '../components/GiftShop';
import { FriendShop, StageTabs } from '../components/FriendShop';
import { shopStage } from '../game/friendShop';
import { moveFriend } from '../game/friends';
import { moveObject } from '../game/objects';
import { FeedPackScreen } from '../components/FeedPackScreen';
import { FriendPackScreen } from '../components/FriendPackScreen';
import { ObjectPackScreen } from '../components/ObjectPackScreen';
import { packKind, packSize } from '../game/objectPack';
import { playFx } from '../state/fx';


interface Props {
  save: SaveData;
  onStart: () => void;
}



export function HomeScreen({ save, onStart }: Props) {
  const run = useRunStore.getState;
  const insets = useSafeAreaInsets();
  // the open pack lives in the save (it survives closing the app)
  const pack = save.openPack ?? null;
  const [algoOpen, setAlgoOpen] = useState(false);
  // where the profile row is (drop zones go over it)
  const [profile, setProfile] = useState({ y: 0, h: 64 });
  // a tile you tapped: its details in a popover pointing at it
  const [detail, setDetail] = useState<{ kind: 'offer' | 'pack'; id: string; anchor: Anchor | null } | null>(null);
  const shop = save.shop;
  const giftOn = runBalance(save).gift.on;
  // (a save left in the gift chat, now switched off, is back at Friends)
  const stage = shopStage(save) === 'gift' && !giftOn ? 'friends' : shopStage(save);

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
    if (cost === null) return 'Maxed out';
    return save.clout < cost ? 'Not enough clout' : null;
  };

  // drop zones: over your profile row
  const { width: W } = useWindowDimensions();
  const overProfile = { top: profile.y, height: profile.h };

  // an object pack you opened: over the shop until you're done or skip it
  if (save.objectPack) {
    const kind = packKind(save.objectPack);
    const PackScreen = kind === 'friends' ? FriendPackScreen : kind === 'posts' ? FeedPackScreen : ObjectPackScreen;
    return (
      <PackScreen
        key={save.objectPack.id}
        save={save}
        onUse={(i, ids) => run().applyPackObject(i, ids)}
        onUseOwned={(i, ids) => run().applyOwnedObject(i, ids)}
        onMoveFriend={(from, to) => run().apply((s) => moveFriend(s, from, to))}
        onMoveObject={(from, to) => run().apply((s) => moveObject(s, from, to))}
        onSellFriend={(i) => run().sellFriend(i)}
        onSellObject={(i) => run().sellObject(i)}
        onClose={() => run().closeObjectPack()}
      />
    );
  }
  // stage 1, Friends: a screen of its own ("Suggested for you")
  if (shop && !pack && stage === 'friends') {
    return (
      <FriendShop
        save={save}
        onAdd={(id) => run().buyFriend(id)}
        onSell={(i) => run().sellFriend(i)}
        onNewSet={() => run().newFriendSet()}
        onBuyObject={(id) => run().buyObject(id)}
        onSellObject={(i) => run().sellObject(i)}
        onUseObject={(i) => run().applyOwnedObject(i, [])}
        onBuyPack={(id, at) => {
          run().buyObjectPack(id);
          const p = useRunStore.getState().save?.objectPack;
          if (!p) return;
          const s = packSize(p.size, runBalance(save));
          playFx({ kind: 'pack', pack: packKind(p), count: `${s.picks}/${s.objects}`, from: at });
        }}
        onBuyVoucher={(id) => run().buyVoucher(id)}
        onMoveFriend={(from, to) => run().apply((s) => moveFriend(s, from, to))}
        onMoveObject={(from, to) => run().apply((s) => moveObject(s, from, to))}
        onNext={() => (giftOn ? run().setShopStage('gift') : onStart())}
      />
    );
  }
  // stage 2, Gift: one of the girls brings wrapped boxes
  if (shop && !pack && stage === 'gift') {
    return (
      <GiftShop
        save={save}
        onOpen={(id) => run().openGift(id)} onReply={(k) => run().giftReply(k)} onLike={() => run().giftLike()}
        onNight={onStart}
      />
    );
  }

  return (
    // the shop's colour: a violet wall of white doodles (scripts/shop-bg.ts), repeated
    <ImageBackground source={SHOP_BG} resizeMode="repeat" style={styles.root} testID="shop-bg">
      <View style={[styles.top, { paddingTop: insets.top + 10 }]}>
        {/* a profile: your handle, the brain as the profile picture, your clout (the shop's money) */}
        <Text style={styles.handle}>@dopamine.dealer</Text>
        <View style={styles.profileRow} testID="profile-row" onLayout={(e) => setProfile({ y: e.nativeEvent.layout.y, h: e.nativeEvent.layout.height })}>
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
            <Text style={styles.goText}>Continue</Text>
            <View style={styles.goSub}>
              <Text style={styles.goSubText}>target</Text>
              <Brain size={12} />
              <Text style={styles.goSubText}>{short(nightTarget(save, save.day))} · {save.day}/{totalNights(save)}</Text>
            </View>
          </Pressable>
        </View>
      </View>

      {pack && opening === pack.id ? (
        // (the opening plays over everything: the cards come in after it)
        <View style={{ flex: 1 }} />
      ) : pack ? (
        // an open pack: in place of the grid (your profile stays)
        <ShopPack
          key={pack.id}
          open={pack}
          save={save}
          onPick={(c) => run().pickFromPack(c.key)}
          onSkip={() => run().closePack()}
        />
      ) : shop && (
        // stage 2, the shop: a grid of squares (offers, vouchers, packs, Refresh)
        <>
        <StageTabs stage={stage} onStage={(st) => run().setShopStage(st)} />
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
        </>
      )}

      {/* your algorithm (upgrades so far): a floating ••• (was the Algorithm tab) */}
      {!pack && stage === 'shop' && <Pressable style={[styles.more, { bottom: insets.bottom + 18 }]} onPress={() => setAlgoOpen(true)} testID="algorithm-button" accessibilityLabel="Your algorithm">
        <Icon name="more" size={22} color="#fff" strokeWidth={2.4} shadow={false} />
      </Pressable>}
      <AlgorithmSheet visible={algoOpen} save={save} onClose={() => setAlgoOpen(false)} />

      {/* Zones for what comes from the shop or a pack: over your profile row. BUY / OPEN */}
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
        style={[styles.zoneAt, overProfile, zoneSpan('full', W)]}
      >
        {({ hover, why, drag }) => (
          <View style={zoneStyle(hover, !!why, ZONE_COLORS.buy)}>
            <ZoneWords label={why ?? (drag.kind === 'pack' ? 'OPEN' : 'BUY')} value={why ? undefined : `👑 ${priceOf(drag)}`} />
          </View>
        )}
      </DropZone>
      {/* an open pack's card: USE (boosts, account upgrades: used up) */}
      <DropZone
        id="pack-take"
        shows={(d) => d.kind === 'card'}
        why={(d) => (d.kind !== 'card' ? 'No' : packUse.why(d))}
        onDrop={(d) => d.kind === 'card' && packUse.drop(d)}
        style={[styles.zoneAt, overProfile, zoneSpan('full', W)]}
      >
        {({ hover, why }) => (
          <View style={zoneStyle(hover, !!why, ZONE_COLORS.use)}>
            <ZoneWords label={why ?? 'USE'} testID="pack-take-words" />
          </View>
        )}
      </DropZone>

      {/* a tile's details: a popover pointing at it (the shop buys by drag and drop: a hint says how) */}
      <Popover anchor={detail ? detail.anchor : null} onClose={() => setDetail(null)} testID="shop-detail">
        {(() => {
          if (!detail) return null;
          if (detail.kind === 'pack') {
            const p = shop?.packs.find((x) => x.id === detail.id);
            if (!p) return null;
            return (
              <>
                <PackRow def={PACK_MAP[p.packId]} testID={`detail-pack-${p.id}`} />
                <DragHintLine text={p.sold ? 'Opened' : `Hold it, then drag it up onto OPEN · 👑 ${packCost(save, p.packId)}`} />
              </>
            );
          }
          const o = allOffers().find((x) => x.id === detail.id);
          if (!o) return null;
          const cost = offerCost(save, o);
          return (
            <>
              <ChoiceRow kind={o.kind} keyId={o.key} save={save} testID={`detail-offer-${o.id}`} />
              <DragHintLine text={o.sold ? 'Sold' : `Hold it, then drag it up onto BUY${cost !== null ? ` · 👑 ${cost}` : ''}`} />
            </>
          );
        })()}
      </Popover>
      <PackReveal pack={pack && opening === pack.id ? pack.pack : null} onDone={() => setOpening(null)} />
      {/* what you drag, at your finger, over everything */}
      <DragGhost save={save} />
    </ImageBackground>
  );
}

const SHOP_BG = require('../../assets/shop/bg.png');

const styles = StyleSheet.create({
  more: { position: 'absolute', right: 18, width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(28,26,40,0.92)', borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
  zoneAt: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', zIndex: 30 },
  root: { flex: 1, backgroundColor: '#2b1857' },
  top: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(12,8,28,0.62)' },
  balance: { color: colors.dopamine, fontSize: 30, fontFamily: FONT.black, fontVariant: ['tabular-nums'] },
  balanceLabel: { color: colors.textDim, fontFamily: FONT.black, fontSize: 12, marginTop: -2 },
  handle: { color: colors.text, fontFamily: FONT.black, fontSize: 16 },
  goBtn: { backgroundColor: colors.accent, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center' },
  goText: { color: '#fff', fontFamily: FONT.black, fontSize: 17 },
  goSub: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 1 },
  goSubText: { color: 'rgba(255,255,255,0.85)', fontFamily: FONT.black, fontSize: 11 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8 },
  avatarRing: { width: 62, height: 62, borderRadius: 31, borderWidth: 2.5, borderColor: '#ff4d9a', alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
});
