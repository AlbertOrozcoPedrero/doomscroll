import { useEffect, useState } from 'react';
import { APPS_ENABLED } from '../game/apps';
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
import { AppsSection, FriendsSection } from '../components/PhoneCollection';
import { OpenPack, PackModal } from '../components/PackModal';
import { getBalance } from '../game/balance';
import { CHANNEL_MAP, TYPE_MAP, TYPES } from '../game/content';
import { categoryLevel, levelLabel, offeredUpgrades, upgradeMaxLevel } from '../game/economy';
import { FollowingList } from '../components/Following';
import { ctxFromSave, followSlots, nightTarget } from '../game/engine';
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
  reorderApps,
  reorderFriends,
  refreshesLeft,
  reroll,
  rerollCost,
  sellValue,
  unfriend,
  unfriendValue,
  uninstallApp,
} from '../game/shop';
import { SaveData, ShopOffer } from '../game/types';
import { colors, short } from '../theme';
import { useRunStore } from '../state/runStore';
import { setTourScene, tourAllows, tourNotify, tourRef } from '../tour/tour';
import { ItemFlyLayer } from '../components/ItemFly';
import { FriendNoticeLayer } from '../components/FriendNotice';

// Settings (difficulty, stats, privacy, abandon run) moved to components/SettingsPanel for the future main screen.

interface Props {
  save: SaveData;
  onStart: () => void;
  /** false while the morning animation still plays (the demo tour waits for it) */
  tourReady?: boolean;
}

type Tab = 'shop' | 'friends' | 'apps' | 'items' | 'algorithm';


export function HomeScreen({ save, onStart, tourReady = true }: Props) {
  const run = useRunStore.getState;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('shop');
  // the open pack lives in the save (it survives closing the app)
  const pack = save.openPack ?? null;
  const [dragging, setDragging] = useState(false);
  // a pack you tapped: its confirm screen
  const [packOpen, setPackOpen] = useState<string | null>(null);
  const [offerOpen, setOfferOpen] = useState<string | null>(null);
  // the guided demo's shop steps
  useEffect(() => {
    setTourScene(tourReady ? 'shop' : 'other');
    return () => setTourScene('other');
  }, [tourReady]);
  const [peek, setPeek] = useState<string | null>(null);
  const [headerH, setHeaderH] = useState(140);
  const cardW = (width - 32 - 4 * 8) / 5; // one card slot (rows are sized for 5)
  const b = runBalance(save);
  const shop = save.shop;

  const buyPack = (offerId: string) => run().openPack(offerId);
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
            stepPct={b.typeBias.stepPct}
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
        <View style={styles.profileRow}>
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
            tourNotify('startNight');
            onStart();
          }} ref={tourRef('start-night')} testID="start-night">
            <Text style={styles.goText}>Night {save.day} ›</Text>
            <View style={styles.goSub}>
              <Text style={styles.goSubText}>target</Text>
              <Brain size={12} />
              <Text style={styles.goSubText}>{short(nightTarget(save, save.day))} · {save.day}/{totalNights(save)}</Text>
            </View>
          </Pressable>
        </View>
        {/* tabs as story circles */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} style={{ flexGrow: 0 }}>
          {(
            [
              ['shop', 'Shop', 'cart'],
              ['friends', `Friends ${save.friends.length}`, 'people'],
              // (apps are off for now)
              ...(APPS_ENABLED ? [['apps', `Apps ${save.apps.length}`, 'grid']] : []),
              ['items', `Items ${save.items.length}`, 'bag'],
              ['algorithm', 'Algorithm', 'chart'],
            ] as [Tab, string, IconName][]
          ).map(([id, label, icon]) => (
            <Pressable key={id} onPress={() => {
              if (!tourAllows(`tab:${id}`)) return;
              setTab(id);
              tourNotify(`tab:${id}`);
            }} style={styles.tab} ref={tourRef(`tab-${id}`)} testID={`tab-${id}`}>
              <View style={[styles.tabRing, tab === id && styles.tabRingOn]}>
                <View style={[styles.tabCircle, tab === id && styles.tabCircleOn]}>
                  <Icon name={icon} size={22} color={tab === id ? '#fff' : colors.textDim} strokeWidth={2.1} shadow={false} />
                </View>
              </View>
              <Text style={[styles.tabText, tab === id && styles.tabTextActive]} numberOfLines={1}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {tab === 'shop' && shop ? (
        // the shop: a virtualized, endless grid (only what's on screen is drawn)
        <ShopGrid
          save={save}
          shop={shop}
          bottomInset={insets.bottom}
          refreshLabel={refreshesLeft(save) <= 0 ? 'used' : rerollCost(save) === 0 ? 'free' : `👑 ${rerollCost(save)}`}
          canRefresh={save.clout >= rerollCost(save) && refreshesLeft(save) > 0}
          onOffer={(id) => {
            setOfferOpen(id);
            tourNotify('offer');
          }}
          onPeek={setPeek}
          onPack={setPackOpen}
          onRefresh={() => run().reroll()}
        />
      ) : (
      <ScrollView scrollEnabled={!dragging} contentContainerStyle={[styles.content, { paddingBottom: 40 }]}>
        {tab === 'friends' && (
          <FriendsSection
            friends={save.friends}
            slots={b.friends.slots}
            unfriendValue={(id) => unfriendValue(save, id)}
            onUnfriend={(id) => run().unfriend(id)}
            onReorder={(order) => run().reorderFriends(order)}
            onDragStateChange={setDragging}
          />
        )}

        {tab === 'apps' && (
          <AppsSection
            apps={save.apps}
            slots={b.apps.slots}
            sellValue={(id) => sellValue(save, id)}
            onReorder={(order) => run().reorderApps(order)}
            onUninstall={(id) => run().uninstallApp(id)}
            onDragStateChange={setDragging}
          />
        )}

        {tab === 'items' && (
          <View style={{ gap: 8 }} testID="shop-bag">
            <RichText color={colors.textDim} size={13} text="Use items during the night from [icon:bag] on the post. You get them from item offers and packs, shares, likes, location events and skipped nights." />
            {save.items.length === 0 && <Text style={styles.help}>Your bag is empty.</Text>}
            {itemStacks(save.items).map(({ key, count, index }) => {
              const it = itemInfo(key);
              return (
                <View key={key} style={styles.row} testID={`bag-item-${index}`}>
                  <ItemTile itemKey={key} size={38} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.itemName}>
                      {it.name}
                      {count > 1 && <Text style={styles.itemCount}> ×{count}</Text>}
                    </Text>
                    <RichText text={it.description} size={13} />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {tab === 'algorithm' && (
          <>
            <Text style={styles.help}>Everything you’ve tuned so far. Get more from Algorithm tweaks and packs in the shop.</Text>
            <IconText style={styles.section}>👤 Account</IconText>
            <View style={styles.box}>
              {offeredUpgrades(b).map((u) => (
                <View key={u.id} style={styles.perkRow}>
                  <UpgradeGlyph emoji={u.emoji} size={18} />
                  <RichText text={`${u.name} · ${levelLabel(save.upgrades[u.id], upgradeMaxLevel(u.id, b))} · ${u.describe(save.upgrades[u.id], b)}`} size={14} />
                </View>
              ))}
            </View>
            {/* feed tweaks are off for now: only listed if an old run has some */}
            {TYPES.some((t) => save.typeBias[t.id] !== 0) && (<>
            <IconText style={styles.section}>🎯 Feed</IconText>
            <View style={styles.box}>
              {TYPES.filter((t) => t.id !== 'ads' && save.typeBias[t.id] !== 0).map((t) => (
                <RichText key={t.id} size={14} text={`[type:${t.id}] frequency ${save.typeBias[t.id] > 0 ? '+' : '−'}${Math.round(Math.abs(save.typeBias[t.id]) * b.typeBias.stepPct * 100)}%`} />
              ))}
              {TYPES.every((t) => save.typeBias[t.id] === 0) && <Text style={styles.help}>Default feed.</Text>}
            </View>
            </>)}
            {/* category upgrades are off for now: only listed if an old run has some */}
            {TYPES.some((t) => categoryLevel(save, t.id, 'see') > 0 || categoryLevel(save, t.id, 'like') > 0) && (<>
            <IconText style={styles.section}>⬆️ Category upgrades</IconText>
            <View style={styles.box}>
              {TYPES.flatMap((t) =>
                (['see', 'like'] as const)
                  .filter((a) => categoryLevel(save, t.id, a) > 0)
                  .map((a) => (
                    <View key={`${t.id}-${a}`} style={styles.perkRow}>
                      <ActionChip action={a} small />
                      <TypeChip type={t.id} small />
                      <IconText style={styles.owned}>
                        Lvl {categoryLevel(save, t.id, a)} · +{categoryLevel(save, t.id, a) * (a === 'see' ? b.categoryPerk.seenPerLevel : b.categoryPerk.likePerLevel)} 🧠
                      </IconText>
                    </View>
                  )),
              )}
            </View>
            </>)}
            <View style={{ marginTop: 18 }}>
              <FollowingList accounts={save.followed} slots={followSlots(ctxFromSave(save))} />
            </View>
          </>
        )}

      </ScrollView>
      )}

      {/* Hold-to-peek tooltip: fixed under the header, so your thumb never covers it */}
      {(() => {
        const o = peek && shop ? shop.offers.find((x) => x.id === peek) : null;
        const offer = o ?? null;
        if (!offer) return null;
        return (
          <View style={[styles.peek, { top: headerH + 8 }]} pointerEvents="none">
            <CardTooltip offer={offer} save={save} />
          </View>
        );
      })()}

      {shop && (
        <OfferDialog
          offer={[...shop.offers, ...(save.vouchers?.offers ?? [])].find((o) => o.id === offerOpen) ?? null}
          save={save}
          cost={(() => {
            const o = [...shop.offers, ...(save.vouchers?.offers ?? [])].find((x) => x.id === offerOpen);
            return o ? offerCost(save, o) : null;
          })()}
          // (the dialog plays the card's animation first, then buys)
          onBuy={() => {
            // this week's vouchers (vouchers mode) or a regular offer
            if (save.vouchers?.offers.some((o) => o.id === offerOpen)) run().buyVoucher(offerOpen!);
            else run().buyOffer(offerOpen!);
            setOfferOpen(null);
            tourNotify('buy');
          }}
          onClose={() => {
            setOfferOpen(null);
            tourNotify('close');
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
          onBuy={() => {
            const id = packOpen!;
            setPackOpen(null);
            // iOS can't present the pack while this dialog is still fading out
            if (Platform.OS === 'ios') setTimeout(() => buyPack(id), 380);
            else buyPack(id);
          }}
          onClose={() => setPackOpen(null)}
        />
      )}
      <PackModal
        open={pack}
        save={save}
        installed={save.friends}
        slots={b.friends.slots}
        onPick={(c, replaceIndex) => pick(c.key, replaceIndex)}
        onDone={() => run().closePack()}
      />
      <FriendNoticeLayer paused={!!pack || !tourReady} />
      <ItemFlyLayer />
    </View>
  );
}

const styles = StyleSheet.create({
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
  packApps: { borderColor: colors.accent },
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
